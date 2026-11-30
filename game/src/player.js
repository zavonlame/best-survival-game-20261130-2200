// Emberfall's survivor: movement, gathering, eating, fighting, warmth and
// the slow drain of hunger. The player object is plain data; this file owns
// how it changes, and render.js owns how it looks.
import {
  PLAYER_SPEED, PLAYER_RADIUS, PLAYER_MAX_HP, PLAYER_MAX_HUNGER,
  HUNGER_DRAIN_PER_SEC, STARVE_HP_PER_SEC, COLD_HP_PER_SEC, COLD_GRACE_SEC,
  GATHER, GATHER_RANGE, AXE_GATHER_MULT, AXE_DAMAGE, FIST_DAMAGE,
  AXE_SWING_SEC, FIST_SWING_SEC, BERRY_HUNGER, MEAL_HUNGER, MEAL_HEAL,
  SHELTER_HEAL_PER_SEC, CAMPFIRE_LIGHT,
} from './config.js';
import { nearestNode, inCircle, blockedAt } from './world.js';

export function makePlayer(world) {
  return {
    x: world.spawn.x, y: world.spawn.y,
    facing: 1, moving: false,
    hp: PLAYER_MAX_HP, hunger: PLAYER_MAX_HUNGER,
    inv: { wood: 0, stone: 0, berry: 0, flint: 0, meal: 0 },
    tools: { axe: false, torch: false },
    torchLit: false,
    swing: 0, swingMax: 0, swingHit: false,
    gather: null,           // { node, t, need } while holding E
    warm: true,             // near a lit fire, a torch, or shelter
    freezing: false,
    hurtFlash: 0,
    walkPhase: 0,
  };
}

export function hasAxe(p) { return p.tools.axe; }
export function hasTorch(p) { return p.tools.torch; }

function nearestWarmth(world, p) {
  if (p.torchLit) return true;
  for (const s of world.structures) {
    if (s.kind === 'campfire' && s.lit) {
      const dx = s.x - p.x, dy = s.y - p.y;
      if (dx * dx + dy * dy < CAMPFIRE_LIGHT * CAMPFIRE_LIGHT) return true;
    }
    if (s.kind === 'shelter') {
      const dx = s.x - p.x, dy = s.y - p.y;
      if (dx * dx + dy * dy < 130 * 130) return true;
    }
  }
  return false;
}

export function updatePlayer(p, world, input, dt, clock) {
  // --- movement (WASD or arrows), blocked by the world's solid things ---
  let mx = 0, my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    mx /= len; my /= len;
    p.facing = mx !== 0 ? Math.sign(mx) : p.facing;
    p.moving = true;
    p.walkPhase += dt * 11;
    const nx = p.x + mx * PLAYER_SPEED * dt;
    const ny = p.y + my * PLAYER_SPEED * dt;
    if (!blockedAt(world, nx, p.y, PLAYER_RADIUS)) p.x = nx;
    if (!blockedAt(world, p.x, ny, PLAYER_RADIUS)) p.y = ny;
    p.x = Math.max(30, Math.min(2570, p.x));
    p.y = Math.max(30, Math.min(1770, p.y));
  } else {
    p.moving = false;
  }

  // --- gathering: hold E beside a node and the progress fills ---
  const node = nearestNode(world, p.x, p.y, GATHER_RANGE);
  if (input.gather && node && p.swing <= 0) {
    if (!p.gather || p.gather.node !== node) {
      const need = GATHER[node.kind].seconds * (p.tools.axe ? AXE_GATHER_MULT : 1);
      p.gather = { node, t: 0, need };
    }
    p.gather.t += dt;
    if (p.gather.t >= p.gather.need) {
      const gain = GATHER[node.kind].yield;
      for (const [k, v] of Object.entries(gain)) p.inv[k] = (p.inv[k] ?? 0) + v;
      node.hp -= 1;
      if (node.kind === 'bush' && node.hp <= 0) node.regrow = 0;
      p.gather = null;
      return { event: 'gathered', node, gain };
    }
  } else {
    p.gather = null;
  }

  // --- swing: click (or Space) to strike with axe or fist ---
  if (p.swing > 0) p.swing -= dt;
  if (input.attack && p.swing <= 0) {
    p.swingMax = p.tools.axe ? AXE_SWING_SEC : FIST_SWING_SEC;
    p.swing = p.swingMax;
    p.swingHit = false;
  }

  // --- hunger, cold, starvation, shelter healing ---
  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN_PER_SEC * dt);
  const isNight = clock.phase === 'night';
  p.warm = nearestWarmth(world, p);
  p.freezing = isNight && !p.warm && clock.timeIntoNight > COLD_GRACE_SEC;
  if (p.hunger <= 0) p.hp -= STARVE_HP_PER_SEC * dt;
  if (p.freezing) p.hp -= COLD_HP_PER_SEC * dt;
  if (isNight && p.warm) p.hp = Math.min(PLAYER_MAX_HP, p.hp + 0.6 * dt);
  let nearShelter = false;
  for (const s of world.structures) {
    if (s.kind !== 'shelter') continue;
    const dx = s.x - p.x, dy = s.y - p.y;
    if (dx * dx + dy * dy < 130 * 130) nearShelter = true;
  }
  if (nearShelter && p.hp < PLAYER_MAX_HP) {
    p.hp = Math.min(PLAYER_MAX_HP, p.hp + SHELTER_HEAL_PER_SEC * dt);
  }
  if (p.hurtFlash > 0) p.hurtFlash -= dt;
  if (p.hp <= 0) { p.hp = 0; return { event: 'died' }; }
  return null;
}

// The swing's arc, in world space, for hit tests against wraiths and nodes.
export function swingArc(p) {
  const reach = p.tools.axe ? 78 : 56;
  const cx = p.x + p.facing * reach * 0.7;
  return { x: cx, y: p.y, r: reach * 0.75 };
}

export function swingDamage(p) {
  return p.tools.axe ? AXE_DAMAGE : FIST_DAMAGE;
}

export function eatBerry(p) {
  if ((p.inv.berry ?? 0) <= 0) return false;
  p.inv.berry -= 1;
  p.hunger = Math.min(PLAYER_MAX_HUNGER, p.hunger + BERRY_HUNGER);
  return true;
}

export function eatMeal(p) {
  if ((p.inv.meal ?? 0) <= 0) return false;
  p.inv.meal -= 1;
  p.hunger = Math.min(PLAYER_MAX_HUNGER, p.hunger + MEAL_HUNGER);
  p.hp = Math.min(PLAYER_MAX_HP, p.hp + MEAL_HEAL);
  return true;
}

export function hurtPlayer(p, damage) {
  p.hp = Math.max(0, p.hp - damage);
  p.hurtFlash = 0.35;
  return p.hp <= 0;
}
