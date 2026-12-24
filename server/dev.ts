import http from 'node:http';
import { loadServerConfig } from './config/env.js';
import { handleApiRequest } from './router.js';

const config = loadServerConfig();

const server = http.createServer((req, res) => {
  void handleApiRequest(req, res, config);
});

server.listen(config.apiPort, '127.0.0.1', () => {
  console.log(
    `[SPEXSY API] Listening on http://127.0.0.1:${config.apiPort} (env=${config.appEnv}, provider=${config.dataProvider})`
  );
});
