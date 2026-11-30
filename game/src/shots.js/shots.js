// shots.js — deterministic staging presets for the 4 screenshots.
// Each preset arranges a real, playable game state (never a mock render):
// the same code path the player sees, frozen at a chosen moment.

import { CONFIG } from './config.js';
import { createPlayer } from './player.js';
import { createWorld } from './world.js';

function baseState() {
  const world = createWorld(CONFIG.seed);
  const player = createPlayer(1200, 900);
  return { world, player, wraiths: [], particles: [], floats: [], toast: null, showCraft: false };
}

/** Title screen. */
export function shotTitle() {
  const s = baseState();
  s.screen = 'title';
  return s;
}

/** Day: mid-swing at a tree, inventory stocked, a campfire and fence built. */
export function shotDay() {
  const s = baseState();
  s.screen = 'playing';
  s.world.time = 22; // bright morning
  s.player.x = 1200; s.player.y = 900;
  s.player.aim = -0.6;
  s.player.swingTimer = 0.2; // axe mid-arc
  s.player.inv = { wood: 6, stone: 4, ember: 8, berry: 3 };
  s.world.campfires.push({ x: 1060, y: 800, r: 150 });
  s.world.fences.push({ x: 1330, y: 820, angle: 0.4 });
  s.floats.push({ x: 1180, y: 760, text: '+3 wood', color: '#ffd166', life: 1.0, maxLife: 1.1 });
  s.particles.push(
    { x: 1170, y: 780, vx: 0, vy: 0, life: 0.5, maxLife: 0.6, color: '#a67c44', size: 4 },
    { x: 1190, y: 770, vx: 0, vy: 0, life: 0.5, maxLife: 0.6, color: '#8a6a42', size: 3 },
  );
  return s;
}

/** Night: lantern burning, two campfires, a fence, three wraiths closing in. */
export function shotNight() {
  const s = baseState();
  s.screen = 'playing';
  s.world.time = 96; // deep night
  s.player.x = 1200; s.player.y = 900;
  s.player.aim = 0.5;
  s.player.lantern = 62;
  s.player.health = 74;
  s.player.hunger = 58;
  s.player.inv = { wood: 2, stone: 5, ember: 12, berry: 2 };
  s.player.hasSpear = true;
  s.world.campfires.push({ x: 1080, y: 790, r: 150 }, { x: 1360, y: 1010, r: 150 });
  s.world.fences.push({ x: 1280, y: 760, angle: 1.2 });
  s.wraiths.push(
    { id: 0, x: 1030, y: 760, wobble: 0.4, touchTimer: 0, fleeing: false, banished: false },
    { id: 1, x: 1420, y: 830, wobble: 1.8, touchTimer: 0, fleeing: false, banished: false },
    { id: 2, x: 1130, y: 1100, wobble: 3.1, touchTimer: 0, fleeing: false, banished: false },
  );
  return s;
}

/** Dusk: the craft menu open beside a lit campfire, player well stocked. */
export function shotCraft() {
  const s = baseState();
  s.screen = 'playing';
  s.world.time = 71; // last light of day
  s.player.x = 1150; s.player.y = 900;
  s.player.aim = -0.4;
  s.player.inv = { wood: 9, stone: 6, ember: 11, berry: 4 };
  s.world.campfires.push({ x: 1020, y: 830, r: 150 });
  s.world.fences.push({ x: 1310, y: 1010, angle: -0.3 });
  s.showCraft = true;
  s.toast = { text: 'Campfire lit — the dark keeps its distance', life: 1.5, ok: true };
  return s;
}

export const SHOTS = { title: shotTitle, day: shotDay, night: shotNight, craft: shotCraft };
