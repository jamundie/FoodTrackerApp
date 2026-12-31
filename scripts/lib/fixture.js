const fs = require('node:fs');
const path = require('node:path');
const { root } = require('./localEnv');

const PLACEHOLDER = /^\{\{(daysAgo|base64):([^}]+)\}\}$/;

function resolveValue(value, now) {
  if (Array.isArray(value)) return value.map((item) => resolveValue(item, now));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, resolveValue(item, now)]),
    );
  }
  if (typeof value !== 'string') return value;

  const match = PLACEHOLDER.exec(value);
  if (!match) return value;
  const [, kind, argument] = match;

  if (kind === 'base64') return fs.readFileSync(path.resolve(root, argument)).toString('base64');

  if (!/^\d+$/.test(argument)) throw new Error(`"${value}" needs a whole number of days.`);
  const date = new Date(now);
  date.setUTCDate(date.getUTCDate() - Number(argument));
  return date.toISOString().slice(0, 10);
}

/**
 * Reads a JSON request body. `{{daysAgo:N}}` becomes a YYYY-MM-DD date so fixtures do not go stale;
 * `{{base64:path}}` inlines a file (path relative to the repo root).
 */
function loadFixture(file, now = new Date()) {
  return resolveValue(JSON.parse(fs.readFileSync(file, 'utf8')), now);
}

module.exports = { loadFixture };
