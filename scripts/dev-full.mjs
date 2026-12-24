import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const apiProc = spawn(npmCmd, ['run', 'dev:api'], { stdio: 'inherit' });
const webProc = spawn(npmCmd, ['run', 'dev'], { stdio: 'inherit' });

function shutdown(signal) {
  apiProc.kill(signal);
  webProc.kill(signal);
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

apiProc.on('exit', (code) => {
  if (code && code !== 0) {
    webProc.kill();
    process.exit(code);
  }
});

webProc.on('exit', (code) => {
  if (code && code !== 0) {
    apiProc.kill();
    process.exit(code);
  }
});
