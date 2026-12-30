'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const root = __dirname;
const port = Number(process.env.PORT || 8888);
const host = process.env.HOST || '127.0.0.1';
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf'
};

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
  res.end(body);
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 1024 * 1024) throw Object.assign(new Error('Request body too large'), { status: 413 });
    chunks.push(chunk);
  }
  if (!size) return {};
  const raw = Buffer.concat(chunks).toString('utf8');
  try { return JSON.parse(raw); }
  catch { throw Object.assign(new Error('Invalid JSON request body'), { status: 400 }); }
}

async function handleApi(req, res, pathname) {
  if (req.method !== 'POST') return send(res, 405, JSON.stringify({ ok: false, error: 'Method not allowed' }));
  const name = pathname.slice('/api/'.length);
  if (!/^[a-z0-9-]+$/.test(name)) return send(res, 404, JSON.stringify({ ok: false, error: 'Not found' }));
  const handlerPath = path.join(root, 'api', name + '.js');
  if (!handlerPath.startsWith(path.join(root, 'api') + path.sep) || !fs.existsSync(handlerPath))
    return send(res, 404, JSON.stringify({ ok: false, error: 'API endpoint not found' }));
  try {
    const body = await readBody(req);
    const handler = require(handlerPath);
    let payload = {};
    const response = {
      statusCode: 200,
      setHeader() {},
      end(value) { try { payload = JSON.parse(String(value || '{}')); } catch { payload = {}; } },
      json(value) { payload = value; },
      status(code) { statusCode = code; return response; }
    };
    await handler({ method: req.method, body, headers: req.headers, query: {}, cookies: {} }, response);
    return send(res, Number(response.statusCode || 200), JSON.stringify(payload));
  } catch (error) {
    return send(res, error.status || 500, JSON.stringify({ ok: false, error: error.status ? error.message : 'Local API request failed' }));
  }
}

const server = http.createServer(async (req, res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
  catch { return send(res, 400, 'Bad request', 'text/plain; charset=utf-8'); }

  if (pathname.startsWith('/api/')) return handleApi(req, res, pathname);

  const requested = pathname === '/' ? '/site.html' : pathname;
  const filePath = path.resolve(root, '.' + requested);
  if (filePath !== root && !filePath.startsWith(root + path.sep))
    return send(res, 403, 'Forbidden', 'text/plain; charset=utf-8');

  fs.stat(filePath, (error, stat) => {
    if (error || !stat.isFile()) return send(res, 404, 'Not found', 'text/plain; charset=utf-8');
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff'
    });
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(port, host, () => {
  process.stdout.write('EXCELSIOR local server running at http://' + host + ':' + port + '\n');
});
