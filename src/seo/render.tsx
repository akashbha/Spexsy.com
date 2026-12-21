import { prerender } from 'react-dom/static';
import App from '../App';
export { pages, metadata, origin, privatePaths } from './pages';
export const verification = [
  ['google-site-verification', import.meta.env.VITE_GOOGLE_SITE_VERIFICATION],
  ['msvalidate.01', import.meta.env.VITE_BING_VERIFICATION],
];
export async function render(url: string) {
  const { prelude } = await prerender(<App url={url} />, {
    onError(e) {
      throw e;
    },
  });
  return new Response(prelude).text();
}
