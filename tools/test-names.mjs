// Tests the names system: online names, wrong/right password, remembered after reload, old save
// conversion, save codes, and lock.
//   node tools/test-names.mjs index.html <password>
// Prints only whether home names appeared, never the names themselves.
import { spawn } from 'node:child_process';
import { mkdtemp, readFile } from 'node:fs/promises';
import os from 'node:os'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [pageArg, password] = process.argv.slice(2);
const url = /^https?:/.test(pageArg) ? pageArg : pathToFileURL(path.resolve(pageArg)).href;
const profile = await mkdtemp(path.join(os.tmpdir(), 'lwn-'));
const proc = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=1280,720', 'about:blank'], { stdio: 'ignore' });
let port; for (let i = 0; i < 75 && !port; i++) { await sleep(200); try { port = (await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; } catch {} }
const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page');
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pend = new Map(); const errs = [];
ws.addEventListener('message', (m) => { const x = JSON.parse(m.data); if (x.id) pend.get(x.id)?.(x.result); if (x.method === 'Runtime.exceptionThrown') errs.push(x.params.exceptionDetails.exception?.description); });
const send = (method, params = {}) => new Promise((r) => { id++; pend.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result?.value;
await send('Runtime.enable'); await send('Page.enable');
const go = async () => { await send('Page.navigate', { url }); await sleep(1500); for (let i = 0; i < 40; i++) { if (await ev(`!!(window.LW && LW.save && LW.pad && document.readyState === 'complete')`)) break; await sleep(500); } await sleep(1000); };
const out = [];
const check = (label, ok) => out.push((ok ? 'PASS ' : 'FAIL ') + label);
const online = `LW.N.King === 'Captain Goldbones' && LW.fruits.defs.stretch.name === 'Stretchy Fruit'`;

await go();
// an old (v2) save with old internal keys, as made before the names change
await ev(`localStorage.clear(); localStorage.setItem('lelandworld.save.v2', JSON.stringify({ v: 2, player: { hp: 100, scrap: 5, parts: 0, kills: 9, fruit: 'go' + 'mu', medkits: 1 }, prog: { level: 4, xp: 0, points: 0, skills: { ['ha' + 'ki']: 1 } }, weapons: {}, quests: { done: ['fuel'] }, fruits: { owned: ['go' + 'mu'], mastery: { ['go' + 'mu']: 30 } } }))`);
await go();
check('online names by default', await ev(online));
check('static page text uses online names', await ev(`document.querySelector('#fruitp .label').textContent === 'Power Fruit'`));
check('old save asks for unlock', await ev(`LW.save.needsUnlock && /Unlock/.test(document.getElementById('saveinfo').textContent)`));
await ev(`document.getElementById('unlock-link').click()`);
check('unlock form shows', await ev(`document.getElementById('unlock-form').style.display === 'inline'`));
check('wrong password refused', !(await ev(`LW.unlockNames('nope-wrong')`)));
await ev(`document.getElementById('unlock-pw').value = 'nope'; document.getElementById('unlock-go').click()`); await sleep(1500);
check('wrong password message', await ev(`document.getElementById('unlock-msg').textContent === 'Wrong password'`));
check('still online names', await ev(online));
await ev(`document.getElementById('unlock-pw').value = ${JSON.stringify(password)}; document.getElementById('unlock-go').click()`);
for (let i = 0; i < 40; i++) { await sleep(500); if (await ev(`window.LW && LW.namesUnlocked && !!LW.save`)) break; } await sleep(1500);
check('home names after unlock + reload', await ev(`LW.namesUnlocked && LW.N.King !== 'Captain Goldbones' && LW.fruits.defs.stretch.name !== 'Stretchy Fruit' && LW.fruits.defs.stretch.moves[0].name !== 'Stretch Punch'`));
check('static page text uses home names', await ev(`document.querySelector('#fruitp .label').textContent !== 'Power Fruit'`));
check('old save offered for continue', await ev(`document.getElementById('btn-continue').style.display === 'block'`));
await ev(`document.getElementById('btn-continue').click()`); await sleep(800);
check('old save converted', await ev(`LW.player.fruit === 'stretch' && LW.fruits.owned.includes('stretch') && (LW.fruits.mastery.stretch === 30) && LW.prog.skills.focus === 1 && LW.prog.level === 4`));
const code = await ev(`LW.save.exportCode()`);
check('save code made', /^LW3:/.test(code || ''));
await go();
check('names remembered after reload', await ev(`LW.namesUnlocked`));
await ev(`localStorage.removeItem('lelandworld.save.v3'); localStorage.removeItem('lelandworld.save.v2')`);
check('bad save code refused', !(await ev(`LW.save.importCode('LW3:garbage')`)));
check('save code loads', await ev(`LW.save.importCode(${JSON.stringify(code)}) && LW.save.has()`));
await ev(`LW.lockNames()`); await go();
check('lock goes back to online names', await ev(online + ' && !LW.namesUnlocked'));
check('v3 save works while locked', await ev(`LW.save.has() && !LW.save.needsUnlock`));
console.log(out.join('\n')); console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'NO ERRORS');
ws.close(); proc.kill(); process.exit(0);
