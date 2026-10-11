import fs from 'node:fs';
import path from 'node:path';

// Cloudflare installs bundled bytes before loading a handler. Netlify continues
// to read its included_files. No request can supply or replace this registry.
let bundledAssets: Readonly<Record<string, Buffer>> | undefined;
export function installServerAssets(assets: Readonly<Record<string, Buffer>>): void {
  if (bundledAssets) throw new Error('Server assets are already installed.');
  bundledAssets = Object.freeze(assets);
}
export function readServerAsset(relativePath: string): Buffer | null {
  if (!/^(?:src\/assets|netlify\/functions\/email-assets)\/[a-zA-Z0-9_.-]+$/.test(relativePath)) return null;
  if (bundledAssets) return bundledAssets[relativePath] || null;
  for (const root of [process.cwd(), '/var/task']) {
    try {
      const filename = path.resolve(root, relativePath);
      if (fs.existsSync(filename)) return fs.readFileSync(filename);
    } catch { /* Try the other packaged location. */ }
  }
  return null;
}
