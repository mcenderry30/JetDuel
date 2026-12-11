/* Jet Duel - layered fighter-jet engine audio (JDJET).
   Real F-16 (GE F110) recordings from the FlightGear F-16 project (GPL-2.0; recorded and edited by
   Carsten "GEED" Brueggmann, Timi "MrChillStorm" and FGUK), cut into seamless loops.

   The sound is driven by separate state, never by one number:
     throttle  - the pilot's lever (plane.thr, 0..1)
     rpm       - core speed N2 (0.62 idle .. 1.0 military), lags the lever like a real turbofan
     load      - how hard the engine is working right now (thrust + spool transients)
     ab        - afterburner flame (0..1, lights after the nozzle opens)
     airspeed  - plane.speed (m/s), Mach = speed / 340
     accel     - smoothed change in airspeed
   RPM never follows airspeed: a jet can be at full power and slow, or fast at idle.

   Layers (each with its own gain, pitch and filter):
     1 rumble   low turbine rumble          4 exhaust  exhaust blast / thrust noise
     2 roar     mid jet roar (idle -> mil)  5 ab       afterburner (+ ignition thump)
     3 whine    compressor / turbine whine  6 wind     airflow, rises with airspeed
   An interior set (cockpit recordings) cross-fades in for the cockpit camera, muffled and with
   less exhaust. Outside views get distance and Doppler from the camera's motion relative to the jet.

   game.js calls JDJET.drive(sound, index, plane, view, screen, dt) once a frame per local player.
   It returns false until the recordings are decoded, so the old synthesized engine keeps playing
   until then (and if loading fails). */
