import { mkdirSync,writeFileSync } from 'node:fs';
import { prepareEmailPresentation } from '../netlify/shared/email-presentation';
import { emailPreviewSamples } from './email-preview-samples';

const folder = 'tmp/email-previews';
mkdirSync(folder,{recursive:true});
for (const [name,html] of Object.entries(emailPreviewSamples)) {
  const prepared=prepareEmailPresentation(html,'TEDxAmman preview');
  writeFileSync(`${folder}/${name}.html`,prepared.html);
  writeFileSync(`${folder}/${name}.txt`,prepared.text);
}
writeFileSync(`${folder}/index.html`,`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TEDxAmman email previews</title><body style="background:#f2f2f2;color:#111;font:16px Arial;padding:24px"><h1>TEDxAmman email previews</h1><p>23 local samples with synthetic information only. No messages have been sent.</p>${Object.keys(emailPreviewSamples).map(name=>`<p><a href="${name}.html">${name}</a> · <a href="${name}.txt">plain text</a></p>`).join('')}</body></html>`);
console.log(`Prepared ${Object.keys(emailPreviewSamples).length} local email previews in ${folder}`);
