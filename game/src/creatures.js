// creatures.js — wraiths: the night's hunters. They chase lantern light,
// flee campfire glow, and cannot cross a fence. A spear swing banishes them.

import { CONFIG } from './config.js';
import { clamp, dist, angleTo } from './util.js';
import { isNight, nearestCampfire } from './world.js';
import { damagePlayer, swingHits } from './player.js';

export function createWraith(x, y, id) {
  return {
    id, x, y, hp: 1,
    wobble: Math.random() * Math.PI * 2,
    touchTimer: 0,
    fleeing: false,
    banished: false,
  };
}

/** How many wraiths the night should hold: 3 on night 1, +1 each night. */
export function wraithTarget(day) {
  return CONFIG.wraithBaseCount + (day - 1);
}

/** Spawn wraiths at the world's edge, out of the player's sight. */
export function spawnWraiths(world, player, list, rng) {
  const want = wraithTarget(world.day);
  while (list.length < want) {
    const side = Math.floor(rng() * 4);
    let x, y;
    if (side === 0) { x = rng() * CONFIG.worldW; y = 40; }
    else if (side === 1) { x = rng() * CONFIG.worldW; y = CONFIG.worldH - 40; }
    else if (side === 2) { x = 40; y = rng() * CONFIG.worldH; }
    else { x = CONFIG.worldW - 40; y = rng() * CONFIG.worldH; }
    if (dist(x, y, player.x, player.y) < 500) continue;
    list.push(createWraith(x, y, list.length));
  }
}

function fenceBlocks(world, x1, y1, x2, y2) {
  // A fence is a short wall; wraiths may not cross its segment.
  for (const f of world.fences) {
    const dx = Math.cos(f.angle), dy = Math.sin(f.angle);
    const hx = x2 - x1, hy = y2 - y1;
    const denom = dx * hy - dy * hx;
    if (Math.abs(denom) < 1e-6) continue;
    const t = ((f.x - x1) * hy - (f.y - y1) * hx) / denom;
    const u = ((f.x - x1) * dy - (f.y - y1) * dx) / denom;
    if (t >= -46 && t <= 46 && u >= 0 && u <= 1) return true;
  }
  return false;
}

/**
 * Step every wraith. `events` collects banish / hit toasts for sound + score.
 * `rng` is the world's seeded random source (kept deterministic per run).
 */
export function updateWraiths(world, player, list, dt, events, rng) {
  const night = isNight(world);
  for (const w of list) {
    if (w.banished) continue;
    w.touchTimer = Math.max(0, w.touchTimer - dt);
    w.wobble += dt * 2.2;

    const fire = nearestCampfire(world, w.x, w.y, CONFIG.wraithRepelRadius + 40);
    const dPlayer = dist(w.x, w.y, player.x, player.y);
    let tx, ty, speed = CONFIG.wraithSpeed;

    if (fire) {
      // Flee the fire's glow.
      const a = angleTo(fire.x, fire.y, w.x, w.y);
      tx = w.x + Math.cos(a) * 100; ty = w.y + Math.sin(a) * 100;
      w.fleeing = true; speed *= 1.25;
    } else if (night && !player.dead) {
      // Hunt the lantern light, with a drifting wobble.
      const a = angleTo(w.x, w.y, player.x, player.y) + Math.sin(w.wobble) * 0.35;
      tx = w.x + Math.cos(a) * 100; ty = w.y + Math.sin(a) * 100;
      w.fleeing = false;
    } else {
      // Day: wraiths dissolve back into the ash.
      w.banished = true;
      continue;
    }

    const step = speed * dt;
    const nx = w.x + (tx - w.x) / Math.max(1, dist(w.x, w.y, tx, ty)) * step;
    const ny = w.y + (ty - w.y) / Math.max(1, dist(w.x, w.y, tx, ty)) * step;
    if (!fenceBlocks(world, w.x, w.y, nx, ny)) {
      w.x = clamp(nx, 20, CONFIG.worldW - 20);
      w.y = clamp(ny, 20, CONFIG.worldH - 20);
    }

    // Touch: a cold grip on the player's health.
    if (dPlayer < 30 && w.touchTimer <= 0 && !player.dead) {
      damagePlayer(player, CONFIG.wraithTouchDamage);
      w.touchTimer = CONFIG.wraithTouchCooldown;
      events.push({ type: 'wraithHit', x: player.x, y: player.y });
    }

    // A swing (axe shoves, spear banishes) that lands on the wraith.
    if (player.swingTimer > 0.12 && swingHits(player, w.x, w.y)) {
      if (player.hasSpear) {
        w.banished = true;
        world.banished += 1;
        player.inv.ember = Math.min(99, player.inv.ember + 2);
        events.push({ type: 'banish', x: w.x, y: w.y });
      } else {
        const a = angleTo(player.x, player.y, w.x, w.y);
        w.x = clamp(w.x + Math.cos(a) * 70, 20, CONFIG.worldW - 20);
        w.y = clamp(w.y + Math.sin(a) * 70, 20, CONFIG.worldH - 20);
        events.push({ type: 'shove', x: w.x, y: w.y });
      }
    }
  }
  // Drop the banished; the night spawns replacements next frame.
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].banished) list.splice(i, 1);
  }
}