window.JDJET = (() => {
  "use strict";
  const FILES = window.JD_JET || {};
  const KEYS = ["rumble", "idle", "roar", "mil", "whine", "exhaust", "ab", "cIdle", "cMil", "cAb", "cLow", "start"];
  let buf = null, loading = false, failed = false, ctxRef = null;
  const P = [];   // per local player
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const db = d => Math.pow(10, d / 20);                    // decibels -> gain
  const fadeIn = (x, a, b, lo = -40) => x <= a ? 0 : db(lo + (0 - lo) * ss(a, b, x));   // log-shaped fade

  function load(S) {
    if (loading || buf || failed || !S.ctx) return;
    if (!KEYS.every(k => FILES[k])) { failed = true; return; }
    loading = true; ctxRef = S.ctx;
    Promise.all(KEYS.map(k => fetch(FILES[k]).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => S.ctx.decodeAudioData(b))))
      .then(list => { buf = {}; KEYS.forEach((k, i) => buf[k] = list[i]); })
      .catch(() => { failed = true; })
      .finally(() => { loading = false; });
  }

  // one source -> filter -> gain chain; the source loops forever and is only ever re-tuned
  function voice(C, b, out, type, freq, q) {
    const s = C.createBufferSource(); s.buffer = b; s.loop = true;
    const f = C.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || .7;
    const g = C.createGain(); g.gain.value = 0;
    s.connect(f); f.connect(g); g.connect(out); s.start(0, Math.random() * b.duration);
    return { s, f, g, r: 1 };
  }

  function build(S) {
    const C = S.ctx;
    const out = C.createGain(); out.gain.value = 0;              // per-player bus (shutdown / start fades)
    out.connect(S.master);
    // a share of the low end bypasses the game's bass-cut so the rumble has weight on headphones
    const lowSend = C.createBiquadFilter(); lowSend.type = "lowpass"; lowSend.frequency.value = 140;
    const lowG = C.createGain(); lowG.gain.value = .35; out.connect(lowSend); lowSend.connect(lowG); lowG.connect(S.comp);
    const ext = C.createGain(), int = C.createGain(); ext.gain.value = 1; int.gain.value = 0;
    const intF = C.createBiquadFilter(); intF.type = "lowpass"; intF.frequency.value = 2400; intF.Q.value = .5;
    const muff = C.createBiquadFilter(); muff.type = "lowpass"; muff.frequency.value = 20000; muff.Q.value = .5;  // canopy muffling
    ext.connect(muff); muff.connect(out); int.connect(intF); intF.connect(out);
    const p = {
      out, ext, int, muff, lowG,
      rumble: voice(C, buf.rumble, ext, "lowpass", 400),
      idle: voice(C, buf.idle, ext, "bandpass", 3800, .5),
      roar: voice(C, buf.roar, ext, "lowpass", 3000),
      mil: voice(C, buf.mil, ext, "lowpass", 6000),
      whine: voice(C, buf.whine, ext, "bandpass", 3400, 1.2),
      exhaust: voice(C, buf.exhaust, ext, "lowpass", 1200),
      ab: voice(C, buf.ab, ext, "lowpass", 3000),
      cLow: voice(C, buf.cLow, int, "lowpass", 900),
      cIdle: voice(C, buf.cIdle, int, "lowpass", 5000),
      cMil: voice(C, buf.cMil, int, "lowpass", 3500),
      cAb: voice(C, buf.cAb, int, "lowpass", 2500),
      wind: null, trem: null,
      st: { rpm: .25, ab: 0, abOn: false, load: 0, acc: 0, v: 0, ck: 0, dop: 1, camPrev: null, dist: 1, alive: false, started: false, j: null, t: 0, igT: -9 }
    };
    // 6: wind - looped noise through a band-pass that opens with airspeed, plus a low buffet band
    const ns = C.createBufferSource(); ns.buffer = S.noise; ns.loop = true;
    const wf = C.createBiquadFilter(); wf.type = "bandpass"; wf.frequency.value = 600; wf.Q.value = .5;
    const wg = C.createGain(); wg.gain.value = 0;
    const bf = C.createBiquadFilter(); bf.type = "lowpass"; bf.frequency.value = 160;
    const bg = C.createGain(); bg.gain.value = 0;
    ns.connect(wf); wf.connect(wg); wg.connect(out); ns.connect(bf); bf.connect(bg); bg.connect(out);
    ns.start(0, Math.random() * 2);
    p.wind = { f: wf, g: wg, bf, bg };
    // subtle low-frequency throb on the cockpit rumble (airframe vibration)
    const lfo = C.createOscillator(); lfo.frequency.value = 11; const lg = C.createGain(); lg.gain.value = 0;
    lfo.connect(lg); lg.connect(p.cLow.g.gain); lfo.start(); p.trem = lg;
    return p;
  }

  const T = (prm, v, t, tc) => prm.setTargetAtTime(v, t, tc);
  function set(vc, gain, rate, freq, t, tc = .08) {
    T(vc.g.gain, gain, t, tc);
    if (rate != null && Math.abs(rate - vc.r) > .002) { vc.r = rate; T(vc.s.playbackRate, rate, t, .06); }
    if (freq != null) T(vc.f.frequency, freq, t, .1);
  }

  function ignition(S, p, gain) {
    // afterburner light-off: a short low "whump" and a burst of flame noise
    const C = S.ctx, t = C.currentTime;
    try {
      const o = C.createOscillator(), g = C.createGain(); o.type = "sine";
      o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(32, t + .45);
      g.gain.setValueAtTime(1e-4, t); g.gain.exponentialRampToValueAtTime(.55 * gain, t + .03); g.gain.exponentialRampToValueAtTime(1e-4, t + .6);
      o.connect(g); g.connect(S.comp); o.start(t); o.stop(t + .65);
      const n = C.createBufferSource(); n.buffer = S.noise; const f = C.createBiquadFilter(); f.type = "lowpass";
      f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(400, t + .5);
      const ng = C.createGain(); ng.gain.setValueAtTime(1e-4, t); ng.gain.exponentialRampToValueAtTime(.4 * gain, t + .02); ng.gain.exponentialRampToValueAtTime(1e-4, t + .55);
      n.connect(f); f.connect(ng); ng.connect(p.out); n.start(t, Math.random()); n.stop(t + .6);
    } catch (e) { /* ignore */ }
  }

  function startup(S, p) {
    // the jet fuel starter spinning the engine up at the start of a match
    try {
      const C = S.ctx, t = C.currentTime, s = C.createBufferSource(), g = C.createGain();
      s.buffer = buf.start; g.gain.value = .5; s.connect(g); g.connect(S.master); s.start(t, 1.2); s.stop(t + 6);
    } catch (e) { /* ignore */ }
  }

  function drive(S, i, q, view, scr, dt) {
    if (!S || !S.ctx) return false;
    if (!buf) { load(S); return false; }
    if (S.ctx !== ctxRef) return false;
    const p = P[i] || (P[i] = build(S)), s = p.st, C = S.ctx, now = C.currentTime;
    // time every lag on the real clock so spool and fades behave the same at any frame rate
    const wn = performance.now() / 1000; dt = s.wn ? clamp(wn - s.wn, .001, .25) : clamp(dt || .016, .001, .1); s.wn = wn; s.t += dt;
    const live = !!(q && q.alive && scr === "play" && S.on);
    // ---- engine state ----
    if (q !== s.j) { s.j = q; s.started = false; }
    if (live && !s.started) { s.started = true; s.rpm = .3; startup(S, p); }
    const thr = live ? clamp(q.thr == null ? (q.throttle - .1) / .45 : q.thr, 0, 1) : 0;
    const burner = live && !!q.boosting;
    // N2 target: idle 62 %, military 100 % (with burner the core stays at 100 %)
    const target = live ? (burner ? 1 : .62 + .38 * thr) : 0;
    // turbofan spool: slow off idle, quicker near the top; spool-down a little quicker; engine dies slowly
    const up = target > s.rpm, tau = !live ? 2.2 : up ? .55 + 1.1 * (1 - s.rpm) : .8;
    const prev = s.rpm; s.rpm += (target - s.rpm) * (1 - Math.exp(-dt / tau));
    const dN = (s.rpm - prev) / dt;                                     // spool rate (per second)
    // afterburner: nozzle opens first (~0.15 s), then the flame builds; goes out quickly
    if (burner && !s.abOn) { s.abOn = true; s.igT = s.t + .15; }
    if (!burner) s.abOn = false;
    const abT = s.abOn && s.t >= s.igT ? 1 : 0;
    if (s.abOn && s.igT > 0 && s.t >= s.igT) { s.igT = -9; ignition(S, p, view && view.mode === "cockpit" ? .55 : 1); }
    s.ab += (abT - s.ab) * (1 - Math.exp(-dt / (abT > s.ab ? .25 : .18)));
    // load: thrust (grows steeply near the top of the range) plus transient effort while spooling up
    const nr = clamp((s.rpm - .62) / .38, 0, 1), thrust = nr * nr;
    s.load += (clamp(thrust + Math.max(0, dN) * .9 + s.ab * .6, 0, 1.6) - s.load) * (1 - Math.exp(-dt / .12));
    // airspeed and acceleration (acceleration only shades the exhaust; it never drives rpm)
    const v = q ? q.speed || 0 : 0, vmax = q && q.S ? q.S.speed || 400 : 400;
    const a = (v - s.v) / dt; s.v = v; s.acc += (a - s.acc) * (1 - Math.exp(-dt / .4));
    const mach = v / 340, vf = clamp(v / Math.max(250, vmax), 0, 1.4);
    // ---- camera ----
    const ckT = view && view.mode === "cockpit" ? 1 : 0; s.ck += (ckT - s.ck) * (1 - Math.exp(-dt / .18));
    let dop = 1, dist = 1;
    const cam = view && view.cam;
    if (cam && q && q.pos && q.vd && ckT === 0) {
      const dx = q.pos.x - cam.position.x, dy = q.pos.y - cam.position.y, dz = q.pos.z - cam.position.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      // closing speed = how fast the camera-to-jet distance shrinks, timed on the audio clock so it is
      // right at any frame rate and zero whenever the camera keeps pace (chase, cockpit, top-down)
      const tn = performance.now() / 1000;
      if (s.camPrev && tn - s.camPrev.t > .004) {
        const close = clamp(-(d - s.camPrev.d) / (tn - s.camPrev.t), -300, 300);
        dop = clamp(340 / (340 - close * .9), .6, 1.6);
      } else dop = s.dop;
      s.camPrev = { d, t: tn };
      dist = clamp(30 / Math.max(30, d), .12, 1);                       // chase cam sits ~27 m away: ~full level
    } else { s.camPrev = null; dist = 1; }
    s.dop += (dop - s.dop) * (1 - Math.exp(-dt / .12)); s.dist += (dist - s.dist) * (1 - Math.exp(-dt / .15));
    // ---- mix ----
    const L = (window.jdLoud ? jdLoud(q && q.J) : 1), pf = (window.jdPitch ? jdPitch(q && q.J) : 1) * s.dop;
    const N = s.rpm, rN = clamp(N / .62, 0, 1);                          // 0..1 while starting / dying
    const t = now, ab = s.ab, ld = s.load;
    // 1 rumble: always there once turning, deepens with load and the burner
    set(p.rumble, db(-14 + 8 * nr + 8 * ab) * rN, (.78 + .3 * N) * pf, 260 + 420 * nr + 200 * ab, t);
    // 2 roar: idle character fades as military roar comes in (equal-power-ish crossfade on rpm)
    const mx = ss(.22, .8, nr);
    set(p.idle, db(-12) * Math.cos(mx * Math.PI / 2) * rN, (.82 + .36 * N) * pf, 2600 + 2600 * N, t);
    set(p.roar, fadeIn(nr, .12, .62, -36) * db(-3), (.84 + .2 * N) * pf, 1800 + 3500 * nr, t);
    set(p.mil, db(-4) * Math.sin(mx * Math.PI / 2) * (1 - .5 * ab), (.86 + .18 * N) * pf, 3000 + 5000 * nr, t);
    // 3 whine: pitch tracks rpm only (never airspeed); loudest through the middle of the range
    const wg = db(-20 + 9 * ss(.1, .55, nr) - 3 * ab) * rN;
    set(p.whine, wg, (.62 + .62 * N) * pf, 2300 + 2600 * N, t);
    // 4 exhaust: thrust, spool transients and acceleration
    set(p.exhaust, fadeIn(ld, .05, 1, -34) * db(-2 + 1.5 * clamp(s.acc / 20, 0, 1)), (.9 + .14 * nr) * pf, 600 + 1600 * Math.min(1, ld), t);
    // 5 afterburner
    set(p.ab, db(3) * ab, (.95 + .05 * ab) * pf, 1600 + 3400 * ab, t, .05);
    // cockpit set
    const ckm = s.ck;
    set(p.cLow, db(-10 + 6 * nr + 4 * ab) * rN, .9 + .2 * N, 500 + 500 * nr, t);
    set(p.cIdle, db(-20) * Math.cos(mx * Math.PI / 2) * rN, (.85 + .3 * N), null, t);
    set(p.cMil, db(-8) * Math.sin(mx * Math.PI / 2), (.9 + .14 * N), null, t);
    set(p.cAb, db(-2) * ab, 1, null, t, .05);
    T(p.trem.gain, live ? .015 + .025 * ld * ckm : 0, t, .2);
    // camera blend: cockpit = interior recordings + a little muffled outside sound (less exhaust)
    T(p.int.gain, ckm, t, .05);
    T(p.ext.gain, (1 - .82 * ckm) * s.dist, t, .05);
    T(p.muff.frequency, 20000 - 18800 * ckm, t, .05);
    // supersonic: in front of your own shock you hear less of the engine from outside, more wind
    const sup = ss(.98, 1.15, mach);
    // 6 wind: rises with airspeed squared, louder in the cockpit; airbrake and high speed add buffet
    const wv = vf * vf, brk = live && q.braking ? 1 : 0;
    T(p.wind.g.gain, live ? (db(-30 + 22 * Math.min(1, vf)) * (wv > .01 ? 1 : wv * 100) * (1 + .15 * ckm) * (1 + .5 * sup)) : 0, t, .15);
    T(p.wind.f.frequency, (350 + 1500 * Math.min(1.2, vf) + 400 * sup) * (1 - .55 * ckm), t, .2);
    T(p.wind.bg.gain, live ? db(-26) * (brk * ss(.3, .7, vf) + .4 * ss(.8, 1.1, vf)) * (1 + ckm) : 0, t, .12);
    // bus: engine level by aircraft, fade in at start / out at death, outrun at supersonic outside view
    const bus = (live || N > .05 ? 1 : 0) * L * .8 * (1 - .3 * sup * (1 - ckm));
    T(p.out.gain, S.on ? bus * clamp(N / .3, 0, 1) : 0, t, live ? .12 : .6);
    s.alive = live;
    return true;
  }

  // read-only snapshot for tests
  function state(i) { const p = P[i]; return p ? Object.assign({}, p.st, { camPrev: undefined }) : null; }
  function ready() { return !!buf; }
  return { drive, state, ready, bus: i => P[i] && P[i].out, get failed() { return failed; } };
})();
