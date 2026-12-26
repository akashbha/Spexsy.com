import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleApiRequest } from '../server/router.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const rawUrl = req.url || '/';
  const parsed = new URL(rawUrl, 'http://localhost');
  const routeParam = parsed.searchParams.get('__spexsy_route');

  if (routeParam !== null) {
    parsed.searchParams.delete('__spexsy_route');
    parsed.searchParams.delete('path');
    const normalizedPath = parsed.pathname.replace(/\/+$/, '');
    if (normalizedPath === '/api/v1' || normalizedPath === '') {
      const cleanRoute = routeParam.replace(/^\/+/, '');
      parsed.pathname = cleanRoute ? `/api/v1/${cleanRoute}` : '/api/v1';
    }
    const qs = parsed.searchParams.toString();
    req.url = qs ? `${parsed.pathname}?${qs}` : parsed.pathname;
  }

  await handleApiRequest(req, res);
}
