/* Jet Duel extras: combat awareness and match flow.
   Runs alongside game.js and reads the live match through window.__jd.
   - Enemy lock-on warning (before a missile is fired) with a direction cue
   - Incoming-missile direction ("4 O'CLOCK")
   - Time callouts (1 minute, 30 seconds, final 10-second countdown)
   - Match-point callouts
   - 3-2-1-FIGHT battle start with the mode's objective, and a victory/defeat call
   - Tips for a new pilot's first few battles */
(() => {
  "use strict";

  const MODE_GOALS = {
    tdm: "Shoot down the enemy squadron. Ships are worth bonus points.",
    ffa: "Every pilot for themselves. Most kills wins.",
    zones: "Fly inside zones A, B and C to capture them and score.",
    knockout: "No respawns. Wipe out the other squadron to win the round.",
    vip: "Protect your VIP and shoot down theirs for 5 points.",
    strike: "Destroy every target at the enemy base. Defend your own from their strike runs."
  };

  const TIPS_TOUCH = [
    "Left stick: pitch and roll. Drag the throttle to change speed.",
    "Hold a missile button until the ring turns red, then release to fire.",
    "Hear the lock warning? Turn hard and tap FLARE when a missile is fired.",
    "Afterburner gives speed for escapes; the airbrake helps you turn tighter.",
    "Tap the squad button to order your wingmen to attack or cover you."
  ];
  const TIPS_KEYS = [
    "W/S pitch, A/D roll, Q/E yaw. X/Z change throttle, Shift for afterburner.",
    "Space fires the gun. 1, 2 and 3 fire missiles once the target is locked.",
    "Hear the lock warning? Turn hard and press R for flares when a missile is fired.",
    "Hold F for the airbrake to turn tighter. C cycles the camera.",
    "Number keys 4-7 and letters like B and K perform manoeuvres: try a Cobra with 4."
  ];
  const TIP_BATTLES = 3;

  // ---------- storage (may be blocked inside sandboxed frames) ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem("jdx_" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem("jdx_" + k, JSON.stringify(v)); } catch { /* ignore */ } }
  };

  // ---------- overlay ----------
  const css = `
  #jdx{position:fixed;inset:0;pointer-events:none;z-index:40;font-family:'Rajdhani','Segoe UI',system-ui,sans-serif;color:#fff}
  #jdx .rwr{position:absolute;left:50%;top:13%;transform:translateX(-50%);display:none;align-items:center;gap:10px;
    padding:6px 14px;border-radius:8px;background:rgba(40,8,8,.55);border:1.5px solid #ff4b3e;font-weight:900;letter-spacing:.06em;
    font-size:clamp(13px,2.3vw,19px);text-shadow:0 1px 3px #000;white-space:nowrap}
  #jdx .rwr.amber{border-color:#ffb02e;background:rgba(40,28,4,.55)}
  #jdx .rwr .bar{width:70px;height:6px;border-radius:3px;background:rgba(255,255,255,.18);overflow:hidden}
  #jdx .rwr .bar i{display:block;height:100%;width:0;background:#ffb02e}
  #jdx .rwr.red .bar i{background:#ff4b3e}
  #jdx .arrow{position:absolute;left:50%;top:50%;width:0;height:0;display:none}
  #jdx .arrow b{position:absolute;left:-13px;top:-150px;width:0;height:0;border-left:13px solid transparent;border-right:13px solid transparent;
    border-bottom:22px solid #ff4b3e;filter:drop-shadow(0 0 6px rgba(255,60,40,.9))}
  #jdx .arrow.amber b{border-bottom-color:#ffb02e;filter:drop-shadow(0 0 6px rgba(255,170,40,.9))}
  #jdx .count{position:absolute;left:50%;top:30%;transform:translate(-50%,-50%);text-align:center;display:none}
  #jdx .count .n{font-size:clamp(54px,11vw,110px);font-weight:900;line-height:1;text-shadow:0 0 18px rgba(255,210,63,.8),0 3px 6px #000;color:#ffd23f}
  #jdx .count .m{margin-top:6px;font-size:clamp(14px,2.4vw,20px);font-weight:800;letter-spacing:.08em;text-shadow:0 2px 4px #000}
  #jdx .count .g{margin-top:2px;font-size:clamp(12px,1.9vw,16px);font-weight:600;opacity:.9;text-shadow:0 2px 4px #000;max-width:80vw}
  #jdx .clock{position:absolute;left:50%;top:calc(5% + 4px);transform:translateX(-50%);font-size:clamp(26px,4.5vw,44px);line-height:1;font-weight:900;color:#ff4b3e;
    text-shadow:0 0 14px rgba(255,60,40,.8),0 2px 5px #000;display:none}
  #jdx .tip{position:absolute;left:50%;bottom:12%;transform:translateX(-50%);max-width:min(480px,52vw);display:none;align-items:center;gap:10px;
    padding:8px 12px;border-radius:9px;background:rgba(8,20,16,.72);border:1px solid rgba(109,255,138,.55);font-size:clamp(12px,1.9vw,15px);
    font-weight:700;pointer-events:auto}
  #jdx .tip .h{color:#6dff8a;font-weight:900;letter-spacing:.08em;white-space:nowrap}
  #jdx .tip button{pointer-events:auto;background:none;border:1px solid rgba(255,255,255,.4);color:#fff;border-radius:6px;font:inherit;font-size:12px;
    padding:2px 8px;cursor:pointer;white-space:nowrap}`;

  let root, rwr, rwrText, rwrBar, arrow, count, countN, countM, countG, clock, tip, tipText;
  function build() {
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    root = document.createElement("div"); root.id = "jdx";
    root.innerHTML = `
      <div class="rwr"><span class="t"></span><span class="bar"><i></i></span></div>
      <div class="arrow"><b></b></div>
      <div class="count"><div class="n"></div><div class="m"></div><div class="g"></div></div>
      <div class="clock"></div>
      <div class="tip"><span class="h">TIP</span><span class="x"></span><button type="button" data-a="next">Next</button><button type="button" data-a="off">Hide tips</button></div>`;
    document.body.appendChild(root);
    rwr = root.querySelector(".rwr"); rwrText = rwr.querySelector(".t"); rwrBar = rwr.querySelector(".bar i");
    arrow = root.querySelector(".arrow");
    count = root.querySelector(".count"); countN = count.querySelector(".n"); countM = count.querySelector(".m"); countG = count.querySelector(".g");
    clock = root.querySelector(".clock");
    tip = root.querySelector(".tip"); tipText = tip.querySelector(".x");
    tip.addEventListener("click", e => {
      const a = e.target && e.target.dataset && e.target.dataset.a;
      if (a === "next" && st) { tipIdx++; tipT = 0; st.tipShown++; showTip(); }
      if (a === "off") { store.set("tipsOff", true); tipsOn = false; tip.style.display = "none"; }
    });
  }
  const show = (el, on, disp = "flex") => { const v = on ? disp : "none"; if (el.style.display !== v) el.style.display = v; };

  // ---------- sound and voice ----------
  const J = () => window.__jd;
  const soundOn = () => { const p = J() && J().prefs; return !p || p.sound !== false; };
  function beep(g, f, d, v) { try { soundOn() && g.sound && g.sound.beep && g.sound.beep(f, d, v); } catch { /* ignore */ } }
  let voice = null, lastSay = 0;
  function say(text) {
    if (!soundOn()) return;
    const now = performance.now(); if (now - lastSay < 600) return; lastSay = now;
    try { if (window.Native && Native.speak) { Native.speak(text); return; } } catch { /* ignore */ }
    try {
      const ss = window.speechSynthesis; if (!ss) return;
      if (!voice) {
        const vs = ss.getVoices().filter(v => /^en/i.test(v.lang));
        voice = vs.find(v => /male|daniel|david|guy|fred|alex|george|james/i.test(v.name) && !/female/i.test(v.name)) ||
          vs.find(v => /en-GB/i.test(v.lang)) || vs[0] || null;
      }
      const u = new SpeechSynthesisUtterance(text);
      if (voice) u.voice = voice; u.pitch = .45; u.rate = .9; u.volume = 1; ss.speak(u);
    } catch { /* ignore */ }
  }
  const popAll = (g, text, kind = "gold") => { for (const p of g.locals) p && g.popup(p.id, text, kind); };

  // ---------- geometry ----------
  // Relative bearing (radians, 0 = dead ahead, positive = right) from the jet's own axes.
  // forward x up gives the jet's right-hand side (checked in game: three.js is right-handed).
  let vF = null, vU = null;
  function bearing(g, me, pos) {
    if (!vF) { vF = me.pos.clone(); vU = me.pos.clone(); }
    g.fwd(me, vF); g.up(me, vU);
    const rx = vF.y * vU.z - vF.z * vU.y, ry = vF.z * vU.x - vF.x * vU.z, rz = vF.x * vU.y - vF.y * vU.x;
    const dx = pos.x - me.pos.x, dy = pos.y - me.pos.y, dz = pos.z - me.pos.z;
    return Math.atan2(dx * rx + dy * ry + dz * rz, dx * vF.x + dy * vF.y + dz * vF.z);
  }
  const oclock = b => { let h = Math.round(((b + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 6)) % 12; return (h === 0 ? 12 : h) + " O'CLOCK"; };

  // ---------- per-match state ----------
  let game = null, st = null, tipsOn = !store.get("tipsOff", false), tipIdx = 0, tipT = 0, tipList = TIPS_KEYS;
  function newMatch(g) {
    const battles = store.get("battles", 0) + 1; store.set("battles", battles);
    st = {
      beepT: 0, wasOver: false, saidStart: false, lastCount: 99,
      said60: g.timeLeft <= 60, said30: g.timeLeft <= 30, mp: {}, tips: tipsOn && battles <= TIP_BATTLES, tipShown: 0, lastBeepN: 99
    };
    tipList = ("ontouchstart" in window || navigator.maxTouchPoints > 0) ? TIPS_TOUCH : TIPS_KEYS;
    tipIdx = (battles - 1) % tipList.length; tipT = 0;
  }
  function showTip() { const s = tipList[tipIdx % tipList.length]; if (tipText.textContent !== s) tipText.textContent = s; }

  function myOutcome(g, me) {
    if (g.teamMode) {
      const a = g.teamScore[me.team === 1 ? 1 : 0], b = g.teamScore[me.team === 1 ? 0 : 1];
      return a > b ? "Victory" : a < b ? "Defeat" : "Draw";
    }
    let best = -1; for (const p of g.planes.values()) best = Math.max(best, p.kills);
    return me.kills >= best ? "Victory" : "Defeat";
  }

  function limitOf(g) { try { return g.mode && g.mode.limit ? g.mode.limit() : 0; } catch { return 0; } }

  // ---------- main loop ----------
  let lastT = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - lastT) / 1000); lastT = now;
    if (!root) { if (document.body) build(); else return; }
    const g = J() && J().game;
    const menu = !!document.querySelector(".screen.show");
    if (!g || !g.locals || !g.locals[0] || menu) { hideAll(); if (!g) game = null; return; }
    if (g !== game) { game = g; newMatch(g); }
    const me = g.locals[0], solo = g.locals.filter(Boolean).length === 1, mode = g.settings && g.settings.mode;

    // ----- battle start: 3-2-1-FIGHT (uses game time so pausing holds it) -----
    const t = g.time || 0;
    if (t < 3.6 && !g.over) {
      const n = Math.ceil(3 - t);
      countN.textContent = n > 0 ? String(n) : "FIGHT!";
      countM.textContent = (g.mode && g.mode.info && g.mode.info.name || "").toUpperCase();
      countG.textContent = MODE_GOALS[mode] || "";
      show(count, true, "block");
      if (n !== st.lastCount) {
        st.lastCount = n;
        if (n > 0) beep(g, 660, .09, .12); else { beep(g, 1320, .18, .14); say("Fight!"); }
      }
    } else show(count, false);

    // ----- end of match call -----
    if (g.over && !st.wasOver) { st.wasOver = true; say(myOutcome(g, me)); }
    if (g.over) { show(rwr, false); show(arrow, false); show(clock, false); show(tip, false); return; }

    // ----- threat warning: enemy locking, or missile in flight -----
    let threat = null;
    if (me.alive) {
      let msl = null, md = 1e9;
      for (const m of g.missiles.values()) {
        if (m.target !== me.id) continue;
        const d = Math.hypot(m.p.x - me.pos.x, m.p.y - me.pos.y, m.p.z - me.pos.z);
        if (d < md) { md = d; msl = m; }
      }
      if (msl) threat = { kind: "msl", pos: msl.p, p: 1, dist: md };
      else {
        let best = null, bp = 0;
        for (const e of g.planes.values()) {
          if (!e.alive || e.lockTarget !== me.id || !(e.lockT > 0) || !g.isEnemy(e, me)) continue;
          let need = 1; try { need = g.lockNeed(e, "sr") || 1; } catch { /* ignore */ }
          const p = Math.min(1, e.lockT / need);
          if (p > bp) { bp = p; best = e; }
        }
        if (best && bp > .08) threat = { kind: "lock", pos: best.pos, p: bp, name: best.name };
      }
    }
    if (threat && solo) {
      const b = bearing(g, me, threat.pos);
      arrow.style.transform = `rotate(${b}rad)`;
      arrow.classList.toggle("amber", threat.kind === "lock" && threat.p < 1);
      show(arrow, true, "block");
      if (threat.kind === "msl") {
        // the game already shows "MISSILE - FLARE!"; add where it is coming from
        rwr.className = "rwr red"; rwrText.textContent = "MISSILE " + oclock(b) + " · " + Math.round(threat.dist) + " m";
        rwrBar.style.width = Math.max(4, 100 - threat.dist / 30) + "%";
      } else {
        const locked = threat.p >= 1;
        rwr.className = "rwr " + (locked ? "red" : "amber");
        rwrText.textContent = (locked ? "⚠ LOCKED " : "ENEMY LOCKING ") + oclock(b) + (locked ? " – BREAK!" : "");
        rwrBar.style.width = Math.round(threat.p * 100) + "%";
        st.beepT -= dt;
        if (st.beepT <= 0) { beep(g, locked ? 1250 : 1000, .05, .07); st.beepT = locked ? .12 : .55 - .4 * threat.p; }
      }
      show(rwr, true);
    } else { show(rwr, false); show(arrow, false); }

    // ----- time callouts -----
    const left = g.timeLeft;
    if (typeof left === "number" && left > 0) {
      if (!st.said60 && left <= 60) { st.said60 = true; if (left > 30) { popAll(g, "1 MINUTE LEFT"); say("One minute remaining"); } }
      if (!st.said30 && left <= 30) { st.said30 = true; popAll(g, "30 SECONDS LEFT"); say("Thirty seconds"); }
      if (left <= 10) {
        const n = Math.ceil(left);
        clock.textContent = n; show(clock, solo, "block");
        if (n !== st.lastBeepN) { st.lastBeepN = n; beep(g, n <= 3 ? 1100 : 880, .07, .1); }
      } else show(clock, false);
    } else show(clock, false);

    // ----- match point callouts -----
    const lim = limitOf(g);
    if (lim > 0) {
      if (g.teamMode) {
        const near = mode === "zones" ? Math.max(1, lim - 30) : lim - 1;
        for (const tm of [0, 1]) {
          if (st.mp[tm] || g.teamScore[tm] < near || g.teamScore[tm] >= lim) continue;
          st.mp[tm] = true;
          const ours = tm === (me.team === 1 ? 1 : 0);
          popAll(g, ours ? "MATCH POINT – FINISH IT" : "ENEMY AT MATCH POINT", ours ? "gold" : "red");
          say(ours ? "Match point" : "Enemy at match point");
        }
      } else {
        for (const p of g.planes.values()) {
          if (st.mp[p.id] || p.kills !== lim - 1) continue;
          st.mp[p.id] = true;
          const mine = p.id === me.id;
          popAll(g, mine ? "ONE MORE KILL TO WIN" : p.name.toUpperCase() + " NEEDS 1 KILL", mine ? "gold" : "red");
          say(mine ? "One more kill to win" : "Enemy one kill from victory");
        }
      }
    }

    // ----- first battles: tips -----
    if (st.tips && tipsOn && solo && t > 4 && me.alive) {
      tipT += dt;
      if (tipT > 9) { tipT = 0; tipIdx++; st.tipShown++; }
      if (st.tipShown >= 3) { st.tips = false; show(tip, false); }
      else { showTip(); show(tip, true); }
    } else show(tip, false);
  }
  function hideAll() { if (!root) return; for (const el of [rwr, arrow, count, clock, tip]) show(el, false); }
  requestAnimationFrame(frame);
})();
