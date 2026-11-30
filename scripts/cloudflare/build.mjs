import { build } from 'esbuild';
import { readFile, readdir, mkdir, writeFile, stat, cp, rm } from 'node:fs/promises';
import { resolve, basename } from 'node:path';
import { gzipSync } from 'node:zlib';
import sharp from 'sharp';

const output = resolve('.cloudflare');
await mkdir(output,{recursive:true});
await mkdir('cloudflare/generated',{recursive:true});
const files = (await readdir('netlify/functions')).filter(f=>f.endsWith('.ts')).sort();
const entries=[]; const schedules=[];
for (const filename of files) {
  const source=await readFile(`netlify/functions/${filename}`,'utf8');
  const cron=source.match(/(?:schedule\(|schedule:\s*)['"]([^'"]+)['"]/);
  if(cron) schedules.push({name:basename(filename,'.ts'),cron:cron[1],modern:/export default/.test(source)});
  else entries.push(basename(filename,'.ts'));
}
const registry=`// Generated from all current function entrypoints; never edit manually.\nexport const handlers = {\n${entries.map(name=>`  '${name}': () => import('../../netlify/functions/${name}'),`).join('\n')}\n};\nexport const scheduledHandlers = {\n${schedules.map(({name,cron,modern})=>`  '${cron}': async () => { const module = await import('../../netlify/functions/${name}'); await module.${modern?'default()':'handler({} as never, {} as never, () => {})'}; },`).join('\n')}\n};\n`;
await writeFile('cloudflare/generated/handlers.ts',registry);
const mainImages=['tedxamman_54968990630_o.jpg','audience.jpg','tedxamman-conference_54984123942_o.jpg','stage_speaker.jpg','tedxamman_54968944189_o.jpg','hero_venue.jpg'];
const assets=[...mainImages.map(f=>`src/assets/${f}`),...(await readdir('netlify/functions/email-assets')).filter(f=>/\.(png|jpg)$/.test(f)).map(f=>`netlify/functions/email-assets/${f}`)];
const buffers=[];
for(const path of assets) {
 const original=await readFile(path);
 // Optimize embedded email/PDF copies for the Free Worker size limit. The public assets retain their original encoding.
 const bytes=path.endsWith('.jpg') ? await sharp(original).rotate().resize({width:1200,height:1200,fit:'inside',withoutEnlargement:true}).jpeg({quality:75,mozjpeg:true}).toBuffer() : original;
 buffers.push(`  ${JSON.stringify(path)}: Buffer.from(${JSON.stringify(bytes.toString('base64'))},'base64'),`);
}
await writeFile('cloudflare/generated/server-assets.ts',`import { Buffer } from 'node:buffer';\nexport const bundledServerAssets = {\n${buffers.join('\n')}\n};\n`);
async function videoSizes(directory, prefix='') {
 const sizes={};
 for(const file of await readdir(directory,{withFileTypes:true})) {
   const relative=prefix+file.name; const path=directory+'/'+file.name;
   if(file.isDirectory())Object.assign(sizes,await videoSizes(path,relative+'/'));
   else if(/\.(mp4|webm|mov|m4v)$/i.test(file.name))sizes['/'+relative]=(await stat(path)).size;
 }
 return sizes;
}
await writeFile('cloudflare/generated/media-sizes.ts',`export const mediaSizes: Record<string,number> = ${JSON.stringify(await videoSizes('dist'))};\n`);
const toml=await readFile('netlify.toml','utf8');
const securityBlock=toml.slice(toml.indexOf('# Security & CSP Headers'),toml.indexOf('[[headers]]\n  for = "/admin'));
const headers=Object.fromEntries([...securityBlock.matchAll(/^    ([A-Za-z-]+) = "(.*)"$/gm)].map(m=>[m[1],m[2]]));
await writeFile('cloudflare/generated/security-headers.ts',`export const securityHeaders = ${JSON.stringify(headers,null,2)};\n`);
// Static-first delivery keeps images, JS, CSS, and page requests outside the
// Free Worker request allowance. Stage headers separately from Netlify's dist.
for (const environment of ['preview','production']) {
 const directory=`${output}/assets-${environment}`;
 await rm(directory,{recursive:true,force:true});
 await cp('dist',directory,{recursive:true});
 const common=Object.entries(headers).map(([name,value])=>`  ${name}: ${value}`).join('\n');
 const preview=environment==='preview'?'\n  X-Robots-Tag: noindex, nofollow':'';
 const rules=`/*\n${common}${preview}\n\n/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n\n/imgly-data/*\n  Cache-Control: public, max-age=31536000, immutable\n\n/email/*\n  ! Cross-Origin-Resource-Policy\n  Cross-Origin-Resource-Policy: cross-origin\n  Cache-Control: public, max-age=86400, stale-while-revalidate=604800\n\n/admin*\n  ! X-Robots-Tag\n  X-Robots-Tag: noindex, nofollow\n  Cache-Control: no-store\n`;
 if(rules.split('\n').some(line=>line.length>2000))throw new Error('Cloudflare static header line exceeds 2,000 characters.');
 await writeFile(`${directory}/_headers`,rules);
 await writeFile(`${directory}/.assetsignore`,'.vite/\n*.map\n_redirects\n');
 await rm(`${directory}/_redirects`,{force:true});
}
// Preserve native Node streams/crypto and inline PDFKit's font metrics. Its
// browser standalone bundle replaces Node crypto with browser implementations.
const plugins=[{
 name:'worker-platform-compatibility',
 setup(builder){
  builder.onResolve({filter:/^@netlify\/functions$/},()=>({path:'netlify-schedule-shim',namespace:'platform'}));
  builder.onLoad({filter:/.*/,namespace:'platform'},()=>({contents:'export const schedule = (_cron, handler) => handler;',loader:'js'}));
  // Let Workers resolve the SMTP hostname at the socket boundary. Nodemailer
  // otherwise resolves it to an IP first; the deployed edge may then lose the
  // TLS peer hostname. Preserve TLS verification and the original SNI name.
  // This adapter is confined to Cloudflare bundles; Netlify uses native Node.
  builder.onLoad({filter:/nodemailer\/dist\/esm\/smtp-connection\/index\.js$/},async args=>{
   const source=await readFile(args.path,'utf8');
   const marker='_resolveAndConnect(opts, callback) {';
   if(source.split(marker).length!==2)throw new Error('Review Nodemailer hostname adapter after a package change.');
   return {contents:source.replace(marker,`${marker}
     if (typeof opts.host === 'string' && !net.isIP(opts.host)) {
       callback({host: opts.host, servername: opts.servername || opts.host});
       return;
     }
   `),loader:'js',resolveDir:resolve(args.path,'..')};
  });
  // PNGJS reaches into Node's private Inflate internals, which differ in
  // workerd. Use the bounded public zlib API for synchronous PNG decoding.
  builder.onLoad({filter:/pngjs\/lib\/sync-inflate\.js$/},()=>({contents:`
   const pako = require('pako');
   module.exports = (bytes, options = {}) => {
     const maximum = Math.min(options.maxLength || 16 * 1024 * 1024, 16 * 1024 * 1024);
     const decoder = new pako.Inflate({ chunkSize: 16384 });
     const chunks = []; let size = 0;
     decoder.onData = chunk => {
       size += chunk.length;
       if (size > maximum) throw new Error('PNG exceeds decoded image limit.');
       chunks.push(Buffer.from(chunk));
     };
     decoder.push(bytes, true);
     if(decoder.err) throw new Error('Invalid PNG compressed data.');
     return Buffer.concat(chunks, size);
   };
  `,loader:'js'}));
  // Some legacy readable-stream versions invoke workerd's debuglog stub,
  // which prints stream contents. Disable that package's debug instrumentation.
  builder.onLoad({filter:/readable-stream\/.*\.js$/},async args=>({
   contents:(await readFile(args.path,'utf8')).replace(/(?:require\(['"]util['"]\)|util|debugUtil)\.debuglog\(['"]stream['"]\)/g,'(() => {})'),
   loader:'js',resolveDir:resolve(args.path,'..')
  }));
  builder.onLoad({filter:/pdfkit\/js\/pdfkit\.es\.js$/},async args=>{
   let source=await readFile(args.path,'utf8');
   const fontMatches=[...source.matchAll(/fs\.readFileSync\(__dirname \+ '\/data\/([^']+)', 'utf8'\)/g)];
   for(const match of fontMatches) source=source.replace(match[0],JSON.stringify(await readFile(resolve('node_modules/pdfkit/js/data',match[1]),'utf8')));
   if(!fontMatches.length) throw new Error('PDFKit font packaging changed; review the Worker build.');
   return {contents:source,loader:'js',resolveDir:resolve('node_modules/pdfkit/js')};
  });
 }
}];
export async function bundle(entry,outfile){
 return build({entryPoints:[entry],outfile,bundle:true,format:'esm',platform:'node',target:'es2022',minify:true,metafile:true,plugins,banner:{js:"import { createRequire as workerCreateRequire } from 'node:module'; const require = workerCreateRequire('/bundle/worker.mjs');"},mainFields:['module','main'],define:{__dirname:'"/bundle"'},logLevel:'warning'});
}
const result=await bundle('cloudflare/worker.ts',`${output}/worker.mjs`);
const bytes=await readFile(`${output}/worker.mjs`); const compressed=gzipSync(bytes).length;
if(compressed>3*1024*1024)throw new Error('Worker exceeds the approved Free plan compressed size limit.');
const manifest={generatedAt:new Date().toISOString(),httpEndpoints:entries,scheduledJobs:schedules,serverAssets:assets,workerBytes:bytes.length,workerGzipBytes:compressed};
await writeFile(`${output}/manifest.json`,JSON.stringify(manifest,null,2)+'\n');
await writeFile(`${output}/metafile.json`,JSON.stringify(result.metafile));
console.log(`Cloudflare package: ${entries.length} HTTP endpoints, ${schedules.length} scheduled jobs, ${assets.length} server assets; ${(compressed/1024/1024).toFixed(2)} MiB gzip. No credentials bundled.`);
