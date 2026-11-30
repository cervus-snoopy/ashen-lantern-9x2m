// player.js — the ember-keeper: movement, axe swings, lantern, hunger.
// Every swing, sprint and campfire burns ember; the lantern is the lifeline.

import { CONFIG } from './config.js';
import { clamp, dist, angleDiff, angleTo } from './util.js';
import { isNight, nearestNode, hitNode, nearestCampfire } from './world.js';

export function createPlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0,
    aim: -Math.PI / 2, // facing up at spawn
    health: CONFIG.healthMax,
    hunger: CONFIG.hungerMax,
    lantern: CONFIG.lanternMax,
    inv: { wood: 0, stone: 0, ember: 0, berry: 0 },
    hasSpear: false,
    swingTimer: 0, // seconds left of the swing animation
    swingCooldown: 0,
    swingHitDone: false,
    sprinting: false,
    moving: false,
    hurtFlash: 0,
    dead: false,
  };
}

export function damagePlayer(player, amount) {
  if (player.dead) return;
  player.health = clamp(player.health - amount, 0, CONFIG.healthMax);
  player.hurtFlash = 0.35;
  if (player.health <= 0) player.dead = true;
}

/** Eat a berry: restores hunger and a little health. Returns true if eaten. */
export function eatBerry(player) {
  if (player.inv.berry <= 0 || player.dead) return false;
  player.inv.berry -= 1;
  player.hunger = clamp(player.hunger + CONFIG.berryHunger, 0, CONFIG.hungerMax);
  player.health = clamp(player.health + CONFIG.berryHeal, 0, CONFIG.healthMax);
  return true;
}

/** Feed the lantern: burn ember shards into lantern fuel. */
export function feedLantern(player) {
  if (player.inv.ember < CONFIG.emberFeedShards || player.dead) return false;
  if (player.lantern >= CONFIG.lanternMax) return false;
  player.inv.ember -= CONFIG.emberFeedShards;
  player.lantern = clamp(player.lantern + CONFIG.emberFeedFuel, 0, CONFIG.lanternMax);
  return true;
}

/**
 * One fixed step of the player. `input` carries { mx, my, swing, sprint } in
 * world space; `events` collects { type, ... } for sound / particles / toasts.
 * Returns nothing; mutates player and world (harvests, campfire refill).
 */
export function updatePlayer(player, world, input, dt, events) {
  if (player.dead) return;
  const speed = CONFIG.playerSpeed * (input.sprint && player.lantern > 0 ? CONFIG.sprintMultiplier : 1);
  player.sprinting = input.sprint && (input.mx !== 0 || input.my !== 0) && player.lantern > 0;
  const len = Math.hypot(input.mx, input.my) || 1;
  player.moving = input.mx !== 0 || input.my !== 0;
  player.vx = (input.mx / len) * speed * (player.moving ? 1 : 0);
  player.vy = (input.my / len) * speed * (player.moving ? 1 : 0);
  player.x = clamp(player.x + player.vx * dt, 24, CONFIG.worldW - 24);
  player.y = clamp(player.y + player.vy * dt, 24, CONFIG.worldH - 24);
  if (input.aimX !== undefined) player.aim = angleTo(player.x, player.y, input.aimX, input.aimY);

  // Timers
  player.swingCooldown = Math.max(0, player.swingCooldown - dt);
  player.swingTimer = Math.max(0, player.swingTimer - dt);
  player.hurtFlash = Math.max(0, player.hurtFlash - dt);

  // Swing: costs ember, hits the nearest node (or wraith, handled by caller
  // via swingArcHit) inside range + arc.
  if (input.swing && player.swingCooldown <= 0 && player.lantern > 0) {
    player.swingCooldown = CONFIG.swingCooldown;
    player.swingTimer = 0.28;
    player.swingHitDone = false;
    player.lantern = Math.max(0, player.lantern - CONFIG.swingEmberCost);
    events.push({ type: 'swing' });
  }
  if (player.swingTimer > 0 && !player.swingHitDone) {
    player.swingHitDone = true;
    const node = nearestNode(world, player.x, player.y, CONFIG.swingRange + 26);
    if (node && Math.abs(angleDiff(player.aim, angleTo(player.x, player.y, node.x, node.y))) < CONFIG.swingArc) {
      const got = hitNode(world, node);
      events.push({ type: 'chop', x: node.x, y: node.y, kind: node.kind });
      if (got) {
        player.inv[got] += CONFIG.harvestYield;
        events.push({ type: 'gather', x: node.x, y: node.y, res: got, amount: CONFIG.harvestYield });
      }
    }
  }

  // Meters drain over time.
  const night = isNight(world);
  player.hunger = clamp(player.hunger - CONFIG.hungerDrainPerSecond * dt, 0, CONFIG.hungerMax);
  const lanternBefore = player.lantern;
  let lanternDrain = night ? CONFIG.lanternDrainNight : CONFIG.lanternDrainDay;
  if (player.sprinting) lanternDrain += CONFIG.sprintEmberPerSecond;
  player.lantern = clamp(player.lantern - lanternDrain * dt, 0, CONFIG.lanternMax);
  // One warning as the light crosses the dying line — the player must act.
  if (lanternBefore >= CONFIG.darkLanternThreshold && player.lantern < CONFIG.darkLanternThreshold) {
    events.push({ type: 'lanternLow' });
  }

  // Campfire: free lantern refill + slow healing while close.
  const fire = nearestCampfire(world, player.x, player.y, CONFIG.wraithRepelRadius);
  if (fire) {
    player.lantern = clamp(player.lantern + CONFIG.fireRefillPerSecond * dt, 0, CONFIG.lanternMax);
    player.health = clamp(player.health + CONFIG.fireHealPerSecond * dt, 0, CONFIG.healthMax);
  }

  // Starving drains health; darkness with a dead lantern drains health too.
  if (player.hunger <= 0) damagePlayer(player, CONFIG.starveDamagePerSecond * dt);
  const inDark = night && player.lantern < CONFIG.darkLanternThreshold && !fire;
  if (inDark) damagePlayer(player, CONFIG.darkDamagePerSecond * dt);
}

/** Where the axe head is right now, for the swing arc test vs wraiths. */
export function swingHits(player, tx, ty) {
  const d = dist(player.x, player.y, tx, ty);
  if (d > CONFIG.swingRange + 30) return false;
  return Math.abs(angleDiff(player.aim, angleTo(player.x, player.y, tx, ty))) < CONFIG.swingArc;
}
