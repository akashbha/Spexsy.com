import { timingSafeEqual, createHash } from 'node:crypto';
import { paths, shell } from '../dist-ssr/private.mjs';
const digest = (s) => createHash('sha256').update(s).digest();
export default function access(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  const path = req.query.route;
  if (!paths.includes(path)) return res.status(404).end();
  const staff = ['/admin', '/dashboard'].includes(path);
  const expected = staff ? process.env.SPEX_AUTH_STAFF : process.env.SPEX_AUTH_MEMBER;
  if (!expected || !/^\S+:.{16,}$/.test(expected))
    return res.status(503).end('Private preview unavailable');
  const auth = req.headers.authorization || '';
  if (!timingSafeEqual(digest(auth), digest('Basic ' + Buffer.from(expected).toString('base64')))) {
    res.setHeader('WWW-Authenticate', 'Basic realm="SPEXSY ' + (staff ? 'staff' : 'member') + '"');
    return res.status(401).end('Sign in required');
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.status(200).end(shell);
}
