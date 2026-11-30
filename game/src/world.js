// world.js — the ash island: seeded node layout, harvest, dawn regrowth.
// Node kinds: tree -> wood, rock -> stone, crystal -> ember, bush -> berry.

import { CONFIG } from './config.js';
import { mulberry32 } from './util.js';

export const NODE_YIELD = { tree: 'wood', rock: 'stone', crystal: 'ember', bush: 'berry' };

/** Build the island. Deterministic: same seed, same nodes, same layout. */
export function createWorld(seed = CONFIG.seed) {
  const rng = mulberry32(seed);
  const nodes = [];
  const kinds = [
    ['tree', CONFIG.trees],
    ['rock', CONFIG.rocks],
    ['crystal', CONFIG.crystals],
    ['bush', CONFIG.bushes],
  ];
  for (const [kind, count] of kinds) {
    for (let i = 0; i < count; i++) {
      nodes.push(makeNode(rng, kind));
    }
  }
  // Guaranteed staging grove near the spawn clearing so the opening minutes
  // (and the screenshot stages) always have something to gather close by.
  const grove = [
    ['tree', 1180, 780], ['tree', 1330, 1010], ['rock', 1090, 1020],
    ['crystal', 1420, 860], ['bush', 1240, 1120], ['bush', 1500, 990],
  ];
  for (const [kind, x, y] of grove) nodes.push({ kind, x, y, hp: 3, maxHp: 3, harvested: false, sway: rng() * Math.PI * 2 });
  return {
    seed, nodes,
    campfires: [], // { x, y, r }
    fences: [], // { x, y, angle }
    ash: [], // falling ash motes { x, y, s, drift }
    time: 0, // seconds into the 120 s cycle
    day: 1,
    gathered: 0, // total resource units collected (score)
    banished: 0, // wraiths banished (score)
  };
}

function makeNode(rng, kind) {
  const margin = 90;
  return {
    kind,
    x: margin + rng() * (CONFIG.worldW - margin * 2),
    y: margin + rng() * (CONFIG.worldH - margin * 2),
    hp: 3, maxHp: 3, harvested: false,
    sway: rng() * Math.PI * 2,
  };
}

/** Seconds of daylight left in the cycle; night when time >= daySeconds. */
export function isNight(world) { return world.time >= CONFIG.daySeconds; }

/** 0 = full day, 1 = deep night. Dusk ramps in the last 10 s of day. */
export function darkness(world) {
  const t = world.time;
  if (t < CONFIG.daySeconds - 10) return 0;
  if (t < CONFIG.daySeconds) return (t - (CONFIG.daySeconds - 10)) / 10 * 0.55;
  return 1;
}

export function nearestNode(world, x, y, range) {
  let best = null; let bestD = range;
  for (const n of world.nodes) {
    if (n.harvested) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) { best = n; bestD = d; }
  }
  return best;
}

/** Harvest one hit off a node. Returns the resource name or null. */
export function hitNode(world, node) {
  node.hp -= 1;
  if (node.hp > 0) return null;
  node.harvested = true;
  world.gathered += CONFIG.harvestYield;
  return NODE_YIELD[node.kind];
}

/** Dawn: the ash regrows every harvested node, fresh and full, swaying anew. */
export function regrowAtDawn(world) {
  for (const n of world.nodes) {
    n.harvested = false;
    n.hp = n.maxHp;
    n.sway = Math.random() * Math.PI * 2;
  }
}

export function nearestCampfire(world, x, y, range) {
  let best = null; let bestD = range;
  for (const f of world.campfires) {
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < bestD) { best = f; bestD = d; }
  }
  return best;
}

/** Score: days survived + wraiths banished + resources gathered. */
export function computeScore(world) {
  return (world.day - 1) * 100 + world.banished * CONFIG.wraithScore + world.gathered;
}
