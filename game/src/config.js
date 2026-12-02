// NEON HARVEST — tuning and constants. One place for every number the
// designer (me) tweaks; the world and renderer only read from here.
export const W = 960;
export const H = 640;
export const ARENA = { x: 24, y: 84, w: W - 48, h: H - 108 };

export const PLAYER = {
  radius: 14,
  accel: 1500,
  maxSpeed: 330,
  damping: 0.9, // per-frame velocity retention at 60fps (applied as pow)
  fireRate: 0.14, // seconds between shots
  bulletSpeed: 620,
  bulletRadius: 4,
  lives: 3,
  invulnTime: 2.0,
};

export const ORB = {
  radius: 9,
  baseScore: 10,
  spawnInterval: 1.6, // seconds between orb spawns (while below cap)
  maxOnField: 7,
  comboWindow: 3.0, // seconds to keep the combo alive
  maxCombo: 8,
};

export const ENEMIES = {
  chaser: { radius: 15, speed: 95, hp: 1, score: 50, color: '#ff4d6d' },
  weaver: { radius: 13, speed: 125, hp: 1, score: 75, color: '#ff9f1c' },
  splitter: { radius: 20, speed: 70, hp: 2, score: 100, color: '#b388ff' },
  mini: { radius: 9, speed: 170, hp: 1, score: 25, color: '#e0aaff' },
  dasher: { radius: 16, speed: 90, hp: 2, score: 150, color: '#4cc9f0' },
};

// Waves: what spawns each wave. Wave 6+ repeats the wave-6 mix with
// +2 chasers and +10% speed per extra wave.
export const WAVES = [
  { chaser: 4, weaver: 0, splitter: 0, dasher: 0 },
  { chaser: 6, weaver: 2, splitter: 0, dasher: 0 },
  { chaser: 8, weaver: 3, splitter: 1, dasher: 0 },
  { chaser: 10, weaver: 4, splitter: 2, dasher: 1 },
  { chaser: 12, weaver: 5, splitter: 3, dasher: 2 },
  { chaser: 14, weaver: 6, splitter: 4, dasher: 3 },
];

export const COLORS = {
  bg: '#070512',
  grid: 'rgba(120, 90, 255, 0.10)',
  border: '#7b2fff',
  player: '#3dffc8',
  playerGlow: '#00ffae',
  bullet: '#ffe66d',
  orb: '#ffd60a',
  orbGlow: '#ffea70',
  text: '#f2f0ff',
  dim: '#8f8bb3',
  danger: '#ff4d6d',
  banner: '#ffd60a',
};

export const SCORE = {
  waveClearBonus: 100, // times the wave number
};
