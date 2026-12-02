// Tunables for Nova Harvest: one arena, one ship, waves of rogue drones.
export const W = 960;
export const H = 640;
export const STEP = 1 / 60;
export const BEST_KEY = 'nova-harvest-best';
export const SHIP_R = 14;
export const SHIP_SPEED = 300;
export const BULLET_SPEED = 760;
export const FIRE_INTERVAL = 0.14;
export const DASH_COOLDOWN = 2.2;
export const DASH_TIME = 0.16;
export const DASH_SPEED = 780;
export const INVULN_TIME = 2.0;
export const START_LIVES = 3;
export const WAVE_CLEAR_BONUS = 250;
export const SHARD_SCORE = 25;
export const COMBO_WINDOW = 3.0;

/** Points per enemy kind. */
export const SCORES = { drifter: 50, darter: 80, spinner: 120, splitter: 100, brute: 200 };

/** Wave n spawns this many enemies, mixed by kind. */
export function waveComposition(n) {
  const list = [];
  const drifters = 4 + n;
  const darters = n >= 2 ? 1 + Math.floor(n * 0.7) : 0;
  const spinners = n >= 3 ? Math.floor(n / 2) : 0;
  const splitters = n >= 4 ? Math.floor((n - 2) / 2) : 0;
  const brutes = n >= 5 ? Math.floor((n - 3) / 3) : 0;
  for (let i = 0; i < drifters; i++) list.push('drifter');
  for (let i = 0; i < darters; i++) list.push('darter');
  for (let i = 0; i < spinners; i++) list.push('spinner');
  for (let i = 0; i < splitters; i++) list.push('splitter');
  for (let i = 0; i < brutes; i++) list.push('brute');
  return list;
}
