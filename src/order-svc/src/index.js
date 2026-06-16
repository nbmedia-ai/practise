const express = require('express');
const mysql = require('mysql2/promise');
const axios = require('axios');
const PDFDocument = require('pdfkit');
const { S3Client, PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const s3 = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
});
const BUCKET = process.env.S3_BUCKET_NAME || 'mini-app-bucket';
const app = express();

// Must handle aborted requests BEFORE express.json() parses body
app.use((req, res, next) => {
  req.on('aborted', () => {
    console.warn('order-svc: request aborted by client');
  });
  next();
});

app.use(express.json());

// Global error handler for body parse errors (BadRequestError etc.)
app.use((err, req, res, next) => {
  if (err) {
    console.error('order-svc middleware error:', err.message);
    if (!res.headersSent) return res.status(400).json({ error: err.message });
  }
  next();
});

const REQUIRED = ['DB_HOST','DB_USER','DB_PASSWORD','DB_NAME'];
const missing = REQUIRED.filter(k => !process.env[k]);
if (missing.length) {
  console.error(`order-svc: missing env vars: ${missing.join(', ')}`);
  process.exit(1);
}

const db = mysql.createPool({
  host:     process.env.DB_HOST,
  port:     parseInt(process.env.DB_PORT) || 3306,
  database: process.env.DB_NAME,
  user:     process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  waitForConnections: true,
  connectionLimit: 10,
  connectTimeout: 10000,
});

db.getConnection()
  .then(c => { console.log('order-svc: DB connected ✓'); c.release(); })
  .catch(e => console.error('order-svc: DB connect error:', e.message));

process.on('unhandledRejection', (reason) => {
  console.error('order-svc unhandledRejection:', reason);
});

const USER_SVC         = process.env.USER_SVC_URL;
const PRODUCT_SVC      = process.env.PRODUCT_SVC_URL;
const NOTIFICATION_SVC = process.env.NOTIFICATION_SVC_URL;

app.post('/api/orders', async (req, res) => {
  try {
    const { user_id, product_id, quantity = 1 } = req.body || {};

    if (!user_id || !product_id) {
      return res.status(400).json({ error: 'user_id and product_id required' });
    }

    console.log(`order-svc: placing order user=${user_id} product=${product_id} qty=${quantity}`);

    // Step 1 — validate user
    let user;
    try {
      const r = await axios.get(`${USER_SVC}/api/users/${user_id}`, { timeout: 10000 });
      user = r.data.data;
      console.log(`order-svc: user found: ${user.name}`);
    } catch (e) {
      console.error('order-svc: user lookup failed:', e.message);
      return res.status(404).json({ error: `User ${user_id} not found` });
    }

    // Step 2 — validate product
    let product;
    try {
      const r = await axios.get(`${PRODUCT_SVC}/api/products/${product_id}`, { timeout: 10000 });
      product = r.data.data;
      console.log(`order-svc: product found: ${product.name} stock=${product.stock}`);
    } catch (e) {
      console.error('order-svc: product lookup failed:', e.message);
      return res.status(404).json({ error: `Product ${product_id} not found` });
    }

    if (product.stock < quantity) {
      return res.status(400).json({ error: `Only ${product.stock} items in stock` });
    }

    // Step 3 — deduct stock
    try {
      await axios.patch(`${PRODUCT_SVC}/api/products/${product_id}/stock`, { quantity }, { timeout: 10000 });
      console.log(`order-svc: stock deducted`);
    } catch (e) {
      console.error('order-svc: stock deduct failed:', e.message);
      return res.status(400).json({ error: e.response?.data?.error || 'Stock update failed' });
    }

    // Step 4 — save order
    const total = parseFloat(product.price) * parseInt(quantity);
    let order;
    try {
      const [result] = await db.query(
        'INSERT INTO mini_orders (user_id, product_id, quantity, total) VALUES (?, ?, ?, ?)',
        [user_id, product_id, quantity, total]
      );
      const [rows] = await db.query('SELECT * FROM mini_orders WHERE id = ?', [result.insertId]);
      order = rows[0];
      console.log(`order-svc: order #${order.id} saved ✓`);
    } catch (e) {
      console.error('order-svc: DB insert failed:', e.message);
      return res.status(500).json({ error: 'Failed to save order: ' + e.message });
    }

    // Step 4.5 — Generate PDF and Upload to S3
    try {
      const pdfBuffer = await new Promise((resolve, reject) => {
        const doc = new PDFDocument();
        let buffers = [];
        doc.on('data', buffers.push.bind(buffers));
        doc.on('end', () => resolve(Buffer.concat(buffers)));
        doc.on('error', reject);
        doc.fontSize(25).text('Invoice', { align: 'center' });
        doc.moveDown();
        doc.fontSize(16).text(`Order ID: #${order.id}`);
        doc.text(`User: ${user.name}`);
        doc.text(`Product: ${product.name}`);
        doc.text(`Quantity: ${quantity}`);
        doc.text(`Total: $${total}`);
        doc.text(`Date: ${new Date().toISOString()}`);
        doc.end();
      });

      const key = `receipts/order-${order.id}-${Date.now()}.pdf`;
      await s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: pdfBuffer, ContentType: 'application/pdf' }));
      await db.query('UPDATE mini_orders SET receipt_url = ? WHERE id = ?', [key, order.id]);
      order.receipt_url = key;
      console.log(`order-svc: pdf receipt generated ✓`);
    } catch (e) {
      console.error('order-svc: receipt generation failed:', e.message);
    }

    // Step 5 — notify (fire and forget)
    axios.post(`${NOTIFICATION_SVC}/api/notifications`, {
      event: 'order.placed',
      message: `Order #${order.id} placed by ${user.name} for ${quantity}x ${product.name} — total $${total}`,
      data: { order_id: order.id, user_name: user.name, product_name: product.name, quantity, total }
    }, { timeout: 10000 }).catch(e => console.error('order-svc: notification failed:', e.message));

    return res.status(201).json({ success: true, data: order });

  } catch (e) {
    console.error('order-svc: unexpected error:', e.message, e.stack);
    if (!res.headersSent) {
      return res.status(500).json({ error: 'Internal server error: ' + e.message });
    }
  }
});

