import http from 'node:http';
import { networkInterfaces } from 'node:os';
import { phoneAddress } from './phone-address.mjs';
import { createReadStream } from 'node:fs';
import { stat, readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { gzip, brotliCompress, constants } from 'node:zlib';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('dist', import.meta.url));
const arg = (key, fallback) =>
  process.argv.includes(key) ? process.argv[process.argv.indexOf(key) + 1] : fallback;
const phone = process.argv.includes('--phone');
const host = arg('--host', phone ? phoneAddress(networkInterfaces()) : '127.0.0.1');
const port = Number(arg('--port', phone ? '8766' : '8765'));
if (!host) throw Error('没有找到局域网地址。请连接 Wi-Fi，或用 npm run dev 在本机预览。');
const mime = {
  html: 'text/html; charset=utf-8',
  css: 'text/css',
  js: 'text/javascript',
  json: 'application/json',
  woff2: 'font/woff2',
  webp: 'image/webp',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  png: 'image/png',
  wasm: 'application/wasm',
  glb: 'model/gltf-binary',
  ktx2: 'image/ktx2',
  gif: 'image/gif',
};
// Plain HTTP on a phone usually negotiates gzip. Loopback may also offer br.
const formats = new Set(['html', 'js', 'css', 'json', 'svg', 'wasm']);
const encoders = { br: promisify(brotliCompress), gzip: promisify(gzip) };
const cache = new Map();
let stored = 0;
function negotiate(header, compressible) {
  if (!header) return 'identity';
  const prefs = new Map();
  for (const entry of header.toLowerCase().split(',')) {
    const [name, options] = entry.trim().split(/\s*;\s*/);
    const weight = options?.match(/^q\s*=\s*([\d.]+)$/);
    prefs.set(name, weight ? Number(weight[1]) : 1);
  }
  const accept = (key) => prefs.get(key) ?? prefs.get('*') ?? 0;
  let best,
    quality = 0;
  if (compressible)
    for (const key of ['br', 'gzip']) {
      if (accept(key) > quality) {
        quality = accept(key);
        best = key;
      }
    }
  const identity = prefs.get('identity') ?? (prefs.get('*') === 0 ? 0 : undefined);
  if (identity > quality) return 'identity';
  return best ?? (identity === 0 ? null : 'identity');
}
function encoded(name, tag, encoding) {
  const key = name + ' ' + tag;
  if (cache.has(key)) return cache.get(key);
  const options = encoding === 'br' ? { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } } : { level: 5 };
  const pending = readFile(name).then((bytes) => encoders[encoding](bytes, options));
  cache.set(key, pending);
  pending.then(
    (bytes) => {
      pending.size = bytes.length;
      stored += bytes.length;
      for (const [old, entry] of cache) {
        if (stored <= 8 * 1024 * 1024) break;
        if (entry.size) {
          stored -= entry.size;
          cache.delete(old);
        }
      }
    },
    () => cache.delete(key),
  );
  return pending;
}
const server = http
  .createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const file = resolve(root, '.' + path);
      if (!file.startsWith(root + sep) && file !== root) throw Error();
      if (path === '/lite') return res.writeHead(301, { Location: '/lite/' }).end();
      const name = (await stat(file)).isDirectory() ? resolve(file, 'index.html') : file;
      const info = await stat(name);
      const ext = extname(name).slice(1);
      const compressible = info.size >= 1024 && formats.has(ext);
      const coding = negotiate(req.headers['accept-encoding'], compressible);
      if (!coding) return res.writeHead(406, { Vary: 'Accept-Encoding' }).end();
      const tag = 'W/"' + info.size + '-' + info.mtimeMs + '-' + coding + '"';
      const headers = {
        'Content-Type': mime[ext] || 'application/octet-stream',
        'Cache-Control': formats.has(ext) ? 'private,no-cache' : 'private,max-age=86400',
        'X-Content-Type-Options': 'nosniff',
        ETag: tag,
      };
      if (compressible) headers.Vary = 'Accept-Encoding';
      if (coding !== 'identity') headers['Content-Encoding'] = coding;
      const known = req.headers['if-none-match']?.split(/\s*,\s*/) ?? [];
      if (known.includes(tag) || known.includes('*')) return res.writeHead(304, headers).end();
      const body = coding === 'identity' ? null : await encoded(name, tag, coding);
      res.writeHead(200, { ...headers, 'Content-Length': body?.length ?? info.size });
      if (req.method === 'HEAD') return res.end();
      if (body) return res.end(body);
      createReadStream(name)
        .on('error', () => res.destroy())
        .pipe(res);
    } catch {
      console.warn('Unavailable', req.url);
      res.writeHead(404).end('Not found');
    }
  })
  .listen(port, host, () => {
    if (phone) console.log('仅在可信局域网使用。用同一网络的手机打开以下地址，按 Ctrl+C 停止共享。');
    console.log('LN4 running at http://' + host + ':' + server.address().port);
  });
