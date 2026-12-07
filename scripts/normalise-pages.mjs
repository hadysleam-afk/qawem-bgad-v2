// Chromium fails to paint some of these SVG pages inside an <img> when the root
// viewBox has a negative origin (pages 1 and 2: viewBox="-53.3 -198.5 345 550").
// Rewrite every page so the viewBox starts at 0 0 and the content is translated to match,
// and give the root element explicit width/height. Idempotent: pages already at 0 0 are skipped.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'assets/img');
const W = 345;
const H = 550;

let changed = 0;
const files = (await readdir(DIR)).filter((f) => f.endsWith('.svg')).sort();
for (const file of files) {
  const path = join(DIR, file);
  let svg = await readFile(path, 'utf8');
  const head = svg.match(/<svg\b[^>]*>/);
  if (!head) { console.warn('no root svg', file); continue; }
  const rootTag = head[0];
  const vb = rootTag.match(/viewBox="([^"]+)"/);
  if (!vb) { console.warn('no viewBox', file); continue; }
  const [minX, minY, width, height] = vb[1].trim().split(/[\s,]+/).map(Number);
  const alreadyOk = minX === 0 && minY === 0 && Math.abs(width - W) < 0.5 && Math.abs(height - H) < 0.5;
  if (alreadyOk && /width="/.test(rootTag) && /height="/.test(rootTag)) continue;

  let newRoot = rootTag
    .replace(/viewBox="[^"]+"/, `viewBox="0 0 ${W} ${H}"`)
    .replace(/\swidth="[^"]*"/g, '')
    .replace(/\sheight="[^"]*"/g, '')
    .replace('<svg', `<svg width="${W}" height="${H}"`);
  const needsShift = minX !== 0 || minY !== 0;
  let body = svg.slice(head.index + rootTag.length, svg.lastIndexOf('</svg>'));
  if (needsShift) {
    // Only wrap when the shift is needed; the outer <g> is transparent to renderers.
    body = `<g transform="translate(${-minX} ${-minY})">${body}</g>`;
  }
  svg = svg.slice(0, head.index) + newRoot + body + '</svg>';
  await writeFile(path, svg);
  changed += 1;
}
console.log(`normalised ${changed} of ${files.length} pages`);
