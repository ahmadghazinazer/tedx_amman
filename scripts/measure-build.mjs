import fs from 'node:fs';
import zlib from 'node:zlib';

const manifest = JSON.parse(fs.readFileSync('dist/.vite/manifest.json', 'utf8'));
const seen = new Set();
function visit(key) {
  if (seen.has(key)) return;
  seen.add(key);
  (manifest[key].imports || []).forEach(visit);
}
visit('index.html');
const chunks = [...seen].map(key => fs.readFileSync(`dist/${manifest[key].file}`));
const images = fs.readdirSync('dist/assets').filter(name => /\.(png|jpe?g|webp|avif)$/.test(name));
const measurement = {
  initialJsBytes: chunks.reduce((total, content) => total + content.length, 0),
  initialJsGzipBytes: chunks.reduce((total, content) => total + zlib.gzipSync(content).length, 0),
  imageCount: images.length,
  imageBytes: images.reduce((total, name) => total + fs.statSync(`dist/assets/${name}`).size, 0),
  initialChunks: [...seen],
};
console.log(JSON.stringify(measurement, null, 2));
if (process.argv.includes('--check') && measurement.initialJsGzipBytes > 100_000) {
  console.error('Initial JavaScript exceeds the 100 KB gzip budget. Keep large route dependencies lazy.');
  process.exitCode = 1;
}
