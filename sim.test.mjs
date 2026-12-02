// Headless play-through of Nova Harvest's simulation: a simple bot (aim at the
// nearest drone, fire constantly, keep moving) plays until it dies or 3 minutes
// pass, and an idle ship is shown to die. Run with: node --test sim.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, EVENT_OVER } from './game/src/world.js';
import { createRandom } from './game/src/random.js';

const STEP = 1 / 60;

function botInput(s, t) {
  // Circle the arena; perfect aim, lazy feet.
  const move = { x: Math.cos(t * 0.7), y: Math.sin(t * 0.7) };
  let target = null;
  let bestD = Infinity;
  for (const e of s.enemies) {
    const d = Math.hypot(e.x - s.ship.x, e.y - s.ship.y);
    if (d < bestD) {
      bestD = d;
      target = e;
    }
  }
  // Lead the target: aim where it will be when the bullet arrives.
  let aimX = s.ship.x;
  let aimY = s.ship.y - 100;
  if (target) {
    const flight = bestD / 760;
    aimX = target.x + target.vx * flight;
    aimY = target.y + target.vy * flight;
  }
  // No fleeing: a bot with perfect aim but lazy feet should still get caught
  // as the waves get faster.
  return {
    x: move.x,
    y: move.y,
    mx: aimX,
    my: aimY,
    firing: true,
  };
}

test('bot plays: kills, scores, clears waves, takes hits as waves ramp', () => {
  const world = createWorld(createRandom(11));
  const s = world.state;
  let maxWave = 1;
  let over = false;
  let steps = 0;
  for (; steps < 5 * 60 * 60; steps += 1) {
    const events = world.step(STEP, botInput(s, steps * STEP), steps === 600 ? 4 : 0);
    maxWave = Math.max(maxWave, s.wave);
    if (events & EVENT_OVER) {
      over = true;
      break;
    }
  }
  console.log(JSON.stringify({
    seconds: Math.round(steps / 60), score: s.score, wave: s.wave, maxWave,
    kills: s.kills, shards: s.shards, lives: s.lives, over, overReason: s.overReason,
  }));
  assert.ok(s.kills >= 10, `expected kills, got ${s.kills}`);
  assert.ok(s.score > 500, `expected score, got ${s.score}`);
  assert.ok(maxWave >= 2, `expected wave 2+, got wave ${maxWave}`);
  assert.ok(maxWave >= 5, `expected the ramp to reach wave 5, got wave ${maxWave}`);
  assert.ok(s.lives < 3 || over, 'a bot with lazy feet should take a hit by wave 5');
});

test('an idle ship dies', () => {
  const world = createWorld(createRandom(11));
  const s = world.state;
  let over = false;
  for (let step = 0; step < 2 * 60 * 60; step += 1) {
    const events = world.step(STEP, { x: 0, y: 0, mx: 480, my: 100, firing: false }, 0);
    if (events & EVENT_OVER) {
      over = true;
      break;
    }
  }
  console.log(JSON.stringify({ wave: s.wave, lives: s.lives, over, reason: s.overReason }));
  assert.ok(over, 'an idle ship should be overrun');
});
