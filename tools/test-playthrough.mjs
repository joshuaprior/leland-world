// Full playthrough test: all 24 story quests, menus, save/load, timing, screenshots.
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import os from 'node:os'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const page = path.resolve(process.argv[2]); const outDir = process.argv[3]; const only = process.argv[4] || 'all';
import { mkdirSync } from 'node:fs'; mkdirSync(outDir, { recursive: true });
const profile = await mkdtemp(path.join(os.tmpdir(), 'lwf-'));
const proc = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=1280,720', 'about:blank'], { stdio: 'ignore' });
let port; for (let i = 0; i < 75 && !port; i++) { await sleep(200); try { port = (await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; } catch {} }
const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page');
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pend = new Map(); const errs = [];
ws.addEventListener('message', (m) => { const x = JSON.parse(m.data); if (x.id) pend.get(x.id)?.(x.result ?? {}); if (x.method === 'Runtime.exceptionThrown') { const d = x.params.exceptionDetails; errs.push((d.exception?.description ?? d.text).split('\n').slice(0, 3).join(' | ')); } if (x.method === 'Log.entryAdded' && x.params.entry.level === 'error') errs.push(x.params.entry.text); });
const send = (method, params = {}) => new Promise((r) => { id++; pend.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) errs.push('eval: ' + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text).split('\n').slice(0, 4).join(' | ')); return r.result?.value; };
const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png' }); await writeFile(path.join(outDir, name), Buffer.from(r.data, 'base64')); };
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
await send('Page.navigate', { url: pathToFileURL(page).href }); await sleep(6000);
console.log('loaded:', await ev(`typeof LW.quests + ' boxes=' + LW.world.boxes.length + ' floors=' + LW.world.floors.length + ' meshes=' + LW.scene.children.length`));
await ev(`localStorage.clear(); 1`);
await ev(`
  window.step = (n, dt = 1/30) => { for (let i = 0; i < n; i++) { const t = performance.now()/1000; if (window.GOD) { LW.player.hp = LW.player.maxHp; LW.player.dead = false; }
    LW.player.update(dt); LW.weapons.update(dt); LW.fruits.update(dt); LW.zombies.update(dt, t); LW.fx.update(dt); LW.quests.update(dt, t); LW.world.update(dt, t); LW.base.update(dt); LW.daynight.update(dt); LW.hud.update(dt); } };
  window.go = (x, z, y = 0) => { LW.player.pos.set(x, y + 0.05, z); LW.player.vel.set(0,0,0); step(4); };
  window.GOD = true; LW.save.enabled = true; document.getElementById('start').style.display = 'none'; 1`);

