import { spawn } from 'node:child_process';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = await mkdtemp(path.join(os.tmpdir(), 'lwp-'));
const proc = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=1280,720', 'about:blank'], { stdio: 'ignore' });
let port; for (let i = 0; i < 75 && !port; i++) { await sleep(200); try { port = (await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; } catch {} }
const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page');
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pend = new Map(); const errs = [];
ws.addEventListener('message', (m) => { const x = JSON.parse(m.data); if (x.id) { pend.get(x.id)?.(x.result); } if (x.method === 'Runtime.exceptionThrown') errs.push(x.params.exceptionDetails.exception?.description); });
const send = (method, params = {}) => new Promise((r) => { id++; pend.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
await send('Runtime.enable'); await send('Page.navigate', { url: pathToFileURL(process.argv[2]).href }); await sleep(3500);
const r = await send('Page.captureScreenshot', { format: 'png' }); await writeFile(process.argv[3], Buffer.from(r.data, 'base64'));
console.log(errs.length ? errs.join('\n') : 'no errors'); ws.close(); proc.kill(); process.exit(0);
