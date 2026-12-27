import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pages, origin, metadata, render, verification, privatePaths } from '../dist-ssr/render.js';
const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const base = readFileSync('dist/index.html', 'utf8');
function shell(path) {
  const { title, tags, canonical, json } = metadata(path);
  const head = [
    '<title data-seo>' + esc(title) + '</title>',
    ...Object.entries(tags).map(
      ([k, v]) =>
        '<meta data-seo ' +
        (k.startsWith('og:') ? 'property' : 'name') +
        '="' +
        k +
        '" content="' +
        esc(v) +
        '">',
    ),
  ];
  if (canonical)
    head.push(
      '<link data-seo rel="canonical" href="' + canonical + '">',
      '<script data-seo type="application/ld+json">' + json + '</script>',
    );
  for (const [key, value] of verification)
    if (value) head.push('<meta name="' + key + '" content="' + esc(value) + '">');
  if (!base.includes('<!--metadata-->')) throw Error('Missing metadata slot');
  return base.replace('<!--metadata-->', () => head.join('\n'));
}
const urls = [];
for (const [path, p] of Object.entries(pages)) {
  const file = 'dist' + (path === '/' ? '/index' : path) + '.html';
  mkdirSync(dirname(file), { recursive: true });
  const html = await render(path);
  if (!html.includes('<h1')) throw Error('No H1 ' + path);
  writeFileSync(
    file,
    shell(path).replace('<div id="root"></div>', () => '<div id="root">' + html + '</div>'),
  );
  if (p.index) urls.push('<url><loc>' + origin + path + '</loc></url>');
}
const notFoundHtml = await render('/404');
writeFileSync(
  'dist/404.html',
  shell('/404').replace('<div id="root"></div>', () => '<div id="root">' + notFoundHtml + '</div>'),
);
writeFileSync(
  'dist/sitemap.xml',
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.join('\n') +
    '\n</urlset>',
);
writeFileSync(
  'dist/robots.txt',
  'User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ' + origin + '/sitemap.xml\n',
);
writeFileSync(
  'dist-ssr/private.mjs',
  'export const paths=' +
    JSON.stringify(privatePaths) +
    ';export const shell=' +
    JSON.stringify(shell('/account')),
);
for (const spaPath of ['/dashboard', '/auth/callback']) {
  const spaFile = 'dist' + spaPath + '.html';
  mkdirSync(dirname(spaFile), { recursive: true });
  writeFileSync(spaFile, shell('/account'));
}
writeFileSync(
  'dist/catalog-view.html',
  shell('/contact-lenses/product/catalog'),
);
console.log(Object.keys(pages).length, 'pages,', urls.length, 'indexable');
