// Check the actual files served to browsers, including lazy chunks and source maps.
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.argv[2]
  ? pathToFileURL(resolve(process.argv[2]) + '/')
  : new URL('../dist/', import.meta.url);
const privateMarkers = [
  'dimension_weights', 'handover_criteria', 'conditional_criteria', 'camera_criteria', 'sort_key',
  'triageKeys', 'detailChoices', 'cxDetail',
  'CUR-WORK', 'SWAT-WORK',
  'role_studio_dimension_scores', 'role_studio_question_bank_versions',
];
let checked = 0;
for (const entry of await readdir(root, { recursive: true })) {
  if (!/\.(?:[cm]?js|map|json|html)$/i.test(entry)) continue;
  const source = await readFile(new URL(entry, root), 'utf8');
  const marker = privateMarkers.find(value => source.includes(value));
  if (marker) throw new Error(`Private Role Studio bank content in ${join('dist', entry)} (${marker}).`);
  checked++;
}
if (!checked) throw new Error('Build the browser assets before checking Role Studio.');
console.log(`Role Studio private-bank check passed on ${checked} browser files.`);
