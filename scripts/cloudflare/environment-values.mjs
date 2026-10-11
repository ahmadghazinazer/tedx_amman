// Netlify Secrets Controller exports write-only production values as masks.
// A mask must never become a working Cloudflare secret or replace an old key.
export function isMaskedValue(value) {
  return typeof value === 'string' && (/^[*•●]{4,}/u.test(value.trim()) || /^(?:\[redacted\]|<redacted>)$/i.test(value.trim()));
}

export function resolveEnvironment(source, overrides = {}) {
  const resolved = {};
  const recovered = [];
  const unresolved = [];
  for (const name of Object.keys(overrides)) {
    if (!isMaskedValue(source[name])) throw new Error(`Override is not an exported masked key: ${name}`);
  }
  for (const [name, value] of Object.entries(source)) {
    if (typeof value !== 'string' || !value) continue;
    if (!isMaskedValue(value)) { resolved[name] = value; continue; }
    const original = overrides[name];
    if (original === undefined) { unresolved.push(name); continue; }
    if (typeof original !== 'string' || !original || isMaskedValue(original)) throw new Error(`Original secret is unavailable: ${name}`);
    // Matching the visible suffix rules out known stale local versions; it is
    // not proof of provider validity. Integration checks are still required.
    const suffix = value.trim().replace(/^[*•●]+/u, '');
    if (!suffix || !original.endsWith(suffix)) throw new Error(`Original secret does not match the production suffix: ${name}`);
    resolved[name] = original;
    recovered.push(name);
  }
  return { resolved, recovered: recovered.sort(), unresolved: unresolved.sort() };
}

export function requireEnvironment(environment, names) {
  for (const name of names) {
    if (typeof environment[name] !== 'string' || !environment[name] || isMaskedValue(environment[name])) {
      throw new Error(`A real original value is required before proceeding: ${name}`);
    }
  }
}
