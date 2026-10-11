import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
const credentials=JSON.parse(await readFile(join(homedir(),'.config/tedx-cloudflare/credentials.json'),'utf8'));
const args=process.argv.slice(2);
if(!args.length)throw new Error('Provide a Wrangler command.');
// Migration helper deliberately cannot deploy production or change domains.
const allowed=(args[0]==='deploy'&&args.includes('--env')&&args[args.indexOf('--env')+1]==='preview')
 || (args[0]==='secret'&&args[1]==='bulk'&&args.includes('--env')&&args[args.indexOf('--env')+1]==='preview')
 || ['whoami','dev'].includes(args[0]);
if(!allowed)throw new Error('This helper allows preview operations only.');
const child=spawn(process.execPath,['node_modules/wrangler/bin/wrangler.js',...args],{stdio:'inherit',env:{...process.env,CLOUDFLARE_API_TOKEN:credentials.api_token,CLOUDFLARE_ACCOUNT_ID:credentials.account_id,WRANGLER_SEND_METRICS:'false'}});
child.on('exit',(code)=>process.exitCode=code??1);
