/**
 * Writes data/scale/gallery.json: 10,000 entries in 500 jams (not versioned). Used by the scale
 * build benchmark (bench/scale.ts) with GALLERY=data/scale/gallery.json.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { scaleGallery } from '../packages/data/src/scale.ts';

const g = scaleGallery();
mkdirSync('data/scale', { recursive: true });
writeFileSync('data/scale/gallery.json', JSON.stringify(g) + '\n');
console.log(
  `scale: ${String(g.jams.length)} jams, ${String(g.entries.length)} entries → data/scale/gallery.json`,
);
