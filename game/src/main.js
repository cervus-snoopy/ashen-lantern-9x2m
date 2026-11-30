// main.js — EMBERFALL: the loop, the state machine, the camera, the wiring.
// Title -> playing -> game over. Staging (?shot=) freezes a real game state
// for screenshots; the same code runs when you play.

import { CONFIG } from './config.js';
import { clamp, lerp, mulberry32 } from './util.js';
import { createWorld, isNight, regrowAtDawn, computeScore } from './world.js';
import { createPlayer, updatePlayer, eatBerry, feedLantern, damagePlayer } from './player.js';
import { spawnWraiths, updateWraiths } from './creatures.js';
import { craft, recipeFor } from './crafting.js';
import { drawWorld, drawHUD, drawTitle, drawGameOver } from './render.js';
import { sfx, toggleMute } from './audio.js';
import { createInput, attachInput, moveVector, wasPressed, consumePresses } from './input.js';
import { SHOTS } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CONFIG.viewW;
canvas.height = CONFIG.viewH;

const input = createInput();
attachInput(input, canvas);

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const staged = shotName && SHOTS[shotName] ? SHOTS[shotName]() : null;

// ---- Game state ----
let world, player, wraiths, particles, floats, toast, showCraft, screen;
let cam = { x: 0, y: 0 };
let time = 0; // wall-clock seconds since load (drives sway, flicker, ash)
let prevNight = false;
let rng = mulberry32(CONFIG.seed ^ 0x9e37);
let frozen = false; // staged screenshots do not advance the clock

function reset() {
  world = createWorld(CONFIG.seed);
  player = createPlayer(CONFIG.worldW / 2, CONFIG.worldH / 2);
  wraiths = [];
  particles = [];
  floats = [];
  toast = null;
  showCraft = false;
  screen = 'title';
  prevNight = false;
  rng = mulberry32(CONFIG.seed ^ 0x9e37);
  // Falling ash across the island.
  world.ash = [];
  for (let i = 0; i < 90; i++) {
    world.ash.push({ x: rng() * CONFIG.viewW, y: rng() * CONFIG.viewH, s: 14 + rng() * 26 });
  }
}

reset();
if (staged) {
  world = staged.world; player = staged.player; wraiths = staged.wraiths;
  particles = staged.particles; floats = staged.floats;
  toast = staged.toast; showCraft = staged.showCraft; screen = staged.screen;
  frozen = true;
  world.ash = [];
  for (let i = 0; i < 90; i++) {
    world.ash.push({ x: rng() * CONFIG.viewW, y: rng() * CONFIG.viewH, s: 14 + rng() * 26 });
  }
  prevNight = isNight(world);
}

function showToast(text, ok = true, seconds = 2.2) {
  toast = { text, ok, life: seconds };
}

function burst(x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.6);
    particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
      life: 0.5 + Math.random() * 0.3, maxLife: 0.8, color, size: 2 + Math.random() * 3,
    });
  }
}

function handleEvents(events) {
  for (const e of events) {
    if (e.type === 'swing') sfx.swing();
    else if (e.type === 'chop') { sfx.chop(); burst(e.x, e.y, '#c8b28a', 6, 90); }
    else if (e.type === 'gather') {
      sfx.gather();
      const colors = { wood: '#d8b078', stone: '#c8c8d0', ember: '#ffb347', berry: '#ff7b7b' };
      floats.push({ x: e.x, y: e.y - 20, text: `+${e.amount} ${e.res}`, color: colors[e.res] || '#f5ead2', life: 1.1, maxLife: 1.1 });
      burst(e.x, e.y, colors[e.res] || '#f5ead2', 8, 70);
    } else if (e.type === 'banish') {
      sfx.banish();
      burst(e.x, e.y, '#b9a7e6', 18, 150);
      floats.push({ x: e.x, y: e.y - 20, text: '+25 banished', color: '#d946ef', life: 1.2, maxLife: 1.2 });
    } else if (e.type === 'shove') { sfx.shove(); burst(e.x, e.y, '#b9a7e6', 6, 110); }
    else if (e.type === 'wraithHit') { sfx.hurt(); burst(player.x, player.y, '#e5484d', 10, 100); }
    else if (e.type === 'lanternLow') { sfx.denied(); showToast('Your lantern is dying — burn ember (E) or reach a campfire'); }
  }
}

