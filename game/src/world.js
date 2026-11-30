// Emberfall's world: one seeded valley with a pond, a stone circle, and
// everything a survivor can gather. Nodes are circles with hit points; when
// a node's hit points run out it is spent, and berry bushes grow back.
import { WORLD_W, WORLD_H, GATHER } from './config.js';
import { makeRng, roll, rollInt, pick } from './random.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_FLINT = 'flint';

const MARGIN = 90;

function scatter(rng, count, minGap, taken, makeOne) {
  const out = [];
  let guard = 0;
  while (out.length < count && guard < count * 40) {
    guard++;
    const x = roll(rng, MARGIN, WORLD_W - MARGIN);
    const y = roll(rng, MARGIN, WORLD_H - MARGIN);
    let ok = true;
    for (const t of taken) {
      const dx = t.x - x, dy = t.y - y;
      if (dx * dx + dy * dy < minGap * minGap) { ok = false; break; }
    }
    if (!ok) continue;
    const node = makeOne(x, y, rng);
    if (!node) continue;
    out.push(node);
    taken.push(node);
  }
  return out;
}

export function buildWorld(seed) {
  const rng = makeRng(seed);
  const taken = [];
  const nodes = [];

  // The pond sits south-west, the stone circle north-east: two landmarks the
  // player can navigate by, far apart so the map feels like a place.
  const pond = { x: 520, y: 1330, rx: 260, ry: 150 };
  const circle = { x: WORLD_W - 480, y: 380, r: 130 };

  const keepClear = (x, y, pad) => {
    const dx = (x - pond.x) / (pond.rx + pad), dy = (y - pond.y) / (pond.ry + pad);
    if (dx * dx + dy * dy < 1) return false;
    const cx = x - circle.x, cy = y - circle.y;
    return cx * cx + cy * cy > (circle.r + pad) * (circle.r + pad);
  };

  const trees = scatter(rng, 64, 95, taken, (x, y, r) => {
    if (!keepClear(x, y, 60)) return null;
    return { kind: KIND_TREE, x, y, r: 24, hp: GATHER.tree.hp, maxHp: GATHER.tree.hp,
             variety: pick(r, ['pine', 'pine', 'oak']), sway: r() * Math.PI * 2 };
  }).filter(Boolean);
  const rocks = scatter(rng, 26, 110, taken, (x, y, r) => {
    if (!keepClear(x, y, 50)) return null;
    return { kind: KIND_ROCK, x, y, r: 22, hp: GATHER.rock.hp, maxHp: GATHER.rock.hp,
             variety: pick(r, ['grey', 'mossy']), sway: 0 };
  }).filter(Boolean);
  const bushes = scatter(rng, 22, 110, taken, (x, y, r) => {
    if (!keepClear(x, y, 50)) return null;
    return { kind: KIND_BUSH, x, y, r: 20, hp: GATHER.bush.hp, maxHp: GATHER.bush.hp,
             variety: 'berry', regrow: 0, sway: r() * Math.PI * 2 };
  }).filter(Boolean);
  const flints = scatter(rng, 8, 160, taken, (x, y, r) => {
    if (!keepClear(x, y, 50)) return null;
    return { kind: KIND_FLINT, x, y, r: 14, hp: GATHER.flint.hp, maxHp: GATHER.flint.hp,
             variety: 'flint', sway: 0 };
  }).filter(Boolean);
  nodes.push(...trees, ...rocks, ...bushes, ...flints);

  // Grass tufts and pebbles: pure decoration, placed once from the seed.
  const decor = [];
  for (let i = 0; i < 420; i++) {
    const x = roll(rng, 30, WORLD_W - 30), y = roll(rng, 30, WORLD_H - 30);
    if (!keepClear(x, y, 0)) continue;
    decor.push({ x, y, kind: pick(rng, ['tuft', 'tuft', 'tuft', 'pebble', 'flower']), phase: rng() * 6.28 });
  }

  return {
    seed, nodes, decor, pond, circle,
    structures: [],   // campfires, lean-tos, the beacon — built by the player
    beaconLit: false,
    // Where the player wakes: the middle of the valley, on open ground.
    spawn: { x: WORLD_W / 2, y: WORLD_H / 2 + 120 },
  };
}

// The closest living node of any kind within range of a point, or null.
export function nearestNode(world, x, y, range) {
  let best = null, bestD = range * range;
  for (const n of world.nodes) {
    if (n.hp <= 0) continue;
    const dx = n.x - x, dy = n.y - y, d = dx * dx + dy * dy;
    if (d < bestD) { best = n; bestD = d; }
  }
  return best;
}

// Berry bushes grow a fresh crop after a while, so food never runs out.
export function updateWorld(world, dt) {
  for (const n of world.nodes) {
    if (n.kind === KIND_BUSH && n.hp <= 0) {
      n.regrow += dt;
      if (n.regrow > 45) { n.hp = n.maxHp; n.regrow = 0; }
    }
  }
  for (const s of world.structures) {
    if (s.kind === 'campfire' && s.lit) {
      s.fuel -= dt;
      if (s.fuel <= 0) { s.lit = false; s.fuel = 0; }
    }
  }
}

// Is this point blocked by solid ground features (water, nodes, structures)?
export function blockedAt(world, x, y, radius) {
  const p = world.pond;
  const dx = (x - p.x) / p.rx, dy = (y - p.y) / p.ry;
  if (dx * dx + dy * dy < 1) return true;
  for (const n of world.nodes) {
    if (n.hp <= 0 || n.kind === KIND_BUSH) continue;
    const nx = n.x - x, ny = n.y - y, rr = n.r * 0.7 + radius;
    if (nx * nx + ny * ny < rr * rr) return true;
  }
  for (const s of world.structures) {
    const sx = s.x - x, sy = s.y - y, rr = 26 + radius;
    if (sx * sx + sy * sy < rr * rr) return true;
  }
  return false;
}

export function inCircle(world, x, y) {
  const dx = x - world.circle.x, dy = y - world.circle.y;
  return dx * dx + dy * dy < world.circle.r * world.circle.r;
}
