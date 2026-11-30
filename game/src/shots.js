// Emberfall's screenshot scenes: each one stages a real moment of the game
// from a fresh seeded world, so a screenshot is a frame the game itself
// produces — never a mock-up, never edited afterwards.
import { CAMPFIRE_FUEL_MAX } from './config.js';

// Every shot starts from the same valley, then the scene sets the clock, the
// player's pockets, the things already built and the danger on screen.
export function applyShot(game, name) {
  const g = game;
  const p = g.player;
  const w = g.world;

  // A common opening: a survivor who has already gathered a little.
  p.inv = { wood: 6, stone: 4, berry: 5, flint: 1, meal: 0 };
  p.hp = 100; p.hunger = 100;
  g.stats.gathered = 9;
  g.stats.crafted = 1;
  g.animTime = 3.7;
  g.craftingOpen = false;
  g.toasts = [];
  g.weather.raining = false;
  g.weather.drops = [];

  if (name === 'day') {
    // Day one, morning: the survivor beside a pine, pockets half full,
    // the whole valley ahead and the stone circle on the horizon.
    g.time = 22; g.day = 1;
    const tree = nearestTree(w, { x: w.spawn.x, y: w.spawn.y });
    p.x = tree.x - 46; p.y = tree.y + 30;
    p.facing = tree.x >= p.x ? 1 : -1;
    p.warm = false;
    p.inv = { wood: 3, stone: 2, berry: 4, flint: 0, meal: 0 };
    g.objective = 'Gather wood & stone (hold E)';
    g.hint = 'Hold E to chop the pine';
    p.gather = { node: tree, t: 0.9, need: 1.6 };
  } else if (name === 'gather') {
    // Afternoon: a campfire burns, the axe is crafted, the crafting panel
    // open — gathering has become building.
    g.time = 58; g.day = 1;
    p.x = w.spawn.x - 30; p.y = w.spawn.y + 60;
    p.tools.axe = true;
    p.warm = true;
    p.inv = { wood: 9, stone: 5, berry: 6, flint: 1, meal: 1 };
    w.structures.push({ kind: 'campfire', x: p.x + 90, y: p.y - 50, lit: true, fuel: CAMPFIRE_FUEL_MAX });
    g.craftingOpen = true;
    g.stats.crafted = 2;
    g.objective = 'Craft a lean-to before dark';
    g.hint = 'Press 4 to craft a Lean-to';
    spawnEmbers(g, p.x + 90, p.y - 50);
  } else if (name === 'night') {
    // Night one: the fire is the only safe ground, three ashwraiths circle
    // its edge, the torch is lit and the cold is closing in.
    g.time = 108; g.day = 1;
    p.x = w.spawn.x; p.y = w.spawn.y;
    p.tools.axe = true; p.tools.torch = true; p.torchLit = true;
    p.hp = 78; p.hunger = 61;
    p.warm = true;
    p.inv = { wood: 4, stone: 3, berry: 2, flint: 1, meal: 1 };
    w.structures.push({ kind: 'campfire', x: p.x + 70, y: p.y + 40, lit: true, fuel: CAMPFIRE_FUEL_MAX });
    w.structures.push({ kind: 'shelter', x: p.x - 120, y: p.y + 90, lit: false, fuel: 0 });
    g.enemies.wraiths = [
      { kind: 'wisp', x: p.x + 250, y: p.y - 110, hp: 30, maxHp: 30, phase: 1.2, hitFlash: 0, attackCd: 0, wobble: 0.4 },
      { kind: 'wisp', x: p.x - 240, y: p.y - 50, hp: 22, maxHp: 30, phase: 3.1, hitFlash: 0.12, attackCd: 0, wobble: 2.2 },
      { kind: 'brute', x: p.x + 180, y: p.y + 190, hp: 70, maxHp: 70, phase: 0.5, hitFlash: 0, attackCd: 0, wobble: 1.1 },
    ];
    g.nightBanner = 1;
    g.objective = 'Survive the night — stay in the firelight';
    g.hint = 'The wraiths cannot cross the firelight';
    spawnEmbers(g, p.x + 70, p.y + 40);
  } else if (name === 'beacon') {
    // Day five: the beacon burns at the stone circle, the lean-to stands,
    // the survivor's pockets are full — the valley is beaten.
    g.time = 30; g.day = 5;
    p.x = w.circle.x - 60; p.y = w.circle.y + 150;
    p.tools.axe = true; p.tools.torch = true; p.torchLit = false;
    p.warm = true;
    p.inv = { wood: 12, stone: 9, berry: 8, flint: 2, meal: 3 };
    w.beaconLit = true;
    w.structures.push({ kind: 'beacon', x: w.circle.x, y: w.circle.y, lit: true, fuel: Infinity });
    w.structures.push({ kind: 'campfire', x: p.x + 150, y: p.y - 60, lit: true, fuel: CAMPFIRE_FUEL_MAX });
    w.structures.push({ kind: 'shelter', x: p.x - 140, y: p.y + 40, lit: false, fuel: 0 });
    g.stats.gathered = 64;
    g.stats.crafted = 7;
    g.stats.wraithsSlain = 11;
    g.objective = 'The beacon burns — rescue is coming!';
    g.hint = '';
    spawnEmbers(g, w.circle.x, w.circle.y - 60);
    spawnEmbers(g, p.x + 150, p.y - 60);
  } else {
    g.time = 22; g.day = 1;
  }
  refreshClock(g);
}

function nearestTree(w, p) {
  let best = null, bestD = Infinity;
  for (const n of w.nodes) {
    if (n.kind !== 'tree' || n.hp <= 0) continue;
    const dx = n.x - p.x, dy = n.y - p.y, d = dx * dx + dy * dy;
    if (d < bestD) { best = n; bestD = d; }
  }
  return best;
}

function spawnEmbers(g, x, y) {
  for (let i = 0; i < 14; i++) {
    g.particles.push({
      kind: 'ember', x: x + (i % 5 - 2) * 9, y: y - (i % 7) * 8,
      vx: 0, vy: -12 - (i % 3) * 6, life: 1.6, maxLife: 1.6,
    });
  }
}

// Keep the clock object in step with the staged time, the way the live
// loop does it every frame.
import { DAY_LENGTH, DAY_END, DUSK_END, NIGHT_END } from './config.js';
export function refreshClock(g) {
  const t = g.time;
  let phase = 'day';
  if (t >= DAY_END && t < DUSK_END) phase = 'dusk';
  else if (t >= DUSK_END && t < NIGHT_END) phase = 'night';
  else if (t >= NIGHT_END) phase = 'dawn';
  g.clock = { phase, timeIntoNight: phase === 'night' ? t - DUSK_END : 0, night: g.day };
}
