// render.js — every pixel: the island, its light, and the HUD in the same art.
// Canvas 2D only: lantern light is a radial gradient cut out of the dark.

import { CONFIG, PALETTE } from './config.js';
import { clamp, lerp } from './util.js';
import { darkness, isNight } from './world.js';
import { RECIPE_ORDER, recipeCostLine, canCraft } from './crafting.js';

const TAU = Math.PI * 2;

function groundColor(world, night) {
  const d = darkness(world);
  if (d <= 0) return PALETTE.groundDay;
  if (d >= 1) return PALETTE.groundNight;
  return d < 0.55 ? PALETTE.groundDusk : PALETTE.groundNight;
}

function leafColor(world) {
  const d = darkness(world);
  if (d <= 0) return PALETTE.treeLeafDay;
  if (d >= 1) return PALETTE.treeLeafNight;
  return PALETTE.treeLeafDusk;
}

export function drawWorld(ctx, world, player, wraiths, particles, floats, cam, time) {
  const night = isNight(world);
  const d = darkness(world);
  ctx.fillStyle = groundColor(world, night);
  ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);

  // Ground patches — a quiet texture so the island is not a flat sheet.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, CONFIG.viewW, CONFIG.viewH);
  ctx.clip();
  const patch = d >= 1 ? PALETTE.groundNightPatch : d > 0 ? PALETTE.groundDusk : PALETTE.groundDayPatch;
  ctx.fillStyle = patch;
  for (let i = 0; i < 46; i++) {
    const px = (i * 397) % CONFIG.worldW;
    const py = (i * 251) % CONFIG.worldH;
    const sx = px - cam.x, sy = py - cam.y;
    if (sx < -80 || sx > CONFIG.viewW + 80 || sy < -60 || sy > CONFIG.viewH + 60) continue;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 60 + (i % 5) * 14, 26 + (i % 3) * 9, (i % 7) * 0.4, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // World border: a ring of dead trees marks the island's edge.
  ctx.strokeStyle = d >= 1 ? '#3a2f5e' : '#6b5a44';
  ctx.lineWidth = 6;
  ctx.strokeRect(20 - cam.x, 20 - cam.y, CONFIG.worldW - 40, CONFIG.worldH - 40);
  ctx.restore();

  // Nodes, sorted by y so nearer things overlap farther ones.
  const nodes = [...world.nodes].filter((n) => !n.harvested)
    .sort((a, b) => a.y - b.y);
  for (const n of nodes) {
    const sx = n.x - cam.x, sy = n.y - cam.y;
    if (sx < -90 || sx > CONFIG.viewW + 90 || sy < -110 || sy > CONFIG.viewH + 110) continue;
    drawNode(ctx, n, sx, sy, leafColor(world), time);
  }

  // Fences
  for (const f of world.fences) {
    const sx = f.x - cam.x, sy = f.y - cam.y;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(f.angle);
    ctx.strokeStyle = '#7a5a34';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-46, 0); ctx.lineTo(46, 0); ctx.stroke();
    ctx.strokeStyle = '#a67c44';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-46, -7); ctx.lineTo(46, -7); ctx.stroke();
    ctx.fillStyle = PALETTE.crystalGlow;
    for (const px of [-30, 0, 30]) {
      ctx.beginPath(); ctx.arc(px, -7, 3, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  // Campfires
  for (const f of world.campfires) {
    drawCampfire(ctx, f.x - cam.x, f.y - cam.y, time);
  }

  // Wraiths
  for (const w of wraiths) {
    const sx = w.x - cam.x, sy = w.y - cam.y;
    if (sx < -60 || sx > CONFIG.viewW + 60 || sy < -60 || sy > CONFIG.viewH + 60) continue;
    drawWraith(ctx, sx, sy, time, w);
  }

  // Particles (ember sparks, ash, chop chips)
  for (const p of particles) {
    const sx = p.x - cam.x, sy = p.y - cam.y;
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(sx, sy, p.size, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Floating "+3 wood" texts
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px Georgia, serif';
  for (const f of floats) {
    ctx.globalAlpha = clamp(f.life / 1.1, 0, 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y - (1.1 - f.life) * 34);
  }
  ctx.globalAlpha = 1;

  // Falling ash across the whole view.
  ctx.fillStyle = PALETTE.ash;
  for (const a of world.ash) {
    const sx = ((a.x - cam.x * 0.35) % (CONFIG.viewW + 40) + CONFIG.viewW + 40) % (CONFIG.viewW + 40) - 20;
    const sy = ((a.y + time * a.s) % (CONFIG.viewH + 20) + CONFIG.viewH + 20) % (CONFIG.viewH + 20) - 10;
    ctx.globalAlpha = 0.35 + a.s * 0.12;
    ctx.fillRect(sx, sy, 2.5, 2.5);
  }
  ctx.globalAlpha = 1;

  // ---- Night darkness + lantern light ----
  if (d > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(8, 5, 22, ${0.80 * d})`;
    ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
    ctx.globalCompositeOperation = 'destination-out';
    const pr = 60 + (player.lantern / 100) * 115; // tight pools, not fog
    cutLight(ctx, player.x - cam.x, player.y - cam.y, Math.max(55, pr));
    for (const f of world.campfires) cutLight(ctx, f.x - cam.x, f.y - cam.y, f.r);
    ctx.restore();

    // Warm glow pools, additive so the firelight feels alive — kept faint so
    // the dark stays dark and the light stays a pool, not a fog.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, player.x - cam.x, player.y - cam.y, Math.max(55, pr) * 0.75, `rgba(255, 176, 92, ${0.05 + 0.07 * (player.lantern / 100)})`);
    for (const f of world.campfires) glow(ctx, f.x - cam.x, f.y - cam.y, f.r, 'rgba(255, 140, 60, 0.09)');
    ctx.restore();
  }

  // The player is drawn on top of the darkness: they stand at the centre of
  // their own lantern light, so they must stay crisp and readable.
  drawPlayer(ctx, player, cam, time);

  // Hurt vignette
  if (player.hurtFlash > 0) {
    ctx.fillStyle = `rgba(229, 72, 77, ${player.hurtFlash * 0.45})`;
    ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
  }
}

function cutLight(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x, y, r * 0.10, x, y, r);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.45, 'rgba(0,0,0,0.9)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

function glow(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

function drawNode(ctx, n, sx, sy, leaf, time) {
  const sway = Math.sin(time * 1.3 + n.sway) * 2;
  if (n.kind === 'tree') {
    ctx.fillStyle = PALETTE.treeTrunk;
    ctx.fillRect(sx - 5, sy - 26, 10, 30);
    ctx.fillStyle = leaf;
    ctx.beginPath(); ctx.arc(sx + sway, sy - 42, 26, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(sx - 14 + sway, sy - 28, 17, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + 15 + sway, sy - 28, 17, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath(); ctx.arc(sx - 8 + sway, sy - 50, 9, 0, TAU); ctx.fill();
  } else if (n.kind === 'rock') {
    ctx.fillStyle = PALETTE.rockDay;
    ctx.beginPath();
    ctx.moveTo(sx - 24, sy + 4); ctx.lineTo(sx - 14, sy - 20); ctx.lineTo(sx + 10, sy - 24);
    ctx.lineTo(sx + 24, sy - 4); ctx.lineTo(sx + 14, sy + 6); ctx.lineTo(sx - 16, sy + 6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.moveTo(sx - 14, sy - 20); ctx.lineTo(sx + 10, sy - 24); ctx.lineTo(sx + 2, sy - 8); ctx.closePath(); ctx.fill();
  } else if (n.kind === 'crystal') {
    const pulse = 0.75 + Math.sin(time * 3 + n.sway) * 0.25;
    ctx.save();
    ctx.globalAlpha = 0.35 * pulse;
    ctx.fillStyle = PALETTE.crystalGlow;
    ctx.beginPath(); ctx.arc(sx, sy - 14, 30, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.fillStyle = PALETTE.crystal;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 34); ctx.lineTo(sx + 11, sy - 8); ctx.lineTo(sx + 4, sy + 4);
    ctx.lineTo(sx - 6, sy + 4); ctx.lineTo(sx - 12, sy - 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath(); ctx.moveTo(sx, sy - 34); ctx.lineTo(sx + 5, sy - 10); ctx.lineTo(sx - 3, sy - 8); ctx.closePath(); ctx.fill();
  } else if (n.kind === 'bush') {
    ctx.fillStyle = PALETTE.bushLeaf;
    ctx.beginPath(); ctx.arc(sx - 12, sy - 6, 13, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + 12, sy - 6, 13, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(sx, sy - 14, 15, 0, TAU); ctx.fill();
    ctx.fillStyle = PALETTE.berry;
    for (const [bx, by] of [[-10, -10], [8, -16], [12, -4], [-2, -20]]) {
      ctx.beginPath(); ctx.arc(sx + bx, sy + by, 3.4, 0, TAU); ctx.fill();
    }
  }
  // Remaining hits as small pips under the node.
  if (n.hp < n.maxHp) {
    ctx.fillStyle = 'rgba(245,234,210,0.85)';
    for (let i = 0; i < n.hp; i++) ctx.fillRect(sx - 12 + i * 10, sy + 12, 7, 3);
  }
}

function drawCampfire(ctx, sx, sy, time) {
  ctx.fillStyle = '#6b5a44';
  ctx.beginPath(); ctx.ellipse(sx, sy + 6, 26, 9, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#4a3a28';
  ctx.lineWidth = 4;
  for (const a of [-0.5, 0.5]) {
    ctx.beginPath();
    ctx.moveTo(sx - 18, sy + 8); ctx.lineTo(sx + 18 * Math.cos(a), sy + 8 + 18 * Math.sin(a) * 0.4);
    ctx.stroke();
  }
  const flick = 1 + Math.sin(time * 9) * 0.12 + Math.sin(time * 23) * 0.06;
  const S = 1.6; // flames read at night from across the screen
  ctx.fillStyle = PALETTE.fireEdge;
  ctx.beginPath(); ctx.ellipse(sx, sy - 10, 13 * flick * S, 20 * flick * S, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = PALETTE.fireMid;
  ctx.beginPath(); ctx.ellipse(sx, sy - 8, 9 * flick * S, 14 * flick * S, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = PALETTE.fireCore;
  ctx.beginPath(); ctx.ellipse(sx, sy - 4, 5 * flick * S, 8 * flick * S, 0, 0, TAU); ctx.fill();
}

function drawWraith(ctx, sx, sy, time, w) {
  const bob = Math.sin(time * 2.4 + w.wobble) * 5;
  ctx.save();
  ctx.translate(sx, sy + bob);
  ctx.scale(1.3, 1.3); // wraiths must read at contact-sheet size
  // Violet aura so the wraith reads against the dark.
  const ag = ctx.createRadialGradient(0, -8, 2, 0, -8, 42);
  ag.addColorStop(0, 'rgba(124, 58, 237, 0.35)');
  ag.addColorStop(1, 'rgba(124, 58, 237, 0)');
  ctx.fillStyle = ag;
  ctx.beginPath(); ctx.arc(0, -8, 42, 0, TAU); ctx.fill();
  // Wisp trail
  ctx.strokeStyle = PALETTE.wraithTrail;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.quadraticCurveTo(Math.sin(time * 3 + w.wobble) * 14, 26, Math.sin(time * 2 + w.wobble) * 8, 40);
  ctx.stroke();
  ctx.globalAlpha = 1;
  // Hooded body — pale lavender, bright against the night.
  ctx.fillStyle = '#d8ccff';
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.quadraticCurveTo(18, -18, 15, 4);
  ctx.quadraticCurveTo(8, 12, 0, 10);
  ctx.quadraticCurveTo(-8, 12, -15, 4);
  ctx.quadraticCurveTo(-18, -18, 0, -26);
  ctx.fill();
  // Hollow face + burning violet eyes
  ctx.fillStyle = '#241a3d';
  ctx.beginPath(); ctx.ellipse(0, -12, 8, 9, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = PALETTE.wraithEye;
  ctx.beginPath(); ctx.arc(-3.4, -13, 2.6, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(3.4, -13, 2.6, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, player, cam, time) {
  const sx = player.x - cam.x, sy = player.y - cam.y;
  const bob = player.moving ? Math.sin(time * 11) * 2 : Math.sin(time * 2) * 1;
  ctx.save();
  ctx.translate(sx, sy + bob);
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(0, 14 - bob, 15, 5, 0, 0, TAU); ctx.fill();
  // Lantern glow in hand
  const lanternR = 26 + (player.lantern / 100) * 26;
  const lg = ctx.createRadialGradient(14, -6, 2, 14, -6, lanternR);
  lg.addColorStop(0, 'rgba(255, 191, 94, 0.55)');
  lg.addColorStop(1, 'rgba(255, 191, 94, 0)');
  ctx.fillStyle = lg;
  ctx.beginPath(); ctx.arc(14, -6, lanternR, 0, TAU); ctx.fill();
  // Cloak body
  ctx.fillStyle = PALETTE.playerCloak;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.quadraticCurveTo(14, -14, 12, 10);
  ctx.lineTo(-12, 10);
  ctx.quadraticCurveTo(-14, -14, 0, -24);
  ctx.fill();
  ctx.fillStyle = PALETTE.playerCloakDark;
  ctx.beginPath(); ctx.moveTo(-12, 10); ctx.lineTo(12, 10); ctx.lineTo(9, 14); ctx.lineTo(-9, 14); ctx.closePath(); ctx.fill();
  // Hood + face
  ctx.fillStyle = PALETTE.playerCloak;
  ctx.beginPath(); ctx.arc(0, -18, 11, 0, TAU); ctx.fill();
  ctx.fillStyle = PALETTE.playerSkin;
  ctx.beginPath(); ctx.arc(Math.cos(player.aim) * 3, -17 + Math.sin(player.aim) * 3, 6.5, 0, TAU); ctx.fill();
  // Axe / spear swing
  const swing = player.swingTimer > 0 ? (0.28 - player.swingTimer) / 0.28 : -1;
  if (swing >= 0) {
    const a = player.aim + lerp(-1.3, 1.3, swing);
    ctx.save();
    ctx.rotate(a);
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(30, 0); ctx.stroke();
    ctx.fillStyle = player.hasSpear ? PALETTE.crystalGlow : '#c8c8d0';
    ctx.beginPath();
    if (player.hasSpear) {
      ctx.moveTo(30, 0); ctx.lineTo(44, -5); ctx.lineTo(44, 5); ctx.closePath();
    } else {
      ctx.moveTo(28, -9); ctx.lineTo(40, 0); ctx.lineTo(28, 9); ctx.closePath();
    }
    ctx.fill();
    ctx.restore();
  } else {
    // Idle: axe rests on the shoulder.
    ctx.save();
    ctx.rotate(player.aim + 0.6);
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(4, -4); ctx.lineTo(20, -12); ctx.stroke();
    ctx.restore();
  }
  // Lantern in the off hand
  ctx.fillStyle = '#3a2f1e';
  ctx.fillRect(11, -12, 7, 10);
  ctx.fillStyle = PALETTE.lanternGlow;
  ctx.beginPath(); ctx.arc(14.5, -7, 4, 0, TAU); ctx.fill();
  ctx.restore();
}

// ---------------- HUD ----------------

function meter(ctx, x, y, w, label, value, max, color, icon) {
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, x - 8, y - 6, w + 16, 30, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${icon} ${label}`, x, y + 8);
  const bw = w - 78;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x + 74, y - 2, bw, 12, 6);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x + 74, y - 2, Math.max(0, bw * clamp(value / max, 0, 1)), 12, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.textAlign = 'right';
  ctx.fillText(String(Math.ceil(value)), x + w, y + 8);
  ctx.textAlign = 'left';
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

export function drawHUD(ctx, world, player, wraiths, cam, showCraft, toast) {
  const night = isNight(world);
  // Top-left meters
  meter(ctx, 16, 16, 240, 'HEALTH', player.health, CONFIG.healthMax, '#e5484d', '♥');
  meter(ctx, 16, 52, 240, 'HUNGER', player.hunger, CONFIG.hungerMax, '#ffb347', '◆');
  const emberColor = player.lantern < 20 ? '#ff5d5d' : '#ffd166';
  meter(ctx, 16, 88, 240, 'EMBER', player.lantern, CONFIG.lanternMax, emberColor, '✦');

  // Top-right: day + cycle clock + score
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, CONFIG.viewW - 216, 10, 200, 72, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(`DAY ${world.day}`, CONFIG.viewW - 28, 30);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = PALETTE.hudMuted;
  const clockIcon = night ? '☾ NIGHT' : '☀ DAY';
  ctx.fillText(`${clockIcon}  ${Math.floor(world.time)}s / 120s`, CONFIG.viewW - 28, 50);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText(`SCORE ${computeScoreText(world)}`, CONFIG.viewW - 28, 66);
  // Cycle bar
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, CONFIG.viewW - 204, 74, 176, 5, 2);
  ctx.fill();
  ctx.fillStyle = night ? '#7c3aed' : '#ffd166';
  roundRect(ctx, CONFIG.viewW - 204, 74, 176 * (world.time / CONFIG.cycleSeconds), 5, 2);
  ctx.fill();

  // Bottom-center inventory
  const slots = [
    ['WOOD', player.inv.wood, '#a67c44'],
    ['STONE', player.inv.stone, '#9a9aa2'],
    ['EMBER', player.inv.ember, '#ff7b2f'],
    ['BERRY', player.inv.berry, '#e5484d'],
  ];
  const slotW = 92, gap = 8;
  const totalW = slots.length * slotW + (slots.length - 1) * gap + (player.hasSpear ? slotW + gap : 0);
  let x = (CONFIG.viewW - totalW) / 2;
  const y = CONFIG.viewH - 52;
  ctx.textAlign = 'center';
  for (const [label, count, color] of slots) {
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(ctx, x, y, slotW, 40, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,179,71,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.strokeRect(x + 0.5, y + 0.5, slotW - 1, 39); ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x + 18, y + 20, 7, 0, TAU); ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(String(count), x + 34, y + 25);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '10px Georgia, serif';
    ctx.fillText(label, x + slotW / 2, y + 13);
    x += slotW + gap;
  }
  if (player.hasSpear) {
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(ctx, x, y, slotW, 40, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.crystalGlow;
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText('⚔ SPEAR', x + slotW / 2, y + 25);
  }

  // Bottom-left controls hint
  ctx.fillStyle = 'rgba(16,12,28,0.6)';
  roundRect(ctx, 16, CONFIG.viewH - 40, 340, 26, 7);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move · Click chop · 1/2/3 craft · Q eat · E feed · C', 26, CONFIG.viewH - 22);

  // Toast (craft result / warnings), center under the meters.
  if (toast && toast.life > 0) {
    ctx.globalAlpha = clamp(toast.life, 0, 1);
    ctx.fillStyle = PALETTE.hudPanel;
    const tw = ctx.measureText(toast.text).width + 28;
    roundRect(ctx, (CONFIG.viewW - tw) / 2, 128, tw, 30, 8);
    ctx.fill();
    ctx.fillStyle = toast.ok === false ? '#ff8a8a' : PALETTE.hudText;
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(toast.text, CONFIG.viewW / 2, 148);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  // Off-screen wraith indicators at night: violet eyes at the screen edge.
  if (night) {
    for (const w of wraiths) {
      const sx = w.x - cam.x, sy = w.y - cam.y;
      if (sx > -20 && sx < CONFIG.viewW + 20 && sy > -20 && sy < CONFIG.viewH + 20) continue;
      const ex = clamp(sx, 24, CONFIG.viewW - 24);
      const ey = clamp(sy, 24, CONFIG.viewH - 24);
      const a = Math.atan2(sy - ey, sx - ex);
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(a);
      ctx.fillStyle = PALETTE.wraithEye;
      ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-8, -7); ctx.lineTo(-8, 7); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  // Craft menu
  if (showCraft) drawCraftMenu(ctx, player);
}

function computeScoreText(world) {
  return (world.day - 1) * 100 + world.banished * CONFIG.wraithScore + world.gathered;
}

function drawCraftMenu(ctx, player) {
  const w = 340, h = 226;
  const x = CONFIG.viewW - w - 16, y = 150;
  ctx.fillStyle = 'rgba(16, 12, 28, 0.92)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('CRAFT  —  ember is the price', x + 16, y + 28);
  let ry = y + 56;
  for (const name of RECIPE_ORDER) {
    const r = CONFIG.recipes[name];
    const ok = canCraft(player.inv, name);
    ctx.fillStyle = ok ? PALETTE.hudText : PALETTE.hudMuted;
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText(`[${r.key}] ${r.label}`, x + 16, ry);
    ctx.fillStyle = ok ? PALETTE.gold : '#8a7a5e';
    ctx.font = '13px Georgia, serif';
    ctx.fillText(recipeCostLine(name), x + 16, ry + 18);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '12px Georgia, serif';
    ctx.fillText(r.desc, x + 16, ry + 36);
    ry += 56;
  }
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '12px Georgia, serif';
  ctx.fillText('C closes · 1/2/3 crafts at once', x + 16, y + h - 12);
  ctx.textAlign = 'left';
}

// ---------------- Title / game over ----------------

export function drawTitle(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, CONFIG.viewH);
  g.addColorStop(0, '#241a3d');
  g.addColorStop(0.6, '#3d2340');
  g.addColorStop(1, '#120b22');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
  // Ember sparks rising
  for (let i = 0; i < 40; i++) {
    const px = ((i * 173) % CONFIG.viewW);
    const py = CONFIG.viewH - ((time * (12 + (i % 5) * 6) + i * 97) % (CONFIG.viewH + 40));
    ctx.globalAlpha = 0.25 + ((i % 4) / 4) * 0.5;
    ctx.fillStyle = i % 3 === 0 ? '#ffb347' : '#ff7b2f';
    ctx.beginPath(); ctx.arc(px, py, 2 + (i % 3), 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Campfire silhouette glow, bottom centre
  const fg = ctx.createRadialGradient(640, 620, 10, 640, 620, 260);
  fg.addColorStop(0, 'rgba(255, 140, 60, 0.5)');
  fg.addColorStop(1, 'rgba(255, 140, 60, 0)');
  ctx.fillStyle = fg;
  ctx.beginPath(); ctx.arc(640, 620, 260, 0, TAU); ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 96px Georgia, serif';
  ctx.fillText('EMBERFALL', CONFIG.viewW / 2, 250);
  ctx.fillStyle = '#f5ead2';
  ctx.font = 'italic 30px Georgia, serif';
  ctx.fillText('Survive the Long Dark', CONFIG.viewW / 2, 300);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '17px Georgia, serif';
  ctx.fillText('Ember is your light, your life, and your coin. Spend it well.', CONFIG.viewW / 2, 340);

  // Controls panel, right side
  ctx.fillStyle = 'rgba(16, 12, 28, 0.75)';
  roundRect(ctx, CONFIG.viewW / 2 - 300, 380, 600, 130, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '15px Georgia, serif';
  const lines = [
    'WASD move · mouse aims · Click / Space chops the axe',
    'Gather wood, stone, ember and berries — then craft: 1 campfire · 2 fence · 3 spear',
    'Q eats a berry · E burns 5 ember into lantern light · C craft menu · M mute',
    'Day is for gathering. At night the wraiths hunt your light.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, CONFIG.viewW / 2, 408 + i * 26));

  const pulse = 0.6 + Math.sin(time * 3) * 0.4;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('— PRESS ENTER TO BEGIN —', CONFIG.viewW / 2, 580);
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '13px Georgia, serif';
  ctx.fillText('A complete survival game · day & night · craft · wraiths · 120-second days', CONFIG.viewW / 2, 660);
}

export function drawGameOver(ctx, world, time) {
  ctx.fillStyle = 'rgba(8, 4, 18, 0.82)';
  ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5d5d';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('THE DARK TOOK YOU', CONFIG.viewW / 2, 280);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '22px Georgia, serif';
  const score = (world.day - 1) * 100 + world.banished * CONFIG.wraithScore + world.gathered;
  ctx.fillText(`You survived ${world.day - 1} day${world.day - 1 === 1 ? '' : 's'}  ·  banished ${world.banished} wraith${world.banished === 1 ? '' : 's'}  ·  gathered ${world.gathered}`, CONFIG.viewW / 2, 340);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText(`SCORE  ${score}`, CONFIG.viewW / 2, 400);
  const pulse = 0.6 + Math.sin(time * 3) * 0.4;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#f5ead2';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText('Press R to light the lantern again', CONFIG.viewW / 2, 470);
  ctx.globalAlpha = 1;
}
