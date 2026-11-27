// The names guard: fails if any file that would be published contains a home name.
// The list of names to look for comes from names.home.json (gitignored, on this computer only).
//   node tools/check-names.mjs           checks every file git would commit (tracked + new, not ignored)
//   node tools/check-names.mjs --staged  checks the staged versions (used by the pre-commit hook)
// It prints file:line and a masked hint, never the full name.
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'names.home.json');
if (!existsSync(src)) { console.log('check-names: names.home.json not found on this computer, so the check was skipped.'); process.exit(0); }
const N = JSON.parse(readFileSync(src, 'utf8'));

// every home-name string, plus the extra terms and whole words listed for the guard
const strings = new Set(N.guardTerms || []);
const walk = (v) => { if (typeof v === 'string') strings.add(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
for (const [k, v] of Object.entries(N)) if (!['guardTerms', 'guardWords', 'oldKeys'].includes(k)) walk(v);
// home strings that are also ordinary words used in the online version are not secret
const online = readFileSync(path.join(root, 'src/names.js'), 'utf8');
const terms = [...strings].filter((s) => s.length >= 4 && !online.toLowerCase().includes(s.toLowerCase()));
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const res = [
  // whole words only, so a short term never matches inside a longer word
  ...terms.map((s) => new RegExp('(?<![a-z])' + esc(s).replace(/\s+/g, '[\\s_-]+') + '(?![a-z])', 'i')),
  ...(N.guardWords || []).map((w) => new RegExp('\\b' + esc(w) + '\\b', 'i')),
];

const staged = process.argv.includes('--staged');
const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', maxBuffer: 64 << 20 });
const files = (staged ? git('diff', '--cached', '--name-only', '--diff-filter=ACMR') : git('ls-files', '--cached', '--others', '--exclude-standard'))
  .split('\n').map((s) => s.trim()).filter(Boolean);
const SKIP = new Set(['src/names.home.enc.js']); // generated ciphertext
const TEXT = /\.(js|mjs|cjs|json|html|htm|css|md|txt|yml|yaml|svg|sh)$|(^|\/)\.[a-z]+$|^[^.]+$/i;

const mask = (m) => m[0] + '•'.repeat(Math.max(1, m.length - 2)) + m.slice(-1);
let hits = 0;
for (const f of files) {
  if (SKIP.has(f) || !TEXT.test(f)) continue;
  let text;
  try { text = staged ? git('show', ':' + f) : readFileSync(path.join(root, f), 'utf8'); } catch { continue; }
  text.split('\n').forEach((line, i) => {
    for (const re of res) {
      const m = line.match(re);
      if (m) { hits++; console.log(`${f}:${i + 1}  found "${mask(m[0])}"`); break; }
    }
  });
}
if (hits) { console.log(`\ncheck-names: ${hits} home name(s) found. Nothing should be committed until they are removed.`); process.exit(1); }
console.log(`check-names: OK (${files.length} files checked, no home names)`);
