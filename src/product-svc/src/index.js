const express = require('express');
const mysql = require('mysql2/promise');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const app = express();
app.use(express.json());

const db = mysql.createPool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT) || 3306,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  waitForConnections: true,
  connectionLimit: 10,
});

const s3 = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
});
const BUCKET = process.env.S3_BUCKET_NAME || 'mini-app-bucket';

// GET /api/products — list products
app.get('/api/products', async (req, res) => {
  const [rows] = await db.query('SELECT * FROM mini_products ORDER BY id');
  res.json({ success: true, data: rows });
});

// GET /api/products/:id
app.get('/api/products/:id', async (req, res) => {
  const [rows] = await db.query('SELECT * FROM mini_products WHERE id = ?', [req.params.id]);
  if (!rows.length) return res.status(404).json({ error: 'Product not found' });
  res.json({ success: true, data: rows[0] });
});

// POST /api/products — create product
app.post('/api/products', async (req, res) => {
  const { name, price, stock = 0 } = req.body;
  if (!name || !price) return res.status(400).json({ error: 'name and price required' });
  const [result] = await db.query(
    'INSERT INTO mini_products (name, price, stock) VALUES (?, ?, ?)',
    [name, price, stock]
  );
  const [rows] = await db.query('SELECT * FROM mini_products WHERE id = ?', [result.insertId]);
  res.status(201).json({ success: true, data: rows[0] });
});

// PATCH /api/products/:id/stock — update stock (called by order-svc)
app.patch('/api/products/:id/stock', async (req, res) => {
  const { quantity } = req.body;
  const [result] = await db.query(
    'UPDATE mini_products SET stock = stock - ? WHERE id = ? AND stock >= ?',
    [quantity, req.params.id, quantity]
  );
  if (result.affectedRows === 0) {
    return res.status(400).json({ error: 'Insufficient stock or product not found' });
  }
  const [rows] = await db.query('SELECT * FROM mini_products WHERE id = ?', [req.params.id]);
  res.json({ success: true, data: rows[0] });
});

app.get('/health', (req, res) => res.json({ status: 'ok', service: 'product-svc' }));

app.listen(process.env.PORT || 3002, () => {
  console.log(`product-svc running on :${process.env.PORT || 3002}`);
});
