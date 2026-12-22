import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { metadata, crumbs, pages, privatePaths } from './pages';
import { startAnalytics, track, pageView } from './analytics';

export function Metadata() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    const { title, tags, json, canonical } = metadata(
      pathname,
      pathname === '/shop' &&
        ['q', 'collection', 'category'].some((k) => new URLSearchParams(search).has(k)),
    );
    // Preserve the prerendered canonical through hydration and client navigation.
    const link = document.head.querySelector<HTMLLinkElement>('link[data-seo][rel="canonical"]');
    document.head.querySelectorAll('[data-seo]').forEach((n) => {
      if (n !== link) n.remove();
    });
    const add = (tag: string, attrs: Record<string, string>, content = '') => {
      const el = document.createElement(tag);
      el.dataset.seo = '';
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
      el.textContent = content;
      document.head.append(el);
    };
    add('title', {}, title);
    for (const [k, v] of Object.entries(tags))
      add('meta', { [k.startsWith('og:') ? 'property' : 'name']: k, content: v });
    if (!canonical) link?.remove();
    else if (!link) add('link', { rel: 'canonical', href: canonical });
    else if (link.href !== canonical) link.href = canonical;
    if (json) add('script', { type: 'application/ld+json' }, json);
  }, [pathname, search]);
  useEffect(() => {
    if (!pages[pathname]) return;
    startAnalytics();
    pageView(pathname);
    if (pathname === '/stores') track('store_locator_open');
    if (pathname.startsWith('/stores/')) track('store_selected');
    if (pathname.startsWith('/product/')) track('product_view');
  }, [pathname]);
  if (!pages[pathname] || pathname === '/') return null;
  return (
    <nav
      aria-label="Breadcrumb"
      className="max-w-[1440px] mx-auto w-full px-5 sm:px-8 lg:px-12 pt-5 text-xs text-[#52524E]"
    >
      {crumbs(pathname).map(({ url, name }) =>
        url === pathname ? (
          <span key={url} aria-current="page">
            {name}
          </span>
        ) : (
          <span key={url}>
            <Link className="underline" to={url}>
              {name}
            </Link>{' '}
            /{' '}
          </span>
        ),
      )}
    </nav>
  );
}
function decodeURIPath(path: string) {
  try {
    return decodeURIComponent(path).toLowerCase().replace(/\/+$/, '');
  } catch {
    return path;
  }
}
export function PrivateGate({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const key = decodeURIPath(pathname);
  const locked = import.meta.env.PROD && privatePaths.includes(key);
  const [status, setStatus] = useState('');
  useEffect(() => {
    setStatus('');
    if (!locked) return;
    const controller = new AbortController();
    fetch('/api/access?route=' + encodeURIComponent(key), {
      method: 'HEAD',
      cache: 'no-store',
      signal: controller.signal,
    })
      .then((r) => {
        if (!controller.signal.aborted)
          setStatus(r.ok && r.headers.get('X-Robots-Tag') === 'noindex' ? key : 'denied');
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('denied');
      });
    return () => controller.abort();
  }, [locked, key]);
  if (locked && status !== key)
    return (
      <div className="p-12">
        <h1 className="font-display text-3xl">
          {status === 'denied' ? 'Private preview unavailable' : 'Checking access…'}
        </h1>
        <Link to="/">Return home</Link>
      </div>
    );
  return children;
}
