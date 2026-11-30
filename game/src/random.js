// Emberfall's seeded dice: one small generator so a world, a night and a
// screenshot all come out the same way from the same seed, every run.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Roll in [min, max), or [0, max) with one argument.
export function roll(rng, min, max) {
  if (max === undefined) { max = min; min = 0; }
  return min + rng() * (max - min);
}

export function rollInt(rng, min, max) {
  return Math.floor(roll(rng, min, max + 1));
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// A stable hash of a grid cell, so ground speckle and grass tufts never move
// between frames even though nothing stores them.
export function cellHash(cx, cy, seed) {
  let h = (seed ^ Math.imul(cx, 374761393) ^ Math.imul(cy, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
