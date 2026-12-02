// NEON HARVEST — world: entities, waves, collisions, scoring.
// Pure logic: no DOM, no canvas. The renderer draws whatever is here.
import { ARENA, PLAYER, ORB, ENEMIES, WAVES, SCORE } from './config.js';
import { mulberry32, randRange, clamp, dist2, angleTo } from './rng.js';

export class World {
  constructor(seed = 1) {
    this.rng = mulberry32(seed);
    this.reset();
  }

  reset() {
    this.state = 'title'; // title | playing | paused | gameover
    this.time = 0;
    this.score = 0;
    this.best = 0;
    this.lives = PLAYER.lives;
    this.wave = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.mult = 1;
    this.waveBanner = 0;
    this.shake = 0;
    this.flash = 0;
    this.orbTimer = 0;
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.player = this.freshPlayer();
    this.bullets = [];
    this.enemies = [];
    this.orbs = [];
    this.particles = [];
    this.texts = [];
    this.stars = [];
    for (let i = 0; i < 90; i++) {
      this.stars.push({
        x: this.rng() * 960,
        y: this.rng() * 640,
        r: randRange(this.rng, 0.6, 2.0),
        tw: randRange(this.rng, 0, Math.PI * 2),
      });
    }
    this.events = []; // 'shoot' | 'collect' | 'explode' | 'hit' | 'waveclear' | 'gameover'
  }

  freshPlayer() {
    return {
      x: 480, y: 360, vx: 0, vy: 0, angle: -Math.PI / 2,
      fireCd: 0, invuln: 0, alive: true, thrust: 0,
    };
  }

  startGame() {
    this.reset();
    this.state = 'playing';
    this.startWave(1);
  }

  waveMix(n) {
    if (n <= WAVES.length) return { ...WAVES[n - 1] };
    const base = { ...WAVES[WAVES.length - 1] };
    base.chaser += (n - WAVES.length) * 2;
    return base;
  }

  waveSpeed(n) {
    return 1 + Math.min(0.6, (n - 1) * 0.06);
  }

  startWave(n) {
    this.wave = n;
    this.waveBanner = 2.2;
    const mix = this.waveMix(n);
    const q = [];
    for (const [kind, count] of Object.entries(mix)) {
      for (let i = 0; i < count; i++) q.push(kind);
    }
    // Shuffle the queue so types arrive mixed.
    for (let i = q.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [q[i], q[j]] = [q[j], q[i]];
    }
    this.spawnQueue = q;
    this.spawnTimer = 0.4;
    // A few orbs at wave start so there is always something to chase.
    for (let i = 0; i < 3; i++) this.spawnOrb();
  }

  spawnOrb() {
    if (this.orbs.length >= ORB.maxOnField) return;
    this.orbs.push({
      x: randRange(this.rng, ARENA.x + 30, ARENA.x + ARENA.w - 30),
      y: randRange(this.rng, ARENA.y + 30, ARENA.y + ARENA.h - 30),
      r: ORB.radius,
      phase: randRange(this.rng, 0, Math.PI * 2),
    });
  }

  spawnEnemy(kind) {
    const spec = ENEMIES[kind];
    // Enter from a random arena edge, away from the player.
    const edge = Math.floor(this.rng() * 4);
    let x, y;
    if (edge === 0) { x = randRange(this.rng, ARENA.x, ARENA.x + ARENA.w); y = ARENA.y + 16; }
    else if (edge === 1) { x = randRange(this.rng, ARENA.x, ARENA.x + ARENA.w); y = ARENA.y + ARENA.h - 16; }
    else if (edge === 2) { x = ARENA.x + 16; y = randRange(this.rng, ARENA.y, ARENA.y + ARENA.h); }
    else { x = ARENA.x + ARENA.w - 16; y = randRange(this.rng, ARENA.y, ARENA.y + ARENA.h); }
    const speedMul = this.waveSpeed(this.wave);
    this.enemies.push({
      kind, x, y,
      vx: 0, vy: 0,
      r: spec.radius,
      hp: spec.hp,
      speed: spec.speed * speedMul,
      score: spec.score,
      color: spec.color,
      t: randRange(this.rng, 0, Math.PI * 2),
      dashState: 0, // 0 approach, 1 telegraph, 2 dash
      dashTimer: 0,
      dashX: 0, dashY: 0,
    });
  }

