// Emberfall's look: one canvas, hand-drawn shapes, warm light against the
// dark. The camera follows the survivor; a darkness layer with holes cut for
// every light source turns day into night.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, DAY_LENGTH, DAY_END, DUSK_END, NIGHT_END,
  CAMPFIRE_LIGHT, TORCH_LIGHT, PLAYER_LIGHT, RECIPES, ITEM_LABELS, WIN_DAY } from './config.js';
import { cellHash } from './random.js';
import { inCircle } from './world.js';

const GROUND = ['#4a7a3d', '#437036', '#527f42', '#3d6b35'];
const DIRT = '#7a5c38';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function lightLevel(time) {
  // 1 at noon, 0 in the deep night, eased through dusk and dawn.
  if (time < DAY_END) return 1;
  if (time < DUSK_END) return 1 - (time - DAY_END) / (DUSK_END - DAY_END);
  if (time < NIGHT_END) return 0;
  return (time - NIGHT_END) / (DAY_LENGTH - NIGHT_END);
}

export function drawGame(ctx, g) {
  const cam = cameraFor(g);
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawGround(ctx, g, cam);
  drawPond(ctx, g);
  drawStoneCircle(ctx, g);
  drawDecor(ctx, g, cam);
  drawStructures(ctx, g);
  drawNodes(ctx, g, cam);
  drawPlayer(ctx, g);
  drawWraiths(ctx, g);
  drawParticles(ctx, g);
  ctx.restore();
  drawLighting(ctx, g, cam);
  if (g.weather.raining) drawRain(ctx, g);
  drawHUD(ctx, g);
  if (g.screen === 'title') drawTitle(ctx, g);
  if (g.screen === 'paused') drawPaused(ctx);
  if (g.screen === 'over') drawEndScreen(ctx, g, false);
  if (g.screen === 'win') drawEndScreen(ctx, g, true);
}

function cameraFor(g) {
  const p = g.player;
  const x = Math.max(0, Math.min(WORLD_W - VIEW_W, p.x - VIEW_W / 2));
  const y = Math.max(0, Math.min(WORLD_H - VIEW_H, p.y - VIEW_H / 2));
  return { x, y };
}

// --- the world -----------------------------------------------------------------

