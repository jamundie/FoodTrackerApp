const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const scopePath = path.resolve('.graphify', 'scope.json');
const refresh = 'npm run graphify:refresh';

let builtFrom;
try {
  builtFrom = JSON.parse(readFileSync(scopePath, 'utf8')).head;
} catch {
  console.error(`graphify: no graph found at .graphify/. Build it with: ${refresh}`);
  process.exit(1);
}

const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
if (builtFrom !== head) {
  console.error(
    `graphify: graph is stale (built from ${String(builtFrom).slice(0, 7)}, HEAD is ${head.slice(0, 7)}). Run: ${refresh}`,
  );
  process.exit(1);
}
console.log(`graphify: graph is current (${head.slice(0, 7)})`);
