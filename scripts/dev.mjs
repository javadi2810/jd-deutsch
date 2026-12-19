import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const nextBin = require.resolve('next/dist/bin/next');

const args = process.argv.slice(2);
let port = process.env.DEFAULT_APP_PORT || '3000';
let hostname = '0.0.0.0';

for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if ((arg === '-p' || arg === '--port') && args[i + 1]) {
    port = args[++i];
  } else if (arg.startsWith('--port=')) {
    port = arg.slice('--port='.length);
  } else if ((arg === '-H' || arg === '--hostname' || arg === '--host') && args[i + 1]) {
    hostname = args[++i];
  } else if (arg.startsWith('--hostname=')) {
    hostname = arg.slice('--hostname='.length);
  } else if (arg.startsWith('--host=')) {
    hostname = arg.slice('--host='.length);
  }
}

const child = spawn(
  process.execPath,
  [nextBin, 'dev', '-p', String(port), '-H', hostname],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      PORT: String(port),
    },
  }
);

const forwardSignal = (signal) => {
  if (!child.killed) {
    child.kill(signal);
  }
};

process.on('SIGINT', () => forwardSignal('SIGINT'));
process.on('SIGTERM', () => forwardSignal('SIGTERM'));

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
  } else {
    process.exit(code ?? 0);
  }
});
