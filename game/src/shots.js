// The screenshot scenes behind ?shot=cover|action|over|title. Each one stages a
// real moment from a fresh seeded world, so the frame is what the game really
// looks like and the same seed always gives the same frame.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SEED = 11;

function place(world, kind, x, y, extra) {
  const p = world.state.ship;
  world.state.enemies.push({
    kind, x: p.x + x, y: p.y + y, vx: 0, vy: 0, t: 0.4, flash: 0,
    radius: kind === 'brute' ? 26 : kind === 'splitter' ? 18 : kind === 'drifter' ? 16 : kind === 'spinner' ? 15 : 12,
    hp: kind === 'brute' ? 5 : kind === 'spinner' || kind === 'splitter' ? 2 : 1,
    speed: 60,
    ...(extra ?? {}),
  });
}

function shard(world, x, y) {
  const p = world.state.ship;
  world.state.shardsList.push({ x: p.x + x, y: p.y + y, vx: 0, vy: 0, t: 0.5, ttl: 9 });
}

function powerup(world, kind, x, y) {
  const p = world.state.ship;
  world.state.powerups.push({ x: p.x + x, y: p.y + y, kind, t: 0.3, ttl: 10 });
}

/**
 * Set `world` to the named scene and return the screen to draw and the best
 * score to show. Any other name stages the cover.
 */
export function stageShot(name, world) {
  const state = world.reset(SEED);
  state.waveBanner = 0; // reset() announces wave 1; staged scenes set their own wave
  const ship = state.ship;
  ship.x = 480;
  ship.y = 360;
  ship.aim = -0.5;
  if (name === 'action') {
    state.wave = 5;
    state.score = 2840;
    state.kills = 41;
    state.shards = 23;
    state.combo = 6;
    state.comboTimer = 2.4;
    state.bestCombo = 6;
    state.rapidTimer = 5;
    state.spreadTimer = 3;
    place(world, 'drifter', -260, -140);
    place(world, 'drifter', 220, -160);
    place(world, 'darter', 280, 60);
    place(world, 'darter', -300, 90);
    place(world, 'spinner', 150, -190);
    place(world, 'spinner', -140, 170);
    place(world, 'splitter', 300, -40);
    place(world, 'brute', -240, -40, { hp: 3 });
    shard(world, 90, -70);
    shard(world, -110, 60);
    shard(world, 60, 110);
    powerup(world, 'shield', -180, -110);
    state.bullets.push({ x: ship.x + 60, y: ship.y - 30, vx: 500, vy: -280, ttl: 0.8 });
    state.bullets.push({ x: ship.x + 90, y: ship.y - 10, vx: 560, vy: -120, ttl: 0.8 });
    state.bullets.push({ x: ship.x + 40, y: ship.y - 60, vx: 420, vy: -380, ttl: 0.8 });
    state.floaters.push({ x: ship.x + 120, y: ship.y - 90, text: '+300', color: '#ffd166', ttl: 1.1 });
    state.floaters.push({ x: ship.x - 150, y: ship.y + 80, text: 'COMBO x6', color: '#ff9de2', ttl: 1.1 });
    return { screen: SCREEN_PLAY, best: 5200 };
  }
  if (name === 'over') {
    state.wave = 4;
    state.score = 3120;
    state.kills = 47;
    state.shards = 29;
    state.bestCombo = 7;
    state.lives = 0;
    state.over = true;
    state.overReason = 'Overrun on wave 4';
    place(world, 'drifter', -260, -120);
    place(world, 'darter', 240, -80);
    place(world, 'spinner', 180, 140);
    place(world, 'splitter', -200, 120);
    shard(world, 80, 90);
    shard(world, -90, -60);
    return { screen: SCREEN_OVER, best: 3120 };
  }
  if (name === 'title') {
    state.wave = 1;
    state.score = 0;
    state.enemies = state.enemies.slice(0, 6);
    return { screen: SCREEN_TITLE, best: 3120 };
  }
  // Cover: wave 3, mid-fight, HUD full, combo live.
  state.wave = 3;
  state.score = 1475;
  state.kills = 22;
  state.shards = 14;
  state.combo = 4;
  state.comboTimer = 2.1;
  state.bestCombo = 4;
  place(world, 'drifter', -280, -150);
  place(world, 'drifter', 250, -120);
  place(world, 'darter', 290, 80);
  place(world, 'darter', -310, 40);
  place(world, 'spinner', 120, -180);
  place(world, 'splitter', -160, 160);
  place(world, 'brute', 260, 130, { hp: 4 });
  shard(world, 100, -60);
  shard(world, -120, 70);
  shard(world, 40, 130);
  powerup(world, 'rapid', -200, -90);
  state.bullets.push({ x: ship.x + 70, y: ship.y - 40, vx: 520, vy: -260, ttl: 0.8 });
  state.bullets.push({ x: ship.x + 100, y: ship.y - 5, vx: 580, vy: -80, ttl: 0.8 });
  state.floaters.push({ x: ship.x + 140, y: ship.y - 100, text: '+200', color: '#ffd166', ttl: 1.1 });
  return { screen: SCREEN_PLAY, best: 3120 };
}
