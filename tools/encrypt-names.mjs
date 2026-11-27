// Encrypts the home names (names.home.json, which is gitignored and stays on this computer)
// into src/names.home.enc.js, which is safe to publish.
//   node tools/encrypt-names.mjs            asks for the password (hidden)
//   node tools/encrypt-names.mjs <password>
// Changing the password: run it again with a new one; everyone unlocks again with the new one.
import { readFileSync, writeFileSync } from 'node:fs';
import { webcrypto as crypto } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = JSON.parse(readFileSync(path.join(root, 'names.home.json'), 'utf8'));
delete src.guardTerms; delete src.guardWords; // only used by tools/check-names.mjs

async function askHidden(q) {
  process.stdout.write(q);
  const stdin = process.stdin;
  if (!stdin.isTTY) { let s = ''; for await (const c of stdin) s += c; return s.trim(); }
  stdin.setRawMode(true); stdin.resume(); stdin.setEncoding('utf8');
  return new Promise((res) => {
    let s = '';
    stdin.on('data', (ch) => {
      if (ch === '\r' || ch === '\n') { stdin.setRawMode(false); stdin.pause(); process.stdout.write('\n'); res(s); }
      else if (ch === '\u0003') process.exit(1);
      else if (ch === '\u0008' || ch === '\u007f') s = s.slice(0, -1);
      else s += ch;
    });
  });
}

let pw = process.argv[2];
if (!pw) {
  pw = await askHidden('Password: ');
  const again = await askHidden('Again:    ');
  if (pw !== again) { console.error('The passwords did not match.'); process.exit(1); }
}
if (!pw) { console.error('No password given.'); process.exit(1); }

const iter = 250000;
const salt = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(src))));
const b64 = (u) => Buffer.from(u).toString('base64');
writeFileSync(path.join(root, 'src/names.home.enc.js'),
  `// Encrypted home names. Made by tools/encrypt-names.mjs; unlocked on the start screen.\n` +
  `LW.HOME_NAMES_ENC = ${JSON.stringify({ iter, salt: b64(salt), iv: b64(iv), data: b64(data) })};\n`);
console.log('Wrote src/names.home.enc.js');
