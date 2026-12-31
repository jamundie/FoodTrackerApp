#!/usr/bin/env node
/** Turns Maestro's JUnit report into the Markdown posted on a pull request. */
const fs = require('node:fs');

const decode = (text) =>
  text
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

function parseReport(xml) {
  return [...xml.matchAll(/<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g)].map(
    ([, attributes, body = '']) => {
      const attribute = (name) =>
        decode(new RegExp(`\\s${name}="([^"]*)"`).exec(attributes)?.[1] ?? '');
      return {
        name: attribute('name'),
        seconds: Math.round(Number(attribute('time'))),
        passed: !/<(failure|error)\b/.test(body) && attribute('status') !== 'ERROR',
      };
    },
  );
}

function summarise(xml, artifactUrl) {
  const flows = xml ? parseReport(xml) : [];
  const failed = flows.filter((flow) => !flow.passed).length;
  const heading =
    flows.length === 0
      ? 'no report (the run stopped before the flows finished)'
      : failed === 0
        ? `all ${flows.length} flows passed`
        : `${failed} of ${flows.length} flows failed`;

  const lines = [`### E2E: ${heading}`];
  if (flows.length > 0) {
    lines.push('', '| Flow | Result | Seconds |', '|------|--------|---------|');
    for (const flow of flows) {
      lines.push(`| ${flow.name} | ${flow.passed ? 'Passed' : '**Failed**'} | ${flow.seconds} |`);
    }
  }
  if (artifactUrl) lines.push('', `[Screenshots, report and logs](${artifactUrl})`);
  return `${lines.join('\n')}\n`;
}

module.exports = { summarise };

if (require.main === module) {
  const [report, artifactUrl] = process.argv.slice(2);
  const xml = fs.existsSync(report) ? fs.readFileSync(report, 'utf8') : '';
  process.stdout.write(summarise(xml, artifactUrl));
}
