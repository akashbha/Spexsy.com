import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import access from '../api/access.js';
import { paths } from '../dist-ssr/private.mjs';
const member = 'member:' + randomUUID(),
  staff = 'staff:' + randomUUID();
function request(route, token) {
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
  access(
    {
      query: { route },
      headers: { authorization: token ? 'Basic ' + Buffer.from(token).toString('base64') : '' },
    },
    res,
  );
  assert.equal(res.headers['Cache-Control'], 'private, no-store');
  assert.equal(res.headers['X-Robots-Tag'], 'noindex');
  if (res.code === 200) assert(res.body.includes('noindex'));
  return res.code;
}
delete process.env.SPEX_AUTH_MEMBER;
delete process.env.SPEX_AUTH_STAFF;
for (const p of paths) assert.equal(request(p), 503);
process.env.SPEX_AUTH_MEMBER = member;
process.env.SPEX_AUTH_STAFF = staff;
for (const p of paths) {
  const admin = p === '/dashboard' || p === '/admin';
  assert.equal(request(p), 401);
  assert.equal(request(p, admin ? member : staff), 401);
  assert.equal(request(p, admin ? staff : member), 200);
}
assert.equal(request('/missing', staff), 404);
console.log('Role and missing configuration checks passed across', paths.length, 'private routes');
