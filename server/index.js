import express from 'express';
import cors from 'cors';
import pg from 'pg';
import { randomUUID } from 'node:crypto';

const { Pool } = pg;
const app = express();
const port = Number(process.env.PORT || 4000);
const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : undefined }) : null;
app.disable('x-powered-by');
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '100kb' }));
app.get('/api/health', (_req, res) => res.json({ ok: true, databaseConfigured: Boolean(pool) }));
app.post('/api/orders', async (req, res) => {
  if (!pool) return res.status(503).json({ error: 'Order placement is not available yet. The store database has not been configured.' });
  const { customer, items, paymentMethod } = req.body || {};
  const required = ['fullName','mobile','email','house','street','city','state','pinCode'];
  if (!customer || required.some(key => typeof customer[key] !== 'string' || !customer[key].trim()) || !Array.isArray(items) || !items.length || items.length > 30 || !['cod'].includes(paymentMethod)) return res.status(400).json({ error: 'Please check your delivery details and order items.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email) || !/^[0-9+() -]{8,18}$/.test(customer.mobile) || !/^\d{6}$/.test(customer.pinCode)) return res.status(400).json({ error: 'Please enter a valid email address, mobile number and six-digit PIN code.' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const normalized = [];
    for (const item of items) {
      if (typeof item.productId !== 'string' || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20) throw Object.assign(new Error('Invalid product quantity.'), { status: 400 });
      const product = await client.query('SELECT id, name, price, stock FROM products WHERE id = $1 AND active = TRUE FOR UPDATE', [item.productId]);
      if (!product.rowCount) throw Object.assign(new Error('A product in your bag is no longer available. Please refresh your bag.'), { status: 409 });
      const p = product.rows[0]; if (p.stock < item.quantity) throw Object.assign(new Error(`${p.name} is not available in that quantity.`), { status: 409 });
      normalized.push({ id: p.id, name: p.name, price: Number(p.price), quantity: item.quantity });
    }
    const total = normalized.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const orderId = `PAD-${randomUUID().slice(0, 8).toUpperCase()}`;
    await client.query('INSERT INTO orders (id, customer, items, subtotal, shipping, total, payment_method, status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)', [orderId, JSON.stringify(customer), JSON.stringify(normalized), total, 0, total, paymentMethod, 'Pending']);
    for (const item of normalized) await client.query('UPDATE products SET stock = stock - $1 WHERE id = $2', [item.quantity, item.id]);
    await client.query('COMMIT');
    return res.status(201).json({ order: { orderId, total, status: 'Pending' } });
  } catch (error) {
    await client.query('ROLLBACK');
    return res.status(error.status || 500).json({ error: error.status ? error.message : 'We could not save your order. Please try again later.' });
  } finally { client.release(); }
});
async function start() {
  if (pool) {
    await pool.query(`CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, name TEXT NOT NULL, price NUMERIC(10,2) NOT NULL CHECK (price >= 0), stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0), active BOOLEAN NOT NULL DEFAULT TRUE)`);
    await pool.query(`CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, customer JSONB NOT NULL, items JSONB NOT NULL, subtotal NUMERIC(10,2) NOT NULL, shipping NUMERIC(10,2) NOT NULL, total NUMERIC(10,2) NOT NULL, payment_method TEXT NOT NULL, status TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  }
  app.listen(port, () => console.log(`Padma order API listening on http://localhost:${port}`));
}
start().catch(err => { console.error('Could not start API:', err.message); process.exit(1); });
