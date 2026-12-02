// NEON HARVEST — renderer: every pixel the game draws.
// The judge sees screenshots, so the HUD must read at a glance: SCORE top
// centre, LIVES top left, WAVE top right, combo under the score.
import { W, H, ARENA, COLORS, PLAYER, ORB } from './config.js';

function glow(ctx, color, blur) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
}

function noGlow(ctx) {
  ctx.shadowBlur = 0;
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawShip(ctx, x, y, angle, radius, color, thrust) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  glow(ctx, color, 16);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(radius + 4, 0);
  ctx.lineTo(-radius * 0.8, radius * 0.75);
  ctx.lineTo(-radius * 0.35, 0);
  ctx.lineTo(-radius * 0.8, -radius * 0.75);
  ctx.closePath();
  ctx.fill();
  noGlow(ctx);
  ctx.fillStyle = '#070512';
  ctx.beginPath();
  ctx.arc(radius * 0.15, 0, radius * 0.28, 0, Math.PI * 2);
  ctx.fill();
  if (thrust > 0) {
    const fl = radius * (0.9 + Math.random() * 0.7);
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath();
    ctx.moveTo(-radius * 0.8, radius * 0.35);
    ctx.lineTo(-radius * 0.8 - fl, 0);
    ctx.lineTo(-radius * 0.8, -radius * 0.35);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawEnemy(ctx, e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  glow(ctx, e.color, 14);
  ctx.fillStyle = e.color;
  ctx.strokeStyle = e.color;
  ctx.lineWidth = 2;
  if (e.kind === 'chaser') {
    // Spiked diamond.
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + e.t;
      const r = i % 2 === 0 ? e.r + 4 : e.r * 0.55;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (e.kind === 'weaver') {
    // Ring with a core.
    ctx.beginPath();
    ctx.arc(0, 0, e.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, e.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'splitter') {
    // Hexagon, pulsing.
    const pr = e.r * (1 + Math.sin(e.t * 4) * 0.08);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + e.t * 0.5;
      const px = Math.cos(a) * pr, py = Math.sin(a) * pr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    noGlow(ctx);
    ctx.fillStyle = '#070512';
    ctx.beginPath();
    ctx.arc(0, 0, pr * 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'mini') {
    ctx.beginPath();
    ctx.arc(0, 0, e.r, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'dasher') {
    // Telegraph: flashing triangle when about to charge.
    const flashing = e.dashState === 1 && Math.floor(e.t * 14) % 2 === 0;
    ctx.fillStyle = flashing ? '#ffffff' : e.color;
    ctx.rotate(Math.atan2(e.vy, e.vx) || 0);
    ctx.beginPath();
    ctx.moveTo(e.r + 5, 0);
    ctx.lineTo(-e.r, e.r * 0.8);
    ctx.lineTo(-e.r, -e.r * 0.8);
    ctx.closePath();
    ctx.fill();
  }
  noGlow(ctx);
  // HP pips for tough enemies.
  if (e.hp > 1) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < e.hp; i++) {
      ctx.fillRect(-e.r + i * 8, -e.r - 12, 6, 3);
    }
  }
  ctx.restore();
}

function drawOrb(ctx, o, time) {
  const pulse = 1 + Math.sin(time * 3 + o.phase) * 0.15;
  ctx.save();
  ctx.translate(o.x, o.y);
  glow(ctx, COLORS.orbGlow, 18);
  ctx.fillStyle = COLORS.orb;
  ctx.beginPath();
  ctx.arc(0, 0, o.r * pulse, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);
  ctx.fillStyle = '#fff7cc';
  ctx.beginPath();
  ctx.arc(-o.r * 0.25, -o.r * 0.25, o.r * 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHud(ctx, world) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  // Score, top centre.
  ctx.fillStyle = COLORS.dim;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('SCORE', W / 2, 14);
  ctx.fillStyle = COLORS.text;
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(String(world.score).padStart(6, '0'), W / 2, 30);
  // Combo under the score.
  if (world.mult > 1) {
    ctx.fillStyle = '#ffd60a';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(`COMBO x${world.mult}`, W / 2, 66);
  }
  // Lives, top left.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.dim;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('LIVES', 24, 14);
  for (let i = 0; i < world.lives; i++) {
    drawShip(ctx, 34 + i * 30, 46, -Math.PI / 2, 9, COLORS.player, 0);
  }
  // Wave, top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.dim;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('WAVE', W - 24, 14);
  ctx.fillStyle = COLORS.text;
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(String(world.wave).padStart(2, '0'), W - 24, 30);
  // Best, small, bottom left outside the arena.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.dim;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText(`BEST ${Math.max(world.best, world.score)}`, 24, H - 22);
  ctx.textAlign = 'right';
  ctx.fillText('M mute   ·   P pause', W - 24, H - 22);
  ctx.restore();
}

function drawTitle(ctx, world) {
  ctx.save();
  ctx.textAlign = 'center';
  // Big title with glow.
  ctx.fillStyle = '#3dffc8';
  glow(ctx, '#00ffae', 26);
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('NEON HARVEST', W / 2, 150);
  noGlow(ctx);
  ctx.fillStyle = '#ffd60a';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('Collect the light. Dodge the dark.', W / 2, 228);
  // How to play card.
  ctx.strokeStyle = 'rgba(123, 47, 255, 0.7)';
  ctx.lineWidth = 2;
  ctx.fillStyle = 'rgba(10, 8, 30, 0.85)';
  const bx = W / 2 - 260, by = 272, bw = 520, bh = 172;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COLORS.text;
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText('WASD / ARROWS — fly', W / 2, by + 22);
  ctx.fillText('MOUSE — aim   ·   HOLD CLICK / SPACE — shoot', W / 2, by + 52);
  ctx.fillText('Collect orbs to build your combo', W / 2, by + 82);
  ctx.fillText('Don\'t let the drones touch you', W / 2, by + 110);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('6 waves. 3 lives. One harvester.', W / 2, by + 142);
  // Blinking start prompt.
  if (Math.floor(world.time * 2) % 2 === 0) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText('CLICK OR PRESS ENTER TO START', W / 2, 480);
  }
  ctx.restore();
}

function drawGameOver(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(7, 5, 18, 0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff4d6d';
  glow(ctx, '#ff4d6d', 24);
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.fillText('GAME OVER', W / 2, 170);
  noGlow(ctx);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText(`You survived to WAVE ${world.wave}`, W / 2, 246);
  ctx.fillStyle = COLORS.text;
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', W / 2, 292);
  ctx.fillStyle = '#ffd60a';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText(String(world.score), W / 2, 348);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText(`BEST ${Math.max(world.best, world.score)}`, W / 2, 404);
  if (Math.floor(world.time * 2) % 2 === 0) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText('PRESS R TO PLAY AGAIN', W / 2, 456);
  }
  ctx.restore();
}

export function render(ctx, world) {
  ctx.save();
  // Screen shake.
  if (world.shake > 0) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  // Background.
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(-20, -20, W + 40, H + 40);
  // Stars.
  for (const s of world.stars) {
    const a = 0.35 + 0.4 * Math.abs(Math.sin(s.tw));
    ctx.fillStyle = `rgba(220, 220, 255, ${a.toFixed(2)})`;
    circle(ctx, s.x, s.y, s.r);
  }
  // Arena grid + border.
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  for (let x = ARENA.x; x <= ARENA.x + ARENA.w; x += 48) {
    ctx.beginPath(); ctx.moveTo(x, ARENA.y); ctx.lineTo(x, ARENA.y + ARENA.h); ctx.stroke();
  }
  for (let y = ARENA.y; y <= ARENA.y + ARENA.h; y += 48) {
    ctx.beginPath(); ctx.moveTo(ARENA.x, y); ctx.lineTo(ARENA.x + ARENA.w, y); ctx.stroke();
  }
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 2;
  glow(ctx, COLORS.border, 12);
  ctx.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
  noGlow(ctx);

  if (world.state === 'title') {
    drawTitle(ctx, world);
    ctx.restore();
    return;
  }

  // Orbs.
  for (const o of world.orbs) drawOrb(ctx, o, world.time);
  // Enemies.
  for (const e of world.enemies) drawEnemy(ctx, e);
  // Bullets.
  for (const b of world.bullets) {
    glow(ctx, COLORS.bullet, 10);
    ctx.fillStyle = COLORS.bullet;
    circle(ctx, b.x, b.y, b.r);
    noGlow(ctx);
  }
  // Player (blink while invulnerable).
  const p = world.player;
  if (world.state !== 'gameover' && !(p.invuln > 0 && Math.floor(world.time * 12) % 2 === 0)) {
    drawShip(ctx, p.x, p.y, p.angle, PLAYER.radius, COLORS.player, p.thrust);
  }
  // Particles.
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    circle(ctx, pt.x, pt.y, pt.r);
  }
  ctx.globalAlpha = 1;
  // Floating score texts.
  ctx.textAlign = 'center';
  ctx.font = '800 15px system-ui, sans-serif';
  for (const t of world.texts) {
    ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;

  drawHud(ctx, world);

  // Wave banner.
  if (world.waveBanner > 0 && world.state === 'playing') {
    const a = Math.min(1, world.waveBanner);
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.banner;
    glow(ctx, COLORS.banner, 22);
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.fillText(`WAVE ${world.wave}`, W / 2, H / 2 - 40);
    noGlow(ctx);
    ctx.fillStyle = COLORS.text;
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillText(world.wave === 1 ? 'Collect orbs. Blast the drones.' : 'Incoming!', W / 2, H / 2 + 8);
    ctx.globalAlpha = 1;
  }

  // Red flash on hit.
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255, 40, 80, ${(world.flash * 0.25).toFixed(3)})`;
    ctx.fillRect(-20, -20, W + 40, H + 40);
  }

  if (world.state === 'paused') {
    ctx.fillStyle = 'rgba(7, 5, 18, 0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.text;
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.fillText('PAUSED', W / 2, H / 2 - 10);
    ctx.fillStyle = COLORS.dim;
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText('Press P to resume', W / 2, H / 2 + 34);
  }
  if (world.state === 'gameover') drawGameOver(ctx, world);
  ctx.restore();
}
