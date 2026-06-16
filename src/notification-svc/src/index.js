const express = require('express');
const mysql = require('mysql2/promise');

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

// POST /api/notifications — receives events from other services (order-svc fires this)
app.post('/api/notifications', async (req, res) => {
  const { event, message, data } = req.body;
  if (!event || !message) return res.status(400).json({ error: 'event and message required' });

  const [result] = await db.query(
    'INSERT INTO mini_notifications (event, message, data) VALUES (?, ?, ?)',
    [event, message, JSON.stringify(data || {})]
  );
  const [rows] = await db.query('SELECT * FROM mini_notifications WHERE id = ?', [result.insertId]);
  res.status(201).json({ success: true, data: rows[0] });
});

// GET /api/notifications — see all notifications received
app.get('/api/notifications', async (req, res) => {
  const [rows] = await db.query('SELECT * FROM mini_notifications ORDER BY created_at DESC');
  res.json({ success: true, data: rows, count: rows.length });
});

// DELETE /api/notifications — clear all (for testing)
app.delete('/api/notifications', async (req, res) => {
  await db.query('DELETE FROM mini_notifications');
  res.json({ success: true, message: 'All notifications cleared' });
});

app.get('/health', (req, res) => res.json({ status: 'ok', service: 'notification-svc' }));

app.listen(process.env.PORT || 3004, () => {
  console.log(`notification-svc running on :${process.env.PORT || 3004}`);
});
