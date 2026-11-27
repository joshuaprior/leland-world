// Bumps the ?v=N tag on every local <script src> in index.html, so browsers load fresh files after a publish.
//   node tools/bump-version.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.html');
let html = readFileSync(file, 'utf8');
const cur = Math.max(0, ...[...html.matchAll(/\?v=(\d+)"/g)].map((m) => +m[1]));
const next = cur + 1;
html = html.replace(/<script src="(src\/[^"?]+\.js)(\?v=\d+)?"><\/script>/g, `<script src="$1?v=${next}"></script>`);
writeFileSync(file, html);
console.log(`index.html scripts now at ?v=${next}`);
