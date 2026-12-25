const PENTA = [0, 3, 5, 7, 10], E2 = 82.41;
/** The nth note of E minor pentatonic, counted from E2. */
const note = n => E2 * 2 ** ((PENTA[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);

/** All sound, made in the browser and heard from inside a helmet. Nothing plays before the first key, click or touch. */
export function createAudio() {
  let ctx, master, ear, fx, bed, hiss, water, sea, seaGain, whirl, whirlTone, eelGain, eelTone, eelWobble, beat = 0, breath = 0, volume = 0.7, live = [];
  const noise = Float32Array.from({ length: 88200 }, () => Math.random() * 2 - 1);

  function start() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const squash = ctx.createDynamicsCompressor(), helmet = ctx.createDelay(0.1), back = ctx.createGain(), dull = ctx.createBiquadFilter();
    master = ctx.createGain(); fx = ctx.createGain(); bed = ctx.createGain(); master.gain.value = 0; bed.gain.value = 0;
    // A short, dull echo: the copper around your head.
    helmet.delayTime.value = 0.037; back.gain.value = 0.34; dull.type = 'lowpass'; dull.frequency.value = 1700; fx.connect(helmet); helmet.connect(dull).connect(back); back.connect(helmet); back.connect(master);
    fx.connect(master); bed.connect(master); master.connect(squash).connect(ctx.destination);
    ear = ctx.createAnalyser(); squash.connect(ear);
    hiss = ctx.createBuffer(1, noise.length, 44100); hiss.copyToChannel(noise, 0);
    // Pink noise, softer than white, with its end blended into its start so the loop has no seam.
    const size = ctx.sampleRate * 7, edge = Math.floor(ctx.sampleRate * 0.2); water = ctx.createBuffer(2, size, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      let b0 = 0, b1 = 0, b2 = 0; const out = water.getChannelData(c), pink = Float32Array.from({ length: size + edge }, () => { const w = Math.random() * 2 - 1; b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; return (b0 + b1 + b2 + w * 0.1848) * 0.2; });
      for (let i = 0; i < size; i++) { const k = Math.min(1, i / edge); out[i] = pink[i] * k + (k < 1 ? pink[size + i] * (1 - k) : 0); }
    }
    const loop = (type, hz, gain, to) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = water; s.loop = true; f.type = type; f.frequency.value = hz; g.gain.value = gain; s.connect(f).connect(g).connect(to); s.start(0, Math.random()); return [f, g]; };
    const swell = (param, hz, depth) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz; g.gain.value = depth; o.connect(g).connect(param); o.start(); };
    // The sea is quiet, dark noise that rises and falls: loud or bright, it is plain static.
    [sea, seaGain] = loop('lowpass', 420, 0.16, bed); swell(seaGain.gain, 0.13, 0.048);
    // The ride home: water rushing past, over a low winch rumble.
    whirl = ctx.createGain(); whirl.gain.value = 0; whirl.connect(fx); whirlTone = ctx.createOscillator(); whirlTone.type = 'triangle'; whirlTone.frequency.value = 50; const rumble = ctx.createGain(); rumble.gain.value = 0.35; whirlTone.connect(rumble).connect(whirl); whirlTone.start(); loop('lowpass', 620, 1.6, whirl);
    // Quiet low notes, each swelling at its own pace.
    for (const [n, level, pace] of [[0, 0.05, 0.05], [3, 0.026, 0.07], [5, 0.014, 0.09]]) for (const off of [-4, 4]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = note(n); o.detune.value = off; g.gain.value = level; swell(g.gain, pace, level * 0.4); o.connect(g).connect(bed); o.start(); }
    eelTone = ctx.createOscillator(); eelTone.type = 'sawtooth'; eelTone.frequency.value = 44; const ef = ctx.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 240; ef.Q.value = 6; eelGain = ctx.createGain(); eelGain.gain.value = 0; eelWobble = ctx.createOscillator(); eelWobble.frequency.value = 5; const wg = ctx.createGain(); wg.gain.value = 60; eelWobble.connect(wg).connect(ef.frequency); eelWobble.start(); eelTone.connect(ef).connect(eelGain).connect(bed); eelTone.start();
    level();
  }
  const level = () => { if (ctx) master.gain.setTargetAtTime(volume * volume * 1.5, ctx.currentTime, 0.03); };
  /** Ends a voice early without a click. */
  function fade(v) { const t = ctx.currentTime, g = v.g.gain; if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else g.cancelScheduledValues(t); g.setTargetAtTime(0, t, 0.015); v.source.stop(t + 0.1); }
  /** One sound shape: quick attack, smooth end. At 16 voices the oldest is dropped, but never a stroke of the church bell. */
  function voice(source, at, length, gain, attack = 0.006) {
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(gain, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    source.start(at, source.buffer ? Math.random() : undefined); source.stop(at + length + 0.02);
    const v = { g, source, kept: tolling }; live.push(v); source.onended = () => { live = live.filter(o => o !== v); g.disconnect(); }; const loose = live.filter(o => !o.kept); if (loose.length > 16) { fade(loose[0]); live = live.filter(o => o !== loose[0]); } g.connect(fx); return g;
  }
  function tone(hz, length, gain, { type = 'sine', to = hz, wait = 0, attack } = {}) { const at = ctx.currentTime + wait, o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(hz, at); o.frequency.exponentialRampToValueAtTime(to, at + length); o.connect(voice(o, at, length, gain, attack)); }
  function puff(hz, length, gain, { to = hz, type = 'bandpass', q = 1, wait = 0, attack } = {}) { const at = ctx.currentTime + wait, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = hiss; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(hz, at); f.frequency.exponentialRampToValueAtTime(to, at + length); s.connect(f).connect(voice(s, at, length, gain, attack)); }
  const vary = k => 1 + (Math.random() - 0.5) * 2 * k, bell = (hz, length, gain, wait = 0) => { tone(hz / 2, length * 1.2 + 0.06, gain * 0.9, { wait, attack: 0.008 }); tone(hz * 1.38, length * 0.35, gain * 0.12, { wait, attack: 0.005 }); puff(700, 0.03, gain * 0.25, { to: 300, type: 'lowpass', wait }); };
  let tolling = false;
  /** A church bell: a deep hum under a struck note, each part dying at its own pace. */
  const toll = (gain = 0.3, wait = 0) => { tolling = true; for (const [k, length, share] of [[0.5, 6, 0.9], [1, 4.4, 0.6], [1.003, 4, 0.35], [1.19, 3, 0.4], [1.5, 1.8, 0.16], [2.01, 1.4, 0.2], [2.98, 0.5, 0.07]]) tone(156 * k, length, gain * share, { wait, attack: 0.007 }); puff(900, 0.06, gain * 0.5, { to: 240, type: 'lowpass', wait }); tolling = false; };
  // Bubbles are gurgles of filtered noise that rise: bare sines here sound like beeps.
  const bubbles = (n, gain = 0.1) => { for (let i = 0; i < n; i += 1) { const f = 240 + Math.random() * 420; puff(f, 0.05 + Math.random() * 0.06, gain * 3.2 * (0.3 + 0.7 * Math.random()), { to: f * 1.9, q: 3.5, wait: i * 0.05 + Math.random() * 0.05, attack: 0.012 }); } };
  /** Rope or timber under strain: a run of dry, uneven ticks. */
  const strain = (n, hz, gain, gap) => { for (let i = 0; i < n; i++) puff(hz * vary(0.25), 0.045, gain * (0.5 + 0.5 * Math.random()), { to: hz * 0.6, q: 2.5, wait: i * gap * vary(0.35), attack: 0.003 }); };

  const sounds = {
    click: () => bell(note(13), 0.08, 0.2),
    push: () => { puff(480 * vary(0.1), 0.32, 0.34, { to: 150, type: 'lowpass', attack: 0.07 }); bubbles(5, 0.09); },
    coin: ({ n = 1 }) => { const k = 12 + (n - 1) % 10; bell(note(k), 0.2, 0.2); },
    take: ({ relic }) => { const n = 7 - Math.min(6, relic?.weight ?? 2); bell(note(n), 0.7, 0.32); puff(180, 0.16, 0.3, { type: 'lowpass' }); },
    drop: () => puff(220, 0.2, 0.4, { to: 90, type: 'lowpass' }),
    torn: () => bell(note(1), 0.4, 0.2),
    bank: ({ value = 50 }) => { bell(note(5), 1.4, 0.32); const n = Math.min(9, 3 + Math.floor(value / 60)); for (let i = 0; i < n; i++) bell(note(10 + i), 0.4, 0.16, 0.08 + i * 0.065); },
    corner: () => { strain(7, 420, 0.5, 0.04); beat += 0.35; }, // the pump beat stumbles
    clear: () => { puff(400, 0.3, 0.2, { to: 1800, attack: 0.05 }); bell(note(10), 0.2, 0.14); },
    winch: () => { tone(90, 0.16, 0.4, { to: 70, type: 'triangle' }); tone(90, 0.16, 0.4, { to: 70, type: 'triangle', wait: 0.09 }); },
    tear: () => { puff(1500, 0.2, 0.32, { to: 300, q: 2 }); bubbles(5, 0.1); },
    seen: () => { tone(note(4), 0.5, 0.26, { to: note(3), type: 'triangle' }); tone(note(4) * 1.06, 0.5, 0.2, { to: note(3) * 1.04, type: 'triangle' }); },
    windup: () => { tone(62, 0.5, 0.5, { to: 150, type: 'triangle', attack: 0.2 }); puff(200, 0.5, 0.4, { to: 700, type: 'lowpass', attack: 0.3 }); },
    lunge: () => puff(300, 0.35, 0.6, { to: 1600, q: 0.7 }),
    bite: () => { tone(E2 / 2, 0.4, 0.7, { to: 28, type: 'triangle' }); puff(1100, 0.16, 0.55, { to: 200 }); bubbles(8, 0.16); },
    hurt: () => { tone(70, 0.25, 0.5, { to: 38, type: 'triangle' }); puff(300, 0.2, 0.4, { to: 90, type: 'lowpass' }); },
    creak: () => strain(12, 300, 0.55, 0.065),
    fall: () => { puff(160, 1.3, 0.85, { to: 40, type: 'lowpass' }); tone(48, 0.8, 0.5, { to: 26 }); for (let i = 0; i < 6; i++) puff(600 + Math.random() * 900, 0.08, 0.26, { wait: Math.random() * 0.5, q: 3 }); },
    'surge-warn': () => { tone(38, 1.7, 0.6, { to: 62, attack: 0.9 }); tone(note(0), 1.7, 0.2, { to: note(3), attack: 1.1 }); puff(90, 1.7, 0.15, { to: 220, type: 'lowpass', attack: 1.1 }); },
    'surge-rush': () => { tone(note(3), 2.3, 0.3, { to: note(0), attack: 0.2 }); tone(62, 2.3, 0.4, { to: 44, attack: 0.15 }); puff(260, 2.3, 0.2, { to: 140, type: 'lowpass', attack: 0.3 }); bubbles(9, 0.12); },
    tug: () => { for (const w of [0, 0.35]) { bell(note(5), 0.3, 0.38, w); puff(140, 0.12, 0.4, { wait: w, type: 'lowpass' }); } },
    choke: () => { tone(60, 0.5, 0.6, { to: 40 }); tone(60, 0.5, 0.6, { to: 40, wait: 0.7 }); },
    taut: () => strain(8, 560, 0.45, 0.035),
    toll: ({ times = 1, wait = 0 }) => { for (let i = 0; i < times; i++) toll(0.3 - i * 0.05, wait + i * 2.6); },
    surfaced: () => { puff(200, 1.6, 0.4, { to: 2400, type: 'lowpass', attack: 0.5 }); [5, 7, 10, 12, 15].forEach((n, i) => bell(note(n), 1.1, 0.2, 0.15 + i * 0.12)); },
    lost: () => { for (let i = 0; i < 4; i++) tone(60, 0.3, 0.55 - i * 0.12, { to: 36, wait: i * (0.42 + i * 0.12) }); bubbles(12, 0.1); },
  };

  return {
    /** Call from a key, click or touch. */
    unlock() { try { if (!ctx) start(); if (ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {}); } catch { ctx = null; } },
    /** Plays a sound by name. Unknown names are ignored. */
    play(name, options = {}) { if (ctx?.state === 'running') sounds[name]?.(options); },
    /** Follows the dive: the pump beats slower as the hose is pinched, the sea darkens with depth, the eel hums when near. */
    follow(state, on, dt) {
      if (ctx?.state !== 'running') return;
      const t = ctx.currentTime, near = state.eels.reduce((m, e) => Math.max(m, 1 - Math.hypot(e.x - state.p.x, e.y - state.p.y) / 16), 0), hot = state.eels.some(e => e.mode === 'chase' || e.mode === 'windup' || e.mode === 'lunge');
      bed.gain.setTargetAtTime(on ? 1 : 0.35, t, 0.3); sea.frequency.setTargetAtTime(Math.max(170, 420 + state.p.y * 4) + (state.surge.phase === 'rush' ? 110 : 0), t, 0.3); seaGain.gain.setTargetAtTime(state.surge.phase === 'rush' ? 0.42 : 0.16 + Math.hypot(state.flow.x, state.flow.y) * 0.05, t, 0.3);
      eelGain.gain.setTargetAtTime(on ? near * near * (hot ? 0.5 : 0.2) : 0, t, 0.15); eelTone.frequency.setTargetAtTime(hot ? 62 : 44, t, 0.3); eelWobble.frequency.setTargetAtTime(hot ? 11 : 4, t, 0.3);
      whirl.gain.setTargetAtTime(on && state.riding ? 0.13 : 0, t, 0.05); whirlTone.frequency.setTargetAtTime(46 + state.out * 0.5, t, 0.1);
      if (!on || state.status !== 'diving') return;
      if ((beat -= dt) <= 0) { beat = state.air <= 0 ? 0.5 : [0.8, 1.05, 1.5, 2.1][Math.min(3, state.corners)]; tone(66, 0.13, 0.3, { to: 48, type: 'triangle' }); puff(420, 0.12, 0.035, { to: 220, wait: 0.12, type: 'lowpass' }); }
      if ((breath -= dt) <= 0) { breath = state.air < 10 ? 1.3 : 3.1; puff(300, 0.7, 0.03, { to: 480, type: 'lowpass', attack: 0.3 }); bubbles(7, 0.08); }
    },
    /** Ends effects at once, for a pause or a hidden tab. */
    hush() { live.forEach(fade); live = []; if (ctx) for (const g of [whirl, eelGain, bed]) g.gain.setTargetAtTime(0, ctx.currentTime, 0.04); },
    set(v) { volume = v; level(); },
    /** The loudest sample right now, for tests. */
    get loudness() { if (!ear) return 0; const d = new Float32Array(ear.fftSize); ear.getFloatTimeDomainData(d); return d.reduce((m, v) => Math.max(m, Math.abs(v)), 0); },
    get state() { return ctx?.state ?? 'none'; },
  };
}
