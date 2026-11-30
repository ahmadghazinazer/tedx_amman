// Installs only the local process. Provision the scoped website credential separately.
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';import {spawnSync} from 'node:child_process';
process.umask(0o077);
if(process.platform!=='darwin')throw Error('This installer currently supports the restored macOS workstation.');
const root=fileURLToPath(new URL('../../',import.meta.url));const base=path.join(os.homedir(),'.local/share/tedx-whatsapp');const config=path.join(os.homedir(),'.config/tedx-cloudflare/whatsapp-companion.json');
await fs.access(config);await fs.access(path.join(base,'relay-v0.4.3/plugins/whatsapp-relay/scripts/runtime.mjs'));
const launcher=path.join(base,'launch-mcp.mjs');const previous=await fs.readFile(launcher,'utf8');
try{await fs.writeFile(path.join(base,'launch-mcp-before-workspace.mjs'),previous,{flag:'wx',mode:0o600});}catch(e){if(e.code!=='EEXIST')throw e;}
await fs.copyFile(path.join(root,'scripts/whatsapp/mcp.mjs'),path.join(base,'mcp.mjs'));await fs.chmod(path.join(base,'mcp.mjs'),0o600);
await fs.writeFile(launcher,`process.umask(0o077);\nawait import(${JSON.stringify(pathToFileURL(path.join(base,'mcp.mjs')).href)});\n`,{mode:0o600});
await fs.copyFile(path.join(root,'scripts/whatsapp/companion.mjs'),path.join(base,'companion.mjs'));await fs.chmod(path.join(base,'companion.mjs'),0o600);
const label='org.tedxamman.whatsapp-companion';const plist=path.join(os.homedir(),'Library/LaunchAgents',label+'.plist');
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
// Use the trusted macOS certificate store when supported; never disable TLS verification.
const systemTrust=process.allowedNodeEnvironmentFlags.has('--use-system-ca')?'<string>--use-system-ca</string>':'';
const content=`<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict><key>Label</key><string>${label}</string><key>ProgramArguments</key><array><string>${escape(process.execPath)}</string>${systemTrust}<string>${escape(path.join(base,'companion.mjs'))}</string></array><key>WorkingDirectory</key><string>${escape(base)}</string><key>RunAtLoad</key><true/><key>KeepAlive</key><true/><key>ThrottleInterval</key><integer>15</integer><key>StandardOutPath</key><string>${escape(path.join(base,'companion-private.log'))}</string><key>StandardErrorPath</key><string>${escape(path.join(base,'companion-private.log'))}</string></dict></plist>`;
await fs.mkdir(path.dirname(plist),{recursive:true});await fs.writeFile(plist,content,{mode:0o600});await fs.writeFile(path.join(base,'companion-private.log'),'',{flag:'a',mode:0o600});
const domain='gui/'+process.getuid();spawnSync('launchctl',['bootout',domain,plist],{stdio:'ignore'});const result=spawnSync('launchctl',['bootstrap',domain,plist],{encoding:'utf8'});if(result.status!==0)throw Error('Could not register the WhatsApp companion LaunchAgent.');
console.log('Local WhatsApp companion installed; private session shared with Codex. No messages queued by the installer.');
