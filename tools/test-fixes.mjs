import { spawn } from 'node:child_process';
import { mkdtemp, readFile } from 'node:fs/promises';
import os from 'node:os'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = await mkdtemp(path.join(os.tmpdir(), 'lwg-'));
const proc = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=1280,720', 'about:blank'], { stdio: 'ignore' });
let port; for (let i = 0; i < 75 && !port; i++) { await sleep(200); try { port = (await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; } catch {} }
const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page');
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pend = new Map(); const errs = [];
ws.addEventListener('message', (m) => { const x = JSON.parse(m.data); if (x.id) pend.get(x.id)?.(x.result); if (x.method === 'Runtime.exceptionThrown') errs.push(x.params.exceptionDetails.exception?.description); });
const send = (method, params = {}) => new Promise((r) => { id++; pend.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result?.value;
await send('Runtime.enable'); await send('Page.enable'); await send('Page.bringToFront'); await send('Emulation.setFocusEmulationEnabled', { enabled: true });
// fake DualSense installed before the page scripts run
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.FAKE = { buttons: Array.from({length:18}, () => ({pressed:false, value:0})), axes:[0,0,0,0] };
  navigator.getGamepads = () => [{ id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', connected: true, mapping: 'standard', index: 0, buttons: FAKE.buttons, axes: FAKE.axes, vibrationActuator: { playEffect: () => { window.RUMBLES = (window.RUMBLES||0)+1; return Promise.resolve(); } } }];
  window.press = (i, v=true) => { FAKE.buttons[i] = {pressed:v, value:v?1:0}; };
` });
await send('Page.navigate', { url: pathToFileURL(process.argv[2]).href }); await sleep(1500);
for (let i = 0; i < 40; i++) { if (await ev(`!!(window.LW && LW.save && LW.pad && document.readyState === 'complete')`)) break; await sleep(500); } await sleep(1500);
const frames = (n) => new Promise((r) => setTimeout(r, n * 150));
// Checks the fixes from play-testing round 1: sub-menus, Esc, map pause, save code menu, icons, bounty HUD.
const toPlay = async () => { await ev(`LW.usingPad = true; press(0)`); await frames(2); await ev(`press(0,false)`); await frames(2); await ev(`document.getElementById('pause').style.display = 'none'; LW.usingPad = false`); };
const out = []; const check = (label, ok) => out.push((ok ? 'PASS ' : 'FAIL ') + label);
const key = (code) => ev(`document.dispatchEvent(new KeyboardEvent('keydown', { code: '${code}', key: '${code}', bubbles: true })); document.dispatchEvent(new KeyboardEvent('keyup', { code: '${code}', bubbles: true }))`);
await ev(`press(0)`); await frames(3); await ev(`press(0,false)`); await frames(3); // start with the controller
await ev(`LW.cheat(); LW.base.rescue('rusty', true)`); await frames(2);
// switch to "mouse player" and count pointer-lock requests
await ev(`LW.usingPad = false; window.LOCKS = 0; const c = document.querySelector('canvas'); c.requestPointerLock = () => { LOCKS++; return Promise.reject(new Error('headless')); }`);
await ev(`LW.base.benchMenu()`); await frames(2);
check('workbench open', await ev(`LW.menu.isOpen && LW.menu.cfg.title === 'Workbench'`));
await ev(`const i = LW.menu.cfg.items.findIndex(x => x.label === 'Weapon upgrades'); LW.menu.sel = i; LW.menu.choose()`); await frames(2);
check('weapon upgrades open as sub-menu', await ev(`LW.menu.isOpen && /Rusty/.test(LW.menu.cfg.title) && LW.menu.stack.length === 1`));
check('no mouse grab when opening sub-menu (cursor stays)', await ev(`LOCKS === 0`));
check('help says Esc goes back', await ev(`/go back/.test(document.querySelector('#menu .mhelp').textContent)`));
check('prices show icons', await ev(`document.querySelector('#menu').textContent.includes('🔩 25 scrap + ⚙️ 2 parts')`));
await key('Escape'); await frames(2);
check('Esc returns to workbench', await ev(`LW.menu.isOpen && LW.menu.cfg.title === 'Workbench' && LW.menu.stack.length === 0`));
check('wallet shows icons', await ev(`/🔩 Scrap/.test(document.querySelector('#menu .mwallet').textContent)`));
await key('Escape'); await frames(2);
check('Esc closes workbench', await ev(`!LW.menu.isOpen`));
// pause: Esc closes it
await toPlay();
await ev(`LW.usingPad = true; press(9)`); await frames(2); await ev(`press(9,false)`); await frames(2); await ev(`LW.usingPad = false`);
check('paused', await ev(`document.getElementById('pause').style.display === 'flex'`));
await key('Escape'); await frames(3);
check('Esc closes pause (asks for the mouse)', await ev(`LOCKS > 0`));
check('pause closed, click-to-play hint shown', await ev(`document.getElementById('pause').style.display === 'none' && document.getElementById('clickhint').style.display === 'flex'`));
await ev(`document.getElementById('btn-resume').click()`); await frames(2);
// save code menu has no lock option
await ev(`document.getElementById('btn-savecode').click()`); await frames(2);
check('save code menu has no Lock option', await ev(`LW.menu.isOpen && !LW.menu.cfg.items.some(i => /Lock/.test(i.label))`));
await key('Escape'); await frames(2);
// big map pauses control
await ev(`document.getElementById('pause').style.display = 'none'; LW.usingPad = true; press(9)`); await frames(2); await ev(`press(9,false)`); await frames(2);
await ev(`press(0)`); await frames(2); await ev(`press(0,false)`); await frames(2); // resume via pad
const pos0 = await ev(`LW.player.pos.x.toFixed(3) + ',' + LW.player.pos.z.toFixed(3)`);
await ev(`press(8)`); await frames(2); await ev(`press(8,false)`); await frames(2); // Share = map
check('big map open', await ev(`LW.map.bigOpen`));
const mag0 = await ev(`LW.weapons.guns[LW.weapons.cur].mag`);
await ev(`FAKE.axes[1] = -1`); await ev(`press(7)`); await frames(8); await ev(`press(7,false); FAKE.axes[1] = 0`); await frames(2);
check('no moving while map open', (await ev(`LW.player.pos.x.toFixed(3) + ',' + LW.player.pos.z.toFixed(3)`)) === pos0);
check('no firing while map open', (await ev(`LW.weapons.guns[LW.weapons.cur].mag`)) === mag0);
await ev(`press(1)`); await frames(2); await ev(`press(1,false)`); await frames(2);
check('○ closes the map', await ev(`!LW.map.bigOpen`));
await ev(`LW.map.toggleBig(true); LW.usingPad = false`); await key('KeyW'); await key('KeyM'); await frames(2);
check('M closes the map', await ev(`!LW.map.bigOpen`));
// bounty on the HUD
check('HUD hint when no bounty', await ev(`LW.bounties.active ? true : /quest board/.test(document.getElementById('qbtext').textContent)`));
await ev(`LW.bounties.active = { type: 'kill', kind: 'walker', need: 20, n: 5, reward: [30, 1, 300] }; LW.hud.update(0.016)`); await frames(3);
check('HUD shows bounty progress', await ev(`document.getElementById('qbtext').textContent.includes('(5/20)') && document.getElementById('qbfill').style.width === '25%' && !document.getElementById('qbounty').classList.contains('none')`));
// ----- round 2 -----
await ev(`LW.menu.isOpen && LW.menu.close(); LW.map.toggleBig(false)`); await frames(1); await toPlay();
// Esc on pause keeps the game frozen until the click
await ev(`LW.usingPad = true; press(9)`); await frames(2); await ev(`press(9,false)`); await frames(2); await ev(`LW.usingPad = false`);
check('r2 paused', await ev(`document.getElementById('pause').style.display === 'flex'`));
await key('Escape'); await frames(2);
await ev(`window.Z0 = LW.zombies.spawn(LW.player.pos.x + 8, LW.player.pos.z, { aggro: true }); window.ZP = Z0.pos.x + ',' + Z0.pos.z`); await frames(6);
check('r2 click hint shown after Esc', await ev(`document.getElementById('clickhint').style.display === 'flex'`));
check('r2 game frozen while waiting for the click', await ev(`(Z0.pos.x + ',' + Z0.pos.z) === ZP`));
await ev(`LOCKS = 0; document.getElementById('clickhint').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))`); await frames(1);
check('r2 click asks for the mouse', await ev(`LOCKS > 0`));
await toPlay();
check('r2 back in play after controller X', await ev(`document.getElementById('clickhint').style.display === 'none'`));
await ev(`Z0.alive && LW.zombies.kill(Z0)`);
// map opened from the pause menu: Esc goes back to pause
await ev(`LW.usingPad = true; press(9)`); await frames(2); await ev(`press(9,false)`); await frames(2); await ev(`LW.usingPad = false`);
await ev(`document.getElementById('btn-map').click()`); await frames(2);
check('r2 map open from pause', await ev(`LW.map.bigOpen && LW.map.fromPause`));
await ev(`document.dispatchEvent(new Event('pointerlockchange'))`); await frames(2); // what Esc does while the mouse is grabbed
check('r2 Esc: map closed, back to pause menu', await ev(`!LW.map.bigOpen && document.getElementById('pause').style.display === 'flex'`));
await key('Escape'); await frames(2); await toPlay();
// map opened with M: Esc goes back to the game (frozen until the click)
await ev(`LW.map.toggleBig(true)`); await frames(2);
await ev(`document.dispatchEvent(new Event('pointerlockchange'))`); await frames(2);
check('r2 Esc: map closed, no pause menu, click hint', await ev(`!LW.map.bigOpen && document.getElementById('pause').style.display === 'none' && document.getElementById('clickhint').style.display === 'flex'`));
await toPlay();
// turret kills give no XP; gun kills do
const xp = await ev(`(() => { const P = LW.prog, a = P.xp + P.level * 1e6; const z1 = LW.zombies.spawn(LW.player.pos.x + 20, LW.player.pos.z, {}); LW.zombies.damage(z1, 1e6, null, { src: 'turret' }); const b = P.xp + P.level * 1e6; const z2 = LW.zombies.spawn(LW.player.pos.x + 20, LW.player.pos.z, {}); LW.zombies.damage(z2, 1e6, null, { src: 'gun' }); const c = P.xp + P.level * 1e6; return [a, b, c]; })()`);
check('r2 turret kill gives no XP', xp[0] === xp[1]);
check('r2 gun kill still gives XP', xp[2] > xp[1]);
// long labels fit
check('r2 long label canvas grows', await ev(`(() => { const s = LW.world.label('A REALLY LONG SIGN NAME THAT USED TO GET CUT OFF', 0, 60, 0); const ok = s.material.map.image.width > 1200 && s.scale.x > 10; LW.scene.remove(s); return ok; })()`));
// HUD inventory: icons, no word labels
await ev(`LW.hud.update(0.016)`);
const inv = await ev(`document.getElementById('inv').textContent`);
check('r2 HUD inventory icons only: ' + inv, /🩹/.test(inv) && /🔩/.test(inv) && /⚙️/.test(inv) && /💣/.test(inv) && !/scrap|parts|med kits|grenades/.test(inv));
// ----- round 3 -----
const trustedClick = async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); };
await ev(`LW.menu.isOpen && LW.menu.close(); LW.map.toggleBig(false)`); await toPlay();
// Esc on pause -> click screen; a REAL click on it asks for the mouse and the click screen is what gets the click
await ev(`LW.usingPad = true; press(9)`); await frames(2); await ev(`press(9,false)`); await frames(2); await ev(`LW.usingPad = false`);
await key('Escape'); await frames(2);
check('r3 Esc on pause shows click screen', await ev(`document.getElementById('clickhint').style.display === 'flex' && document.getElementById('pause').style.display === 'none'`));
check('r3 click screen is on top and takes clicks', await ev(`document.elementFromPoint(innerWidth / 2, innerHeight / 2).closest('#clickhint') !== null`));
await ev(`LOCKS = 0`); await trustedClick(400, 300); await frames(2);
check('r3 real click asks for the mouse', await ev(`LOCKS > 0`));
await toPlay();
// turret kills: no quest or bounty progress
const tb = await ev(`(() => { LW.bounties.active = { type: 'kill', kind: 'walker', need: 20, n: 0, reward: [1, 1, 1] }; const z = LW.zombies.spawn(LW.player.pos.x + 20, LW.player.pos.z, { kind: 'walker' }); const qn = JSON.stringify(LW.quests.serialize()); LW.zombies.damage(z, 1e6, null, { src: 'turret' }); return [LW.bounties.active.n, qn === JSON.stringify(LW.quests.serialize())]; })()`);
check('r3 turret kill: no bounty progress', tb[0] === 0);
check('r3 turret kill: quests unchanged', tb[1] === true);
const gb = await ev(`(() => { const z = LW.zombies.spawn(LW.player.pos.x + 20, LW.player.pos.z, { kind: 'walker' }); LW.zombies.damage(z, 1e6, null, { src: 'gun' }); const n = LW.bounties.active.n; LW.bounties.active = null; return n; })()`);
check('r3 gun kill still counts for the bounty', gb === 1);
// spitters: no shots through a wall; shots in the open still happen
const spitTest = async (wall) => ev(`(async () => {
  LW.zombies.list.forEach(z => z.alive && LW.zombies.kill(z));
  LW.zombies.projectiles.forEach(p => LW.fx.removeObj(p.mesh)); LW.zombies.projectiles.length = 0; LW.zombies.puddles.length = 0;
  const P = LW.player; P.pos.set(-20, 0, 20); P.hp = P.maxHp;
  ${wall ? "LW.world.addCollider({ minX: -40, maxX: 0, minZ: 25, maxZ: 26, minY: -1, maxY: 8 });" : ''}
  const z = LW.zombies.spawn(-20, 34, { kind: 'spitter', aggro: true });
  let shots = 0, landedPastWall = 0;
  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 100));
    P.pos.set(-20, 0, 20); z.pos.z = Math.max(z.pos.z, 30); // hold both in place
    shots = Math.max(shots, LW.zombies.projectiles.length);
    for (const p of LW.zombies.projectiles) if (p.pos.z < 24.5) landedPastWall++;
  }
  LW.zombies.kill(z);
  ${wall ? "LW.world.removeCollider && 0;" : ''}
  return { shots, landedPastWall, hp: P.hp, max: P.maxHp };
})()`);
const open = await spitTest(false);
check('r3 spitter spits in the open: ' + JSON.stringify(open), open.shots > 0);
const walled = await spitTest(true);
check('r3 spitter acid never passes a wall: ' + JSON.stringify(walled), walled.landedPastWall === 0 && walled.hp === walled.max);
// HUD icons are separate, spaced items
await ev(`LW.hud.update(0.016)`);
check('r3 HUD icons are spaced items', await ev(`document.querySelectorAll('#inv .it').length >= 3 && parseFloat(getComputedStyle(document.querySelectorAll('#inv .it')[1]).marginLeft) >= 12`));
// Esc on an M-opened map: tries to grab the mouse straight back, else the click screen
await ev(`LW.map.toggleBig(true); LOCKS = 0`); await frames(2);
await ev(`document.dispatchEvent(new Event('pointerlockchange'))`); await frames(3);
check('r3 Esc on M-map tries to grab the mouse back', await ev(`!LW.map.bigOpen && LOCKS > 0 && document.getElementById('pause').style.display === 'none'`));
console.log(out.join('\n')); console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'NO ERRORS');
ws.close(); proc.kill(); process.exit(0);
