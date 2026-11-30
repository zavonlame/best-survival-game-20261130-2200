// Emberfall — Survive the Ashen Wilds. The loop, the clock, the rules that
// tie the pieces together: gathering leads to crafting, crafting answers the
// night, and the night decides whether the beacon ever burns.
import { VIEW_W, VIEW_H, DAY_LENGTH, DAY_END, DUSK_END, NIGHT_END, WIN_DAY,
  CAMPFIRE_FUEL_MAX, RAIN_CHANCE_PER_SEC, RAIN_MIN_SEC, RAIN_MAX_SEC, RECIPES } from './config.js';
import { buildWorld, updateWorld, nearestNode } from './world.js';
import { makePlayer, updatePlayer, swingArc, swingDamage, eatBerry, eatMeal, hurtPlayer } from './player.js';
import { makeEnemyManager, updateEnemies, applySwing } from './enemies.js';
import { craft, refuelFire } from './crafting.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { drawGame } from './render.js';
import { applyShot, refreshClock } from './shots.js';

const SEED = 20261201;
const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function newGame() {
  const world = buildWorld(SEED);
  return {
    seed: SEED,
    world,
    player: makePlayer(world),
    enemies: makeEnemyManager(SEED),
    audio: makeAudio(),
    time: 6,                 // dawn breaks a little after waking
    day: 1,
    clock: { phase: 'day', timeIntoNight: 0, night: 1 },
    weather: { raining: false, rainTime: 0, drops: [] },
    screen: 'title',
    craftingOpen: false,
    toasts: [],
    particles: [],
    stats: { gathered: 0, crafted: 0, wraithsSlain: 0, nightsSurvived: 0 },
    animTime: 0,
    startPulse: 0,
    nightBanner: 0,
    hint: '',
    objective: 'Gather wood & stone (hold E)',
    winText: 'The beacon burns over the valley. Rescue is coming.',
    shotMode: false,
  };
}

let game = newGame();
const input = makeInput(canvas);

function toast(text) {
  game.toasts.push({ text, life: 4 });
  if (game.toasts.length > 4) game.toasts.shift();
}

function announce(text) {
  statusEl.textContent = text;
}

function computeClock() {
  const t = game.time;
  let phase = 'day';
  if (t >= DAY_END && t < DUSK_END) phase = 'dusk';
  else if (t >= DUSK_END && t < NIGHT_END) phase = 'night';
  else if (t >= NIGHT_END) phase = 'dawn';
  game.clock = { phase, timeIntoNight: phase === 'night' ? t - DUSK_END : 0, night: game.day };
}

function computeObjective() {
  const p = game.player;
  const hasFire = game.world.structures.some((s) => s.kind === 'campfire');
  if (game.world.beaconLit) return 'The beacon burns — rescue is coming!';
  if (!hasFire) return (p.inv.wood ?? 0) < 5 ? 'Gather wood & stone (hold E)' : 'Craft a campfire (C, then 3)';
  if (game.day < 2 && game.clock.phase !== 'night') return 'Survive the night — stay by the fire';
  if (!p.tools.axe) return 'Craft a Stone Axe (C, then 1)';
  return 'Light the beacon at the stone circle';
}

function computeHint() {
  const p = game.player;
  if (game.screen !== 'play') { game.hint = ''; return; }
  if (game.craftingOpen) { game.hint = 'Press 1–6 to craft, C to close'; return; }
  const node = nearestNode(game.world, p.x, p.y, 64);
  if (node) {
    const verb = node.kind === 'tree' ? 'chop the pine' : node.kind === 'rock' ? 'mine the rock' : node.kind === 'bush' ? 'pick the berries' : 'pry the flint';
    game.hint = `Hold E to ${verb}`;
    return;
  }
  const fire = game.world.structures.find((s) => s.kind === 'campfire');
  if (fire && !fire.lit) {
    const dx = fire.x - p.x, dy = fire.y - p.y;
    if (dx * dx + dy * dy < 130 * 130) { game.hint = 'Press R to feed the fire with wood'; return; }
  }
  if (game.clock.phase === 'night' && !p.warm) { game.hint = 'Cold and dark — get to the firelight!'; return; }
  game.hint = '';
}

function burst(x, y, kind, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    game.particles.push({
      kind, x, y,
      vx: Math.cos(a) * 40, vy: Math.sin(a) * 40 - 20,
      life: 0.7, maxLife: 0.7,
    });
  }
}