const playAll = only === "shots" ? "(skipped)" : await ev(`(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const Q = LW.quests, Z = LW.zombies, o = [];
  let guard = 0;
  while (Q.next() && guard++ < 40) {
    if (!Q.active) { const n = Q.next(); if (n.board) { go(LW.world.spots.board.x, LW.world.spots.board.z); Q.board(); } else Q.start(n.id); step(2); }
    const q = Q.current(); if (!q) { o.push('NO QUEST STARTED for ' + Q.next().id); break; }
    let g2 = 0;
    while (Q.active === q.id && g2++ < 30) {
      const s = Q.curStep(), before = Q.step;
      if (s.type === 'collect') { for (const it of Q.items.slice()) { go(it.mesh.position.x, it.mesh.position.z, it.mesh.position.y - 0.5); } }
      else if (s.type === 'goto') { go(s.at[0], s.at[1], s.minY || 0); step(3); if (s.minY && Q.step === before && Q.active === q.id) o.push('  !! could not stand at ' + s.at + ' y' + s.minY + ' -> y=' + LW.player.pos.y.toFixed(2)); }
      else if (s.type === 'activate') { for (const p of Q.points.slice()) { go(p.pos.x, p.pos.z, p.pos.y); if (Q.active === q.id && Q.curStep() === s) p.act(); } if (s.after && s.after.sail) await sleep(3600); }
      else if (s.type === 'talk') { go(s.at[0], s.at[1]); Q.npc.it.act(); }
      else if (s.type === 'kill') {
        let k = 0;
        while (Q.active === q.id && Q.curStep() === s && k++ < 60) {
          const zs = Z.list.filter((z) => z.alive && (!s.kinds || s.kinds.includes(z.kind)));
          if (!zs.length) { Z.spawn(LW.player.pos.x + 5, LW.player.pos.z, { kind: s.kinds ? s.kinds[0] : 'walker' }); continue; }
          Z.damage(zs[0], 99999, null, { head: true });
        }
      }
      else if (s.type === 'boss') { go(s.at[0] - 6, s.at[1], s.at[2] || 0); step(5); for (let k = 0; k < 20 && Z.boss; k++) { Z.damage(Z.boss, 99999, null, { src: 'fruit' }); step(1); } }
      else if (s.type === 'fruit') { LW.fruits.eat('spark'); }
      else if (s.type === 'return') { go(LW.world.spots.board.x, LW.world.spots.board.z); Q.board(); }
      step(2);
      if (Q.active === q.id && Q.step === before) { o.push('  !! STUCK on ' + q.id + ' step ' + Q.step + ' (' + s.type + ')'); break; }
    }
    // grab any boss fruit drops
    for (const p of LW.fx.pickups.filter((p) => p.type === 'fruit')) go(p.mesh.position.x, p.mesh.position.z);
    o.push('done ' + q.id + ' (' + q.area + ') lvl ' + LW.prog.level + (LW.travel.onIsland ? ' [island]' : ''));
    if (Q.active === q.id) break;
  }
  o.push('ALL DONE: ' + Q.done.length + '/' + LW.questData.length + ' ended=' + Q.ended + ' fruits=' + LW.fruits.owned.join(',') + ' rescued=' + LW.base.rescued.join(','));
  o.push('weapons owned: ' + LW.weapons.order.filter((k) => LW.weapons.guns[k].owned).join(','));
  return o.join('\\n');
})()`);
console.log(playAll);
await sleep(3500);
console.log('ending shown:', await ev(`document.getElementById('ending').style.display`));
await ev(`LW.travel.closeEnding(); 1`);

// menus & systems
if (only === "shots") await ev("LW.cheat(); LW.player.fruit = 'blaze'; 1"); else console.log(await ev(`(() => {
  const o = [];
  LW.player.scrap = 300; LW.player.parts = 30;
  LW.base.benchMenu(); const n1 = LW.menu.cfg.items.length; LW.menu.sel = LW.menu.cfg.items.findIndex(i => i.label && i.label.startsWith('Auto-Turrets')); LW.menu.choose(); LW.menu.close();
  for (const id of ['garden','bunks','radio','rack']) LW.base.build(id);
  LW.base.rustyMenu(); LW.menu.sel = 1; LW.menu.choose(); LW.menu.close();
  LW.prog.openSkills(); LW.menu.sel = 1; LW.menu.choose(); LW.menu.close();
  LW.base.pennyMenu(); LW.menu.sel = 0; LW.menu.choose(); LW.menu.close();
  LW.base.chefMenu(); LW.menu.sel = 1; LW.menu.choose();
  LW.fruits.openCabinet(); LW.menu.close();
  LW.bounties.openBoard(); LW.menu.sel = 0; LW.menu.choose();
  o.push('bench items ' + n1 + ', built ' + Object.keys(LW.base.built).join(',') + ', turrets ' + LW.base.turrets.length + ', pistol stars ' + LW.weapons.guns.pistol.stars + ', skills ' + JSON.stringify(LW.prog.skills) + ', buff power ' + LW.base.buff('power') + ', bounty ' + LW.bounties.text());
  // crates
  const c = LW.base.crates[0]; go(c.x, c.z, c.y); LW.base.openCrate(c); o.push('crate opened ' + c.opened);
  // all weapons fire
  LW.cheat(); go(-20, -20);
  for (const k of LW.weapons.order) { LW.weapons.select(k); step(10); LW.weapons.mouseDown(); step(25); LW.weapons.mouseUp(); step(20); }
  for (const g of ['frag','fire','ice']) { LW.weapons.gType = g; LW.weapons.gCd = 0; LW.weapons.throwGrenade(); step(80); }
  // every fruit, every move
  for (const f of Object.keys(LW.fruits.defs)) { LW.player.fruit = f; for (let m = 0; m < 3; m++) { LW.fruits.cd = [0,0,0]; for (let i = 0; i < 4; i++) LW.zombies.spawn(-20 + i*2, -30); LW.fruits.use(m); step(90); } }
  o.push('weapons + fruits ok; zombies alive ' + LW.zombies.list.filter(z => z.alive).length);
  // night
  LW.daynight.t = 0.8; step(5); o.push('night ' + LW.daynight.isNight() + ' flash ' + LW.daynight.flash.intensity + ' fog ' + LW.scene.fog.far.toFixed(0));
  LW.base.sleep(); o.push('after sleep night=' + LW.daynight.isNight() + ' day ' + LW.daynight.day);
  LW.map.toggleBig(true); LW.map.drawBig(); LW.map.toggleBig(false);
  // perf: 60 frames of game logic in each area
  for (const [name, x, z] of [['hometown', -20, -20], ['woods', 0, -120], ['city', 165, -130], ['fort', 200, -20]]) {
    LW.zombies.clearAll(); go(x, z); step(60);
    const t0 = performance.now(); step(60); o.push('logic ' + name + ': ' + ((performance.now() - t0) / 60).toFixed(2) + ' ms/frame, zombies ' + LW.zombies.list.length);
  }
  LW.save.save(true); o.push('save: ' + LW.save.describe());
  return o.join('\\n');
})()`));

