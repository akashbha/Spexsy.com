import assert from 'node:assert/strict';
import access from '../api/access.js';
import { paths } from '../dist-ssr/private.mjs';

function request(route) {
  const res = {
    headers: {},
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(n) {
      this.code = n;
      return this;
    },
    end(body) {
      this.body = body;
    },
  };
  access({ query: { route }, headers: {} }, res);
  assert.equal(res.headers['Cache-Control'], 'private, no-store');
  assert.equal(res.headers['X-Robots-Tag'], 'noindex');
  if (res.code === 200) assert(res.body.includes('noindex'));
  return res.code;
}

for (const p of paths) {
  assert.equal(request(p), 200);
}
assert.equal(request('/missing'), 404);
console.log('Private shell noindex/no-store checks passed across', paths.length, 'routes');
