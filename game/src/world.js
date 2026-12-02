// The simulation: one ship in an arena, waves of rogue drones, nova shards to
// collect, combo scoring, three lives. Pure state in, events out; no drawing here.
import {
  BULLET_SPEED, COMBO_WINDOW, DASH_COOLDOWN, DASH_SPEED, DASH_TIME, FIRE_INTERVAL,
  H, INVULN_TIME, SCORES, SHARD_SCORE, SHIP_R, SHIP_SPEED, START_LIVES, W,
  WAVE_CLEAR_BONUS, waveComposition,
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WAVE = 4;
export const EVENT_SHARD = 8;
export const EVENT_POWER = 16;

const TAU = Math.PI * 2;

function edgeSpawn(rng, margin) {
  const side = rng.int(0, 3);
  if (side === 0) return { x: rng.range(margin, W - margin), y: -margin };
  if (side === 1) return { x: rng.range(margin, W - margin), y: H + margin };
  if (side === 2) return { x: -margin, y: rng.range(margin, H - margin) };
  return { x: W + margin, y: rng.range(margin, H - margin) };
}

export function createWorld(rng) {
  const state = {
    ship: { x: W / 2, y: H / 2, vx: 0, vy: 0, aim: -Math.PI / 2, radius: SHIP_R },
    lives: START_LIVES,
    score: 0,
    wave: 1,
    combo: 1,
    comboTimer: 0,
    kills: 0,
    shards: 0,
    bestCombo: 1,
    bullets: [],
    enemies: [],
    shardsList: [],
    powerups: [],
    particles: [],
    floaters: [],
    stars: [],
    fireTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashX: 0,
    dashY: 0,
    invuln: 0,
    shield: 0,
    rapidTimer: 0,
    spreadTimer: 0,
    waveBanner: 0,
    waveBannerText: '',
    over: false,
    overReason: '',
    time: 0,
  };
  for (let i = 0; i < 110; i++) {
    state.stars.push({ x: rng.range(0, W), y: rng.range(0, H), z: rng.range(0.2, 1), tw: rng.range(0, TAU) });
  }

  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = rng.range(0, TAU);
      const s = rng.range(speed * 0.3, speed);
      state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, ttl: rng.range(0.3, 0.8), max: 0.8, color, size: rng.range(1.5, 3.5) });
    }
  }

  function floater(x, y, text, color) {
    state.floaters.push({ x, y, text, color, ttl: 1.1 });
  }

  function spawnEnemy(kind) {
    const p = edgeSpawn(rng, 30);
    const scale = 1 + (state.wave - 1) * 0.09; // later waves are faster, not just busier
    const base = { kind, x: p.x, y: p.y, vx: 0, vy: 0, t: rng.range(0, TAU), flash: 0 };
    if (kind === 'drifter') Object.assign(base, { radius: 16, hp: 1, speed: rng.range(45, 75) * scale });
    if (kind === 'darter') Object.assign(base, { radius: 12, hp: 1, speed: rng.range(140, 185) * scale });
    if (kind === 'spinner') Object.assign(base, { radius: 15, hp: 2, speed: rng.range(70, 95) * scale });
    if (kind === 'splitter') Object.assign(base, { radius: 18, hp: 2, speed: rng.range(55, 80) * scale });
    if (kind === 'brute') Object.assign(base, { radius: 26, hp: 5, speed: rng.range(35, 50) * scale });
    state.enemies.push(base);
  }

  function spawnWave(n) {
    const kinds = waveComposition(n);
    // Shuffle so the mix arrives interleaved.
    for (let i = kinds.length - 1; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1));
      [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
    }
    for (const k of kinds) spawnEnemy(k);
    state.waveBanner = 2.2;
    state.waveBannerText = `WAVE ${n}`;
  }

  function dropShard(x, y) {
    state.shardsList.push({ x, y, vx: rng.range(-40, 40), vy: rng.range(-40, 40), t: rng.range(0, TAU), ttl: 9 });
  }

  function maybePowerup(x, y) {
    if (rng.next() < 0.14) {
      state.powerups.push({ x, y, kind: rng.pick(['shield', 'rapid', 'spread']), t: 0, ttl: 10 });
    }
  }

  function killEnemy(e, idx) {
    state.enemies.splice(idx, 1);
    const base = SCORES[e.kind] ?? 50;
    const gained = base * state.combo;
    state.score += gained;
    state.kills += 1;
    state.combo = Math.min(state.combo + 1, 8);
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    state.comboTimer = COMBO_WINDOW;
    floater(e.x, e.y - 14, `+${gained}`, '#ffd166');
    burst(e.x, e.y, e.kind === 'brute' ? '#ff5d8f' : '#7ee8fa', e.kind === 'brute' ? 26 : 14, 220);
    if (e.kind === 'splitter') {
      for (let i = 0; i < 2; i++) {
        state.enemies.push({ kind: 'darter', x: e.x + rng.range(-14, 14), y: e.y + rng.range(-14, 14), vx: 0, vy: 0, t: rng.range(0, TAU), flash: 0, radius: 11, hp: 1, speed: rng.range(140, 180) });
      }
    }
    dropShard(e.x, e.y);
    if (rng.next() < 0.5) dropShard(e.x + rng.range(-16, 16), e.y + rng.range(-16, 16));
    maybePowerup(e.x, e.y);
  }

  function hurtShip() {
    if (state.invuln > 0 || state.dashTimer > 0) return 0;
    if (state.shield > 0) {
      state.shield = 0;
      state.invuln = 1.0;
      burst(state.ship.x, state.ship.y, '#8affc1', 20, 260);
      floater(state.ship.x, state.ship.y - 24, 'SHIELD DOWN', '#8affc1');
      return EVENT_HIT;
    }
    state.lives -= 1;
    state.combo = 1;
    state.comboTimer = 0;
    state.invuln = INVULN_TIME;
    burst(state.ship.x, state.ship.y, '#ff5d5d', 30, 320);
    if (state.lives <= 0) {
      state.over = true;
      state.overReason = `Overrun on wave ${state.wave}`;
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function reset(seedWorld) {
    const keepStars = state.stars;
    Object.assign(state, {
      ship: { x: W / 2, y: H / 2, vx: 0, vy: 0, aim: -Math.PI / 2, radius: SHIP_R },
      lives: START_LIVES, score: 0, wave: 1, combo: 1, comboTimer: 0, kills: 0,
      shards: 0, bestCombo: 1, bullets: [], enemies: [], shardsList: [], powerups: [],
      particles: [], floaters: [], fireTimer: 0, dashTimer: 0, dashCooldown: 0,
      dashX: 0, dashY: 0, invuln: 0, shield: 0, rapidTimer: 0, spreadTimer: 0,
      waveBanner: 0, waveBannerText: '', over: false, overReason: '', time: 0,
    });
    state.stars = keepStars;
    spawnWave(1);
    return state;
  }

  function step(dt, input, actions) {
    let events = 0;
    if (state.over) return events;
    state.time += dt;
    const ship = state.ship;

    // Dash.
    if ((actions & 4) && state.dashCooldown <= 0 && state.dashTimer <= 0) {
      const mx = input.x !== 0 || input.y !== 0 ? input : { x: Math.cos(ship.aim), y: Math.sin(ship.aim) };
      const len = Math.hypot(mx.x, mx.y) || 1;
      state.dashX = mx.x / len;
      state.dashY = mx.y / len;
      state.dashTimer = DASH_TIME;
      state.dashCooldown = DASH_COOLDOWN;
      burst(ship.x, ship.y, '#7ee8fa', 10, 140);
    }
    state.dashCooldown = Math.max(0, state.dashCooldown - dt);
    state.invuln = Math.max(0, state.invuln - dt);
    state.shield = Math.max(0, state.shield - dt);
    state.rapidTimer = Math.max(0, state.rapidTimer - dt);
    state.spreadTimer = Math.max(0, state.spreadTimer - dt);
    state.waveBanner = Math.max(0, state.waveBanner - dt);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 1;
    }

    // Move.
    if (state.dashTimer > 0) {
      state.dashTimer -= dt;
      ship.x += state.dashX * DASH_SPEED * dt;
      ship.y += state.dashY * DASH_SPEED * dt;
    } else {
      const accel = 2400;
      ship.vx += input.x * accel * dt;
      ship.vy += input.y * accel * dt;
      ship.vx *= Math.pow(0.12, dt);
      ship.vy *= Math.pow(0.12, dt);
      const sp = Math.hypot(ship.vx, ship.vy);
      if (sp > SHIP_SPEED) {
        ship.vx = (ship.vx / sp) * SHIP_SPEED;
        ship.vy = (ship.vy / sp) * SHIP_SPEED;
      }
      ship.x += ship.vx * dt;
      ship.y += ship.vy * dt;
    }
    ship.x = Math.max(ship.radius, Math.min(W - ship.radius, ship.x));
    ship.y = Math.max(ship.radius, Math.min(H - ship.radius, ship.y));
    ship.aim = Math.atan2(input.my - ship.y, input.mx - ship.x);

    // Fire.
    state.fireTimer -= dt;
    if (input.firing && state.fireTimer <= 0) {
      state.fireTimer = state.rapidTimer > 0 ? FIRE_INTERVAL * 0.55 : FIRE_INTERVAL;
      const angles = state.spreadTimer > 0 ? [-0.16, 0, 0.16] : [0];
      for (const off of angles) {
        const a = ship.aim + off;
        state.bullets.push({
          x: ship.x + Math.cos(a) * (ship.radius + 6),
          y: ship.y + Math.sin(a) * (ship.radius + 6),
          vx: Math.cos(a) * BULLET_SPEED, vy: Math.sin(a) * BULLET_SPEED, ttl: 0.9,
        });
      }
    }

    // Bullets.
    for (let i = state.bullets.length - 1; i >= 0; i--) {
      const b = state.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.ttl -= dt;
      if (b.ttl <= 0 || b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20) state.bullets.splice(i, 1);
    }

    // Enemies chase, weave or orbit.
    for (const e of state.enemies) {
      e.t += dt;
      e.flash = Math.max(0, e.flash - dt);
      const dx = ship.x - e.x;
      const dy = ship.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      if (e.kind === 'drifter') {
        e.vx += (dx / d) * e.speed * dt * 2.2;
        e.vy += (dy / d) * e.speed * dt * 2.2;
        e.vx *= Math.pow(0.4, dt);
        e.vy *= Math.pow(0.4, dt);
      } else if (e.kind === 'darter') {
        const wob = Math.sin(e.t * 6) * 0.6;
        const px = -dy / d;
        const py = dx / d;
        e.vx = (dx / d + px * wob) * e.speed;
        e.vy = (dy / d + py * wob) * e.speed;
      } else if (e.kind === 'spinner') {
        const orbit = Math.sin(e.t * 2.4) * 0.9;
        e.vx = ((dx / d) * 0.6 + (-dy / d) * orbit) * e.speed;
        e.vy = ((dy / d) * 0.6 + (dx / d) * orbit) * e.speed;
      } else {
        e.vx += (dx / d) * e.speed * dt * 1.8;
        e.vy += (dy / d) * e.speed * dt * 1.8;
        e.vx *= Math.pow(0.5, dt);
        e.vy *= Math.pow(0.5, dt);
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
    }

    // Bullet hits.
    for (let i = state.bullets.length - 1; i >= 0; i--) {
      const b = state.bullets[i];
      let hit = false;
      for (let j = state.enemies.length - 1; j >= 0; j--) {
        const e = state.enemies[j];
        const rr = e.radius + 4;
        if ((b.x - e.x) ** 2 + (b.y - e.y) ** 2 < rr * rr) {
          hit = true;
          e.hp -= 1;
          e.flash = 0.12;
          burst(b.x, b.y, '#ffd166', 4, 120);
          if (e.hp <= 0) killEnemy(e, j);
          break;
        }
      }
      if (hit) state.bullets.splice(i, 1);
    }

    // Ship vs enemy.
    for (const e of state.enemies) {
      const rr = e.radius + ship.radius - 4;
      if ((e.x - ship.x) ** 2 + (e.y - ship.y) ** 2 < rr * rr) {
        events |= hurtShip();
        if (state.over) return events;
        break;
      }
    }

    // Shards drift toward the ship when close, then collect.
    for (let i = state.shardsList.length - 1; i >= 0; i--) {
      const s = state.shardsList[i];
      s.t += dt;
      s.ttl -= dt;
      const dx = ship.x - s.x;
      const dy = ship.y - s.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 130) {
        s.vx += (dx / d) * 900 * dt;
        s.vy += (dy / d) * 900 * dt;
      } else {
        s.vx *= Math.pow(0.5, dt);
        s.vy *= Math.pow(0.5, dt);
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (d < ship.radius + 12) {
        state.shardsList.splice(i, 1);
        state.shards += 1;
        state.score += SHARD_SCORE;
        events |= EVENT_SHARD;
        burst(s.x, s.y, '#ffd166', 6, 140);
      } else if (s.ttl <= 0) {
        state.shardsList.splice(i, 1);
      }
    }

    // Powerups.
    for (let i = state.powerups.length - 1; i >= 0; i--) {
      const p = state.powerups[i];
      p.t += dt;
      p.ttl -= dt;
      const d = Math.hypot(ship.x - p.x, ship.y - p.y);
      if (d < ship.radius + 16) {
        state.powerups.splice(i, 1);
        events |= EVENT_POWER;
        if (p.kind === 'shield') {
          state.shield = 8;
          floater(ship.x, ship.y - 26, 'SHIELD UP', '#8affc1');
        } else if (p.kind === 'rapid') {
          state.rapidTimer = 8;
          floater(ship.x, ship.y - 26, 'RAPID FIRE', '#7ee8fa');
        } else {
          state.spreadTimer = 8;
          floater(ship.x, ship.y - 26, 'SPREAD SHOT', '#ff9de2');
        }
      } else if (p.ttl <= 0) {
        state.powerups.splice(i, 1);
      }
    }

    // Particles and floaters decay.
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.3, dt);
      p.vy *= Math.pow(0.3, dt);
      p.ttl -= dt;
      if (p.ttl <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floaters.length - 1; i >= 0; i--) {
      const f = state.floaters[i];
      f.y -= 34 * dt;
      f.ttl -= dt;
      if (f.ttl <= 0) state.floaters.splice(i, 1);
    }
    for (const s of state.stars) {
      s.tw += dt * 2;
      s.y += s.z * 6 * dt;
      if (s.y > H + 2) {
        s.y = -2;
        s.x = rng.range(0, W);
      }
    }

    // Wave cleared.
    if (state.enemies.length === 0 && !state.over) {
      state.score += WAVE_CLEAR_BONUS;
      floater(W / 2, H / 2 - 60, `WAVE ${state.wave} CLEAR  +${WAVE_CLEAR_BONUS}`, '#8affc1');
      state.wave += 1;
      spawnWave(state.wave);
      events |= EVENT_WAVE;
    }
    return events;
  }

  reset();
  return {
    state,
    reset,
    step,
    score() {
      return state.score;
    },
  };
}
