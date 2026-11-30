export type CardGatewayMode = 'production' | 'sandbox';

const bankDomains: Record<CardGatewayMode, string> = {
  production: 'bankaletihad.com',
  sandbox: 'baelab.net',
};

const cybersourceHosts: Record<CardGatewayMode, string[]> = {
  production: ['api.cybersource.com', 'up.cybersource.com'],
  sandbox: ['apitest.cybersource.com', 'testup.cybersource.com'],
};

function validDigest(entry: string) {
  const match = /^(sha256|sha384|sha512)-([A-Za-z0-9+/]+={0,2})$/.exec(entry);
  if (!match) return false;
  try {
    return atob(match[2]).length === { sha256: 32, sha384: 48, sha512: 64 }[match[1]];
  } catch {
    return false;
  }
}

export function paymentLibrary(url: unknown, integrity: unknown, mode?: CardGatewayMode) {
  if (typeof url !== 'string' || typeof integrity !== 'string' || !integrity.trim()
    || !integrity.trim().split(/\s+/).every(validDigest)) throw new Error('Invalid payment library integrity.');
  const library = new URL(url);
  const modes: CardGatewayMode[] = mode ? [mode] : ['sandbox', 'production'];
  if (library.protocol !== 'https:' || library.port || library.username || library.password ||
    !modes.some(env => library.hostname.endsWith('.' + bankDomains[env]) || cybersourceHosts[env].includes(library.hostname))) {
    throw new Error('Invalid payment library origin.');
  }
  return { url: library.href, integrity: integrity.trim() };
}
