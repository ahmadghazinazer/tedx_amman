import path from 'node:path';
import sharp from 'sharp';
import type { Plugin } from 'vite';

/** Opt-in website images. Keep originals intact for print and email attachments. */
export function optimizedImages(): Plugin {
  let production = false;
  return {
    name: 'tedx-optimized-images',
    enforce: 'pre',
    configResolved(config) { production = config.command === 'build'; },
    resolveId(source, importer) {
      if (!importer || !/\.(png|jpe?g)\?optimized$/i.test(source)) return;
      return '\0tedx-image:' + path.resolve(path.dirname(importer), source.slice(0, -10));
    },
    async load(id) {
      if (!id.startsWith('\0tedx-image:')) return;
      const filename = id.slice('\0tedx-image:'.length);
      if (!production) return `export default ${JSON.stringify('/@fs/' + filename)};`;
      const source = await sharp(filename)
        .rotate()
        .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82, effort: 4 })
        .toBuffer();
      const reference = this.emitFile({ type: 'asset', name: `${path.parse(filename).name}.webp`, source });
      return `export default import.meta.ROLLUP_FILE_URL_${reference};`;
    },
  };
}
