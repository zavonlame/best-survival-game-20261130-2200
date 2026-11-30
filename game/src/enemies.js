// Emberfall's night creatures: ashwraiths, the smoke that walks. They rise
// at nightfall from the dark edges of the map, hunt the player's warmth, and
// will not cross the light of a lit campfire. At dawn they burn away.
import { WRAITHS, NIGHT_SPAWN_INTERVAL, NIGHT_SPAWN_CAP, WRAITH_REPEL, CAMPFIRE_LIGHT } from './config.js';
import { makeRng, roll, pick } from './random.js';
import { WORLD_W, WORLD_H } from './config.js';

export function makeEnemyManager(seed) {
  return {
    rng: makeRng(seed + 101),
    wraiths: [],
    spawnTimer: 0,
    spawnedTonight: 0,
    nightNumber: 0,
  };
}

function spawnPoint(mgr, player) {
  // Rise from a dark edge, never on top of the player.
  for (let tries = 0; tries < 12; tries++) {
    const edge = Math.floor(mgr.rng() * 4);
    let x, y;
    if (edge === 0) { x = roll(mgr.rng, 60, WORLD_W - 60); y = 60; }
    else if (edge === 1) { x = roll(mgr.rng, 60, WORLD_W - 60); y = WORLD_H - 60; }
    else if (edge === 2) { x = 60; y = roll(mgr.rng, 60, WORLD_H - 60); }
    else { x = WORLD_W - 60; y = roll(mgr.rng, 60, WORLD_H - 60); }
    const dx = x - player.x, dy = y - player.y;
    if (dx * dx + dy * dy > 500 * 500) return { x, y };
  }
  return { x: 80, y: 80 };
}

export function updateEnemies(mgr, world, player, clock, dt) {
  const events = [];
  const isNight = clock.phase === 'night';
  if (isNight && clock.night !== mgr.nightNumber) {
    mgr.nightNumber = clock.night;
    mgr.spawnedTonight = 0;
    mgr.spawnTimer = 2;
  }
  if (isNight) {
    const cap = NIGHT_SPAWN_CAP + Math.min(4, clock.night - 1);
    mgr.spawnTimer -= dt;
    if (mgr.spawnTimer <= 0 && mgr.wraiths.length < cap) {
      mgr.spawnTimer = NIGHT_SPAWN_INTERVAL;
      const kind = mgr.rng() < 0.72 ? 'wisp' : 'brute';
      const at = spawnPoint(mgr, player);
      mgr.wraiths.push({
        kind, x: at.x, y: at.y,
        hp: WRAITHS[kind].hp, maxHp: WRAITHS[kind].hp,
        phase: mgr.rng() * 6.28, hitFlash: 0, attackCd: 0, wobble: mgr.rng() * 6.28,
      });
      mgr.spawnedTonight++;
    }
  }
  // Dawn burns them away; a wraith that survives the night is gone by morning.
  if (clock.phase === 'day' && mgr.wraiths.length > 0) {
    events.push({ event: 'dawn-clears', count: mgr.wraiths.length });
    mgr.wraiths.length = 0;
  }

  for (const w of mgr.wraiths) {
    const spec = WRAITHS[w.kind];
    const dx = player.x - w.x, dy = player.y - w.y;
    const dist = Math.hypot(dx, dy) || 1;
    // A lit campfire holds them off: they circle its edge instead of crossing.
    let repelled = false;
    for (const s of world.structures) {
      if (s.kind !== 'campfire' || !s.lit) continue;
      const fx = w.x - s.x, fy = w.y - s.y;
      const fd = Math.hypot(fx, fy);
      if (fd < WRAITH_REPEL) {
        repelled = true;
        const push = (WRAITH_REPEL - fd) / WRAITH_REPEL;
        w.x -= (fx / (fd || 1)) * push * spec.speed * dt * 1.6;
        w.y -= (fy / (fd || 1)) * push * spec.speed * dt * 1.6;
      }
    }
    if (!repelled) {
      w.wobble += dt * 2.2;
      const wob = Math.sin(w.wobble) * 0.35;
      const px = dx / dist, py = dy / dist;
      const mx = px * Math.cos(wob) - py * Math.sin(wob);
      const my = px * Math.sin(wob) + py * Math.cos(wob);
      w.x += mx * spec.speed * dt;
      w.y += my * spec.speed * dt;
    }
    w.phase += dt * 5;
    if (w.hitFlash > 0) w.hitFlash -= dt;
    if (w.attackCd > 0) w.attackCd -= dt;
    if (dist < spec.radius + 18 && w.attackCd <= 0) {
      w.attackCd = 1.1;
      events.push({ event: 'wraith-hit', wraith: w, damage: spec.damage });
    }
  }
  return events;
}

// A swing that lands on a wraith: returns the ones it hit.
export function applySwing(mgr, arc, damage) {
  const hit = [];
  for (const w of mgr.wraiths) {
    const dx = w.x - arc.x, dy = w.y - arc.y;
    const rr = arc.r + WRAITHS[w.kind].radius;
    if (dx * dx + dy * dy < rr * rr) {
      w.hp -= damage;
      w.hitFlash = 0.18;
      hit.push(w);
    }
  }
  mgr.wraiths = mgr.wraiths.filter((w) => w.hp > 0);
  return hit;
}
