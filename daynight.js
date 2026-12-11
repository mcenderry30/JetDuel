/* Jet Duel time of day + aircraft lights.
   Time of day (Settings > Time of day, stored as prefs.tod):
     auto    - the match runs from morning (sun ~10 deg) through midday to sunset at the final whistle
     morning / noon / evening - fixed
     night   - only when picked: moonlight, stars, dark fog
   Lights (dusk and night): red port / green starboard wingtip nav lights, white tail light,
   white double-flash wingtip strobes like airliners, red anti-collision beacons top and bottom,
   and dim green formation-light strips on the fuselage, fins and wingtips (as on F-35s / F-22s).
   All lights are one Points draw call; the sky is only re-baked when the sun has moved a little. */
window.JDTOD = (() => {
  let K = null, A, B, M4, ready = false;
  const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const shapes = {};
  let pts = null, pPos, pCol, pSize, MAXL = 2400;
  let stars = null, moon = null;
  const st = { game: null, sunE: null, sunA: null, base: {}, last: {}, night: 0, dusk: 0 };

  function shape(q) {
    const id = q.J.id; if (shapes[id]) return shapes[id];
    const m = q.model; m.updateMatrixWorld(true); const inv = m.matrixWorld.clone().invert();
    const mn = new K.V3(1e9, 1e9, 1e9), mx = new K.V3(-1e9, -1e9, -1e9);
    m.traverse(o => {
      if (!o.isMesh || !o.geometry || o.isSprite || o.userData.isLodProxy || o.userData.isVapour) return;
      const mt = Array.isArray(o.material) ? o.material[0] : o.material; if (mt && (mt.blending > 1 || (mt.isShaderMaterial && mt.depthWrite === false))) return;
      for (let p = o; p && p !== m; p = p.parent) if ((p.userData && (p.userData.isLodProxy || p.userData.isVapour || p.userData.burner))) return;
      o.geometry.boundingBox || o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; if (!b || !isFinite(b.min.x)) return;
      M4.copy(inv).multiply(o.matrixWorld);
      for (let i = 0; i < 8; i++) { A.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(M4); mn.min(A); mx.max(A); }
    });
    if (!isFinite(mn.x)) return null;
    const span = Math.max(-mn.x, mx.x), len = mx.z - mn.z, cz = (mx.z + mn.z) / 2, cy = (mx.y + mn.y) / 2, top = mx.y, bot = mn.y;
    const tipZ = cz - len * .17, tipY = cy, back = mn.z, fy = cy + (top - cy) * .25;
    // [x, y, z, kind]  kind: 0 red nav, 1 green nav, 2 white tail, 3 strobe, 4 red beacon, 5 formation green
    const L = [];
    L.push([span * .985, tipY, tipZ, 0], [-span * .985, tipY, tipZ, 1], [0, cy, back + len * .01, 2]);
    L.push([span * .975, tipY, tipZ - len * .025, 3], [-span * .975, tipY, tipZ - len * .025, 3]);
    L.push([0, fy + (top - cy) * .12, cz + len * .02, 4], [0, bot + (cy - bot) * .15, cz - len * .02, 4]);
    // formation strips: fuselage sides ahead of the wing, fin, wingtip
    const strip = (x0, y0, z0, x1, y1, z1, n) => { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0; L.push([lerp(x0, x1, t), lerp(y0, y1, t), lerp(z0, z1, t), 5]); } };
    const sx = span * .16, sz = cz + len * .18;
    for (const s of [1, -1]) {
      strip(s * sx, cy, sz + len * .05, s * sx, cy, sz + len * .02, 2);
      strip(s * sx, cy, sz - len * .03, s * sx, cy, sz - len * .06, 2);
      strip(s * span * .9, tipY + .05, tipZ + len * .03, s * span * .7, tipY + .05, tipZ + len * .07, 4);
      strip(s * span * .07, cy + (top - cy) * .45, back + len * .2, s * span * .1, cy + (top - cy) * .9, back + len * .08, 4);
    }
    return shapes[id] = { L };
  }

  function ensure(scene) {
    if (pts && pts.parent === scene) return;
    if (!pts) {
      const g = new K.Geo(); pPos = new Float32Array(MAXL * 3); pCol = new Float32Array(MAXL * 4); pSize = new Float32Array(MAXL);
      g.setAttribute("position", new K.Attr(pPos, 3)); g.setAttribute("aCol", new K.Attr(pCol, 4)); g.setAttribute("aSize", new K.Attr(pSize, 1));
      const mat = new K.Shader({
        transparent: true, depthWrite: false, blending: 2,
        uniforms: { uPx: { value: 1 } },
        vertexShader: "attribute vec4 aCol; attribute float aSize; uniform float uPx; varying vec4 vCol; void main(){ vCol = aCol; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float d = max(-mv.z, 1.0); gl_PointSize = clamp(aSize * uPx * 520.0 / d, (aSize > 1.5 ? 6.0 : 3.0) * uPx, (aSize > 1.5 ? 34.0 : 16.0) * uPx); }",
        fragmentShader: "varying vec4 vCol; void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float r = dot(p, p); if (r > 1.0) discard; float core = smoothstep(0.18, 0.0, r), glow = exp(-r * 4.5) * 0.65; gl_FragColor = vec4(vCol.rgb * (core * 1.6 + glow) * vCol.a, 1.0); }"
      });
      pts = new K.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 4; pts.name = "jetLights";
      // stars + moon
      const N = 1600, sp = new Float32Array(N * 3), sc = new Float32Array(N * 4), sz = new Float32Array(N);
      let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < N; i++) {
        const u = R() * 2 - 1, a = R() * Math.PI * 2, y = Math.abs(u) * .98 + .02, r = Math.sqrt(1 - y * y);
        sp[i * 3] = Math.cos(a) * r * 2e4; sp[i * 3 + 1] = y * 2e4; sp[i * 3 + 2] = Math.sin(a) * r * 2e4;
        const b = Math.pow(R(), 3) * .9 + .1, w = R(); sc[i * 4] = .8 + .2 * w; sc[i * 4 + 1] = .85 + .1 * w; sc[i * 4 + 2] = 1; sc[i * 4 + 3] = b; sz[i] = 1 + b * 1.6;
      }
      const sg = new K.Geo(); sg.setAttribute("position", new K.Attr(sp, 3)); sg.setAttribute("aCol", new K.Attr(sc, 4)); sg.setAttribute("aSize", new K.Attr(sz, 1));
      const smat = new K.Shader({
        transparent: true, depthWrite: false, blending: 2, uniforms: { uA: { value: 0 }, uT: { value: 0 }, uPx: { value: 1 } },
        vertexShader: "attribute vec4 aCol; attribute float aSize; uniform float uA, uT, uPx; varying vec4 vCol; void main(){ float tw = 0.75 + 0.25 * sin(uT * (1.3 + aSize) + position.x * 0.01); vCol = vec4(aCol.rgb, aCol.a * uA * tw); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uPx; }",
        fragmentShader: "varying vec4 vCol; void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float r = dot(p, p); if (r > 1.0) discard; gl_FragColor = vec4(vCol.rgb * vCol.a * (1.0 - r), 1.0); }"
      });
      stars = new K.Points(sg, smat); stars.frustumCulled = false; stars.renderOrder = -1; stars.name = "stars";
      const mg = new K.Geo(); mg.setAttribute("position", new K.Attr(new Float32Array(3), 3));
      const mmat = new K.Shader({
        transparent: true, depthWrite: false, blending: 2, uniforms: { uA: { value: 0 }, uPx: { value: 1 } },
        vertexShader: "uniform float uPx; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = 70.0 * uPx; }",
        fragmentShader: "uniform float uA; void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p); float disc = smoothstep(0.36, 0.33, r); vec2 q = p - vec2(0.08, -0.05); float mare = 0.85 + 0.15 * sin(q.x * 19.0) * sin(q.y * 23.0); float halo = exp(-r * r * 6.0) * 0.35; gl_FragColor = vec4(vec3(0.92, 0.94, 1.0) * (disc * mare + halo) * uA, 1.0); }"
      });
      moon = new K.Points(mg, mmat); moon.frustumCulled = false; moon.renderOrder = -1; moon.name = "moon";
    }
    pts.parent && pts.parent.remove(pts); stars.parent && stars.parent.remove(stars); moon.parent && moon.parent.remove(moon);
    scene.add(pts); scene.add(stars); scene.add(moon);
  }

  // value tracking: weather code rewrites some values every frame; scale whatever it last wrote
  function scaleNum(key, obj, prop, f) {
    const v = obj[prop]; if (st.last[key] === undefined || Math.abs(v - st.last[key]) > 1e-6) st.base[key] = v;
    obj[prop] = st.base[key] * f; st.last[key] = obj[prop];
  }
  function tintCol(key, col, target, t, mul) {
    const h = col.getHex(); if (st.last[key] === undefined || h !== st.last[key]) st.base[key] = col.clone();
    col.copy(st.base[key]).lerp(target, t).multiplyScalar(mul); st.last[key] = col.getHex();
  }

  // sun elevation / azimuth (degrees) for the current setting
  function sunFor(g) {
    const S = g.sky && g.sky.S || {}, az0 = S.azim != null ? S.azim : 135, mode = (g.prefs && g.prefs.tod) || "auto";
    if (mode === "morning") return [11, az0 - 65];
    if (mode === "noon") return [56, az0];
    if (mode === "evening") return [3.5, az0 + 70];
    if (mode === "night") return [-16, az0 + 95];
    const tot = (g.settings && g.settings.time) ? g.settings.time * 60 : 600;
    const p = (g.settings && g.settings.time) ? Math.max(0, Math.min(1, (g.time || 0) / tot)) : ((g.time || 0) / tot) % 1;
    return [52 * Math.sin(Math.PI * (.09 + .88 * p)) - 5, az0 - 70 + 140 * p];
  }

  function update(g, cam, dt, k3, view, local) {
    if (!K) { K = k3; A = new K.V3(); B = new K.V3(); M4 = new (new K.Mesh().matrixWorld.constructor)(); }
    if (!g || !g.scene || !g.sky || !g.sky.u) return;
    if (st.game !== g) { st.game = g; st.base = {}; st.last = {}; st.sunE = null; for (const k in shapes) delete shapes[k]; }
    ensure(g.scene);
    const sky = g.sky, u = sky.u, now = g.time || 0;
    let [e, a] = sunFor(g);
    // move the sun in small steps so the sky cube map is only re-baked every couple of seconds
    if (st.sunE === null || Math.abs(e - st.sunE) > .45 || Math.abs(a - st.sunA) > 1.5) {
      st.sunE = e; st.sunA = a;
      const th = (90 - Math.max(e, -18)) * Math.PI / 180, ph = a * Math.PI / 180;
      sky.sunDir.set(Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph));
      u.sunPosition.value.copy(sky.sunDir);
    }
    e = st.sunE;
    const night = ss(1, -9, e), low = ss(18, 0, e) * (1 - night), day = 1 - night;
    st.night = night; st.dusk = Math.max(night, ss(5, -1, e));
    // sun or moon
    if (night > .5) { A.set(-sky.sunDir.x, Math.max(.45, -sky.sunDir.y), -sky.sunDir.z).normalize(); sky.sun.position.copy(A).multiplyScalar(8e3); }
    else sky.sun.position.copy(sky.sunDir).multiplyScalar(8e3);
    if (sky.sun.target && sky.sun.target.parent == null) sky.sun.target.updateMatrixWorld();
    const sunI = day * lerp(1, .55, ss(14, 0, e)) + night * .12;
    scaleNum("sunI", sky.sun, "intensity", sunI);
    const warm = new K.Color(0xff9447), moonC = new K.Color(0x9db7ef);
    tintCol("sunC", sky.sun.color, night > .5 ? moonC : warm, night > .5 ? 1 : low * .9, 1);
    scaleNum("hemiI", sky.hemi, "intensity", day * lerp(1, .5, low) + night * .16);
    tintCol("hemiS", sky.hemi.color, new K.Color(night > .5 ? 0x24345e : 0xffb48a), night > .5 ? 1 : low * .45, 1);
    tintCol("hemiG", sky.hemi.groundColor, new K.Color(night > .5 ? 0x0a0d16 : 0x553a2a), night > .5 ? 1 : low * .4, 1);
    if (g.scene.fog) tintCol("fog", g.scene.fog.color, new K.Color(night > .5 ? 0x0b1222 : 0xe0a27e), night > .5 ? lerp(.6, 1, night) : low * .55, lerp(1, .55, low * .5) * (night > .5 ? 1 : 1 - night));
    if (u.uExp) scaleNum("exp", u.uExp, "value", lerp(1, .9, low) * (1 - night * .25));
    if ("environmentIntensity" in g.scene) g.scene.environmentIntensity = lerp(1, .12, night) * lerp(1, .7, low);
    // clouds: warm at sunset, dark at night
    if (g.wx && g.wx.layers) for (const k in g.wx.layers) {
      const L = g.wx.layers[k]; if (!L || !L.mat) continue; const U = L.mat.uniforms;
      if (U.uLit) tintCol("cl" + k, U.uLit.value, new K.Color(night > .5 ? 0x1a2236 : 0xffb48c), night > .5 ? lerp(.6, .95, night) : low * .6, 1);
      if (U.uSunCol) tintCol("cs" + k, U.uSunCol.value, new K.Color(night > .5 ? 0x2a3550 : 0xff8a4a), night > .5 ? lerp(.6, .95, night) : low * .7, 1);
      if (U.uShade) tintCol("ch" + k, U.uShade.value, new K.Color(night > .5 ? 0x0c1020 : 0x6a5060), night > .5 ? lerp(.6, .95, night) : low * .4, 1);
    }
    // sea: its shader has its own sky colours
    const WU = g.terrain && g.terrain.water && g.terrain.water.uniforms;
    if (WU) {
      const dk = night > .5 ? lerp(.6, 1, night) : 0;
      if (WU.uSunCol) tintCol("wS", WU.uSunCol.value, night > .5 ? moonC : warm, night > .5 ? 1 : low * .7, night > .5 ? .35 : 1);
      if (WU.uZenith) tintCol("wZ", WU.uZenith.value, new K.Color(night > .5 ? 0x070b16 : 0x6a5a7a), night > .5 ? dk : low * .4, 1);
      if (WU.uHorizon) tintCol("wH", WU.uHorizon.value, new K.Color(night > .5 ? 0x0d1424 : 0xe0a27e), night > .5 ? dk : low * .55, 1);
      if (WU.uDeep) tintCol("wD", WU.uDeep.value, new K.Color(0x02040a), dk * .85, 1);
      if (WU.uShallow) tintCol("wL", WU.uShallow.value, new K.Color(0x04070e), dk * .85, 1);
    }
    // stars and moon follow the camera
    const px = (g.renderer && g.renderer.getPixelRatio) ? g.renderer.getPixelRatio() : (window.devicePixelRatio || 1);
    stars.position.copy(cam.position); stars.material.uniforms.uA.value = night; stars.material.uniforms.uT.value = now; stars.material.uniforms.uPx.value = px; stars.visible = night > .02;
    A.set(-sky.sunDir.x, Math.max(.35, -sky.sunDir.y), -sky.sunDir.z).normalize();
    moon.position.copy(cam.position).addScaledVector(A, 1.9e4); moon.material.uniforms.uA.value = night; moon.material.uniforms.uPx.value = px; moon.visible = night > .02;
    // aircraft lights
    const on = st.dusk; let n = 0;
    pts.material.uniforms.uPx.value = px;
    if (on > .01 && g.planes) {
      for (const q of g.planes.values()) {
        if (!q.alive || !q.model || !q.J || !q.model.visible) continue;
        if (q === local && view && view.mode === "cockpit") continue;
        const sh = shape(q); if (!sh) continue;
        q.model.updateMatrixWorld(); const W = q.model.matrixWorld, ph = (q.id || 0) * .37;
        const tS = (now + ph) % 1.3, strobe = (tS < .05 || (tS > .14 && tS < .19)) ? 1 : 0;
        const beacon = Math.max(0, Math.sin((now + ph * 2) * 6.6)) ** 6;
        for (const l of sh.L) {
          if (n >= MAXL) break;
          let r, gg, b, al, s;
          switch (l[3]) {
            case 0: r = 1; gg = .12; b = .08; al = 1; s = 1.1; break;
            case 1: r = .1; gg = 1; b = .35; al = 1; s = 1.1; break;
            case 2: r = 1; gg = 1; b = .95; al = .8; s = .9; break;
            case 3: if (!strobe) continue; r = 1; gg = 1; b = 1; al = 1.4; s = 2.4; break;
            case 4: if (beacon < .05) continue; r = 1; gg = .08; b = .05; al = beacon * 1.2; s = 1.5; break;
            default: r = .35; gg = 1; b = .45; al = .4; s = .4;
          }
          A.set(l[0], l[1], l[2]).applyMatrix4(W);
          pPos[n * 3] = A.x; pPos[n * 3 + 1] = A.y; pPos[n * 3 + 2] = A.z;
          pCol[n * 4] = r; pCol[n * 4 + 1] = gg; pCol[n * 4 + 2] = b; pCol[n * 4 + 3] = al * on; pSize[n] = s; n++;
        }
      }
    }
    const G = pts.geometry; G.setDrawRange(0, n); pts.visible = n > 0;
    if (n) { G.attributes.position.needsUpdate = true; G.attributes.aCol.needsUpdate = true; G.attributes.aSize.needsUpdate = true; }
  }
  return { update, state: () => ({ sunE: st.sunE, sunA: st.sunA, night: st.night, dusk: st.dusk, lights: pts ? pts.geometry.drawRange.count : 0 }) };
})();