function drawGround(ctx, g, cam) {
  ctx.fillStyle = '#3f6d36';
  ctx.fillRect(cam.x - 20, cam.y - 20, VIEW_W + 40, VIEW_H + 40);
  // Patchwork meadow: stable hashed cells so the ground never shimmers.
  const cell = 130;
  const x0 = Math.max(0, Math.floor(cam.x / cell) - 1);
  const y0 = Math.max(0, Math.floor(cam.y / cell) - 1);
  const x1 = Math.min(Math.ceil((cam.x + VIEW_W) / cell) + 1, Math.ceil(WORLD_W / cell));
  const y1 = Math.min(Math.ceil((cam.y + VIEW_H) / cell) + 1, Math.ceil(WORLD_H / cell));
  for (let cy = y0; cy < y1; cy++) {
    for (let cx = x0; cx < x1; cx++) {
      const h = cellHash(cx, cy, g.world.seed);
      if (h < 0.55) continue;
      ctx.fillStyle = GROUND[Math.floor(h * 4) % 4];
      ctx.globalAlpha = 0.25 + h * 0.3;
      ctx.beginPath();
      ctx.ellipse(cx * cell + 65, cy * cell + 65, 60 + h * 40, 42 + h * 30, h * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // A worn dirt path from the spawn to the stone circle, for navigation.
  ctx.strokeStyle = DIRT;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 34;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(g.world.spawn.x, g.world.spawn.y);
  ctx.quadraticCurveTo(1650, 900, g.world.circle.x, g.world.circle.y + 60);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawPond(ctx, g) {
  const p = g.world.pond;
  ctx.fillStyle = '#2e6f8e';
  ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3b86a8';
  ctx.beginPath(); ctx.ellipse(p.x - 20, p.y - 12, p.rx - 34, p.ry - 26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(p.x - 40, p.y + 20, 120, 26, 0.2, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(p.x + 70, p.y - 40, 90, 20, -0.3, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#dfe9c8';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('STILLWATER POND', p.x, p.y - p.ry - 12);
}

function drawStoneCircle(ctx, g) {
  const c = g.world.circle;
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath(); ctx.ellipse(c.x, c.y + 14, c.r + 26, c.r * 0.55 + 20, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c9b98a';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4;
    const sx = c.x + Math.cos(a) * c.r, sy = c.y + Math.sin(a) * c.r * 0.62;
    ctx.fillStyle = '#8d8578';
    ctx.beginPath();
    ctx.moveTo(sx - 12, sy + 16); ctx.lineTo(sx - 8, sy - 34); ctx.lineTo(sx + 8, sy - 34); ctx.lineTo(sx + 12, sy + 16);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a89c86';
    ctx.beginPath();
    ctx.moveTo(sx - 8, sy - 34); ctx.lineTo(sx, sy - 44); ctx.lineTo(sx + 8, sy - 34);
    ctx.closePath(); ctx.fill();
  }
  if (!g.world.beaconLit) {
    ctx.fillStyle = '#e8dcc0';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE STONE CIRCLE — LIGHT THE BEACON HERE', c.x, c.y - c.r - 18);
  }
}

function drawDecor(ctx, g, cam) {
  for (const d of g.world.decor) {
    if (d.x < cam.x - 40 || d.x > cam.x + VIEW_W + 40 || d.y < cam.y - 40 || d.y > cam.y + VIEW_H + 40) continue;
    if (d.kind === 'tuft') {
      ctx.strokeStyle = '#5d8f47';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 4, d.y - 10);
      ctx.moveTo(d.x, d.y); ctx.lineTo(d.x, d.y - 12);
      ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + 4, d.y - 10);
      ctx.stroke();
    } else if (d.kind === 'pebble') {
      ctx.fillStyle = '#7c7a6e';
      ctx.beginPath(); ctx.ellipse(d.x, d.y, 5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = d.phase > 3 ? '#e8a2c0' : '#f2d06b';
      ctx.beginPath(); ctx.arc(d.x, d.y, 3.5, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// --- nodes, structures, creatures ----------------------------------------------

function drawNodes(ctx, g, cam) {
  for (const n of g.world.nodes) {
    if (n.hp <= 0) continue;
    if (n.x < cam.x - 80 || n.x > cam.x + VIEW_W + 80 || n.y < cam.y - 80 || n.y > cam.y + VIEW_H + 80) continue;
    const t = g.animTime;
    if (n.kind === 'tree') {
      const sway = Math.sin(t * 0.8 + n.sway) * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(n.x + 4, n.y + 8, 26, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6b4a2b';
      ctx.fillRect(n.x - 5, n.y - 6, 10, 22);
      if (n.variety === 'pine') {
        ctx.fillStyle = n.hp < n.maxHp ? '#2f5a2e' : '#2e6b2f';
        for (let i = 0; i < 3; i++) {
          const w = 44 - i * 11, y = n.y - 8 - i * 22;
          ctx.beginPath();
          ctx.moveTo(n.x - w / 2 + sway * (i + 1) * 0.3, y + 14);
          ctx.lineTo(n.x + sway * (i + 1) * 0.3, y - 18);
          ctx.lineTo(n.x + w / 2 + sway * (i + 1) * 0.3, y + 14);
          ctx.closePath(); ctx.fill();
        }
      } else {
        ctx.fillStyle = n.hp < n.maxHp ? '#4a7a2e' : '#5d8f3a';
        ctx.beginPath(); ctx.arc(n.x - 16 + sway, n.y - 22, 20, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(n.x + 16 + sway, n.y - 22, 20, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(n.x + sway, n.y - 38, 24, 0, Math.PI * 2); ctx.fill();
      }
      if (n.hp < n.maxHp) {
        ctx.strokeStyle = '#3a2c18'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(n.x - 8, n.y + 2); ctx.lineTo(n.x + 8, n.y - 8); ctx.stroke();
      }
    } else if (n.kind === 'rock') {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(n.x + 3, n.y + 8, 24, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = n.variety === 'mossy' ? '#7d8a72' : '#8d8a82';
      ctx.beginPath();
      ctx.moveTo(n.x - 22, n.y + 8); ctx.lineTo(n.x - 14, n.y - 16);
      ctx.lineTo(n.x + 6, n.y - 24); ctx.lineTo(n.x + 22, n.y - 4); ctx.lineTo(n.x + 16, n.y + 10);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.moveTo(n.x - 12, n.y - 14); ctx.lineTo(n.x + 4, n.y - 22); ctx.lineTo(n.x + 12, n.y - 12); ctx.closePath(); ctx.fill();
    } else if (n.kind === 'bush') {
      ctx.fillStyle = '#2f5d2a';
      ctx.beginPath(); ctx.arc(n.x - 12, n.y, 14, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(n.x + 12, n.y, 14, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(n.x, n.y - 10, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d6455a';
      const berries = [[-10, -4], [4, -14], [12, 2], [-2, 6]];
      for (const [bx, by] of berries) { ctx.beginPath(); ctx.arc(n.x + bx, n.y + by, 3.5, 0, Math.PI * 2); ctx.fill(); }
    } else if (n.kind === 'flint') {
      ctx.fillStyle = '#3c3a38';
      ctx.beginPath(); ctx.moveTo(n.x - 12, n.y + 6); ctx.lineTo(n.x - 6, n.y - 10); ctx.lineTo(n.x + 8, n.y - 12); ctx.lineTo(n.x + 13, n.y + 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.moveTo(n.x - 5, n.y - 8); ctx.lineTo(n.x + 6, n.y - 10); ctx.lineTo(n.x + 2, n.y - 2); ctx.closePath(); ctx.fill();
    }
    // Damage ticks: a node the player has worked shows its wear.
    if (n.hp < n.maxHp && n.kind !== 'bush') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('·'.repeat(n.maxHp - n.hp), n.x, n.y - 34);
    }
  }
}

function drawStructures(ctx, g) {
  for (const s of g.world.structures) {
    if (s.kind === 'campfire') {
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath(); ctx.ellipse(s.x, s.y + 12, 34, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5a4026'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(s.x - 20, s.y + 8); ctx.lineTo(s.x + 20, s.y - 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s.x + 20, s.y + 8); ctx.lineTo(s.x - 20, s.y - 4); ctx.stroke();
      ctx.fillStyle = '#4a4a4a';
      ctx.beginPath(); ctx.arc(s.x - 16, s.y + 10, 6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s.x + 16, s.y + 10, 6, 0, Math.PI * 2); ctx.fill();
      if (s.lit) {
        const f = 1 + Math.sin(g.animTime * 9 + s.x) * 0.12;
        const grad = ctx.createRadialGradient(s.x, s.y - 8, 2, s.x, s.y - 8, 46 * f);
        grad.addColorStop(0, 'rgba(255,220,120,0.9)');
        grad.addColorStop(0.5, 'rgba(255,140,50,0.55)');
        grad.addColorStop(1, 'rgba(255,80,20,0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(s.x, s.y - 8, 46 * f, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff9a2e';
        ctx.beginPath();
        ctx.moveTo(s.x - 12, s.y + 4);
        ctx.quadraticCurveTo(s.x - 16, s.y - 22 * f, s.x, s.y - 30 * f);
        ctx.quadraticCurveTo(s.x + 16, s.y - 22 * f, s.x + 12, s.y + 4);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffd76a';
        ctx.beginPath();
        ctx.moveTo(s.x - 6, s.y + 4);
        ctx.quadraticCurveTo(s.x - 8, s.y - 12 * f, s.x, s.y - 18 * f);
        ctx.quadraticCurveTo(s.x + 8, s.y - 12 * f, s.x + 6, s.y + 4);
        ctx.closePath(); ctx.fill();
      } else {
        ctx.fillStyle = '#555';
        ctx.font = '13px Georgia, serif'; ctx.textAlign = 'center';
        ctx.fillText('cold — feed it wood (R)', s.x, s.y - 26);
      }
    } else if (s.kind === 'shelter') {
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath(); ctx.ellipse(s.x, s.y + 16, 44, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a6a3a';
      ctx.beginPath();
      ctx.moveTo(s.x - 40, s.y + 14); ctx.lineTo(s.x - 34, s.y - 34); ctx.lineTo(s.x + 34, s.y - 34); ctx.lineTo(s.x + 40, s.y + 14);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 3;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath(); ctx.moveTo(s.x + i * 14, s.y - 30); ctx.lineTo(s.x + i * 16, s.y + 12); ctx.stroke();
      }
      ctx.fillStyle = '#5d8f47';
      ctx.beginPath(); ctx.moveTo(s.x - 40, s.y + 14); ctx.lineTo(s.x - 34, s.y - 34); ctx.lineTo(s.x + 34, s.y - 34); ctx.lineTo(s.x + 40, s.y + 14); ctx.closePath();
      ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1;
    } else if (s.kind === 'beacon') {
      const f = 1 + Math.sin(g.animTime * 7) * 0.15;
      const grad = ctx.createRadialGradient(g.world.circle.x, g.world.circle.y - 60, 4, g.world.circle.x, g.world.circle.y - 60, 130 * f);
      grad.addColorStop(0, 'rgba(255,230,150,0.95)');
      grad.addColorStop(0.4, 'rgba(255,150,60,0.5)');
      grad.addColorStop(1, 'rgba(255,80,20,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(g.world.circle.x, g.world.circle.y - 60, 130 * f, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6b5a48';
      ctx.fillRect(g.world.circle.x - 16, g.world.circle.y - 40, 32, 48);
      ctx.fillStyle = '#ff9a2e';
      ctx.beginPath();
      ctx.moveTo(g.world.circle.x - 22, g.world.circle.y - 38);
      ctx.quadraticCurveTo(g.world.circle.x - 26, g.world.circle.y - 90 * f, g.world.circle.x, g.world.circle.y - 120 * f);
      ctx.quadraticCurveTo(g.world.circle.x + 26, g.world.circle.y - 90 * f, g.world.circle.x + 22, g.world.circle.y - 38);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffe9a0';
      ctx.font = 'bold 22px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('THE BEACON BURNS', g.world.circle.x, g.world.circle.y - 150);
    }
  }
}

function drawPlayer(ctx, g) {
  const p = g.player;
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 14, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak and hood: a wanderer in ember-orange, readable at a glance.
  ctx.fillStyle = p.hurtFlash > 0 ? '#ff6b5e' : '#c65a1e';
  ctx.beginPath();
  ctx.moveTo(p.x - 14, p.y + 12);
  ctx.quadraticCurveTo(p.x - 16, p.y - 12, p.x, p.y - 16);
  ctx.quadraticCurveTo(p.x + 16, p.y - 12, p.x + 14, p.y + 12);
  ctx.quadraticCurveTo(p.x, p.y + 18, p.x - 14, p.y + 12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a3d12';
  ctx.beginPath(); ctx.arc(p.x, p.y - 16, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2d8a0';
  ctx.beginPath(); ctx.arc(p.x + p.facing * 3, p.y - 16, 5, 0, Math.PI * 2); ctx.fill();
  // Torch in hand, when lit.
  if (p.torchLit) {
    const tx = p.x + p.facing * 20, ty = p.y - 6 + bob;
    ctx.strokeStyle = '#5a4026'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(p.x + p.facing * 12, p.y + 4); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.fillStyle = '#ffb52e';
    ctx.beginPath(); ctx.arc(tx, ty - 6, 7 + Math.sin(g.animTime * 10) * 1.5, 0, Math.PI * 2); ctx.fill();
  }
  // The swing arc, so a hit reads instantly.
  if (p.swing > 0) {
    const prog = 1 - p.swing / p.swingMax;
    const a0 = p.facing > 0 ? -1.1 : Math.PI - 1.1;
    ctx.strokeStyle = 'rgba(255,240,180,0.9)';
    ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 52, a0 + prog * 1.4, a0 + prog * 1.4 + 0.9);
    ctx.stroke();
  }
  // Gathering progress ring above the head.
  if (p.gather) {
    const frac = p.gather.t / p.gather.need;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(p.x, p.y - 34, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(p.x, p.y - 34, 13, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(p.gather.node.kind === 'tree' ? 'CHOPPING' : p.gather.node.kind === 'rock' ? 'MINING' : p.gather.node.kind === 'bush' ? 'PICKING' : 'PRYING', p.x, p.y - 52);
  }
}

function drawWraiths(ctx, g) {
  for (const w of g.enemies.wraiths) {
    const big = w.kind === 'brute';
    const r = big ? 20 : 13;
    const bob = Math.sin(w.phase) * 3;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(w.x, w.y + r, r, r * 0.35, 0, 0, Math.PI * 2); ctx.fill();
    // Smoke body: three stacked blobs, darker than the night around them.
    ctx.fillStyle = w.hitFlash > 0 ? '#7a5a8a' : '#241a30';
    ctx.beginPath(); ctx.arc(w.x, w.y - 6 + bob, r, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(w.x - r * 0.6, w.y + 4, r * 0.7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(w.x + r * 0.6, w.y + 4, r * 0.7, 0, Math.PI * 2); ctx.fill();
    // Glowing eyes — the thing you spot first in the dark.
    const eye = big ? '#ff5a3c' : '#b78cff';
    ctx.fillStyle = eye;
    ctx.beginPath(); ctx.arc(w.x - 5, w.y - 9 + bob, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(w.x + 5, w.y - 9 + bob, 2.6, 0, Math.PI * 2); ctx.fill();
    if (w.hp < w.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(w.x - 16, w.y - r - 14, 32, 5);
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(w.x - 16, w.y - r - 14, 32 * (w.hp / w.maxHp), 5);
    }
  }
}

function drawParticles(ctx, g) {
  for (const pt of g.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    if (pt.kind === 'ember') {
      ctx.fillStyle = '#ffb52e';
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2); ctx.fill();
    } else if (pt.kind === 'leaf') {
      ctx.fillStyle = '#7fb069';
      ctx.fillRect(pt.x, pt.y, 4, 2);
    } else if (pt.kind === 'spark') {
      ctx.fillStyle = '#ffe9a0';
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 2, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// --- light, weather -----------------------------------------------------------------

function drawLighting(ctx, g, cam) {
  const light = lightLevel(g.time);
  if (light >= 0.99 && !g.weather.raining) return;
  const dark = 0.82 * (1 - light);
  const off = document.createElement('canvas');
  off.width = VIEW_W; off.height = VIEW_H;
  const octx = off.getContext('2d');
  octx.fillStyle = `rgba(8,10,26,${dark})`;
  octx.fillRect(0, 0, VIEW_W, VIEW_H);
  octx.globalCompositeOperation = 'destination-out';
  const holes = [];
  holes.push({ x: g.player.x - cam.x, y: g.player.y - cam.y, r: PLAYER_LIGHT + 30 * light });
  if (g.player.torchLit) holes.push({ x: g.player.x - cam.x, y: g.player.y - cam.y, r: TORCH_LIGHT });
  for (const s of g.world.structures) {
    if (s.kind === 'campfire' && s.lit) holes.push({ x: s.x - cam.x, y: s.y - cam.y, r: CAMPFIRE_LIGHT });
    if (s.kind === 'beacon') holes.push({ x: s.x - cam.x, y: s.y - cam.y, r: 420 });
  }
  for (const h of holes) {
    const grad = octx.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.r);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.7, 'rgba(0,0,0,0.85)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    octx.fillStyle = grad;
    octx.beginPath(); octx.arc(h.x, h.y, h.r, 0, Math.PI * 2); octx.fill();
  }
  ctx.drawImage(off, 0, 0);
}

function drawRain(ctx, g) {
  ctx.strokeStyle = 'rgba(180,200,230,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const d of g.weather.drops) {
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - 4, d.y + 14);
  }
  ctx.stroke();
}

// --- HUD -----------------------------------------------------------------

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(10,14,10,0.72)';
  rr(ctx, x - 2, y - 2, w + 4, h + 4, 6); ctx.fill();
  ctx.fillStyle = '#2a2a22';
  rr(ctx, x, y, w, h, 4); ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0) { rr(ctx, x, y, Math.max(6, w * frac), h, 4); ctx.fill(); }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h / 2 + 4);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 6, y + h / 2 + 4);
  ctx.textAlign = 'left';
}

function drawHUD(ctx, g) {
  const p = g.player;
  // Top-left: health, hunger, warmth.
  ctx.fillStyle = 'rgba(10,14,10,0.55)';
  rr(ctx, 12, 10, 300, 86, 10); ctx.fill();
  bar(ctx, 22, 20, 280, 20, p.hp / 100, '#c0392b', '♥ HEALTH', `${Math.ceil(p.hp)}`);
  bar(ctx, 22, 46, 280, 20, p.hunger / 100, '#d68910', '🍖 HUNGER', `${Math.ceil(p.hunger)}`);
  ctx.fillStyle = p.freezing ? '#7fb3e8' : p.warm ? '#ffb52e' : '#cfd8dc';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText(p.freezing ? '❄ FREEZING — find warmth!' : p.warm ? '🔥 Warm' : '○ Cold', 24, 86);

  // Top-center: day counter and the sun/moon dial.
  ctx.fillStyle = 'rgba(10,14,10,0.55)';
  rr(ctx, VIEW_W / 2 - 130, 10, 260, 56, 10); ctx.fill();
  ctx.fillStyle = '#ffe9a0';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`DAY ${g.day} / ${WIN_DAY}`, VIEW_W / 2, 32);
  const cx = VIEW_W / 2, cy = 54;
  ctx.strokeStyle = '#8a8a7a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy + 8, 26, Math.PI, 0); ctx.stroke();
  const ang = Math.PI + (g.time / DAY_LENGTH) * Math.PI;
  const sx = cx + Math.cos(ang) * 26, sy = cy + 8 + Math.sin(ang) * 26;
  ctx.fillStyle = g.clock.phase === 'night' ? '#e8e4c8' : '#ffcf4d';
  ctx.beginPath(); ctx.arc(sx, sy, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#cfd8dc';
  ctx.font = '12px Georgia, serif';
  ctx.fillText(g.clock.phase.toUpperCase(), cx, 82);
  ctx.textAlign = 'left';

  // Top-right: the current objective, sized to fit its own text.
  ctx.fillStyle = 'rgba(10,14,10,0.55)';
  const obj = g.objective;
  let objFont = 14;
  ctx.font = `bold ${objFont}px Georgia, serif`;
  let ow = ctx.measureText('★ ' + obj).width + 28;
  if (ow > 440) { objFont = 12; ctx.font = `bold ${objFont}px Georgia, serif`; ow = ctx.measureText('★ ' + obj).width + 28; }
  ow = Math.min(440, ow);
  rr(ctx, VIEW_W - ow - 12, 10, ow, 34, 8); ctx.fill();
  ctx.fillStyle = '#ffe9a0';
  ctx.fillText('★ ' + obj, VIEW_W - ow + 2, 32);

  // Bottom: inventory hotbar, in the same art as the world.
  const items = [
    ['wood', '🪵'], ['stone', '🪨'], ['berry', '🫐'], ['flint', '◆'], ['meal', '🍲'],
  ];
  const slot = 54, gap = 8;
  const totalW = items.length * (slot + gap) + 2 * (slot + gap);
  let bx = VIEW_W / 2 - totalW / 2;
  const by = VIEW_H - 66;
  items.forEach(([key, icon], i) => {
    ctx.fillStyle = 'rgba(10,14,10,0.72)';
    rr(ctx, bx, by, slot, slot, 8); ctx.fill();
    ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 2;
    rr(ctx, bx, by, slot, slot, 8); ctx.stroke();
    ctx.font = '22px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(icon, bx + slot / 2, by + 26);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText(String(p.inv[key] ?? 0), bx + slot / 2, by + 46);
    ctx.fillStyle = '#cfd8dc'; ctx.font = '10px Georgia, serif';
    ctx.fillText(ITEM_LABELS[key].toUpperCase(), bx + slot / 2, by + 62);
    bx += slot + gap;
  });
  // Tools: axe and torch, with their keys.
  const tools = [
    ['axe', '🪓', p.tools.axe, '1'],
    ['torch', '🔦', p.tools.torch, 'T'],
  ];
  for (const [key, icon, owned, kbd] of tools) {
    ctx.fillStyle = owned ? 'rgba(60,44,16,0.85)' : 'rgba(10,14,10,0.5)';
    rr(ctx, bx, by, slot, slot, 8); ctx.fill();
    ctx.strokeStyle = owned ? '#ffb52e' : '#555'; ctx.lineWidth = 2;
    rr(ctx, bx, by, slot, slot, 8); ctx.stroke();
    ctx.globalAlpha = owned ? 1 : 0.35;
    ctx.font = '22px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(icon, bx + slot / 2, by + 26);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px Georgia, serif';
    ctx.fillText(owned ? (key === 'torch' && p.torchLit ? 'LIT' : '✓') : '—', bx + slot / 2, by + 46);
    ctx.fillStyle = '#cfd8dc'; ctx.font = '10px Georgia, serif';
    ctx.fillText(kbd, bx + slot / 2, by + 62);
    ctx.globalAlpha = 1;
    bx += slot + gap;
  }

  // Interaction hint, above the hotbar.
  if (g.hint) {
    ctx.fillStyle = 'rgba(10,14,10,0.72)';
    ctx.font = 'bold 15px Georgia, serif';
    const w = ctx.measureText(g.hint).width + 28;
    rr(ctx, VIEW_W / 2 - w / 2, by - 38, w, 28, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.fillText(g.hint, VIEW_W / 2, by - 18);
    ctx.textAlign = 'left';
  }

  // Crafting panel, right side.
  if (g.craftingOpen) drawCrafting(ctx, g);

  // Toasts, stacked bottom-center above the hotbar.
  let ty = VIEW_H - 120;
  for (let i = g.toasts.length - 1; i >= 0; i--) {
    const t = g.toasts[i];
    ctx.globalAlpha = Math.min(1, t.life * 2);
    ctx.fillStyle = 'rgba(10,14,10,0.8)';
    ctx.font = '14px Georgia, serif';
    const w = ctx.measureText(t.text).width + 24;
    rr(ctx, VIEW_W / 2 - w / 2, ty - 22, w, 24, 6); ctx.fill();
    ctx.fillStyle = '#ffe9a0'; ctx.textAlign = 'center';
    ctx.fillText(t.text, VIEW_W / 2, ty - 5);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
    ty -= 28;
  }

  // Night warning banner.
  if (g.clock.phase === 'night' && g.nightBanner > 0) {
    ctx.globalAlpha = Math.min(1, g.nightBanner);
    ctx.fillStyle = 'rgba(10,8,24,0.72)';
    rr(ctx, VIEW_W / 2 - 320, 104, 640, 66, 10); ctx.fill();
    ctx.fillStyle = '#e8dcff';
    ctx.font = 'bold 24px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('🌙 NIGHT FALLS — THE ASHWRAITHS WAKE', VIEW_W / 2, 130);
    ctx.font = '15px Georgia, serif';
    ctx.fillStyle = '#d8c8ff';
    ctx.fillText('Stay in the firelight. They cannot cross it.', VIEW_W / 2, 156);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
  if (g.weather.raining) {
    ctx.fillStyle = '#bcd2e8';
    ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'right';
    ctx.fillText('🌧 Rain — fires burn down faster', VIEW_W - 16, 60);
    ctx.textAlign = 'left';
  }
}

function drawCrafting(ctx, g) {
  const p = g.player;
  const x = VIEW_W - 330, y = 120, w = 314;
  const rowH = 52;
  const h = 34 + RECIPES.length * rowH + 10;
  ctx.fillStyle = 'rgba(12,16,12,0.88)';
  rr(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 10); ctx.stroke();
  ctx.fillStyle = '#ffe9a0'; ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText('CRAFTING  (C to close)', x + 14, y + 24);
  RECIPES.forEach((r, i) => {
    const ry = y + 34 + i * rowH;
    const afford = canAffordLocal(p, r);
    const blocked = r.needsCircle ? !inCircle(g.world, p.x, p.y) : false;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.08)';
    rr(ctx, x + 8, ry, w - 16, rowH - 6, 6); ctx.fill();
    ctx.fillStyle = afford && !blocked ? '#fff' : '#8a8a7a';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText(`${i + 1}. ${r.label}`, x + 16, ry + 18);
    ctx.font = '12px Georgia, serif';
    ctx.fillStyle = '#cfd8dc';
    ctx.fillText(`${r.hint} — ${costTextLocal(r.cost)}`, x + 16, ry + 36);
    if (!afford) { ctx.fillStyle = '#c0392b'; ctx.fillText('need more', x + w - 78, ry + 18); }
    else if (blocked) { ctx.fillStyle = '#c0392b'; ctx.fillText('go to circle', x + w - 88, ry + 18); }
  });
  ctx.fillStyle = '#cfd8dc'; ctx.font = '12px Georgia, serif';
  ctx.fillText('Press 1–6 to craft, F to eat berries, Q for a meal.', x + 14, y + h - 8);
}

function canAffordLocal(p, r) {
  return Object.entries(r.cost).every(([k, v]) => (p.inv[k] ?? 0) >= v);
}
function costTextLocal(cost) {
  return Object.entries(cost).map(([k, v]) => `${v} ${k}`).join(' + ');
}

// --- screens -----------------------------------------------------------------

function drawTitle(ctx, g) {
  ctx.fillStyle = 'rgba(8,12,8,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb52e';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBERFALL', VIEW_W / 2, 180);
  ctx.fillStyle = '#ffe9a0';
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('Survive the Ashen Wilds', VIEW_W / 2, 220);
  ctx.fillStyle = '#e8e0c8';
  ctx.font = '17px Georgia, serif';
  ctx.fillText('The valley is quiet by day — but the ashwraiths walk at night.', VIEW_W / 2, 268);
  ctx.fillText('Gather wood, stone and berries. Craft a campfire, a lean-to, a torch.', VIEW_W / 2, 296);
  ctx.fillText('Survive 5 days — or light the beacon at the stone circle and be rescued.', VIEW_W / 2, 324);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText('WASD / Arrows — move      E — gather      Click — strike', VIEW_W / 2, 392);
  ctx.fillText('C — crafting      F — eat berries      Q — eat meal      R — feed fire', VIEW_W / 2, 420);
  ctx.fillText('T — torch      M — mute      P — pause', VIEW_W / 2, 448);
  ctx.fillStyle = '#ffb52e';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText(g.startPulse > 0.5 ? '— CLICK OR PRESS ENTER TO BEGIN —' : 'CLICK OR PRESS ENTER TO BEGIN', VIEW_W / 2, 520);
  ctx.textAlign = 'left';
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,12,8,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 40px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.font = '16px Georgia, serif';
  ctx.fillText('Press P to keep surviving', VIEW_W / 2, VIEW_H / 2 + 26);
  ctx.textAlign = 'left';
}

function drawEndScreen(ctx, g, won) {
  ctx.fillStyle = won ? 'rgba(20,16,4,0.78)' : 'rgba(12,4,4,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffb52e' : '#e74c3c';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(won ? 'YOU SURVIVED!' : 'THE WILDS CLAIM YOU', VIEW_W / 2, 220);
  ctx.fillStyle = '#e8e0c8';
  ctx.font = '19px Georgia, serif';
  ctx.fillText(won ? g.winText : 'Dawn will come without you. The valley keeps its silence.', VIEW_W / 2, 268);
  ctx.font = '17px Georgia, serif';
  ctx.fillText(`Days survived: ${g.day}      Wraiths driven off: ${g.stats.wraithsSlain}      Things gathered: ${g.stats.gathered}`, VIEW_W / 2, 330);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('Press R to try again', VIEW_W / 2, 420);
  ctx.textAlign = 'left';
}
