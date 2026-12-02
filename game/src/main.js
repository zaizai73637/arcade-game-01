// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. Screens: title, play,
// paused, game over. Sound is synthesized with WebAudio — no audio files, no
// network.
//
// ?seed=N fixes the world. ?shot=cover|action|over|title (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_OVER, EVENT_POWER, EVENT_SHARD, EVENT_WAVE } from './world.js';
import { ACTION_CONFIRM, ACTION_DASH, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
if (params.get('debug') !== null) window.__world = world;

// ---- synthesized sound: tiny blips, no files ----
let audio = null;
let muted = false;
function ensureAudio() {
  if (audio) return;
  try {
    audio = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    audio = null;
  }
}
function blip(freq, dur, type, vol, slideTo) {
  if (!audio || muted) return;
  try {
    const t = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(t);
    osc.stop(t + dur);
  } catch {
    // Audio is decoration; a failure never breaks the game.
  }
}
const sfx = {
  shoot() { blip(720, 0.07, 'square', 0.05, 320); },
  hit() { blip(220, 0.12, 'sawtooth', 0.08, 60); },
  shard() { blip(1180, 0.09, 'sine', 0.07, 1760); },
  wave() { blip(440, 0.18, 'triangle', 0.09, 880); },
  power() { blip(520, 0.22, 'sine', 0.09, 1240); },
  over() { blip(300, 0.7, 'sawtooth', 0.1, 50); },
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(scene.screen, world.state, scene.best, world.score());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let shootCooldown = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    ensureAudio();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Salvage shards, dodge drones.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    sfx.over();
    if (world.score() > best) {
      best = world.score();
      saveBest(best);
    }
    announce(`Game over. ${world.state.overReason}. Final score ${world.score()}. Best ${best}.`);
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) return;
    const axis = input.axis();
    const m = input.mouse();
    const events = world.step(STEP, { x: axis.x, y: axis.y, mx: m.x, my: m.y, firing: input.firing() }, actions);
    if (input.firing()) {
      shootCooldown -= STEP;
      if (shootCooldown <= 0) {
        sfx.shoot();
        shootCooldown = 0.16;
      }
    }
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HIT) {
      sfx.hit();
      announce(world.state.lives <= 1 ? 'Hit. Last ship.' : 'Hit.');
    }
    if (events & EVENT_SHARD) sfx.shard();
    if (events & EVENT_WAVE) sfx.wave();
    if (events & EVENT_POWER) sfx.power();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = !muted;
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (input.takeClicks() && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      let first = true;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(first ? actions : 0);
        first = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(screen, world.state, best, world.score());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Nova Harvest. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
