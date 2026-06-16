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

// GET /api/users — list all users
app.get('/api/users', async (req, res) => {
  const [rows] = await db.query('SELECT * FROM mini_users ORDER BY id');
  res.json({ success: true, data: rows });
});

// GET /api/users/:id — get one user
app.get('/api/users/:id', async (req, res) => {
  const [rows] = await db.query('SELECT * FROM mini_users WHERE id = ?', [req.params.id]);
  if (!rows.length) return res.status(404).json({ error: 'User not found' });
  res.json({ success: true, data: rows[0] });
});

// POST /api/users — create user
app.post('/api/users', async (req, res) => {
  const { name, email } = req.body;
  if (!name || !email) return res.status(400).json({ error: 'name and email required' });
  const [result] = await db.query(
    'INSERT INTO mini_users (name, email) VALUES (?, ?)',
    [name, email]
  );
  const [rows] = await db.query('SELECT * FROM mini_users WHERE id = ?', [result.insertId]);
  res.status(201).json({ success: true, data: rows[0] });
});

// DELETE /api/users/:id — delete user
app.delete('/api/users/:id', async (req, res) => {
  await db.query('DELETE FROM mini_users WHERE id = ?', [req.params.id]);
  res.json({ success: true, message: 'User deleted' });
});

// POST /api/users/:id/avatar/presign
app.post('/api/users/:id/avatar/presign', async (req, res) => {
  const { fileName, fileType } = req.body;
  if (!fileName || !fileType) return res.status(400).json({ error: 'fileName and fileType required' });
  const key = `avatars/user-${req.params.id}-${Date.now()}-${fileName}`;
  const command = new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: fileType });
  try {
    const presignedUrl = await getSignedUrl(s3, command, { expiresIn: 3600 });
    const finalUrl = `https://${BUCKET}.s3.${process.env.AWS_REGION || 'us-east-1'}.amazonaws.com/${key}`;
    res.json({ success: true, presignedUrl, finalUrl });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/users/:id/avatar
app.patch('/api/users/:id/avatar', async (req, res) => {
  const { avatar_url } = req.body;
  if (!avatar_url) return res.status(400).json({ error: 'avatar_url required' });
  try {
    await db.query('UPDATE mini_users SET avatar_url = ? WHERE id = ?', [avatar_url, req.params.id]);
    const [rows] = await db.query('SELECT * FROM mini_users WHERE id = ?', [req.params.id]);
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/health', (req, res) => res.json({ status: 'ok', service: 'user-svc' }));

app.listen(process.env.PORT || 3001, () => {
  console.log(`user-svc running on :${process.env.PORT || 3001}`);
});
