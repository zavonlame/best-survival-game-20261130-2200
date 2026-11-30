// Emberfall's sound: every noise is synthesized with WebAudio, so the game
// ships no audio files at all. A tiny helper builds each blip from an
// oscillator or a burst of filtered noise.
export function makeAudio() {
  let ctx = null;
  let muted = false;
  let crackleTimer = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const ac = ensure(); if (!ac) return;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ac.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.12, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.connect(g).connect(ac.destination);
    o.start();
    o.stop(ac.currentTime + dur + 0.02);
  }

  function noise(dur, vol, filterFreq) {
    if (muted) return;
    const ac = ensure(); if (!ac) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const f = ac.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = filterFreq || 1200;
    const g = ac.createGain();
    g.gain.value = vol || 0.15;
    src.connect(f).connect(g).connect(ac.destination);
    src.start();
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    chop() { noise(0.09, 0.25, 900); tone(140, 0.08, 'triangle', 0.18, 70); },
    pickup() { tone(660, 0.09, 'sine', 0.14, 990); },
    craft() { tone(523, 0.12, 'sine', 0.14); setTimeout(() => tone(784, 0.16, 'sine', 0.14), 90); },
    denied() { tone(180, 0.15, 'square', 0.08, 120); },
    eat() { tone(440, 0.08, 'sine', 0.12, 660); setTimeout(() => tone(520, 0.08, 'sine', 0.1, 700), 80); },
    swing() { noise(0.12, 0.12, 2400); },
    hit() { noise(0.14, 0.3, 700); tone(110, 0.14, 'triangle', 0.2, 55); },
    hurt() { tone(220, 0.22, 'sawtooth', 0.16, 90); noise(0.18, 0.2, 500); },
    wraith() { tone(320, 0.5, 'sine', 0.05, 140); },
    dawn() { tone(392, 0.3, 'sine', 0.12); setTimeout(() => tone(587, 0.4, 'sine', 0.12), 160); },
    dusk() { tone(330, 0.4, 'sine', 0.1, 196); },
    fire() { noise(0.3, 0.06, 500); },
    rainStart() { noise(0.6, 0.08, 1800); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'sine', 0.14), i * 140)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.12), i * 180)); },
    startCrackle() {
      if (crackleTimer) return;
      crackleTimer = setInterval(() => { if (!muted) noise(0.12, 0.03, 700); }, 700);
    },
    stopCrackle() { if (crackleTimer) { clearInterval(crackleTimer); crackleTimer = null; } },
  };
}