function update(dt) {
  game.animTime += dt;
  game.startPulse = (Math.sin(game.animTime * 2.4) + 1) / 2;
  if (game.nightBanner > 0) game.nightBanner -= dt / 3;

  // Toasts fade on their own clock.
  for (const t of game.toasts) t.life -= dt;
  game.toasts = game.toasts.filter((t) => t.life > 0);

  // Particles drift and die.
  for (const pt of game.particles) {
    pt.x += (pt.vx || 0) * dt;
    pt.y += (pt.vy || 0) * dt;
    pt.life -= dt;
  }
  game.particles = game.particles.filter((pt) => pt.life > 0);

  if (game.screen !== 'play') return;

  // --- the day clock ---
  const prevPhase = game.clock.phase;
  game.time += dt;
  if (game.time >= DAY_LENGTH) {
    game.time -= DAY_LENGTH;
    game.day += 1;
    game.stats.nightsSurvived += 1;
    toast(`Dawn of day ${game.day} — you survived the night.`);
    game.audio.dawn();
    announce(`Dawn of day ${game.day}.`);
    if (game.day >= WIN_DAY && !game.world.beaconLit) {
      endGame(true, `Five dawns in the Ashen Wilds. You endured — rescue is coming.`);
      return;
    }
  }
  computeClock();
  if (game.clock.phase === 'night' && prevPhase !== 'night') {
    game.nightBanner = 3;
    game.audio.dusk();
    toast('Night falls — the ashwraiths wake.');
    announce('Night falls. The ashwraiths wake.');
  }

  // --- weather: a shower now and then, heavier on the fires ---
  if (!game.weather.raining && Math.random() < RAIN_CHANCE_PER_SEC * dt) {
    game.weather.raining = true;
    game.weather.rainTime = RAIN_MIN_SEC + Math.random() * (RAIN_MAX_SEC - RAIN_MIN_SEC);
    game.weather.drops = Array.from({ length: 90 }, () => ({ x: Math.random() * VIEW_W, y: Math.random() * VIEW_H }));
    game.audio.rainStart();
    toast('Rain rolls in — fires burn down faster.');
  }
  if (game.weather.raining) {
    game.weather.rainTime -= dt;
    for (const d of game.weather.drops) {
      d.y += 520 * dt; d.x -= 60 * dt;
      if (d.y > VIEW_H) { d.y = -20; d.x = Math.random() * (VIEW_W + 100); }
    }
    if (game.weather.rainTime <= 0) game.weather.raining = false;
    for (const s of game.world.structures) {
      if (s.kind === 'campfire' && s.lit) s.fuel -= dt * 0.5;
    }
  }

  // --- the player, the world, the night ---
  updateWorld(game.world, dt);
  const prevSwing = game.player.swing;
  const result = updatePlayer(game.player, game.world, input, dt, game.clock);
  if (result && result.event === 'gathered') {
    game.stats.gathered += 1;
    game.audio.chop();
    burst(result.node.x, result.node.y - 10, 'leaf', 6);
    toast(`+${Object.entries(result.gain).map(([k, v]) => `${v} ${k}`).join(', ')}`);
  }
  if (result && result.event === 'died') { endGame(false); return; }

  // A swing connects once, mid-arc.
  const p = game.player;
  if (p.swing > 0 && !p.swingHit && (p.swingMax - p.swing) > 0.12) {
    p.swingHit = true;
    game.audio.swing();
    const hit = applySwing(game.enemies, swingArc(p), swingDamage(p));
    if (hit.length > 0) {
      game.audio.hit();
      game.stats.wraithsSlain += hit.length;
      for (const w of hit) burst(w.x, w.y, 'spark', 8);
      toast(hit.length > 1 ? 'Wraiths driven back!' : 'Wraith struck!');
    }
  }
  if (prevSwing > 0 && p.swing <= 0) p.swingHit = false;

  const events = updateEnemies(game.enemies, game.world, p, game.clock, dt);
  for (const ev of events) {
    if (ev.event === 'wraith-hit') {
      game.audio.hurt();
      if (hurtPlayer(p, ev.damage)) { endGame(false); return; }
      toast('An ashwraith claws you!');
    } else if (ev.event === 'dawn-clears') {
      toast(`${ev.count} wraith${ev.count > 1 ? 's' : ''} burn away at dawn.`);
    }
  }

  // Embers rise from every lit fire.
  for (const s of game.world.structures) {
    if (s.kind === 'campfire' && s.lit && Math.random() < dt * 6) {
      game.particles.push({ kind: 'ember', x: s.x + (Math.random() - 0.5) * 16, y: s.y - 8, vx: 0, vy: -26, life: 1.4, maxLife: 1.4 });
    }
  }
  // Leaves drift by day.
  if (game.clock.phase === 'day' && Math.random() < dt * 2) {
    game.particles.push({ kind: 'leaf', x: p.x + (Math.random() - 0.5) * 900, y: p.y + (Math.random() - 0.5) * 500, vx: -18, vy: 12, life: 3, maxLife: 3 });
  }

  handleKeys();
  game.objective = computeObjective();
  computeHint();
  input.endFrame();
}

