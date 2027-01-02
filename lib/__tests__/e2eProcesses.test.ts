/**
 * @jest-environment node
 */
import fs from 'fs';
import os from 'os';
import path from 'path';

const { startServer, stopServer } = require('../../e2e/processes');

const isRunning = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

async function until(check: () => boolean) {
  for (let i = 0; i < 200 && !check(); i++) await new Promise((r) => setTimeout(r, 20));
  return check();
}

it('stops a server together with the processes it started, and logs both streams', async () => {
  const logFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-')), 'server.log');
  const read = () => fs.readFileSync(logFile, 'utf8');
  const script = 'sleep 30 & echo "grandchild $!"; echo oops >&2; wait';

  const server = startServer('sh', ['-c', script], { logFile });
  expect(await until(() => /grandchild \d+/.test(read()) && read().includes('oops'))).toBe(true);
  const grandchild = Number(/grandchild (\d+)/.exec(read())![1]);
  expect(isRunning(grandchild)).toBe(true);

  stopServer(server);

  expect(await until(() => !isRunning(grandchild))).toBe(true);
});
