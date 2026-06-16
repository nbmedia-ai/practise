import React, { useState, useEffect, useCallback } from 'react';

// ─── API helpers ────────────────────────────────────────────────────────────
const API = '/api';
const get  = (path) => fetch(`${API}${path}`).then(r => r.json());
const post = (path, body) =>
  fetch(`${API}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
const patch = (path, body) =>
  fetch(`${API}${path}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
const del  = (path) => fetch(`${API}${path}`, { method: 'DELETE' }).then(r => r.json());

// ─── Styles ─────────────────────────────────────────────────────────────────
const css = `
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --bg:       #ffffff;
    --surface:  #f5f6fa;
    --border:   #e2e4ec;
    --accent:   #5b6af0;
    --accent2:  #0ea5e9;
    --accent3:  #ef4444;
    --text:     #1a1d27;
    --muted:    #6b7280;
    --mono:     'Space Mono', monospace;
    --sans:     'DM Sans', sans-serif;
    --radius:   6px;
  }

  body {
    background: var(--bg);
    color: var(--text);
    font-family: var(--sans);
    min-height: 100vh;
  }

  .app { display: flex; min-height: 100vh; }

  /* ── Sidebar ── */
  .sidebar {
    width: 220px;
    min-width: 220px;
    background: var(--surface);
    border-right: 1px solid var(--border);
    padding: 0;
    display: flex;
    flex-direction: column;
    position: sticky;
    top: 0;
    height: 100vh;
  }
  .sidebar-logo {
    padding: 24px 20px 20px;
    border-bottom: 1px solid var(--border);
  }
  .sidebar-logo h1 {
    font-family: var(--mono);
    font-size: 13px;
    letter-spacing: 0.12em;
    color: var(--accent);
    text-transform: uppercase;
    line-height: 1;
  }
  .sidebar-logo p {
    font-size: 11px;
    color: var(--muted);
    margin-top: 4px;
    font-family: var(--mono);
  }
  .sidebar-nav { padding: 12px 0; flex: 1; }
  .nav-section {
    font-size: 10px;
    font-family: var(--mono);
    color: var(--muted);
    letter-spacing: 0.1em;
    text-transform: uppercase;
    padding: 10px 20px 6px;
  }
  .nav-item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 20px;
    cursor: pointer;
    font-size: 13.5px;
    font-weight: 400;
    color: var(--muted);
    border-left: 2px solid transparent;
    transition: all 0.15s;
  }
  .nav-item:hover { color: var(--text); background: rgba(0,0,0,0.04); }
  .nav-item.active { color: var(--accent); border-left-color: var(--accent); background: rgba(91,106,240,0.08); }
  .nav-dot {
    width: 7px; height: 7px; border-radius: 50%;
    background: var(--muted); flex-shrink: 0;
  }
  .nav-item.active .nav-dot { background: var(--accent); box-shadow: 0 0 6px var(--accent); }

  /* ── Main ── */
  .main { flex: 1; display: flex; flex-direction: column; overflow: auto; }
  .topbar {
    padding: 18px 32px;
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: var(--bg);
    position: sticky;
    top: 0;
    z-index: 10;
  }
  .topbar h2 { font-size: 17px; font-weight: 600; }
  .topbar-actions { display: flex; gap: 10px; }
  .content { padding: 28px 32px; flex: 1; }

  /* ── Stat cards ── */
  .stat-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin-bottom: 28px; }
  .stat-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 18px 20px;
    position: relative;
    overflow: hidden;
  }
  .stat-card::after {
    content: '';
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 2px;
  }
  .stat-card.c1::after { background: var(--accent); }
  .stat-card.c2::after { background: var(--accent2); }
  .stat-card.c3::after { background: #ff9f47; }
  .stat-card.c4::after { background: var(--accent3); }
  .stat-label { font-size: 11px; font-family: var(--mono); color: var(--muted); text-transform: uppercase; letter-spacing: 0.08em; }
  .stat-val { font-size: 32px; font-family: var(--mono); font-weight: 700; margin-top: 6px; line-height: 1; }
  .stat-val.c1 { color: var(--accent); }
  .stat-val.c2 { color: var(--accent2); }
  .stat-val.c3 { color: #ff9f47; }
  .stat-val.c4 { color: var(--accent3); }

  /* ── Table ── */
  .table-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    overflow: hidden;
    margin-bottom: 20px;
  }
  .table-header {
    padding: 14px 20px;
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .table-title { font-size: 13px; font-weight: 600; font-family: var(--mono); letter-spacing: 0.05em; }
  table { width: 100%; border-collapse: collapse; }
  th {
    font-family: var(--mono);
    font-size: 10px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--muted);
    padding: 10px 20px;
    text-align: left;
    border-bottom: 1px solid var(--border);
    font-weight: 400;
  }
  td {
    padding: 11px 20px;
    font-size: 13px;
    border-bottom: 1px solid rgba(226,228,236,0.8);
    vertical-align: middle;
  }
  tr:last-child td { border-bottom: none; }
  tr:hover td { background: rgba(0,0,0,0.02); }

  /* ── Forms ── */
  .panel {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 22px 24px;
    margin-bottom: 20px;
  }
  .panel-title {
    font-family: var(--mono);
    font-size: 12px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--muted);
    margin-bottom: 16px;
  }
  .form-row { display: grid; gap: 12px; margin-bottom: 14px; }
  .form-row.cols2 { grid-template-columns: 1fr 1fr; }
  .form-row.cols3 { grid-template-columns: 1fr 1fr 1fr; }
  label { font-size: 11px; color: var(--muted); font-family: var(--mono); letter-spacing: 0.06em; text-transform: uppercase; display: block; margin-bottom: 5px; }
  input, select {
    width: 100%;
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 4px;
    color: var(--text);
    font-family: var(--sans);
    font-size: 13px;
    padding: 9px 12px;
    outline: none;
    transition: border-color 0.15s;
  }
  input:focus, select:focus { border-color: var(--accent); }
  select option { background: var(--surface); }

  /* ── Buttons ── */
  .btn {
    border: none; cursor: pointer;
    font-family: var(--mono);
    font-size: 11px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    border-radius: 4px;
    padding: 9px 16px;
    transition: all 0.15s;
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .btn-accent { background: var(--accent); color: #ffffff; font-weight: 700; }
  .btn-accent:hover { background: #4756d4; transform: translateY(-1px); }
  .btn-ghost { background: transparent; color: var(--muted); border: 1px solid var(--border); }
  .btn-ghost:hover { color: var(--text); border-color: var(--muted); }
  .btn-danger { background: rgba(239,68,68,0.08); color: var(--accent3); border: 1px solid rgba(239,68,68,0.2); }
  .btn-danger:hover { background: rgba(239,68,68,0.16); }
  .btn-sm { padding: 5px 10px; font-size: 10px; }

  /* ── Badges ── */
  .badge {
    display: inline-block;
    font-size: 10px;
    font-family: var(--mono);
    letter-spacing: 0.06em;
    text-transform: uppercase;
    padding: 3px 8px;
    border-radius: 3px;
  }
  .badge-green { background: rgba(34,197,94,0.12); color: #16a34a; }
  .badge-yellow { background: rgba(91,106,240,0.10); color: var(--accent); }
  .badge-blue { background: rgba(14,165,233,0.12); color: var(--accent2); }
  .badge-red { background: rgba(239,68,68,0.10); color: var(--accent3); }

  /* ── Toast ── */
  .toast-wrap { position: fixed; bottom: 24px; right: 24px; display: flex; flex-direction: column; gap: 8px; z-index: 999; }
  .toast {
    background: #ffffff;
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 12px 16px;
    font-size: 13px;
    min-width: 260px;
    max-width: 360px;
    display: flex;
    align-items: center;
    gap: 10px;
    animation: slideIn 0.2s ease;
    border-left: 3px solid var(--accent);
    box-shadow: 0 4px 12px rgba(0,0,0,0.08);
  }
  .toast.err { border-left-color: var(--accent3); }
  @keyframes slideIn { from { opacity:0; transform: translateX(20px); } to { opacity:1; transform: translateX(0); } }

  /* ── Notification card ── */
  .notif-item {
    padding: 13px 20px;
    border-bottom: 1px solid var(--border);
    display: flex;
    gap: 14px;
    align-items: flex-start;
  }
  .notif-item:last-child { border-bottom: none; }
  .notif-event {
    font-family: var(--mono);
    font-size: 10px;
    color: var(--accent2);
    background: rgba(71,200,255,0.08);
    padding: 2px 7px;
    border-radius: 3px;
    white-space: nowrap;
    margin-top: 2px;
  }
  .notif-msg { font-size: 13px; line-height: 1.5; }
  .notif-time { font-size: 11px; color: var(--muted); font-family: var(--mono); margin-top: 3px; }

  /* ── Empty state ── */
  .empty { text-align: center; padding: 40px 20px; color: var(--muted); font-family: var(--mono); font-size: 12px; letter-spacing: 0.06em; }

  /* ── Loading ── */
  .loading { text-align: center; padding: 30px; color: var(--muted); font-family: var(--mono); font-size: 12px; }
  @keyframes spin { to { transform: rotate(360deg); } }
  .spinner {
    width: 16px; height: 16px;
    border: 2px solid var(--border);
    border-top-color: var(--accent);
    border-radius: 50%;
    animation: spin 0.7s linear infinite;
    display: inline-block;
    margin-right: 8px;
    vertical-align: middle;
  }

  .mono { font-family: var(--mono); }
  .muted { color: var(--muted); font-size: 12px; }
  .refresh-time { font-family: var(--mono); font-size: 10px; color: var(--muted); }
`;

// ─── Toast ───────────────────────────────────────────────────────────────────
let _addToast = () => {};
function useToasts() {
  const [toasts, setToasts] = useState([]);
  _addToast = (msg, err = false) => {
    const id = Date.now();
    setToasts(t => [...t, { id, msg, err }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3500);
  };
  return toasts;
}
const toast = (msg) => _addToast(msg, false);
const toastErr = (msg) => _addToast(msg, true);

// ─── Helpers ─────────────────────────────────────────────────────────────────
const fmt = (v) => new Date(v).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
const money = (v) => `$${parseFloat(v).toFixed(2)}`;

// ─── Pages ───────────────────────────────────────────────────────────────────

function DashboardPage({ users, products, orders, notifications }) {
  const revenue = orders.reduce((s, o) => s + parseFloat(o.total || 0), 0);
  return (
    <div>
      <div className="stat-row">
        <div className="stat-card c1">
          <div className="stat-label">Users</div>
          <div className="stat-val c1">{users.length}</div>
        </div>
        <div className="stat-card c2">
          <div className="stat-label">Products</div>
          <div className="stat-val c2">{products.length}</div>
        </div>
        <div className="stat-card c3">
          <div className="stat-label">Orders</div>
          <div className="stat-val c3">{orders.length}</div>
        </div>
        <div className="stat-card c4">
          <div className="stat-label">Revenue</div>
          <div className="stat-val c4" style={{ fontSize: 22, marginTop: 10 }}>{money(revenue)}</div>
        </div>
      </div>

      {/* Recent orders */}
      <div className="table-card">
        <div className="table-header">
          <span className="table-title">Recent Orders</span>
          <span className="muted">{orders.length} total</span>
        </div>
        {orders.length === 0 ? <div className="empty">NO ORDERS YET</div> : (
          <table>
            <thead><tr>
              <th>#</th><th>User</th><th>Product</th><th>Qty</th><th>Total</th><th>Status</th><th>Time</th>
            </tr></thead>
            <tbody>
              {orders.slice(0, 8).map(o => (
                <tr key={o.id}>
                  <td className="mono muted">#{o.id}</td>
                  <td>{o.user_name}</td>
                  <td>{o.product_name}</td>
                  <td>{o.quantity}</td>
                  <td className="mono">{money(o.total)}</td>
                  <td><span className="badge badge-green">{o.status}</span></td>
                  <td className="muted mono">{fmt(o.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Recent notifications */}
      <div className="table-card">
        <div className="table-header">
          <span className="table-title">Recent Events</span>
          <span className="muted">{notifications.length} notifications</span>
        </div>
        {notifications.length === 0 ? <div className="empty">NO EVENTS YET</div> : (
          notifications.slice(0, 5).map(n => (
            <div className="notif-item" key={n.id}>
              <span className="notif-event">{n.event}</span>
              <div>
                <div className="notif-msg">{n.message}</div>
                <div className="notif-time">{fmt(n.created_at)}</div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function UsersPage({ users, onRefresh }) {
  const [form, setForm] = useState({ name: '', email: '' });
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!form.name || !form.email) return toastErr('Name and email required');
    setLoading(true);
    const res = await post('/users', form);
    setLoading(false);
    if (res.success) { toast(`User "${form.name}" created`); setForm({ name: '', email: '' }); onRefresh(); }
    else toastErr(res.error || 'Failed to create user');
  };

  const remove = async (id, name) => {
    await del(`/users/${id}`);
    toast(`Deleted ${name}`);
    onRefresh();
  };

  const handleAvatar = async (id, e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      toast('Uploading...');
      const pre = await post(`/users/${id}/avatar/presign`, { fileName: file.name, fileType: file.type });
      if (!pre.success) throw new Error(pre.error || 'Presign failed');
      await fetch(pre.presignedUrl, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } });
      await patch(`/users/${id}/avatar`, { avatar_url: pre.finalUrl });
      toast('Avatar saved');
      onRefresh();
    } catch(err) { toastErr(err.message); }
  };

  return (
    <div>
      <div className="panel">
        <div className="panel-title">Create User</div>
        <div className="form-row cols2">
          <div>
            <label>Name</label>
            <input placeholder="Alice" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
          </div>
          <div>
            <label>Email</label>
            <input placeholder="alice@test.com" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
          </div>
        </div>
        <button className="btn btn-accent" onClick={submit} disabled={loading}>
          {loading ? <><span className="spinner" />Creating…</> : '+ Create User'}
        </button>
      </div>

      <div className="table-card">
        <div className="table-header">
          <span className="table-title">All Users</span>
          <span className="muted">{users.length} records</span>
        </div>
        {users.length === 0 ? <div className="empty">NO USERS YET</div> : (
          <table>
            <thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Created</th><th>Profile Pic</th><th style={{textAlign: 'right'}}>Action</th></tr></thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id}>
                  <td className="mono muted">#{u.id}</td>
                  <td>{u.name}</td>
                  <td className="muted">{u.email}</td>
                  <td className="muted">{fmt(u.created_at)}</td>
                  <td>
                    {u.avatar_url ? (
                      <img src={u.avatar_url} style={{width: 36, height: 36, borderRadius: '50%', objectFit: 'cover', display: 'block'}} alt="Avatar" />
                    ) : (
                      <input type="file" onChange={e => handleAvatar(u.id, e)} style={{width: '90px', padding: 0, border: 'none', background: 'transparent', fontSize: '10px'}} />
                    )}
                  </td>
                  <td style={{textAlign: 'right'}}><button className="btn btn-danger btn-sm" onClick={() => remove(u.id, u.name)}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function ProductsPage({ products, onRefresh }) {
  const [form, setForm] = useState({ name: '', price: '', stock: '' });
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!form.name || !form.price) return toastErr('Name and price required');
    setLoading(true);
    const res = await post('/products', { name: form.name, price: parseFloat(form.price), stock: parseInt(form.stock) || 0 });
    setLoading(false);
    if (res.success) { toast(`Product "${form.name}" created`); setForm({ name: '', price: '', stock: '' }); onRefresh(); }
    else toastErr(res.error || 'Failed');
  };

  const handleImage = async (id, e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      toast('Uploading...');
      const pre = await post(`/products/${id}/image/presign`, { fileName: file.name, fileType: file.type });
      if (!pre.success) throw new Error(pre.error || 'Presign failed');
      await fetch(pre.presignedUrl, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } });
      await patch(`/products/${id}/image`, { image_url: pre.finalUrl });
      toast('Image saved');
      onRefresh();
    } catch(err) { toastErr(err.message); }
  };

  return (
    <div>
      <div className="panel">
        <div className="panel-title">Add Product</div>
        <div className="form-row cols3">
          <div><label>Name</label><input placeholder="Laptop" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></div>
          <div><label>Price ($)</label><input type="number" placeholder="999.99" value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))} /></div>
          <div><label>Stock</label><input type="number" placeholder="10" value={form.stock} onChange={e => setForm(f => ({ ...f, stock: e.target.value }))} /></div>
        </div>
        <button className="btn btn-accent" onClick={submit} disabled={loading}>
          {loading ? <><span className="spinner" />Adding…</> : '+ Add Product'}
        </button>
      </div>

      <div className="table-card">
        <div className="table-header">
          <span className="table-title">Inventory</span>
          <span className="muted">{products.length} products</span>
        </div>
        {products.length === 0 ? <div className="empty">NO PRODUCTS YET</div> : (
          <table>
            <thead><tr><th>ID</th><th>Image</th><th>Name</th><th>Price</th><th>Stock</th><th>Created</th></tr></thead>
            <tbody>
              {products.map(p => (
                <tr key={p.id}>
                  <td className="mono muted">#{p.id}</td>
                  <td>{p.image_url ? <img src={p.image_url} style={{height: 30, borderRadius: 4}} alt="" /> : <input type="file" onChange={e => handleImage(p.id, e)} style={{width: '90px', padding: 0, border: 'none', background: 'transparent'}} />}</td>
                  <td>{p.name}</td>
                  <td className="mono">{money(p.price)}</td>
                  <td>
                    <span className={`badge ${p.stock > 10 ? 'badge-green' : p.stock > 0 ? 'badge-yellow' : 'badge-red'}`}>
                      {p.stock} units
                    </span>
                  </td>
                  <td className="muted">{fmt(p.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function OrdersPage({ users, products, orders, onRefresh }) {
  const [form, setForm] = useState({ user_id: '', product_id: '', quantity: '1' });
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!form.user_id || !form.product_id) return toastErr('Select user and product');
    setLoading(true);
    const res = await post('/orders', { user_id: parseInt(form.user_id), product_id: parseInt(form.product_id), quantity: parseInt(form.quantity) });
    setLoading(false);
    if (res.success) { toast(`Order #${res.data.id} placed!`); onRefresh(); }
    else toastErr(res.error || 'Order failed');
  };

  const getReceipt = async (id) => {
    try {
      const res = await get(`/orders/${id}/receipt`);
      if (res.success) window.open(res.presignedUrl, '_blank');
      else toastErr(res.error || 'Receipt missing');
    } catch(e) { toastErr(e.message || 'Failed to load receipt'); }
  };

  const exportCSV = async () => {
    try {
      const res = await post('/orders/export', {});
      if (res.success) window.open(res.presignedUrl, '_blank');
      else toastErr(res.error || 'Export failed');
    } catch(e) { toastErr(e.message || 'Export failed'); }
  };

  return (
    <div>
      <div className="panel">
        <div className="panel-title">Place Order</div>
        <div className="form-row cols3">
          <div>
            <label>User</label>
            <select value={form.user_id} onChange={e => setForm(f => ({ ...f, user_id: e.target.value }))}>
              <option value="">— select user —</option>
              {users.map(u => <option key={u.id} value={u.id}>#{u.id} {u.name}</option>)}
            </select>
          </div>
          <div>
            <label>Product</label>
            <select value={form.product_id} onChange={e => setForm(f => ({ ...f, product_id: e.target.value }))}>
              <option value="">— select product —</option>
              {products.map(p => <option key={p.id} value={p.id}>#{p.id} {p.name} ({p.stock} left)</option>)}
            </select>
          </div>
          <div>
            <label>Quantity</label>
            <input type="number" min="1" value={form.quantity} onChange={e => setForm(f => ({ ...f, quantity: e.target.value }))} />
          </div>
        </div>
        <button className="btn btn-accent" onClick={submit} disabled={loading}>
          {loading ? <><span className="spinner" />Placing…</> : '→ Place Order'}
        </button>
      </div>

      <div className="table-card">
        <div className="table-header">
          <span className="table-title">All Orders</span>
          <div>
            <span className="muted" style={{marginRight: 10}}>{orders.length} orders</span>
            <button className="btn btn-ghost btn-sm" onClick={exportCSV}>📥 Export CSV</button>
          </div>
        </div>
        {orders.length === 0 ? <div className="empty">NO ORDERS YET</div> : (
          <table>
            <thead><tr><th>#</th><th>User</th><th>Product</th><th>Qty</th><th>Total</th><th>Status</th><th>Time</th></tr></thead>
            <tbody>
              {orders.map(o => (
                <tr key={o.id}>
                  <td className="mono muted">#{o.id}</td>
                  <td>{o.user_name}</td>
                  <td>{o.product_name}</td>
                  <td>{o.quantity}</td>
                  <td className="mono">{money(o.total)}</td>
                  <td><span className="badge badge-green">{o.status}</span></td>
                  <td className="muted">{fmt(o.created_at)}</td>
                  <td>{o.receipt_url && <button className="btn btn-ghost btn-sm" onClick={() => getReceipt(o.id)}>📄 Receipt</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function NotificationsPage({ notifications, onRefresh }) {
  const clear = async () => {
    await del('/notifications');
    toast('Notifications cleared');
    onRefresh();
  };

  return (
    <div>
      <div className="table-card">
        <div className="table-header">
          <span className="table-title">Event Stream</span>
          <button className="btn btn-ghost btn-sm" onClick={clear}>Clear All</button>
        </div>
        {notifications.length === 0 ? <div className="empty">NO EVENTS — PLACE AN ORDER TO SEE NOTIFICATIONS</div> : (
          notifications.map(n => (
            <div className="notif-item" key={n.id}>
              <span className="notif-event">{n.event}</span>
              <div>
                <div className="notif-msg">{n.message}</div>
                <div className="notif-time">{fmt(n.created_at)}</div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ─── App ─────────────────────────────────────────────────────────────────────
const PAGES = [
  { id: 'dashboard',      label: 'Overview' },
  { id: 'users',          label: 'Users' },
  { id: 'products',       label: 'Products' },
  { id: 'orders',         label: 'Orders' },
  { id: 'notifications',  label: 'Notifications' },
];

export default function App() {
  const [page, setPage]  = useState('dashboard');
  const [data, setData]  = useState({ users: [], products: [], orders: [], notifications: [] });
  const [tick, setTick]  = useState(0);
  const toasts = useToasts();

  const refresh = useCallback(() => setTick(t => t + 1), []);

  useEffect(() => {
    (async () => {
      try {
        const [u, p, o, n] = await Promise.all([
          get('/users'), get('/products'), get('/orders'), get('/notifications')
        ]);
        setData({
          users:         u.data  || [],
          products:      p.data  || [],
          orders:        o.data  || [],
          notifications: n.data  || [],
        });
      } catch (e) {
        toastErr('Could not reach API gateway');
      }
    })();
  }, [tick]);

  const titles = { dashboard: 'Overview', users: 'Users', products: 'Products', orders: 'Orders', notifications: 'Notifications' };

  return (
    <>
      <style>{css}</style>
      <div className="app">
        {/* Sidebar */}
        <aside className="sidebar">
          <div className="sidebar-logo">
            <h1>Mini Platform</h1>
            <p>5 microservices</p>
          </div>
          <nav className="sidebar-nav">
            <div className="nav-section">Services</div>
            {PAGES.map(p => (
              <div key={p.id} className={`nav-item${page === p.id ? ' active' : ''}`} onClick={() => setPage(p.id)}>
                <span className="nav-dot" />
                {p.label}
              </div>
            ))}
          </nav>
        </aside>

        {/* Main */}
        <main className="main">
          <div className="topbar">
            <h2>{titles[page]}</h2>
            <div className="topbar-actions">
              <button className="btn btn-ghost btn-sm" onClick={refresh}>↻ Refresh</button>
            </div>
          </div>
          <div className="content">
            {page === 'dashboard'     && <DashboardPage     {...data} />}
            {page === 'users'         && <UsersPage         users={data.users}         onRefresh={refresh} />}
            {page === 'products'      && <ProductsPage      products={data.products}   onRefresh={refresh} />}
            {page === 'orders'        && <OrdersPage        {...data}                  onRefresh={refresh} />}
            {page === 'notifications' && <NotificationsPage notifications={data.notifications} onRefresh={refresh} />}
          </div>
        </main>
      </div>

      {/* Toasts */}
      <div className="toast-wrap">
        {toasts.map(t => (
          <div key={t.id} className={`toast${t.err ? ' err' : ''}`}>
            <span>{t.err ? '✗' : '✓'}</span> {t.msg}
          </div>
        ))}
      </div>
    </>
  );
}
