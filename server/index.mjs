// StuHelper local server: node server/index.mjs
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { PUBLIC, PORT, fail } from './db.mjs';
import './setup.mjs';
import { api } from './api.mjs';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};

http
  .createServer(async (req, res) => {
    try {
      const url = decodeURIComponent(req.url.split('?')[0]);
      if (url.startsWith('/api/')) {
        let body = {};
        if (req.method !== 'GET') {
          let raw = '';
          for await (const chunk of req) {
            raw += chunk;
            if (raw.length > 2e6) fail(413, 'Too large');
          }
          if (raw) {
            if (!req.headers['content-type']?.startsWith('application/json')) fail(415, 'JSON only');
            body = JSON.parse(raw) || {};
          }
        }
        const out = await api(req, res, url, body);
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        return res.end(JSON.stringify(out));
      }
      const file = path.join(PUBLIC, url === '/' ? 'index.html' : url);
      if (!file.startsWith(PUBLIC + path.sep)) fail(404, 'not found');
      const content = await readFile(file).catch(() => fail(404, 'Page not found'));
      res.writeHead(200, {
        'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      res.end(content);
    } catch (e) {
      if (!e.status) console.error(e);
      res.writeHead(e.status || 500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: e.status ? e.message : 'Something went wrong.' }));
    }
  })
  .listen(PORT, '127.0.0.1', () => console.log(`StuHelper running: http://localhost:${PORT}`));
