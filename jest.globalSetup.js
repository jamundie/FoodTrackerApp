// Date logic is local-time based; a DST-observing zone makes it behave the same on every machine and CI runner.
module.exports = async function globalSetup() {
  process.env.TZ = 'Europe/London';
};
