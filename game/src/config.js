// EMBERFALL — Survive the Long Dark. config.js: every tunable number in one place.
// One twist: ember is everything — lantern light, health's shield, crafting fuel.

export const CONFIG = {
  seed: 20261130,
  worldW: 2400,
  worldH: 1800,
  viewW: 1280,
  viewH: 720,

  // Day / night rhythm: 120 s cycle, 75 s day, 45 s night.
  cycleSeconds: 120,
  daySeconds: 75,

  // Player
  playerSpeed: 230,
  sprintMultiplier: 1.55,
  playerRadius: 16,
  swingRange: 78,
  swingArc: 1.9, // radians around aim direction
  swingCooldown: 0.42,
  swingEmberCost: 1,
  sprintEmberPerSecond: 1.0,

  // Meters
  healthMax: 100,
  hungerMax: 100,
  lanternMax: 100,
  hungerDrainPerSecond: 0.55,
  lanternDrainDay: 0.45,
  lanternDrainNight: 1.15,
  starveDamagePerSecond: 2.0,
  darkDamagePerSecond: 3.0, // night, lantern nearly dead, far from any fire
  darkLanternThreshold: 15,
  fireHealPerSecond: 0.8,
  berryHunger: 30,
  berryHeal: 6,
  emberFeedShards: 5, // E burns 5 ember shards...
  emberFeedFuel: 35, // ...into 35 lantern fuel
  fireRefillPerSecond: 3.0, // standing near a campfire refills the lantern free

  // World counts (seeded, deterministic)
  trees: 64,
  rocks: 42,
  crystals: 26,
  bushes: 34,
  harvestYield: 3,

  // Wraiths
  wraithBaseCount: 3,
  wraithSpeed: 128,
  wraithTouchDamage: 12,
  wraithTouchCooldown: 1.0,
  wraithRepelRadius: 170, // campfire light pushes wraiths back
  wraithScore: 25,

  // Crafting recipes: { wood, stone, ember, berry }
  recipes: {
    campfire: { wood: 5, stone: 0, ember: 0, berry: 0, label: 'Campfire', key: '1',
      desc: 'Safe light. Repels wraiths, refills your lantern.' },
    fence: { wood: 4, stone: 2, ember: 0, berry: 0, label: 'Ember Fence', key: '2',
      desc: 'Wraiths cannot cross it.' },
    spear: { wood: 0, stone: 2, ember: 5, berry: 0, label: 'Ember Spear', key: '3',
      desc: 'One swing banishes a wraith.' },
  },
};

// Palette — deliberately different from the usual warm-ash look: sage days,
// violet-indigo nights, gold ember. HUD uses the same slate + gold.
export const PALETTE = {
  groundDay: '#8a9a6b',
  groundDayPatch: '#7d8f60',
  groundNight: '#140d26',
  groundNightPatch: '#100a1e',
  groundDusk: '#5d4a68',
  treeTrunk: '#5b4632',
  treeLeafDay: '#3f6b3a',
  treeLeafNight: '#223d2e',
  treeLeafDusk: '#4a5a3a',
  rockDay: '#8d8d94',
  rockNight: '#4a4458',
  crystal: '#ffb347',
  crystalGlow: '#ff7b2f',
  bushLeaf: '#4c7a45',
  berry: '#e5484d',
  playerCloak: '#e05a34',
  playerCloakDark: '#a03a22',
  playerSkin: '#f2c9a0',
  lanternGlow: '#ffbf5e',
  fireCore: '#ffd166',
  fireMid: '#ff7b2f',
  fireEdge: '#e5484d',
  wraithBody: '#b9a7e6',
  wraithEye: '#d946ef',
  wraithTrail: '#7c3aed',
  ash: '#d8d2c4',
  hudPanel: 'rgba(16, 12, 28, 0.82)',
  hudBorder: '#ffb347',
  hudText: '#f5ead2',
  hudMuted: '#b8a98a',
  danger: '#ff5d5d',
  gold: '#ffb347',
};
