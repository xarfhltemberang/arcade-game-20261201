// NEON HARVEST — bootstrap: input, loop, state machine, ?shot= scenes.
// ?shot=start|play|wave|end&seed=N renders a fixed, deterministic scene for
// screenshots: the world is simulated a fixed number of ticks, then frozen.
import { World } from './world.js';
import { render } from './render.js';
import { Sfx } from './audio.js';
import { W, H } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '1');

const world = new World(seed);
const sfx = new Sfx();
// Test hook for the headless playtest: lets the driver read state.
window.__neonHarvest = world;
try {
  world.best = Number(localStorage.getItem('neon-harvest-best') || '0') || 0;
} catch {
  world.best = 0;
}

const input = {
  up: false, down: false, left: false, right: false,
  firing: false, mouseDown: false, mouseX: null, mouseY: null,
};

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'firing',
};

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) / r.width) * W,
    y: ((e.clientY - r.top) / r.height) * H,
  };
}

window.addEventListener('keydown', (e) => {
  if (KEYMAP[e.code] !== undefined) {
    input[KEYMAP[e.code]] = true;
    e.preventDefault();
  }
  if (e.code === 'Enter' && world.state === 'title') world.startGame();
  if (e.code === 'KeyR' && world.state === 'gameover') world.startGame();
  if (e.code === 'KeyP' && (world.state === 'playing' || world.state === 'paused')) {
    world.state = world.state === 'playing' ? 'paused' : 'playing';
  }
  if (e.code === 'KeyM') sfx.toggleMute();
});

window.addEventListener('keyup', (e) => {
  if (KEYMAP[e.code] !== undefined) input[KEYMAP[e.code]] = false;
});

canvas.addEventListener('mousemove', (e) => {
  const p = canvasPos(e);
  input.mouseX = p.x;
  input.mouseY = p.y;
});
canvas.addEventListener('mousedown', (e) => {
  const p = canvasPos(e);
  input.mouseX = p.x;
  input.mouseY = p.y;
  input.mouseDown = true;
  sfx.ensure();
  if (world.state === 'title') world.startGame();
});
window.addEventListener('mouseup', () => { input.mouseDown = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function playEvents() {
  for (const ev of world.events) {
    if (ev === 'shoot') sfx.shoot();
    else if (ev === 'collect') sfx.collect(world.combo);
    else if (ev === 'explode') sfx.explode();
    else if (ev === 'hit') sfx.hit();
    else if (ev === 'waveclear') sfx.waveClear();
    else if (ev === 'gameover') sfx.gameOver();
  }
  world.events.length = 0;
}

// ---- deterministic screenshot scenes -------------------------------------
function setupShot() {
  if (!shot) return false;
  if (shot === 'start') {
    world.state = 'title';
    world.time = 1.2;
    return true;
  }
  if (shot === 'play' || shot === 'wave') {
    const targetWave = shot === 'wave' ? 5 : 2;
    world.startGame();
    // Fast-forward: simulate 6s of play with a bot that flies, aims and
    // shoots, so the frame shows real action, not a fresh spawn.
    const bot = { up: false, down: false, left: false, right: false, firing: true, mouseDown: false, mouseX: 700, mouseY: 200 };
    const dt = 1 / 60;
    for (let i = 0; i < 360; i++) {
      // Simple bot: drift toward the nearest orb, aim at the nearest enemy.
      const p = world.player;
      let best = null, bestD = Infinity;
      for (const o of world.orbs) {
        const d = (o.x - p.x) ** 2 + (o.y - p.y) ** 2;
        if (d < bestD) { bestD = d; best = o; }
      }
      bot.up = best ? best.y < p.y - 12 : false;
      bot.down = best ? best.y > p.y + 12 : false;
      bot.left = best ? best.x < p.x - 12 : false;
      bot.right = best ? best.x > p.x + 12 : false;
      let tgt = null, td = Infinity;
      for (const e of world.enemies) {
        const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
        if (d < td) { td = d; tgt = e; }
      }
      if (tgt) { bot.mouseX = tgt.x; bot.mouseY = tgt.y; }
      world.update(dt, bot);
      if (world.state === 'gameover') break;
    }
    // Force the exact wave/score the shot wants, whatever the bot achieved.
    if (shot === 'wave') {
      while (world.wave < 5 && world.state === 'playing') world.startWave(world.wave + 1);
      world.score = 8400;
      world.lives = 2;
    } else {
      world.score = 1250;
      world.lives = 3;
    }
    world.waveBanner = 0;
    return true;
  }
  if (shot === 'end') {
    world.startGame();
    world.state = 'gameover';
    world.score = 12450;
    world.best = 12450;
    world.wave = 4;
    world.lives = 0;
    world.time = 2.0;
    return true;
  }
  return false;
}

const frozen = setupShot();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!frozen) {
    world.update(dt, input);
    playEvents();
    if (world.state === 'gameover') {
      try {
        if (world.score > Number(localStorage.getItem('neon-harvest-best') || '0')) {
          localStorage.setItem('neon-harvest-best', String(world.score));
        }
      } catch { /* storage unavailable: ignore */ }
    }
  }
  render(ctx, world);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