function step(dt) {
  time += dt;
  if (screen === 'title') {
    if (wasPressed(input, 'Enter') || input.mouseDown) {
      screen = 'playing';
      input.mouseDown = false;
    }
    return;
  }
  if (screen === 'over') {
    if (wasPressed(input, 'KeyR')) { reset(); screen = 'playing'; }
    return;
  }

  // --- playing ---
  const mv = moveVector(input);
  const events = [];
  const aimX = cam.x + input.mouseX;
  const aimY = cam.y + input.mouseY;
  updatePlayer(player, world, {
    mx: mv.mx, my: mv.my,
    aimX, aimY,
    swing: input.mouseDown || input.clicked || input.keys.has('Space'),
    sprint: input.keys.has('ShiftLeft') || input.keys.has('ShiftRight'),
  }, dt, events);

  // Day clock + dawn regrowth.
  const before = world.time;
  world.time += dt;
  if (world.time >= CONFIG.cycleSeconds) {
    world.time -= CONFIG.cycleSeconds;
    world.day += 1;
    regrowAtDawn(world);
    showToast(`Dawn of day ${world.day} — the ash regrows`, true, 3);
    sfx.dawn();
  }
  const nightNow = isNight(world);
  if (nightNow && !prevNight) {
    showToast('Night falls — the wraiths hunt your light', false, 3);
    sfx.night();
  }
  prevNight = nightNow;

  // Wraiths only hunt at night; by day they dissolve.
  if (nightNow) spawnWraiths(world, player, wraiths, rng);
  updateWraiths(world, player, wraiths, dt, events, rng);

  handleEvents(events);

  // One-shot keys.
  if (wasPressed(input, 'KeyQ')) {
    if (eatBerry(player)) { sfx.eat(); showToast('Ate a berry — hunger restored'); }
    else showToast('No berries to eat', false);
  }
  if (wasPressed(input, 'KeyE')) {
    if (feedLantern(player)) { sfx.feed(); burst(player.x, player.y, '#ffb347', 10, 60); showToast('Lantern fed — the light burns bright'); }
    else showToast(player.lantern >= CONFIG.lanternMax ? 'Lantern already full' : 'Need 5 ember shards (E)', false);
  }
  if (wasPressed(input, 'KeyC')) showCraft = !showCraft;
  if (wasPressed(input, 'KeyM')) {
    const m = toggleMute();
    showToast(m ? 'Sound muted' : 'Sound on');
  }
  for (const code of ['Digit1', 'Digit2', 'Digit3']) {
    if (wasPressed(input, code)) {
      const name = recipeFor(code.replace('Digit', ''));
      if (name) {
        const res = craft(player, world, name);
        showToast(res.message, res.ok);
        if (res.ok) { sfx.craft(); burst(player.x + Math.cos(player.aim) * 52, player.y + Math.sin(player.aim) * 52, '#ffb347', 12, 80); }
        else sfx.denied();
      }
    }
  }
  if (wasPressed(input, 'KeyR')) { reset(); screen = 'playing'; }

  // Particles + floating texts decay.
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = floats.length - 1; i >= 0; i--) {
    floats[i].life -= dt;
    if (floats[i].life <= 0) floats.splice(i, 1);
  }
  if (toast) { toast.life -= dt; if (toast.life <= 0) toast = null; }

  // Campfire embers drift upward.
  if (Math.random() < dt * 14 * Math.max(1, world.campfires.length)) {
    const f = world.campfires[Math.floor(Math.random() * world.campfires.length)];
    if (f) particles.push({
      x: f.x + (Math.random() - 0.5) * 20, y: f.y - 8,
      vx: (Math.random() - 0.5) * 12, vy: -34 - Math.random() * 26,
      life: 0.9, maxLife: 0.9, color: Math.random() < 0.5 ? '#ffb347' : '#ff7b2f', size: 2 + Math.random() * 2,
    });
  }

  // Death.
  if (player.dead && screen === 'playing') {
    screen = 'over';
    sfx.gameOver();
  }

  // Camera follows the player, clamped to the island.
  const tx = clamp(player.x - CONFIG.viewW / 2, 0, CONFIG.worldW - CONFIG.viewW);
  const ty = clamp(player.y - CONFIG.viewH / 2, 0, CONFIG.worldH - CONFIG.viewH);
  cam.x = lerp(cam.x, tx, 1 - Math.pow(0.0001, dt));
  cam.y = lerp(cam.y, ty, 1 - Math.pow(0.0001, dt));
}

function draw() {
  ctx.clearRect(0, 0, CONFIG.viewW, CONFIG.viewH);
  if (screen === 'title') { drawTitle(ctx, time); return; }
  drawWorld(ctx, world, player, wraiths, particles, floats, cam, time);
  drawHUD(ctx, world, player, wraiths, cam, showCraft, toast);
  if (screen === 'over') drawGameOver(ctx, world, time);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!frozen) step(dt);
  else time += dt; // staged shots still animate flicker/sway, but never advance the clock
  // Keep the camera centred on the staged player.
  if (frozen) {
    cam.x = clamp(player.x - CONFIG.viewW / 2, 0, CONFIG.worldW - CONFIG.viewW);
    cam.y = clamp(player.y - CONFIG.viewH / 2, 0, CONFIG.worldH - CONFIG.viewH);
  }
  draw();
  consumePresses(input);
  requestAnimationFrame(frame);
}

// Debug hook for the local QA harness (not part of the game): state + helpers.
window.__game = {
  get screen() { return screen; },
  get world() { return world; },
  get player() { return player; },
  get wraiths() { return wraiths; },
  get score() { return computeScore(world); },
  start() { screen = 'playing'; },
  reset() { reset(); screen = 'playing'; },
  damage(n) { damagePlayer(player, n); },
};
window.__shotReady = true;

requestAnimationFrame(frame);
