const { spawn } = require('node:child_process');
const fs = require('node:fs');

// npx and the Supabase CLI start processes of their own, so each server gets its own
// process group and is stopped as a group. None may hold the runner's stdio, or CI waits on it.
function startServer(command, args, { logFile, ...options }) {
  const output = fs.openSync(logFile, 'w');
  const child = spawn(command, args, {
    ...options,
    detached: true,
    stdio: ['ignore', output, output],
  });
  fs.closeSync(output);
  return child;
}

function stopServer(child) {
  try {
    process.kill(-child.pid, 'SIGTERM');
  } catch {
    // the whole group has already exited
  }
}

module.exports = { startServer, stopServer };
