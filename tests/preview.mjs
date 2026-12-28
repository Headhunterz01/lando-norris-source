// Byte-for-byte checks against a private ephemeral loopback server.
import { readFileSync } from 'node:fs';
import { get } from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { gunzipSync, brotliDecompressSync } from 'node:zlib';
import assert from 'node:assert/strict';
const server = spawn(process.execPath, ['preview.mjs', '--port', '0'], {
  stdio: ['ignore', 'pipe', 'inherit'],
});
try {
  const [log] = await once(server.stdout, 'data', { signal: AbortSignal.timeout(6000) });
  const base = String(log).trim().split(' ').at(-1);
  assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/);
  function request(path, encoding, etag, method = 'GET') {
    const headers = {};
    if (encoding) headers['Accept-Encoding'] = encoding;
    if (etag) headers['If-None-Match'] = etag;
    return new Promise((resolve, reject) => {
      get(base + path, { headers, method, signal: AbortSignal.timeout(10000) }, (res) => {
        const parts = [];
        res.on('data', (part) => parts.push(part));
        res.on('end', () =>
          resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts) }),
        );
        res.on('error', reject);
      }).on('error', reject);
    });
  }
  const files = ['/', '/calendar', '/vendor/motion.js', '/vendor/layout.css', '/rive/rive.wasm'];
  const sums = { raw: 0, gzip: 0, br: 0 };
  for (const path of files) {
    const src = readFileSync(
      'dist' + path + (path === '/' ? 'index.html' : path === '/calendar' ? '/index.html' : ''),
    );
    const a = await request(path);
    assert.equal(a.status, 200);
    assert(!a.headers['content-encoding']);
    assert(src.equals(a.body), path);
    sums.raw += src.length;
    for (const [coding, header, decode] of [
      ['gzip', 'br;q=0, gzip, deflate', gunzipSync],
      ['br', 'gzip, deflate, br', brotliDecompressSync],
    ]) {
      const [r, v] = await Promise.all([request(path, header, a.headers.etag), request(path, header)]);
      assert.equal(r.status, 200);
      assert.equal(r.headers.vary, 'Accept-Encoding');
      assert.equal(r.headers['content-encoding'], coding);
      assert.equal(+r.headers['content-length'], r.body.length);
      assert(r.body.equals(v.body));
      assert(src.equals(decode(r.body)), path);
      sums[coding] += r.body.length;
      const head = await request(path, header, null, 'HEAD');
      assert.equal(head.status, 200);
      assert.equal(+head.headers['content-length'], r.body.length);
      assert.equal(head.body.length, 0);
      const cached = await request(path, header, r.headers.etag);
      assert.equal(cached.status, 304);
      assert.equal(cached.body.length, 0);
    }
  }
  for (const [header, expected] of [
    ['gzip;q=0, br;q=0', undefined],
    ['br;q=.5, gzip', 'gzip'],
    ['gzip;q=0.1,identity;q=1', undefined],
    ['br;q=0,*;q=1', 'gzip'],
  ]) {
    const r = await request('/', header);
    assert.equal(r.headers['content-encoding'], expected);
  }
  assert.equal((await request('/', '*;q=0')).status, 406);
  const image = await request('/renders/gold.webp', 'br,gzip');
  assert.equal(image.status, 200);
  assert(!image.headers['content-encoding']);
  assert(image.body.equals(readFileSync('dist/renders/gold.webp')));
  console.log('Verified HEAD, 304, cache variants and decoded bytes for ' + files.join(', '), sums);
} finally {
  server.kill();
  if (server.exitCode === null && server.signalCode === null) await once(server, 'exit');
}
