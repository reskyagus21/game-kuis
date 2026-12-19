/* Efek suara kuis. Suara dibuat langsung oleh browser (Web Audio), jadi tidak perlu file tambahan.
   Mengikuti tombol 🔊/🔇 yang sama dengan musik latar (kunci 'kuis-musik-v1'). Butuh common.js. */
const SFX = (() => {
  const K = 'kuis-musik-v1';
  let ctx = null, out = null, unlocked = false;
  const on = () => read(K, (CFG.backsound || {}).defaultOn !== false) === true;
  const wake = () => { // browser baru mengizinkan suara setelah pemain mengetuk atau menekan tombol
    try {
      if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = .5; out.connect(ctx.destination) }
      if (ctx.state === 'suspended') ctx.resume();
      unlocked = true;
    } catch (e) { ctx = null }
    return ctx;
  };
  ['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, wake, { passive: true }));
  const tone = (f, t, d, type = 'sine', v = .3, f2) => { // satu nada: frekuensi f (bisa meluncur ke f2), mulai t detik lagi, lama d detik
    const t0 = ctx.currentTime + t, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + d);
    g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + .015); g.gain.exponentialRampToValueAtTime(.0001, t0 + d);
    o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + d + .05);
  };
  const nz = (t, d, type, f1, f2, v = .25, a = .4) => { // desis berfilter; a = bagian awal untuk naik (0 = langsung keras)
    const t0 = ctx.currentTime + t, n = Math.ceil(ctx.sampleRate * d), buf = ctx.createBuffer(1, n, ctx.sampleRate), c = buf.getChannelData(0);
    for (let i = 0; i < n; i++) c[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = buf; fl.type = type; fl.Q.value = type === 'bandpass' ? 1.2 : .7; fl.frequency.setValueAtTime(f1, t0); fl.frequency.exponentialRampToValueAtTime(f2, t0 + d);
    g.gain.setValueAtTime(a ? .0001 : v, t0); if (a) g.gain.exponentialRampToValueAtTime(v, t0 + d * a); g.gain.exponentialRampToValueAtTime(.0001, t0 + d);
    s.connect(fl); fl.connect(g); g.connect(out); s.start(t0);
  };
  const sweep = (t, d, f1, f2, v = .25) => nz(t, d, 'bandpass', f1, f2, v, .4);
  const hold = (f, t, d, type = 'sawtooth', v = .25, f2) => { // nada yang bertahan (buzzer, sirene, trombon), tidak langsung meluruh
    const t0 = ctx.currentTime + t, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.linearRampToValueAtTime(f2, t0 + d);
    g.gain.setValueAtTime(.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + .03); g.gain.setValueAtTime(v, t0 + d - .08); g.gain.linearRampToValueAtTime(.0001, t0 + d);
    o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + d + .05);
  };
  const S = {
    pop: () => tone(520, 0, .09, 'triangle', .3, 880),
    del: () => tone(420, 0, .09, 'triangle', .25, 200),
    boing: () => { tone(220, 0, .35, 'sine', .4, 660); tone(330, .05, .3, 'triangle', .2, 990) },
    start: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .09, i === 3 ? .5 : .16, 'square', .14)); tone(784, .36, .45, 'triangle', .18) },
    correct: () => { tone(880, 0, .12, 'triangle', .35); tone(1320, .09, .3, 'triangle', .35); tone(1760, .09, .2, 'sine', .12) },
    wrong: () => { tone(190, 0, .3, 'sawtooth', .3, 110); tone(140, .18, .34, 'sawtooth', .3, 80) },
    pass: () => sweep(0, .28, 500, 2600, .3),
    tick: () => tone(1000, 0, .05, 'square', .12),
    tick2: () => tone(1500, 0, .09, 'square', .2),
    timeup: () => S['timeup' + Math.min(5, Math.max(1, Math.round(+CFG.timeupSound) || 3))](), // pilihan dari .env (TIMEUP_SOUND)
    timeup1: () => { [1, 1.59, 2.14, 2.65, 3.32].forEach((r, i) => tone(95 * r, 0, 3.4 - i * .4, 'sine', .38 / (1 + i * .5))); tone(48, 0, 2.6, 'sine', .55, 32); nz(0, .25, 'lowpass', 2500, 250, .35, 0); nz(.05, 2.6, 'bandpass', 3200, 900, .06, .1) }, // gong
    timeup2: () => { hold(233, 0, 1.5, 'sawtooth', .3); hold(236, 0, 1.5, 'sawtooth', .3); hold(466, 0, 1.5, 'square', .1); tone(60, 0, 1.3, 'sine', .45, 35) }, // buzzer arena
    timeup3: () => { nz(0, .85, 'bandpass', 200, 5000, .32, .95); hold(110, 0, .85, 'sawtooth', .08, 440); tone(80, .9, 2.2, 'sine', .6, 28); tone(55, .9, 1.8, 'sawtooth', .18, 30); nz(.9, 1.6, 'lowpass', 1500, 120, .5, 0) }, // naik lalu dentuman
    timeup4: () => { for (let i = 0; i < 4; i++) hold(500, i * .4, .4, 'sawtooth', .22, 900); tone(70, 1.6, 1.4, 'sine', .5, 35); nz(1.6, .8, 'lowpass', 1200, 150, .4, 0) }, // sirene alarm
    timeup5: () => { for (let i = 0; i < 28; i++) nz(i * .036, .05, 'bandpass', 1800, 1200, .12 + i * .01, 0); nz(1.1, 1.4, 'highpass', 5000, 4000, .25, 0); [[311, 0, .35], [294, .4, .35], [277, .8, .35]].forEach(([f, t, d]) => { hold(f, 1.3 + t, d, 'sawtooth', .1); hold(f, 1.3 + t, d, 'triangle', .16) }); hold(262, 2.5, 1.2, 'sawtooth', .1, 233); hold(262, 2.5, 1.2, 'triangle', .16, 233) }, // drumroll lalu trombon sedih
    overtake: () => { sweep(0, .6, 300, 3000, .35); tone(200, 0, .5, 'sawtooth', .18, 800); [.5, .62].forEach(t => tone(1047, t, .15, 'square', .18)); tone(1568, .74, .5, 'square', .18) },
    win: () => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * .11, .2, 'square', .14)); [523, 659, 784, 1047].forEach(f => tone(f, .75, 1, 'triangle', .16)); sweep(.7, .9, 1200, 6000, .12) }
  };
  /* Suara tegang selama bermain: dengung rendah + detak jantung yang makin cepat dan keras (level 0 = santai, 1 = genting) */
  let drone = null, nb = 0;
  const beat = (t, lv) => { // satu detak "dug-dug"
    [0, .17].forEach((dt, k) => { tone(k ? 65 : 75, t + dt, .15, 'sine', (k ? .35 : .45) + .3 * lv, 40); tone(k ? 100 : 110, t + dt, .08, 'triangle', .1 + .1 * lv, 65) });
    nz(t, .06, 'lowpass', 400, 120, .15 + .1 * lv, 0);
  };
  const calm = () => {
    if (!drone) return;
    const d = drone; drone = null; nb = 0;
    d.g.gain.setTargetAtTime(.0001, ctx.currentTime, .12);
    setTimeout(() => { try { d.o.stop(); d.o2.stop() } catch (e) {} }, 700);
  };
  const tension = (lv, force) => {
    if (!ctx || !unlocked || !(force || on())) return calm();
    try {
      const k = Math.pow(Math.min(1, Math.max(0, lv)), 1.6), now = ctx.currentTime; // tenang lama, makin genting di akhir
      if (!drone) {
        const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = o2.type = 'sawtooth'; o.frequency.value = 55; o2.frequency.value = 55.7; // dua nada yang sedikit beda = dengung bergetar
        f.type = 'lowpass'; f.Q.value = 4; g.gain.value = .0001; o.connect(f); o2.connect(f); f.connect(g); g.connect(out); o.start(); o2.start();
        drone = { o, o2, f, g }; nb = 0;
      }
      drone.o.frequency.setTargetAtTime(55 + 40 * k, now, .4); drone.o2.frequency.setTargetAtTime(55.7 + 40 * k, now, .4);
      drone.f.frequency.setTargetAtTime(160 + 1500 * k, now, .4); drone.g.gain.setTargetAtTime(.03 + .1 * k, now, .4);
      if (nb < now) nb = now + .03;
      while (nb < now + .25) { beat(nb - now, k); nb += 1.15 - .75 * k } // dijadwalkan sedikit ke depan supaya ritmenya rapi
    } catch (e) {}
  };
  return {
    on, tension, calm,
    toggle() { write(K, !on()); return on() },
    play(name, force) { if (!unlocked || !(force || on()) || !S[name] || !ctx) return; try { S[name]() } catch (e) {} }
  };
})();