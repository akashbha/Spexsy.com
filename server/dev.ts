import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { loadServerConfig } from './config/env.js';
import { handleApiRequest } from './router.js';

function loadLocalEnvFile(filename = '.env.local'): void {
  const filePath = path.resolve(process.cwd(), filename);
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadLocalEnvFile('.env.local');

const config = loadServerConfig();

const server = http.createServer((req, res) => {
  void handleApiRequest(req, res, config);
});

server.listen(config.apiPort, '127.0.0.1', () => {
  console.log(
    `[SPEXSY API] Listening on http://127.0.0.1:${config.apiPort} (env=${config.appEnv}, provider=${config.dataProvider}, auth=${config.authProvider}, supabaseConfigured=${config.supabaseConfigured})`
  );
});
