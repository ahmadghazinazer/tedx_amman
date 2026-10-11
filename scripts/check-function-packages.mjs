// Run after `netlify build`, before deployment. Type checks cannot detect
// missing dependencies in a Lambda ZIP, especially with linked node_modules.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { access, lstat, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join, basename } from 'node:path';
import { pathToFileURL } from 'node:url';

const exec = promisify(execFile);
const directory = resolve(process.argv[2] || '.netlify/functions');
const manifest = JSON.parse(await readFile(join(directory, 'manifest.json'), 'utf8'));
if (!manifest.functions?.length) throw new Error('No packaged functions found. Run netlify build first.');
const syntheticEnvironment = {
  PATH: process.env.PATH,
  NODE_ENV: 'production',
  SUPABASE_URL: 'https://example.supabase.co',
  VITE_SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'synthetic-package-check',
  JWT_SECRET: 'synthetic-package-check',
  SMTP_PASS: 'synthetic-package-check',
  EMAIL_JOBS_ENABLED: 'false',
};

let checked = 0;
for (const fn of manifest.functions) {
  const zip = join(directory, `${fn.name}.zip`);
  const temporary = await mkdtemp(join(tmpdir(), 'tedx-function-package-'));
  try {
    // Extract away from the repository so Node cannot accidentally resolve
    // a missing production dependency from our development node_modules.
    await exec('unzip', ['-q', zip, '-d', temporary]);
    try {
      if ((await lstat(join(temporary, 'node_modules'))).isSymbolicLink()) {
        throw new Error(`${fn.name}: packaged node_modules is a link to the developer's machine. Use a real local dependency directory.`);
      }
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
    // Load our application module, rather than Netlify's bootstrap (which
    // requires an AWS Lambda runtime). Both function API formats are covered.
    let entry = join(temporary, 'netlify/functions', `${fn.name}.mjs`);
    try { await access(entry); }
    catch { entry = join(temporary, `${basename(fn.name)}.js`); }
    await exec(process.execPath, ['--input-type=module', '-e',
      // Import only. Never invoke a handler or send messages during this check.
      'globalThis.fetch = async () => { throw new Error("Network access forbidden in package check"); }; await import(process.argv[1]);',
      pathToFileURL(entry).href], { cwd: temporary, env: syntheticEnvironment, timeout: 30000, maxBuffer: 100000 });
    checked++;
  } catch (error) {
    const lines = String(error.stderr || error.message).split('\n').filter(line => line.length < 1000);
    const detail = [lines.find(line => /^(Error|TypeError|ReferenceError)/.test(line)), ...lines.slice(-10)].filter(Boolean).join('\n');
    throw new Error(`${fn.name} package cannot start in isolation: ${detail}`);
  } finally { await rm(temporary, { recursive: true, force: true }); }
}
console.log(`All ${checked} function packages load in isolation; no handlers invoked.`);
