// Emberfall tuning: every number the game balances on lives here, so a tweak
// never means hunting through the world, the player or the render code.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2600;
export const WORLD_H = 1800;

// One full day lasts this long in seconds. Dawn breaks at t = 0, night falls
// near the end of the cycle, and the wraiths burn away at the next dawn.
export const DAY_LENGTH = 150;
export const DAY_START = 0;      // dawn
export const DAY_END = 78;       // dusk begins
export const DUSK_END = 92;      // full night begins
export const NIGHT_END = 138;    // dawn's first light
export const WIN_DAY = 5;        // survive this many dawns to win by endurance

export const PLAYER_SPEED = 215;
export const PLAYER_RADIUS = 16;
export const PLAYER_MAX_HP = 100;
export const PLAYER_MAX_HUNGER = 100;
export const HUNGER_DRAIN_PER_SEC = 100 / 240; // empty stomach after ~4 minutes
export const STARVE_HP_PER_SEC = 2;
export const COLD_HP_PER_SEC = 1.5;            // night cold away from any warmth
export const COLD_GRACE_SEC = 20;              // cold only bites this far into night
export const WRAITH_HIT_DAMAGE = 12;
export const AXE_DAMAGE = 26;
export const FIST_DAMAGE = 10;
export const AXE_SWING_SEC = 0.38;
export const FIST_SWING_SEC = 0.5;

// Gathering: seconds of holding E beside a node, and what each node yields.
export const GATHER = {
  tree:  { seconds: 1.6, yield: { wood: 3 },  hp: 3 },
  rock:  { seconds: 1.8, yield: { stone: 3 }, hp: 3 },
  bush:  { seconds: 1.0, yield: { berry: 4 }, hp: 2 },
  flint: { seconds: 1.4, yield: { flint: 2 }, hp: 2 },
};
export const GATHER_RANGE = 64;
export const AXE_GATHER_MULT = 0.5; // an axe halves the time a node takes

// Crafting recipes: id, label, cost, and what the player gets.
export const RECIPES = [
  { id: 'axe',      label: 'Stone Axe',   hint: 'Chop & fight twice as fast', cost: { wood: 2, stone: 2 } },
  { id: 'torch',    label: 'Resin Torch', hint: 'Carry light into the night',  cost: { wood: 2, berry: 1 } },
  { id: 'campfire', label: 'Campfire',    hint: 'Warmth, light, cooking',      cost: { wood: 5, stone: 3 } },
  { id: 'shelter',  label: 'Lean-to',     hint: 'Rest here to heal',           cost: { wood: 8 } },
  { id: 'meal',     label: 'Cooked Meal', hint: 'Needs a campfire nearby',     cost: { berry: 3 }, needsFire: true },
  { id: 'beacon',   label: 'Light Beacon', hint: 'At the stone circle — win!', cost: { wood: 10, stone: 8, flint: 1 }, needsCircle: true },
];
export const ITEM_LABELS = { wood: 'Wood', stone: 'Stone', berry: 'Berries', flint: 'Flint', meal: 'Meal', torch: 'Torch', axe: 'Axe' };
export const CAMPFIRE_FUEL_MAX = 90;   // seconds of burn per full fuel load
export const CAMPFIRE_LIGHT = 260;     // px radius the fire lights
export const TORCH_LIGHT = 170;
export const PLAYER_LIGHT = 110;
export const WRAITH_REPEL = 200;       // wraiths will not enter this radius of a lit fire
export const SHELTER_HEAL_PER_SEC = 2.5;
export const BERRY_HUNGER = 14;
export const MEAL_HUNGER = 45;
export const MEAL_HEAL = 10;

// Night creatures: two kinds of ashwraith, told apart at a glance.
export const WRAITHS = {
  wisp:  { hp: 30, speed: 95,  radius: 13, damage: 8,  score: 1 },
  brute: { hp: 70, speed: 62,  radius: 20, damage: 16, score: 2 },
};
export const NIGHT_SPAWN_INTERVAL = 7; // seconds between spawns while night lasts
export const NIGHT_SPAWN_CAP = 6;      // +1 per night survived

export const RAIN_CHANCE_PER_SEC = 0.004; // a shower starts about once a day
export const RAIN_MIN_SEC = 18;
export const RAIN_MAX_SEC = 40;
