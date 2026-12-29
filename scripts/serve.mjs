import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const dist = fileURLToPath(new URL('../dist', import.meta.url));
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8' };
const port = process.env.PORT || 4173;
createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  let f = join(dist, path);
  if (!f.startsWith(dist)) return res.writeHead(403).end();
  if (!extname(f)) f = join(f, 'index.html');
  try { const b = await readFile(f); res.writeHead(200, { 'content-type': T[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(b); }
  catch { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('없는 페이지예요'); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