  burst(x, y, color, n, speed = 160) {
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2;
      const s = randRange(this.rng, speed * 0.3, speed);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: randRange(this.rng, 0.25, 0.6), maxLife: 0.6,
        r: randRange(this.rng, 1.5, 3.5), color,
      });
    }
  }

  floatText(x, y, text, color = '#ffffff') {
    this.texts.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
  }

  addScore(base, x, y) {
    const gained = base * this.mult;
    this.score += gained;
    if (x !== undefined) this.floatText(x, y, `+${gained}`, '#ffe66d');
    return gained;
  }

  fireBullet() {
    const p = this.player;
    const a = p.angle;
    this.bullets.push({
      x: p.x + Math.cos(a) * (PLAYER.radius + 6),
      y: p.y + Math.sin(a) * (PLAYER.radius + 6),
      vx: Math.cos(a) * PLAYER.bulletSpeed,
      vy: Math.sin(a) * PLAYER.bulletSpeed,
      r: PLAYER.bulletRadius,
      life: 1.1,
    });
    this.events.push('shoot');
  }

  killEnemy(e, idx) {
    this.enemies.splice(idx, 1);
    this.burst(e.x, e.y, e.color, e.kind === 'splitter' ? 22 : 14, 200);
    this.addScore(e.score, e.x, e.y);
    this.events.push('explode');
    if (e.kind === 'splitter') {
      for (let i = 0; i < 2; i++) {
        const spec = ENEMIES.mini;
        this.enemies.push({
          kind: 'mini', x: e.x + (i === 0 ? -14 : 14), y: e.y,
          vx: 0, vy: 0, r: spec.radius, hp: spec.hp,
          speed: spec.speed, score: spec.score, color: spec.color,
          t: this.rng() * Math.PI * 2, dashState: 0, dashTimer: 0, dashX: 0, dashY: 0,
        });
      }
    }
  }

  hurtPlayer() {
    const p = this.player;
    if (p.invuln > 0 || this.state !== 'playing') return;
    this.lives -= 1;
    this.combo = 0;
    this.mult = 1;
    this.shake = 14;
    this.flash = 0.5;
    this.burst(p.x, p.y, '#ff4d6d', 26, 260);
    this.events.push('hit');
    if (this.lives <= 0) {
      this.state = 'gameover';
      this.best = Math.max(this.best, this.score);
      this.events.push('gameover');
    } else {
      p.invuln = PLAYER.invulnTime;
      p.x = 480; p.y = 360; p.vx = 0; p.vy = 0;
    }
  }

  update(dt, input) {
    this.time += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 1.6);
    if (this.waveBanner > 0) this.waveBanner -= dt;

    // Particles and floating texts always animate.
    for (const pt of this.particles) {
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      pt.vx *= 0.96; pt.vy *= 0.96;
      pt.life -= dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    for (const t of this.texts) { t.y -= 34 * dt; t.life -= dt; }
    this.texts = this.texts.filter((t) => t.life > 0);
    for (const s of this.stars) s.tw += dt * 2;

    if (this.state !== 'playing') return;
    const p = this.player;

    // Combo decay.
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) { this.combo = 0; this.mult = 1; }
    }
    if (p.invuln > 0) p.invuln -= dt;
    if (p.fireCd > 0) p.fireCd -= dt;

    // Movement: WASD / arrows, velocity with damping.
    const ax = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const ay = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    if (ax !== 0 || ay !== 0) {
      const len = Math.hypot(ax, ay);
      p.vx += (ax / len) * PLAYER.accel * dt;
      p.vy += (ay / len) * PLAYER.accel * dt;
      p.thrust = 1;
    } else {
      p.thrust = 0;
    }
    const damp = Math.pow(PLAYER.damping, dt * 60);
    p.vx *= damp; p.vy *= damp;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > PLAYER.maxSpeed) { p.vx = (p.vx / sp) * PLAYER.maxSpeed; p.vy = (p.vy / sp) * PLAYER.maxSpeed; }
    p.x = clamp(p.x + p.vx * dt, ARENA.x + PLAYER.radius, ARENA.x + ARENA.w - PLAYER.radius);
    p.y = clamp(p.y + p.vy * dt, ARENA.y + PLAYER.radius, ARENA.y + ARENA.h - PLAYER.radius);

    // Aim: mouse position in canvas space.
    if (input.mouseX !== null && input.mouseY !== null) {
      p.angle = angleTo(p.x, p.y, input.mouseX, input.mouseY);
    }
    if ((input.firing || input.mouseDown) && p.fireCd <= 0) {
      this.fireBullet();
      p.fireCd = PLAYER.fireRate;
    }

    // Orb spawns.
    this.orbTimer -= dt;
    if (this.orbTimer <= 0) { this.spawnOrb(); this.orbTimer = ORB.spawnInterval; }

    // Enemy spawns from the wave queue.
    if (this.spawnQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnEnemy(this.spawnQueue.shift());
        this.spawnTimer = 0.55;
      }
    }

    // Bullets.
    for (const b of this.bullets) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    }
    this.bullets = this.bullets.filter(
      (b) => b.life > 0 && b.x > ARENA.x - 20 && b.x < ARENA.x + ARENA.w + 20 && b.y > ARENA.y - 20 && b.y < ARENA.y + ARENA.h + 20,
    );

    // Enemies.
    for (const e of this.enemies) {
      e.t += dt;
      const d = Math.hypot(p.x - e.x, p.y - e.y) || 1;
      const nx = (p.x - e.x) / d;
      const ny = (p.y - e.y) / d;
      if (e.kind === 'weaver') {
        const perpX = -ny, perpY = nx;
        const wob = Math.sin(e.t * 5) * 0.7;
        e.vx = (nx + perpX * wob) * e.speed;
        e.vy = (ny + perpY * wob) * e.speed;
      } else if (e.kind === 'dasher') {
        if (e.dashState === 0) {
          e.vx = nx * e.speed; e.vy = ny * e.speed;
          e.dashTimer += dt;
          if (e.dashTimer > 1.6 && d < 260) { e.dashState = 1; e.dashTimer = 0; }
        } else if (e.dashState === 1) {
          e.vx *= 0.8; e.vy *= 0.8;
          e.dashTimer += dt;
          if (e.dashTimer > 0.55) {
            e.dashState = 2; e.dashTimer = 0;
            e.dashX = nx; e.dashY = ny;
          }
        } else {
          e.vx = e.dashX * e.speed * 4.2;
          e.vy = e.dashY * e.speed * 4.2;
          e.dashTimer += dt;
          if (e.dashTimer > 0.5) { e.dashState = 0; e.dashTimer = 0; }
        }
      } else {
        e.vx = nx * e.speed; e.vy = ny * e.speed;
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.x = clamp(e.x, ARENA.x + e.r, ARENA.x + ARENA.w - e.r);
      e.y = clamp(e.y, ARENA.y + e.r, ARENA.y + ARENA.h - e.r);
    }

    // Bullets vs enemies.
    for (let bi = this.bullets.length - 1; bi >= 0; bi--) {
      const b = this.bullets[bi];
      let hit = false;
      for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
        const e = this.enemies[ei];
        if (dist2(b.x, b.y, e.x, e.y) < (b.r + e.r) * (b.r + e.r)) {
          this.bullets.splice(bi, 1);
          hit = true;
          e.hp -= 1;
          this.burst(b.x, b.y, e.color, 5, 120);
          if (e.hp <= 0) this.killEnemy(e, ei);
          break;
        }
      }
      if (hit) continue;
    }

    // Player vs orbs.
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      if (dist2(p.x, p.y, o.x, o.y) < (PLAYER.radius + o.r + 4) * (PLAYER.radius + o.r + 4)) {
        this.orbs.splice(i, 1);
        this.combo += 1;
        this.mult = Math.min(ORB.maxCombo, 1 + Math.floor(this.combo / 4));
        this.comboTimer = ORB.comboWindow;
        this.burst(o.x, o.y, '#ffd60a', 10, 140);
        this.addScore(ORB.baseScore, o.x, o.y);
        this.events.push('collect');
      }
    }

    // Player vs enemies.
    if (p.invuln <= 0) {
      for (const e of this.enemies) {
        if (dist2(p.x, p.y, e.x, e.y) < (PLAYER.radius + e.r - 2) * (PLAYER.radius + e.r - 2)) {
          this.hurtPlayer();
          break;
        }
      }
    }

    // Wave clear: queue empty and no enemies left.
    if (this.spawnQueue.length === 0 && this.enemies.length === 0 && this.state === 'playing') {
      const bonus = SCORE.waveClearBonus * this.wave;
      this.score += bonus;
      this.floatText(480, 300, `WAVE ${this.wave} CLEAR  +${bonus}`, '#3dffc8');
      this.events.push('waveclear');
      this.startWave(this.wave + 1);
    }
  }
}