function handleKeys() {
  const p = game.player;
  if (input.consume('KeyC')) { game.craftingOpen = !game.craftingOpen; game.audio.pickup(); }
  if (game.craftingOpen) {
    for (let i = 0; i < RECIPES.length; i++) {
      if (input.consume(`Digit${i + 1}`) || input.consume(`Numpad${i + 1}`)) {
        const res = craft(RECIPES[i].id, game.world, p);
        if (res.ok) {
          game.stats.crafted += 1;
          game.audio.craft();
          toast(res.message);
          if (RECIPES[i].id === 'beacon') { endGame(true, 'The beacon burns over the valley. Rescue is coming.'); return; }
        } else {
          game.audio.denied();
          toast(res.message);
        }
      }
    }
  }
  if (input.consume('KeyF')) {
    if (eatBerry(p)) { game.audio.eat(); toast('Ate berries — hunger restored.'); }
    else { game.audio.denied(); toast('No berries to eat.'); }
  }
  if (input.consume('KeyQ')) {
    if (eatMeal(p)) { game.audio.eat(); toast('Ate a cooked meal — warm and full.'); }
    else { game.audio.denied(); toast('No cooked meal. Cook berries at a campfire.'); }
  }
  if (input.consume('KeyR')) {
    const msg = refuelFire(game.world, p);
    if (msg) { game.audio.fire(); toast(msg); }
  }
  if (input.consume('KeyT') && p.tools.torch) {
    p.torchLit = !p.torchLit;
    game.audio.pickup();
    toast(p.torchLit ? 'Torch lit.' : 'Torch snuffed.');
  }
  if (input.consume('KeyM')) {
    const muted = game.audio.toggleMute();
    toast(muted ? 'Sound off.' : 'Sound on.');
  }
  if (input.consume('KeyP') || input.consume('Escape')) {
    game.screen = 'paused';
    game.audio.stopCrackle();
  }
}

function endGame(won, text) {
  game.screen = won ? 'win' : 'over';
  if (text) game.winText = text;
  if (won) game.audio.win(); else game.audio.lose();
  game.audio.stopCrackle();
  announce(won ? 'You survived!' : 'Game over.');
}

// --- top-level key handling: start, pause, restart ---

window.addEventListener('keydown', (e) => {
  if (game.screen === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
    startGame();
  } else if (game.screen === 'paused' && (e.code === 'KeyP' || e.code === 'Escape' || e.code === 'Enter')) {
    game.screen = 'play';
  } else if ((game.screen === 'over' || game.screen === 'win') && e.code === 'KeyR') {
    game = newGame();
    game.screen = 'play';
    game.audio.unlock();
  }
});
canvas.addEventListener('mousedown', () => {
  if (game.screen === 'title') startGame();
});

function startGame() {
  game.screen = 'play';
  game.audio.unlock();
  game.audio.startCrackle();
  announce('Survive. Gather wood, stone and berries.');
}

// --- the loop ---

// Debug handle for play-testing: the live game state, read-only from the console.
window.__emberfall = game;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  drawGame(ctx, game);
  requestAnimationFrame(frame);
}

// --- screenshot mode: one staged frame, then hold still ---

const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  game.shotMode = true;
  game.screen = 'play';
  applyShot(game, shot);
  refreshClock(game);
  drawGame(ctx, game);
  document.title = `Emberfall shot: ${shot}`;
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
