/* Jet Duel - STRIKE mode.
   Each team has a ground base (command bunker, radar, two SAM sites, fuel depot) defended by flak
   and SAMs. Destroy every enemy installation to win outright; otherwise the higher score wins when
   time runs out. Installations are worth points, shoot-downs are worth 1.
   On the Carrier Strike map the warships are the targets instead.

   game.js calls JDSTRIKE.fleet(game, kit) to build the bases (the same interface as the warship
   fleet, so the HUD, minimap, radar, missile lock, bot strike runs, kill feed and LAN sync all work)
   and JDSTRIKE.mode(base, game, isHost) for the rules. */
(() => {
  "use strict";

  const TYPES = {
    bunker: { name: "Command Bunker", hp: 700, value: 5, flak: 1, sam: 0, hullH: 22, len: 70, beam: 46 },
    radar:  { name: "Radar Station",  hp: 300, value: 3, flak: 1, sam: 0, hullH: 46, len: 30, beam: 30 },
    sam:    { name: "SAM Site",       hp: 260, value: 3, flak: 0, sam: 1, hullH: 14, len: 34, beam: 34 },
    fuel:   { name: "Fuel Depot",     hp: 240, value: 2, flak: 0, sam: 0, hullH: 20, len: 64, beam: 34 }
  };
  // Ground flak is much lighter than a warship's: it sits right where every strike run pulls out.
  // Tuned in bot-only test matches so a base can fall inside a 5-minute battle.
  const FLAK_RANGE = 2000, FLAK_DMG = 2.2;
  // [type, metres toward own side, metres sideways]
  const LAYOUT = [["bunker", 0, 0], ["radar", 320, -700], ["sam", -380, 620], ["sam", -380, -620], ["fuel", 360, 720]];
  const BASE_X = 2600;            // team 0 spawns at +x, team 1 at -x
  const TEAM_COL = [0x4fd1ff, 0xff4b3e];
  const SCALE = 1.6;               // models are built in metres at 1x, then enlarged so they read well from the air

  const rnd = (a, b) => a + Math.random() * (b - a);

  // ---------- the ground "fleet" ----------
  class GroundBases {
    constructor(g, K) {
      this.g = g; this.K = K; this.isGround = true; this.units = new Map(); this.bursts = []; this.nextId = 5000; this.topY = 90;
      this.mats = {
        concrete: new K.Std({ color: 0x8a8c86, roughness: .95 }),
        dark: new K.Std({ color: 0x3c4044, roughness: .85, metalness: .2 }),
        metal: new K.Std({ color: 0x9aa3a8, roughness: .45, metalness: .6 }),
        olive: new K.Std({ color: 0x5c6440, roughness: .85 }),
        tank: new K.Std({ color: 0xc9c6bb, roughness: .6, metalness: .3 }),
        rubble: new K.Std({ color: 0x2a2826, roughness: 1 }),
        team: TEAM_COL.map(c => new K.Std({ color: c, emissive: c, emissiveIntensity: .35, roughness: .6 })),
        ring: TEAM_COL.map(c => new K.Basic({ color: c, transparent: true, opacity: .35, depthWrite: false }))
      };
      for (const team of [0, 1]) {
        const side = team === 0 ? 1 : -1;
        for (const [type, along, across] of LAYOUT) this.add(type, team, side * (BASE_X + along), side * across);
      }
    }

    // Find solid, fairly flat ground near (x, z); deterministic so LAN clients build the same base.
    site(x, z) {
      const T = this.g.terrain, ga = (a, b) => T.groundAt(a, b);
      for (let r = 0; r <= 1050; r += 150) {
        const steps = r ? 10 : 1;
        for (let k = 0; k < steps; k++) {
          const a = k / steps * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, y = ga(px, pz);
          if (y < 3 || y > 1600) continue;
          const slope = Math.abs(ga(px + 30, pz) - ga(px - 30, pz)) + Math.abs(ga(px, pz + 30) - ga(px, pz - 30));
          if (slope < 30) return { x: px, z: pz, y: y, pad: false };
        }
      }
      return { x, z, y: Math.max(0, ga(x, z)), pad: true };
    }

    box(w, h, d, mat, x, y, z, parent) { const m = new this.K.Mesh(new this.K.Box(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; }
    cyl(rt, rb, h, mat, x, y, z, parent, seg = 14) { const m = new this.K.Mesh(new this.K.Cyl(rt, rb, h, seg), mat); m.position.set(x, y, z); parent.add(m); return m; }

    model(type, team, pad) {
      const K = this.K, M = this.mats, grp = new K.Group(), live = new K.Group(), tc = M.team[team];
      grp.add(live); grp.userData.live = live;
      if (pad) this.box(150, 8, 150, M.concrete, 0, -3, 0, grp);           // platform when built over water
      const ring = new K.Mesh(new K.Cyl(95, 95, 1.5, 40, 1, true), M.ring[team]); ring.position.y = 1.5; grp.add(ring);
      if (type === "bunker") {
        this.box(70, 16, 46, M.concrete, 0, 8, 0, live);
        this.box(54, 6, 34, M.concrete, 0, 19, 0, live);
        this.box(60, 2.5, 1, M.dark, 0, 11, 23.2, live);                     // firing slit
        this.cyl(.6, .6, 26, M.metal, 24, 35, 14, live, 6);                  // flag pole
        this.box(10, 6, .5, tc, 29, 44, 14, live);
        this.box(8, 1.5, 8, tc, -22, 22.5, -10, live);
      } else if (type === "radar") {
        this.cyl(4, 6, 34, M.metal, 0, 17, 0, live, 10);
        this.box(16, 6, 16, M.dark, 0, 34, 0, live);
        const head = new K.Group(); head.position.y = 40; live.add(head); grp.userData.spin = head;
        const dish = this.box(30, 12, 2, M.metal, 0, 0, 3, head); dish.rotation.x = -.35;
        this.box(2, 2, 8, tc, 0, 0, -2, head);
      } else if (type === "sam") {
        this.box(34, 3, 34, M.concrete, 0, 1.5, 0, live);
        this.box(14, 5, 10, M.olive, 0, 5.5, 0, live);
        const rack = new K.Group(); rack.position.set(0, 9, 0); rack.rotation.x = -.6; live.add(rack);
        for (let i = 0; i < 4; i++) this.cyl(1.3, 1.3, 16, M.olive, (i % 2 ? 2.2 : -2.2), 0, (i < 2 ? 2.2 : -2.2), rack, 8).rotation.x = Math.PI / 2;
        this.box(3, 3, 3, tc, 6, 9, -4, live);
      } else {
        for (let i = 0; i < 3; i++) this.cyl(9, 9, 18, M.tank, -20 + i * 20, 9, 0, live, 18);
        this.box(64, 1.5, 1.5, M.metal, 0, 4, 10, live);
        this.box(4, 2, 34, tc, 30, 1, 0, live);
      }
      const ruin = new K.Group(); ruin.visible = false; grp.add(ruin); grp.userData.ruin = ruin;
      for (let i = 0; i < 6; i++) this.box(rnd(8, 18), rnd(3, 7), rnd(8, 18), M.rubble, rnd(-20, 20), 2, rnd(-16, 16), ruin).rotation.y = rnd(0, 3);
      return grp;
    }

    add(type, team, ax, az) {
      const S = Object.assign({ verb: " DESTROYED", speed: 0 }, TYPES[type]);
      S.hullH *= SCALE; S.len *= SCALE; S.beam *= SCALE;
      const s = this.site(ax, az), id = this.nextId++, mesh = this.model(type, team, s.pad);
      mesh.position.set(s.x, s.y, s.z); mesh.scale.setScalar(SCALE); this.g.scene.add(mesh);
      const u = {
        id, kind: "unit", type, name: (team === 0 ? "Blue " : "Red ") + S.name, team, S, hp: S.hp, maxHp: S.hp, alive: true,
        value: S.value, pos: new this.K.V3(s.x, s.y, s.z), q: new this.K.Q(), speed: 0, mesh, sink: 0, cats: [],
        guns: Array.from({ length: S.flak }, () => ({ cd: rnd(0, 1) })), samCd: rnd(4, 9), cols: [], J: { len: S.len }, deadT: 0
      };
      const hx = S.beam / 2, hz = S.len / 2, hy = S.hullH / 2;
      // Not added to terrain.colliders: bots treat those as scenery and abort every strafing run,
      // and missiles would burst on them without doing damage. Crashes into buildings are handled in update().
      const col = { t: 0, cx: s.x, cy: s.y + hy, cz: s.z, hx, hy, hz, c: 1, s: 0, R2: (hx + hz + S.hullH) ** 2, unit: u, lx: 0, lz: 0 };
      u.cols.push(col);
      this.topY = Math.max(this.topY, s.y + S.hullH + 40);
      this.units.set(id, u);
      return u;
    }

    local(u, x, y, z) { return new this.K.V3(x, y, z).applyQuaternion(u.q).add(u.pos); }
    fwd() { return new this.K.V3(0, 0, 1); }
    get(id) { return this.units.get(id); }
    alive() { return [...this.units.values()].filter(u => u.alive); }
    carrierOf() { return null; }

    update(dt) {
      const g = this.g, host = g.role !== "client", fx = g.fx;
      for (const u of this.units.values()) {
        const sp = u.mesh.userData.spin; if (sp && u.alive) sp.rotation.y += dt * 1.2;
        const top = u.pos.y + u.S.hullH;
        if (!u.alive) u.deadT += dt;
        if ((!u.alive && u.deadT < 40) || (u.alive && u.hp < u.maxHp * .5)) {
          if (Math.random() < .8) fx.emit(u.pos.x + rnd(-10, 10), top, u.pos.z + rnd(-10, 10), rnd(-2, 2), rnd(6, 12), rnd(-2, 2), .12, .12, .13, .7, 26, 6, 14, .2);
          if (Math.random() < .4) fx.emit(u.pos.x + rnd(-8, 8), top - 4, u.pos.z + rnd(-8, 8), rnd(-3, 3), rnd(4, 9), rnd(-3, 3), 1, .55, .15, 1, 12, .8, 8, 1);
        }
        if (!u.alive || !host || g.over) continue;
        // jets that fly into a building crash
        const c = u.cols[0];
        for (const p of g.planes.values()) {
          if (!p.alive || p.invuln > 0) continue;
          if (Math.abs(p.pos.x - c.cx) < c.hx && Math.abs(p.pos.y - c.cy) < c.hy && Math.abs(p.pos.z - c.cz) < c.hz) g.kill(p, null, true);
        }
        // flak: leads the target and bursts near it
        for (const gun of u.guns) {
          if ((gun.cd -= dt) > 0) continue;
          let tgt = null, best = FLAK_RANGE;
          for (const p of g.planes.values()) {
            if (!p.alive || p.pos.y - u.pos.y < 40 || !g.isEnemy(u, p) || p.invuln > 0) continue;
            const d = p.pos.distanceTo(u.pos); if (d < best) { best = d; tgt = p; }
          }
          if (!tgt) { gun.cd = .5; continue; }
          const tof = best / 900, aim = tgt.pos.clone().addScaledVector(g.fwd(tgt, new this.K.V3()), tgt.speed * tof);
          const spread = 30 + best * .05 * (tgt.boosting ? 1.4 : 1) * (tgt.thr < .3 ? 1.2 : 1);
          aim.add(new this.K.V3().randomDirection().multiplyScalar(spread * Math.random()));
          this.bursts.push({ p: aim, t: tof, owner: u.id, team: u.team }); gun.cd = .9 + Math.random() * .6;
        }
        // SAM launch
        if (u.S.sam && (u.samCd -= dt) <= 0) {
          let tgt = null, best = 3600;
          for (const p of g.planes.values()) {
            if (!p.alive || p.pos.y - u.pos.y < 60 || !g.isEnemy(u, p) || p.invuln > 0) continue;
            const d = p.pos.distanceTo(u.pos); if (d < best) { best = d; tgt = p; }
          }
          if (tgt) {
            const from = u.pos.clone(); from.y += u.S.hullH + 4;
            const dir = new this.K.V3(0, 1, 0).lerp(tgt.pos.clone().sub(from).normalize(), .4).normalize();
            g.launchMissile(from, dir, 90, u.id, tgt.id, "mr"); u.samCd = rnd(8, 12);
          } else u.samCd = 2;
        }
      }
      for (let i = this.bursts.length - 1; i >= 0; i--) {
        const b = this.bursts[i]; if ((b.t -= dt) > 0) continue;
        this.bursts.splice(i, 1); this.burstFx(b.p);
        if (host) for (const p of g.planes.values()) {
          if (!p.alive || (b.team >= 0 && p.team === b.team)) continue;
          const d = p.pos.distanceTo(b.p); if (d < 80) g.damage(p, FLAK_DMG * (d < 25 ? 1 : 1 - (d - 25) / 55), b.owner, "flak");
        }
        if (g.role === "host") g.events.push(["fb", Math.round(b.p.x), Math.round(b.p.y), Math.round(b.p.z)]);
      }
    }

    burstFx(p) {
      const fx = this.g.fx; fx.emit(p.x, p.y, p.z, 0, 0, 0, 1, .75, .35, 1, 16, .12);
      for (let i = 0; i < 5; i++) fx.emit(p.x + rnd(-5, 5), p.y + rnd(-5, 5), p.z + rnd(-5, 5), rnd(-4, 4), rnd(-2, 3), rnd(-4, 4), .18, .18, .2, .75, 16, 3.2, 9, .6);
      const me = this.g.locals[0]; if (me && this.g.sound && me.pos.distanceTo(p) < 600) this.g.sound.boom(2500 + me.pos.distanceTo(p) * 2);
    }

    hit(p, r = 0) {
      r += 6;   // bullets move ~30 m a frame: pad the boxes so they can't skip through a building
      for (const u of this.units.values()) if (u.alive) for (const c of u.cols) {
        const dx = p.x - c.cx, dz = p.z - c.cz, dy = p.y - c.cy;
        if (dx * dx + dz * dz > c.R2) continue;
        if (Math.abs(dx) < c.hx + r && Math.abs(dy) < c.hy + r && Math.abs(dz) < c.hz + r) return u;
      }
      return null;
    }

    kill(u) {
      if (!u.alive) return;
      u.alive = false; u.hp = 0;
      const g = this.g;
      for (let i = 0; i < 5; i++) g.fx.explosion(new this.K.V3(u.pos.x + rnd(-15, 15), u.pos.y + u.S.hullH * rnd(.3, 1), u.pos.z + rnd(-15, 15)), 2.2);
      if (g.locals[0] && g.sound) g.sound.boom(u.pos.distanceTo(g.locals[0].pos) * .5);
      u.mesh.userData.live.visible = false; u.mesh.userData.ruin.visible = true;
    }

    snap() { return [...this.units.values()].map(u => [u.id, Math.ceil(u.hp), u.alive ? 1 : 0, 0]); }
    applySnap(list) { for (const s of list) { const u = this.units.get(s[0]); if (u) { u.hp = s[1]; if (!s[2] && u.alive) this.kill(u); } } }
  }

  // ---------- the rules ----------
  function mode(base, t, isHost) {
    const st = { wiped: null, lastHp: new Map(), warnT: [-99, -99] };
    const units = team => t.fleet ? [...t.fleet.units.values()].filter(u => u.team === team) : [];
    const left = team => units(team).filter(u => u.alive).length;
    const noun = () => (t.fleet && !t.fleet.isGround ? "FLEET" : "BASE");   // warships on the carrier map
    return Object.assign(base, {
      limit() { return Math.max(20, (t.settings.kills || 10) * 2); },
      setup() {
        // a majority of bots fly strike runs; the rest hunt jets, which is what defends the base
        if (isHost()) for (const team of [0, 1]) {
          const bots = [...t.planes.values()].filter(p => p.bot && p.team === team);
          bots.forEach((p, k) => { p.bot.striker = k < Math.ceil(bots.length * .6); });
        }
        for (const p of t.locals) p && t.popup(p.id, "DESTROY THE ENEMY " + noun(), "gold");
      },
      onUnitKill(by, u) {
        const tm = u.team === 0 ? 1 : 0;           // the side that loses the unit gives the points to the other
        t.teamScore[tm] += u.value;
        if (left(u.team) === 0 && st.wiped == null) {
          st.wiped = tm;
          t.teamScore[tm] = Math.max(t.teamScore[tm] + 10, t.teamScore[1 - tm] + 1);
          t.popupAll((tm === 0 ? "BLUE" : "RED") + " DESTROYED THE ENEMY " + noun(), "gold");
        } else {
          t.popupTeam(u.team, u.S.name.toUpperCase() + " LOST", "red");
        }
      },
      checkWin() {
        if (st.wiped != null || t.teamScore[0] >= this.limit() || t.teamScore[1] >= this.limit()) t.end();
      },
      update() {
        if (!isHost() || t.over || !t.fleet) return;
        for (const u of t.fleet.units.values()) {
          const prev = st.lastHp.get(u.id); st.lastHp.set(u.id, u.hp);
          if (u.alive && prev != null && u.hp < prev && t.time - st.warnT[u.team] > 20) {
            st.warnT[u.team] = t.time;
            t.popupTeam(u.team, noun() + " UNDER ATTACK – " + u.S.name.toUpperCase(), "red");
          }
        }
      },
      hud(p) {
        const mine = p.team === 1 ? 1 : 0, n = units(0).length || 1;
        return { banner: "ENEMY " + noun() + " " + left(1 - mine) + "/" + n + "  ·  OUR " + noun() + " " + left(mine) + "/" + n };
      }
    });
  }

  window.JDSTRIKE = { fleet: (g, K) => new GroundBases(g, K), mode };
})();