await ev("LW.travel.go('main'); LW.zombies.clearAll(); 1");
const view = async (name, x, y, z, yaw, pitch = 0, night = false) => {
  await ev(`LW.daynight.t = ${night ? 0.8 : 0.3}; LW.daynight.apply(); LW.player.pos.set(${x}, ${y}, ${z}); LW.player.vel.set(0,0,0); LW.player.yaw = ${yaw}; LW.player.pitch = ${pitch}; LW.hud.msgT = 0.01; LW.weapons.select('rifle'); step(6); LW.daynight.apply(); 1`);
  await sleep(400); await shot(name);
};
await view('f1-woods.png', 2, 0, -100, 0);
await view('f2-tower-top.png', 30, 12, -92, Math.PI * 0.6, -0.2);
await view('f3-city.png', 125, 0, -128, -Math.PI / 2 + 0.3);
await view('f4-skyscraper-roof.png', 184, 20, -112, Math.PI * 0.8, -0.25);
await view('f5-fort.png', 200, 0, -50, Math.PI);
await view('f6-lamb.png', 251, 0.2, 38, Math.PI * 0.95, 0.05);
await ev(`LW.travel.go('island'); step(3); 1`);
await view('f7-island.png', 480, 0, 200, Math.PI);
await view('f8-goldbones-ship.png', 480, 0, 240, Math.PI, 0.1);
await ev(`LW.travel.go('main'); 1`);
await view('f9-night.png', -60, 0, -30, -Math.PI / 2, 0, true);
await ev(`LW.map.toggleBig(true); LW.map.drawBig(); 1`); await sleep(300); await shot('f10-bigmap.png'); await ev(`LW.map.toggleBig(false); 1`);
await ev(`LW.prog.openSkills(); 1`); await sleep(300); await shot('f11-skills.png'); await ev(`LW.menu.close(); 1`);
// bosses lineup
await ev(`LW.zombies.clearAll(); LW.daynight.t = 0.3; for (const [k, dx] of [['bear', -8], ['tank', -2], ['general', 4], ['goldbones', 9], ['brute', 13], ['spitter', -12], ['boomer', -14], ['soldier', 15], ['runner', 17]]) { const z = LW.zombies.spawn(-20 + dx, -40, { kind: k }); z.frozen = 99; } LW.player.pos.set(-20, 0, -24); LW.player.yaw = 0; LW.player.pitch = 0.05; step(3); 1`);
await sleep(300); await shot('f12-lineup.png');
// reload: continue from save
await send('Page.reload'); await sleep(6000);
console.log('reload: has save ' + await ev(`LW.save.has()`) + ' | ' + await ev(`document.getElementById('saveinfo').textContent`));
console.log('load: ' + await ev(`LW.save.load() + ' lvl ' + LW.prog.level + ' done ' + LW.quests.done.length + ' rescued ' + LW.base.rescued.length + ' built ' + Object.keys(LW.base.built).length + ' gates ' + Object.entries(LW.world.gates).filter(([k,g]) => g.open).map(([k]) => k).join(',')`));
console.log(errs.length ? 'ERRORS (' + errs.length + '):\n' + [...new Set(errs)].slice(0, 15).join('\n') : 'NO ERRORS');
ws.close(); proc.kill(); await sleep(300); await rm(profile, { recursive: true, force: true }).catch(() => {}); process.exit(0);
