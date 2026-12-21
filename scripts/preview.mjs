import middleware from '../middleware.js';
import { createGzip } from 'node:zlib';
import http from 'node:http';
import { existsSync, createReadStream, statSync } from 'node:fs';
import { extname } from 'node:path';
import { paths } from '../dist-ssr/private.mjs';
import access from '../api/access.js';
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.xml': 'application/xml',
  '.txt': 'text/plain',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};
http
  .createServer((req, res) => {
    const { pathname: p, searchParams, search } = new URL(req.url, 'http://localhost');
    const retired = middleware({url:new URL(req.url,'http://localhost').href});
    if(retired){res.writeHead(retired.status,Object.fromEntries(retired.headers));retired.text().then(body=>res.end(body));return}
    const dest =
      { '/admin': '/dashboard', '/index': '/', '/eye-checkup': '/book' }[p] ||
      (p !== '/' && p.endsWith('/') ? p.slice(0, -1) : p.endsWith('.html') ? p.slice(0, -5) : null);
    if (dest) {
      res.writeHead(308, { Location: dest + search });
      return res.end();
    }
    if (paths.includes(p) || p === '/api/access') {
      req.query = { route: p === '/api/access' ? searchParams.get('route') : p };
      res.status = (n) => {
        res.statusCode = n;
        return res;
      };
      return access(req, res);
    }
    if (p === '/shop' && ['q', 'category', 'collection'].some((k) => searchParams.has(k)))
      res.setHeader('X-Robots-Tag', 'noindex, follow');
    let file = 'dist' + (p === '/' ? '/index.html' : extname(p) ? p : p + '.html');
    if (!existsSync(file) || !statSync(file).isFile() || p === '/404') {
      file = 'dist/404.html';
      res.statusCode = 404;
    }
    res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
    if (/\.(html|css|js|xml|txt)$/.test(file) && req.headers['accept-encoding']?.includes('gzip')) {
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      createReadStream(file).pipe(createGzip()).pipe(res);
    } else createReadStream(file).pipe(res);
  })
  .listen(+(process.env.PORT || 4211), '127.0.0.1', () =>
    console.log('http://127.0.0.1:' + (process.env.PORT || 4211)),
  );
