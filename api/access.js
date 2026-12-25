import { paths, shell } from '../dist-ssr/private.mjs';

export default function access(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  const routePath = req.query.route;
  if (!paths.includes(routePath)) return res.status(404).end();
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.status(200).end(shell);
}
