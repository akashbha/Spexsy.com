# SPEXSY — Backend Environment Configuration

Server-side variables must **never** use the `VITE_` prefix.

| Variable | Default | Description |
| :--- | :--- | :--- |
| `APP_ENV` | `development` | `development`, `test`, or `production` |
| `DATA_PROVIDER` | `memory` (dev/test), `supabase` (prod) | Production never silently falls back to `memory` |
| `API_PORT` | `3001` | Local Node API server port |
| `API_BODY_LIMIT_BYTES` | `102400` | Max JSON request body size (100 KB) |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Dev rate-limit window (ms) |
| `RATE_LIMIT_MAX_REQUESTS` | `60` | Dev max requests per IP per window |
| `ALLOWED_ORIGINS` | `""` | Comma-separated origins for CORS |
| `SUPABASE_URL` | `""` | Required in Phase 3.2+ when `DATA_PROVIDER=supabase` |
| `SUPABASE_SERVICE_ROLE_KEY` | `""` | Server-only Supabase key (Phase 3.2+) |
| `JWT_SECRET` | `""` | Server-only auth secret (Phase 3.2+) |
