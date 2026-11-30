// crafting.js — build from what you gathered. Ember is the price of power:
// the spear burns ember shards, so every forge is a choice against light.

import { CONFIG } from './config.js';

export const RECIPE_ORDER = ['campfire', 'fence', 'spear'];

export function recipeFor(key) {
  return RECIPE_ORDER.find((k) => CONFIG.recipes[k].key === key) ?? null;
}

export function canCraft(inv, name) {
  const r = CONFIG.recipes[name];
  if (!r) return false;
  return inv.wood >= r.wood && inv.stone >= r.stone && inv.ember >= r.ember && inv.berry >= r.berry;
}

export function missingFor(inv, name) {
  const r = CONFIG.recipes[name];
  const missing = [];
  if (!r) return missing;
  if (inv.wood < r.wood) missing.push(`${r.wood - inv.wood} wood`);
  if (inv.stone < r.stone) missing.push(`${r.stone - inv.stone} stone`);
  if (inv.ember < r.ember) missing.push(`${r.ember - inv.ember} ember`);
  if (inv.berry < r.berry) missing.push(`${r.berry - inv.berry} berry`);
  return missing;
}

/**
 * Spend the resources and place the build. Returns { ok, message }.
 * Campfire / fence drop into the world in front of the player; the spear is
 * equipped at once.
 */
export function craft(player, world, name) {
  const r = CONFIG.recipes[name];
  if (!r) return { ok: false, message: 'Unknown recipe' };
  if (name === 'spear' && player.hasSpear) return { ok: false, message: 'Spear already forged' };
  if (!canCraft(player.inv, name)) {
    return { ok: false, message: `Need ${missingFor(player.inv, name).join(', ')}` };
  }
  player.inv.wood -= r.wood;
  player.inv.stone -= r.stone;
  player.inv.ember -= r.ember;
  player.inv.berry -= r.berry;

  const px = player.x + Math.cos(player.aim) * 52;
  const py = player.y + Math.sin(player.aim) * 52;
  if (name === 'campfire') {
    world.campfires.push({ x: px, y: py, r: 150 });
    return { ok: true, message: 'Campfire lit — the dark keeps its distance' };
  }
  if (name === 'fence') {
    world.fences.push({ x: px, y: py, angle: player.aim + Math.PI / 2 });
    return { ok: true, message: 'Ember fence raised' };
  }
  player.hasSpear = true;
  return { ok: true, message: 'Ember spear forged — one swing banishes a wraith' };
}

/** One-line recipe cost for the HUD / craft menu. */
export function recipeCostLine(name) {
  const r = CONFIG.recipes[name];
  const parts = [];
  if (r.wood) parts.push(`${r.wood} wood`);
  if (r.stone) parts.push(`${r.stone} stone`);
  if (r.ember) parts.push(`${r.ember} ember`);
  if (r.berry) parts.push(`${r.berry} berry`);
  return parts.join(' + ') || 'free';
}
