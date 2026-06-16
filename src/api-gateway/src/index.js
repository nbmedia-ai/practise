const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');

const app = express();

// DO NOT use express.json() here — it consumes the request body stream
// before the proxy can forward it to downstream services.
// The proxy must forward the raw stream as-is.

const routes = [
  { path: '/api/users',         target: process.env.USER_SVC_URL },
  { path: '/api/products',      target: process.env.PRODUCT_SVC_URL },
  { path: '/api/orders',        target: process.env.ORDER_SVC_URL },
  { path: '/api/notifications', target: process.env.NOTIFICATION_SVC_URL },
];

routes.forEach(({ path, target }) => {
  app.use(path, createProxyMiddleware({
    target,
    changeOrigin: true,
    proxyTimeout: 60000,
    timeout: 60000,
    on: {
      error: (err, req, res) => {
        console.error(`[proxy error] ${path} -> ${target}: ${err.message}`);
        if (!res.headersSent) {
          res.status(502).json({ error: `Service unavailable: ${target}` });
        }
      }
    }
  }));
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'api-gateway', routes: routes.map(r => r.path), uptime: process.uptime() });
});

app.listen(process.env.PORT || 3000, () => {
  console.log(`api-gateway running on :${process.env.PORT || 3000}`);
});
