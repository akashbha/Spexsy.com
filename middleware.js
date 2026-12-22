// Former numeric search URLs surfaced in Google's index with unrelated content.
// Keep the real homepage and attribution links untouched.
export const config = {
  matcher: ['/', '/404'],
};

export default function middleware(request) {
  const url = new URL(request.url);
  const gone = url.pathname === '/' && (
    url.searchParams.getAll('s').some(value => /^\d+$/.test(value)) ||
    [...url.searchParams.keys()].some(key => /^items\/\d+\.sthml$/i.test(key))
  );
  if (!gone && url.pathname !== '/404') return;
  const title = gone ? 'This page is no longer available' : 'Page not found';
  return new Response(
    '<!doctype html><html lang="en-IN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
      title + ' | SPEXSY</title><body style="background:#f8f6ef;color:#151515;font:1rem system-ui;padding:8vw"><main><h1>' +
      title + '</h1><a href="/">SPEXSY home</a> · <a href="/stores">Find a store</a></main></body></html>',
    {status:gone ? 410 : 404,headers:{'Content-Type':'text/html; charset=utf-8','X-Robots-Tag':'noindex','Cache-Control':'no-store'}},
  );
}
