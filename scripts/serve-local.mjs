import http from 'node:http';
import https from 'node:https';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };

export function createFrontendServer(backend = 'http://127.0.0.1:8898') {
  const target = new URL(backend);
  if (!['http:', 'https:'].includes(target.protocol) || target.username || target.password || target.pathname !== '/' || target.search || target.hash) {
    throw new Error('FANFEI_BUYER_API must be an HTTP(S) origin without credentials or a path.');
  }
  return http.createServer(async (req, res) => {
    const allowedHosts = [`127.0.0.1:${req.socket.localPort}`, `localhost:${req.socket.localPort}`];
    const reply = (status, message) => {
      if (res.destroyed || res.headersSent) return;
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ success: false, message }));
    };
    if (!allowedHosts.includes(req.headers.host)) return reply(403, 'Local access only.');
    if (req.headers.origin && !allowedHosts.some((host) => req.headers.origin === `http://${host}`)) return reply(403, 'Origin not allowed.');
    let pathname;
    try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
    catch { return reply(400, 'Invalid request path.'); }
    if (pathname.includes('\\') || pathname.includes('\0') || pathname.split('/').includes('..')) return reply(400, 'Invalid request path.');

    if (pathname.startsWith('/buyer/')) {
      const headers = { ...req.headers, host: target.host };
      delete headers.origin;
      delete headers.referer;
      delete headers.cookie;
      const upstream = (target.protocol === 'https:' ? https : http).request({
        protocol: target.protocol, hostname: target.hostname, port: target.port,
        path: req.url, method: req.method, headers
      }, (response) => {
        if (res.destroyed) { response.destroy(); return; }
        res.writeHead(response.statusCode, { ...response.headers, 'Cache-Control': 'no-store' });
        response.on('error', () => res.destroy());
        response.pipe(res);
      });
      upstream.setTimeout(25000, () => upstream.destroy(new Error('Buyer API timeout')));
      upstream.on('error', () => reply(502, 'Buyer API is unavailable. Start the local buyer API or check FANFEI_BUYER_API.'));
      req.on('aborted', () => upstream.destroy());
      res.on('close', () => { if (!res.writableEnded) upstream.destroy(); });
      req.pipe(upstream);
      return;
    }

    if (!['GET', 'HEAD'].includes(req.method)) return reply(405, 'Method not allowed.');
    if (pathname !== '/' && pathname !== '/index.html' && pathname !== '/404.html' && !pathname.startsWith('/assets/')) return reply(404, 'Not found.');
    const filename = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!filename.startsWith(root)) return reply(403, 'Invalid path.');
    try {
      let body = await readFile(filename);
      if (pathname === '/assets/js/config.js') body = Buffer.from(body.toString('utf8') + '\nwindow.FF_CONFIG.apiBaseUrl = window.location.origin;\n');
      res.writeHead(200, { 'Content-Type': (types[path.extname(filename)] || 'application/octet-stream'), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch { reply(404, 'Not found.'); }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.FANFEI_FRONTEND_PORT || 8086);
  const backend = process.env.FANFEI_BUYER_API || 'http://127.0.0.1:8898';
  const server = createFrontendServer(backend);
  server.on('error', (error) => { console.error(error.message); process.exitCode = 1; });
  server.listen(port, '127.0.0.1', () => {
    console.log(`Fanfei frontend: http://127.0.0.1:${port}/`);
    console.log(`Buyer API target: ${backend}`);
    console.log('Press Ctrl+C to stop. This server is for local development only.');
  });
}