app.get('/api/orders', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT o.*, u.name as user_name, p.name as product_name
      FROM mini_orders o
      JOIN mini_users u ON o.user_id = u.id
      JOIN mini_products p ON o.product_id = p.id
      ORDER BY o.created_at DESC
    `);
    res.json({ success: true, data: rows });
  } catch (e) {
    console.error('order-svc: list orders failed:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// GET /api/orders/:id/receipt — generate presigned download link
app.get('/api/orders/:id/receipt', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT receipt_url FROM mini_orders WHERE id = ?', [req.params.id]);
    const key = rows[0]?.receipt_url;
    if (!key) return res.status(404).json({ error: 'Receipt not found' });
    const command = new GetObjectCommand({ Bucket: BUCKET, Key: key });
    const presignedUrl = await getSignedUrl(s3, command, { expiresIn: 3600 });
    res.json({ success: true, presignedUrl });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/orders/export — generate CSV, upload to S3, return download link
app.post('/api/orders/export', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT o.id, u.name as user_name, p.name as product_name, o.quantity, o.total, o.created_at
      FROM mini_orders o
      JOIN mini_users u ON o.user_id = u.id
      JOIN mini_products p ON o.product_id = p.id
      ORDER BY o.created_at DESC
    `);
    const header = "ID,User,Product,Quantity,Total,Created At\n";
    const csv = header + rows.map(r => `${r.id},"${r.user_name}","${r.product_name}",${r.quantity},${r.total},"${r.created_at}"`).join("\n");

    const key = `exports/orders-${Date.now()}.csv`;
    await s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: csv, ContentType: 'text/csv' }));

    const command = new GetObjectCommand({ Bucket: BUCKET, Key: key });
    const presignedUrl = await getSignedUrl(s3, command, { expiresIn: 3600 });
    res.json({ success: true, presignedUrl });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/health', (req, res) => res.json({ status: 'ok', service: 'order-svc' }));

app.listen(process.env.PORT || 3003, () =>
  console.log(`order-svc running on :${process.env.PORT || 3003}`)
);
