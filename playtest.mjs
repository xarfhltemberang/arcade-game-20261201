// Headless-Chrome playtest + screenshot driver for NEON HARVEST.
// Node 22 stdlib only (global WebSocket). Usage:
//   node playtest.mjs [port]
// Captures the 4 shots from shots.json into screenshots/ and runs one
// interactive session (start with Enter, fly + shoot for 4s) reporting
// console errors and the live game state.
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || '8080');
const CHROME = '/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome';
const shots = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));
mkdirSync(join(here, 'screenshots'), { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getWsUrl(port) {
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`);
      const j = await res.json();
      return j.webSocketDebuggerUrl;
    } catch { await sleep(500); }
  }
  throw new Error('devtools not reachable');
}

function connect(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    let id = 0;
    const pending = new Map();
    const events = [];
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id !== undefined && pending.has(d.id)) {
        const { resolve: res, reject: rej } = pending.get(d.id);
        pending.delete(d.id);
        d.error ? rej(new Error(JSON.stringify(d.error))) : res(d.result);
      } else if (d.method) {
        events.push(d);
      }
    };
    ws.onerror = reject;
    ws.onopen = () => resolve({
      send: (method, params = {}) => new Promise((res, rej) => {
        const mid = ++id;
        pending.set(mid, { resolve: res, reject: rej });
        ws.send(JSON.stringify({ id: mid, method, params }));
      }),
      events,
      close: () => ws.close(),
    });
  });
}

async function main() {
  // Start the dev server.
  const server = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: here, stdio: 'ignore' });
  await sleep(1200);

  const chrome = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--remote-debugging-port=9224',
    '--window-size=1280,854',
    '--user-data-dir=/tmp/neon-harvest-chrome',
    'about:blank',
  ], { stdio: 'ignore' });

  try {
    await getWsUrl(9224);
    const listRes = await fetch('http://127.0.0.1:9224/json/list');
    const targets = await listRes.json();
    const page = targets.find((t) => t.type === 'page');
    if (!page) throw new Error('no page target found');
    const target = await connect(page.webSocketDebuggerUrl);
    await target.send('Runtime.enable');
    await target.send('Log.enable');
    await target.send('Page.enable');
    await target.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 854, deviceScaleFactor: 1, mobile: false });

    // 1) Interactive session: start, fly, shoot, watch the state.
    await target.send('Page.navigate', { url: `http://localhost:${PORT}/` });
    await sleep(1500);
    const key = async (type, code, keyName) => {
      await target.send('Input.dispatchKeyEvent', { type, code, key: keyName, windowsVirtualKeyCode: code === 'Enter' ? 13 : 0 });
    };
    await key('keyDown', 'Enter', 'Enter');
    await key('keyUp', 'Enter', 'Enter');
    await sleep(300);
    await target.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 700, y: 300 });
    await target.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 700, y: 300, button: 'left', clickCount: 1 });
    await key('keyDown', 'KeyD', 'd');
    await key('keyDown', 'KeyW', 'w');
    await sleep(700);
    const midFire = await target.send('Runtime.evaluate', {
      expression: `(()=>{const w=window.__neonHarvest; return w ? JSON.stringify({bullets:w.bullets.length,state:w.state}) : 'NO HOOK';})()`,
      returnByValue: true,
    });
    console.log('MID-FIRE (bullets while holding click):', midFire.result.value);
    await sleep(1300);
    await key('keyUp', 'KeyD', 'd');
    await key('keyUp', 'KeyW', 'w');
    await target.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 700, y: 300, button: 'left', clickCount: 1 });
    await sleep(2000);
    const state1 = await target.send('Runtime.evaluate', {
      expression: `(()=>{const w=window.__neonHarvest; return w ? JSON.stringify({state:w.state,score:w.score,wave:w.wave,lives:w.lives,enemies:w.enemies.length,bullets:w.bullets.length,orbs:w.orbs.length}) : 'NO HOOK';})()`,
      returnByValue: true,
    });
    console.log('INTERACTIVE:', state1.result.value);
    const shot0 = await target.send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
    writeFileSync('/tmp/neon-harvest-interactive.jpg', Buffer.from(shot0.data, 'base64'));

    // 2) Deterministic shots.
    for (const s of shots) {
      await target.send('Page.navigate', { url: `http://localhost:${PORT}/${s.query}` });
      await sleep(2500);
      const shot = await target.send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
      writeFileSync(join(here, 'screenshots', s.name), Buffer.from(shot.data, 'base64'));
      const st = await target.send('Runtime.evaluate', {
        expression: `(()=>{const w=window.__neonHarvest; return w ? JSON.stringify({state:w.state,score:w.score,wave:w.wave}) : 'NO HOOK';})()`,
        returnByValue: true,
      });
      console.log('SHOT', s.name, '->', st.result.value);
    }

    // 3) Console errors / exceptions.
    const problems = target.events.filter((e) =>
      (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') ||
      e.method === 'Runtime.exceptionThrown' ||
      (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error'));
    console.log('CONSOLE ERRORS:', problems.length);
    for (const p of problems.slice(0, 5)) console.log(JSON.stringify(p).slice(0, 400));
    target.close();
  } finally {
    chrome.kill();
    server.kill();
  }
}

main().catch((e) => { console.error('PLAYTEST FAILED:', e.message); process.exit(1); });
