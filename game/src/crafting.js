// Emberfall's crafting: turning what the valley gives into what the night
// demands. Recipes live in config.js; this file owns paying for them, placing
// what gets built, and cooking at a lit fire.
import { RECIPES, CAMPFIRE_FUEL_MAX } from './config.js';
import { inCircle } from './world.js';

export function canAfford(inv, cost) {
  for (const [k, v] of Object.entries(cost)) {
    if ((inv[k] ?? 0) < v) return false;
  }
  return true;
}

export function pay(inv, cost) {
  for (const [k, v] of Object.entries(cost)) inv[k] -= v;
}

// Where a recipe may be crafted: the beacon only at the stone circle, a meal
// only beside a lit campfire, everything else anywhere on foot.
export function craftBlocked(recipe, world, player) {
  if (recipe.needsCircle && !inCircle(world, player.x, player.y)) {
    return 'Stand inside the stone circle to light the beacon.';
  }
  if (recipe.needsFire) {
    const near = world.structures.some((s) => {
      if (s.kind !== 'campfire' || !s.lit) return false;
      const dx = s.x - player.x, dy = s.y - player.y;
      return dx * dx + dy * dy < 150 * 150;
    });
    if (!near) return 'Cook beside a lit campfire.';
  }
  return null;
}

// Craft a recipe. Returns { ok, message } and mutates inventory / world.
export function craft(recipeId, world, player) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return { ok: false, message: 'No such recipe.' };
  const blocked = craftBlocked(recipe, world, player);
  if (blocked) return { ok: false, message: blocked };
  if (!canAfford(player.inv, recipe.cost)) return { ok: false, message: `Need ${costText(recipe.cost)}.` };

  pay(player.inv, recipe.cost);
  if (recipeId === 'axe') { player.tools.axe = true; return { ok: true, message: 'Stone Axe crafted — chopping is twice as fast.' }; }
  if (recipeId === 'torch') { player.tools.torch = true; player.torchLit = true; return { ok: true, message: 'Resin Torch lit — press T to snuff or light it.' }; }
  if (recipeId === 'campfire') {
    world.structures.push({ kind: 'campfire', x: player.x + player.facing * 52, y: player.y + 30, lit: true, fuel: CAMPFIRE_FUEL_MAX });
    return { ok: true, message: 'Campfire built — its light holds the wraiths back.' };
  }
  if (recipeId === 'shelter') {
    world.structures.push({ kind: 'shelter', x: player.x + player.facing * 56, y: player.y + 34, lit: false, fuel: 0 });
    return { ok: true, message: 'Lean-to raised — rest beside it to heal.' };
  }
  if (recipeId === 'meal') { player.inv.meal = (player.inv.meal ?? 0) + 1; return { ok: true, message: 'Cooked Meal ready — restores hunger and health.' }; }
  if (recipeId === 'beacon') {
    world.beaconLit = true;
    world.structures.push({ kind: 'beacon', x: world.circle.x, y: world.circle.y, lit: true, fuel: Infinity });
    return { ok: true, message: 'THE BEACON BURNS — rescue is coming!' };
  }
  return { ok: false, message: 'Nothing happened.' };
}

export function costText(cost) {
  return Object.entries(cost).map(([k, v]) => `${v} ${k}`).join(' + ');
}

// Refuel a campfire the player stands beside: wood in, burn time out.
export function refuelFire(world, player) {
  let best = null, bestD = 120 * 120;
  for (const s of world.structures) {
    if (s.kind !== 'campfire') continue;
    const dx = s.x - player.x, dy = s.y - player.y, d = dx * dx + dy * dy;
    if (d < bestD) { best = s; bestD = d; }
  }
  if (!best) return null;
  if ((player.inv.wood ?? 0) <= 0) return 'No wood to feed the fire.';
  player.inv.wood -= 1;
  best.fuel = Math.min(CAMPFIRE_FUEL_MAX, best.fuel + 30);
  best.lit = true;
  return 'Fed the fire — it burns bright again.';
}
