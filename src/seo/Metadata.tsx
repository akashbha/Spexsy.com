import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { SpexsyLogo } from '../components/SpexsyLogo';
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
      <div className="bg-[#F8F6EF] min-h-[70vh] py-16 px-5 flex items-center justify-center">
        <div className="max-w-lg w-full bg-white border border-[#E4E0D5] rounded-3xl p-7 sm:p-9 space-y-5 shadow-sm">
          <SpexsyLogo variant="full" theme="light" size="sm" />
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#3448F5] font-semibold">
            {status === 'denied' ? 'Staff Access Required' : 'Verifying Studio Access'}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#151515]">
            {status === 'denied'
              ? 'Restricted to authorised SPEXSY team members'
              : 'Checking studio authorisation…'}
          </h1>
          <p className="text-sm text-[#52524E] leading-relaxed">
            {status === 'denied'
              ? 'This internal store operations route requires staff authentication and is not open to public visitors. You can return to the eyewear catalogue, locate a Bengaluru studio, or book an eye checkup.'
              : 'Confirming staff session permissions before loading internal studio tools.'}
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to="/"
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-[#F8F6EF] text-xs font-bold transition-colors"
            >
              Return Home
            </Link>
            <Link
              to="/shop"
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] text-[#151515] text-xs font-bold transition-colors"
            >
              Explore Eyewear
            </Link>
            <Link
              to="/stores"
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] hover:border-[#151515] text-[#151515] text-xs font-bold transition-colors"
            >
              Find a Store
            </Link>
          </div>
        </div>
      </div>
    );
  return children;
}
