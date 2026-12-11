/* Jet Duel vapour (replaces the built-in JDVAPOR when loaded).
   Three layers, all driven by the G a jet is pulling and by the airbrake at speed:
   1. the vapour bell: a cloud wrapping the jet from just behind the canopy to past the tail,
      sharp at the front (where the pressure drops) and streaming back into wisps;
   2. over-wing vapour: bright sheets lying on top of the wings;
   3. wingtip vortex trails: long thin white lines from the wingtips.
   game.js passes the three.js classes it needs in K (they are not globals in the bundle). */
window.JDVAPOR2 = (() => {
  const LIFE = 3.6, MAXP = 3200, st = new Map(), geo = {};
  let K = null, mesh = null, pos = null, alp = null, idx = null, lastT = -1, scene = null;
  let A, B, C, D, E, INV, HQ = true;
  const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const T = window.JDVAP_TUNE = window.JDVAP_TUNE || {};

  // ---------- shared noise for the cloud shaders ----------
  const NOISE =
    "float h3(vec3 p){ p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }" +
    "float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);" +
    " return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y)," +
    "            mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }" +
    "float fbm(vec3 p){ return n3(p) * 0.5 + n3(p * 2.03 + 1.7) * 0.28 + n3(p * 4.11 - 2.3) * 0.14 + n3(p * 8.3 + 5.1) * 0.08; }";

  // ---------- 1. vapour bell ----------
  // A single closed bell-shaped mesh bounds the cloud; the fragment shader marches the view ray through
  // the volume inside it and builds up mist from 3D noise. Model space: +z is the nose.
  // t runs 0 at the front edge to 1 at the tail end. The mist is densest in a layer near the
  // bell's surface (where the air condenses), so the edges read brightest, as in the photos.
  const BELL_VS =
    "varying vec3 vP; varying vec3 vNm; void main(){ vP = position; vNm = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
  const BELL_FS =
    "uniform float uI; uniform float uT; uniform float uS; uniform float uSeed; uniform float uFade;" +
    "uniform vec3 uCam; uniform vec4 uG; uniform vec4 uG2; uniform vec4 uK; uniform vec4 uK2; uniform vec4 uK3;" +
    "varying vec3 vP; varying vec3 vNm;" + NOISE +
    // uG: zf, zr, R0, R1   uG2: ey, cy, front edge, rear fade start
    "float dens(vec3 p){" +
    " float t = (uG.x - p.z) / (uG.x - uG.y); if (t < 0.0 || t > 1.0) return 0.0;" +
    " float f = 1.0 - pow(1.0 - min(1.0, t * 1.6), 2.2); float r = uG.z + (uG.w - uG.z) * f;" +
    " float e = length(vec2(p.x / r, (p.y - uG2.y) / (r * uG2.x))); if (e > 1.0) return 0.0;" +
    " float shell = smoothstep(uK3.x, uK3.y, e) * (1.0 - smoothstep(0.9, 1.0, e));" +   // condensation layer near the surface
    " float d = uK.w + shell;" +
    " d *= smoothstep(0.0, uG2.z, t) * (1.0 - smoothstep(uG2.w, 1.0, t));" +
    " d *= 1.0 + uK2.x * exp(-t * uK2.y);" +                                              // brightest just behind the front edge
    " vec3 q = p / uS; q.z = q.z * 0.8 + uT * 2.2 + uSeed;" +
    " float n = fbm(q * uK.z);" +
    " return d * smoothstep(uK.x + 0.25 * t, uK.y, n + 0.2 * (1.0 - t)); }" +
    "void main(){" +
    " vec3 dir = normalize(vP - uCam);" +
    " if (dot(dir, vNm) > 0.0) discard;" +                                                 // march from the near side only
    " float len = uK3.z;" +                                                                // longest chord through the bell
    " const int N = STEPS; float st = len / float(N);" +
    " float T = 1.0; vec3 p = vP + dir * st * 0.5;" +
    " for (int i = 0; i < N; i++){" +
    "  float d = dens(p);" +
    "  if (d > 0.001){ T *= exp(-d * uK2.z * st / uS); if (T < 0.03) break; }" +
    "  p += dir * st; }" +
    " float a = (1.0 - T) * uI * uFade;" +
    " float lit = 0.93 + 0.07 * clamp(vNm.y * 0.5 + 0.5, 0.0, 1.0);" +
    " gl_FragColor = vec4(vec3(1.0, 1.0, 1.0) * lit, clamp(a, 0.0, 0.95)); }";

  function bellDims(sh) {
    const k = sh.span, L = sh.len;
    return { zf: sh.cz + L * (T.front ?? 0.16), zr: sh.cz - L * (T.rear ?? 0.55), R0: k * (T.r0 ?? 0.5), R1: k * (T.r1 ?? 1.05), ey: T.ey ?? 0.6, cy: sh.cy };
  }
  function bellGeo(sh) {
    // a closed, flared tube (bell) around the fuselage axis, elliptical in cross-section
    const NZ = 24, NA = 36, d = bellDims(sh), pad = 1.03;
    const P = [], N = [], I = [];
    for (let i = 0; i <= NZ; i++) {
      const t = i / NZ, z = d.zf + (d.zr - d.zf) * t;
      const f = 1 - Math.pow(1 - Math.min(1, t * 1.6), 2.2), r = (d.R0 + (d.R1 - d.R0) * f) * pad;
      for (let j = 0; j <= NA; j++) {
        const a = j / NA * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a);
        P.push(cx * r, d.cy + cy * r * d.ey, z);
        const nx = cx, ny = cy / d.ey, l = Math.hypot(nx, ny); N.push(nx / l, ny / l, 0);
      }
    }
    for (let i = 0; i < NZ; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    // end caps so rays entering through the front or back opening are marched too
    for (const [z, r, nz] of [[d.zf, d.R0 * pad, 1], [d.zr, d.R1 * pad, -1]]) {
      const c = P.length / 3; P.push(0, d.cy, z); N.push(0, 0, nz);
      for (let j = 0; j <= NA; j++) { const a = j / NA * Math.PI * 2; P.push(Math.cos(a) * r, d.cy + Math.sin(a) * r * d.ey, z); N.push(0, 0, nz); }
      for (let j = 0; j < NA; j++) I.push(c, c + 1 + j, c + 2 + j);
    }
    const g = new K.Geo();
    g.setAttribute("position", new K.Attr(new Float32Array(P), 3));
    g.setAttribute("normal", new K.Attr(new Float32Array(N), 3));
    g.setIndex(I);
    return g;
  }
  const v4 = () => ({ value: { x: 0, y: 0, z: 0, w: 0 } });
  function bell(sh, id) {
    const g = new K.Group(); g.userData.isVapour = true; g.visible = false;
    const m = new K.Shader({
      uniforms: { uI: { value: 0 }, uT: { value: 0 }, uS: { value: sh.span }, uSeed: { value: (id * 3.7) % 50 }, uFade: { value: 1 },
                  uCam: { value: new K.V3() }, uG: v4(), uG2: v4(), uK: v4(), uK2: v4(), uK3: v4() },
      vertexShader: BELL_VS, fragmentShader: BELL_FS, transparent: true, depthWrite: false, side: 2,
      defines: { STEPS: HQ ? 14 : 9 }   // fewer ray-march steps below Ultra graphics (phones)
    });
    const me = new K.Mesh(bellGeo(sh), m); me.frustumCulled = false; me.userData.isVapour = true; me.renderOrder = 6;
    g.add(me); g.userData.mats = [m]; g.userData.sh = sh; return g;
  }
  function bellUniforms(s, cam, inv) {
    const d = bellDims(s.sh), u = s.bell.userData.mats[0].uniforms;
    u.uCam.value.copy(cam.position).applyMatrix4(inv);
    Object.assign(u.uG.value, { x: d.zf, y: d.zr, z: d.R0, w: d.R1 });
    Object.assign(u.uG2.value, { x: d.ey, y: d.cy, z: T.edge ?? 0.03, w: T.fadeAt ?? 0.3 });
    // noise low / high / frequency / density inside the bell (not just the outer layer)
    Object.assign(u.uK.value, { x: T.nLo ?? 0.3, y: T.nHi ?? 0.75, z: T.nFreq ?? 3.2, w: T.fill ?? 0.05 });
    // rim boost / rim sharpness / overall density
    Object.assign(u.uK2.value, { x: T.rimB ?? 1.4, y: T.rimS ?? 10, z: T.dens ?? 5, w: 0 });
    // condensation layer start / full / longest chord
    Object.assign(u.uK3.value, { x: T.shell0 ?? 0.55, y: T.shell1 ?? 0.9, z: Math.hypot(d.zf - d.zr, d.R1 * 2) * 1.05, w: 0 });
  }
  // ---------- 2. over-wing vapour sheets ----------
  const WING_VS =
    "varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
  const WING_FS =
    "uniform float uI; uniform float uT; uniform float uSeed; uniform float uFade; varying vec2 vUv; varying vec3 vP;" + NOISE +
    "void main(){" +
    " float u = vUv.x, v = vUv.y;" +                                                    // u: root 0 -> tip 1, v: leading edge 0 -> behind 1
    " float span = smoothstep(0.0, 0.15, u) * (1.0 - smoothstep(0.8, 1.0, u));" +
    " float chord = smoothstep(0.0, 0.08, v) * (1.0 - smoothstep(0.45, 1.0, v));" +
    " float n = fbm(vec3(u * 5.0, v * 2.0 - uT * 3.0, uSeed));" +
    " float a = uI * span * chord * smoothstep(0.25, 0.7, n + 0.25 * (1.0 - v)) * uFade;" +
    " gl_FragColor = vec4(0.98, 0.99, 1.0, clamp(a, 0.0, 0.9)); }";
  function wings(sh, id) {
    const g = new K.Group(); g.userData.isVapour = true; g.visible = false; const mats = [];
    for (let s = 0; s < 2; s++) {
      // a curved sheet hugging the top of one wing: root -> tip, leading edge -> well behind the trailing edge
      const NU = 10, NV = 12, P = [], UV = [], I = [], k = sh.span, L = sh.len, side = s ? -1 : 1;
      for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
        const u = i / NU, v = j / NV;
        const x = side * (k * 0.12 + u * k * 0.86);
        const zLead = sh.cz + L * (0.12 - 0.22 * u);                                    // swept leading edge
        const z = zLead - v * L * 0.75;
        const y = sh.cy + k * (0.05 + 0.10 * Math.sin(Math.min(1, v * 1.4) * Math.PI) * (1 - u * 0.6));
        P.push(x, y, z); UV.push(u, v);
      }
      for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
      const ge = new K.Geo();
      ge.setAttribute("position", new K.Attr(new Float32Array(P), 3));
      ge.setAttribute("uv", new K.Attr(new Float32Array(UV), 2));
      ge.setIndex(I);
      const m = new K.Shader({ uniforms: { uI: { value: 0 }, uT: { value: 0 }, uSeed: { value: (id * 1.3 + s * 7.1) % 30 }, uFade: { value: 1 } },
        vertexShader: WING_VS, fragmentShader: WING_FS, transparent: true, depthWrite: false, side: 2 });
      const me = new K.Mesh(ge, m); me.frustumCulled = false; me.userData.isVapour = true; me.renderOrder = 5;
      g.add(me); mats.push(m);
    }
    g.userData.mats = mats; return g;
  }

  // ---------- 3. wingtip trails (one ribbon mesh for every jet) ----------
  function ensureMesh(sc) {
    if (mesh && scene === sc) return;
    scene = sc; const g = new K.Geo(); pos = new Float32Array(MAXP * 2 * 3); alp = new Float32Array(MAXP * 2); idx = new Uint32Array(MAXP * 6);
    const sd = new Float32Array(MAXP * 2); for (let i = 0; i < MAXP * 2; i++) sd[i] = i & 1 ? -1 : 1;
    g.setAttribute("position", new K.Attr(pos, 3)); g.setAttribute("aA", new K.Attr(alp, 1)); g.setAttribute("aS", new K.Attr(sd, 1)); g.setIndex(new K.Attr(idx, 1));
    g.attributes.position.setUsage(35048); g.attributes.aA.setUsage(35048); g.index.setUsage(35048);
    mesh = new K.Mesh(g, new K.Shader({ transparent: true, depthWrite: false, side: 2,
      vertexShader: "attribute float aA; attribute float aS; varying float vA; varying float vS; void main(){ vA = aA; vS = aS; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "varying float vA; varying float vS; void main(){ float e = 1.0 - vS * vS; gl_FragColor = vec4(0.96, 0.97, 1.0, clamp(vA, 0.0, 1.0) * e); }" }));
    mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.name = "vapourTrails"; sc.add(mesh);
  }

  // wingtips, wing centre and size in the model's own space (measured once per jet type)
  function shape(q) {
    const id = q.J.id; if (geo[id]) return geo[id];
    const m = q.model; m.updateMatrixWorld(true); const inv = m.matrixWorld.clone().invert(), bx = { min: new K.V3(1e9, 1e9, 1e9), max: new K.V3(-1e9, -1e9, -1e9) };
    m.traverse(o => {
      if (!o.isMesh || !o.geometry || o.userData.isLodProxy || o.isSprite || o.userData.isVapour) return;
      for (let p = o; p && p !== m; p = p.parent) if (p.userData && (p.userData.isLodProxy || p.userData.isVapour)) return;
      o.geometry.boundingBox || o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; if (!b || !isFinite(b.min.x)) return;
      const M = inv.clone().multiply(o.matrixWorld);
      for (let i = 0; i < 8; i++) { A.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(M); bx.min.min(A); bx.max.max(A); }
    });
    if (!isFinite(bx.min.x)) return null;
    const span = Math.max(-bx.min.x, bx.max.x), len = bx.max.z - bx.min.z, cz = (bx.max.z + bx.min.z) / 2, cy = (bx.max.y + bx.min.y) / 2;
    return geo[id] = { span, len, tipZ: cz - len * .17, cy, cz };
  }
  function stateFor(q) {
    let s = st.get(q.id); if (s && s.model === q.model) return s;
    if (s) drop(s);
    const sh = shape(q); if (!sh) return null;
    s = { model: q.model, sh, vp: q.vd ? q.vd.clone() : new K.V3(0, 0, 1), g: 0, b: 0, w: 0, tr: [{ pts: [] }, { pts: [] }], dead: [] };
    s.bell = bell(sh, q.id); q.model.add(s.bell);
    s.wing = wings(sh, q.id); q.model.add(s.wing);
    st.set(q.id, s); return s;
  }
  function drop(s) {
    for (const k of ["bell", "wing"]) if (s[k]) { s[k].parent && s[k].parent.remove(s[k]); s[k].children.forEach(c => c.geometry.dispose()); s[k].userData.mats.forEach(m => m.dispose()); s[k] = null; }
  }
  function rebuild() { for (const [id, s] of st) if (!s.orphan) { drop(s); st.delete(id); } for (const k in geo) delete geo[k]; }

  function update(g, cam, dtReal, k3) {
    if (!K) { K = k3; A = new K.V3(); B = new K.V3(); C = new K.V3(); D = new K.V3(); E = new K.V3(); INV = new (new K.Mesh().matrixWorld.constructor)(); }
    if (!g || !g.scene || !g.planes) return; ensureMesh(g.scene);
    const hq = !(g.prefs && g.prefs.gfx && g.prefs.gfx !== "ultra"); if (hq !== HQ) { HQ = hq; rebuild(); }
    if (T.dirty) { T.dirty = false; rebuild(); }
    const now = g.time || 0, dt = lastT < 0 ? 0 : Math.max(0, Math.min(.1, now - lastT)); lastT = now;
    let wet = 1; try { wet = 1 + (g.wx && g.wx.precip ? g.wx.precip.u.uRain.value : 0) * .6; } catch (e) { }
    for (const [id, s] of [...st]) { if (s.orphan) continue; if (!g.planes.has(id) || g.planes.get(id).model !== s.model) { drop(s); s.tr.forEach(t => t.pts.length && s.dead.push(t)); st.delete(id); s.dead.length && st.set("dead" + id + now, { dead: s.dead, tr: [], orphan: true }); } }
    for (const q of g.planes.values()) {
      if (!q.model || !q.J || !q.vd) continue; const s = stateFor(q); if (!s) continue;
      let I = 0, Bt = 0, W = 0;
      if (q.alive && dt > 0) {
        // G from how fast the flight path is turning at this speed
        const w = s.vp.angleTo(q.vd) / dt, gl = w * (q.speed || 0) / 9.81; s.vp.copy(q.vd);
        s.g += (gl - s.g) * Math.min(1, dt * 6);
        const S = q.S && q.S.speed || 300, fast = ss(.3, .55, (q.speed || 0) / S), low = 1 + .35 * ss(2500, 300, q.pos.y);
        const pull = ss(T.g0 ?? 9, T.g1 ?? 22, s.g) * fast * wet * low;                   // game turn rates are arcade-scale: a full pull is ~35 G
        const brake = q.braking ? (q.brk || 1) * ss(.35, .7, (q.speed || 0) / S) : 0;   // airbrake at speed
        I = Math.min(1, pull * 2.2 + brake * .9);                                          // wingtip trails
        W = Math.min(1, pull * 1.6 + brake * .8);                                          // over-wing sheets
        Bt = Math.min(1, ss(T.b0 ?? 13, T.b1 ?? 26, s.g) * fast * wet * low * 1.3 + brake); // the full bell
      }
      if (T.force != null) { Bt = T.force; W = T.forceW ?? T.force; I = T.forceI ?? T.force; }
      // build up quickly, clear a little slower; real vapour flickers as the pressure changes
      s.b += (Bt - s.b) * Math.min(1, (dt || .016) * (Bt > s.b ? 7 : 3));
      s.w += (W - s.w) * Math.min(1, (dt || .016) * (W > s.w ? 8 : 3.5));
      const fl = .82 + .18 * Math.sin(now * 23 + q.id * 1.7) * Math.sin(now * 13.3 + q.id);
      const dc = cam.position.distanceTo(q.pos), far = 1 - ss(2200, 4200, dc);
      s.bell.visible = s.b > .02 && far > 0;
      if (s.bell.visible) {
        const u = s.bell.userData.mats[0].uniforms; u.uI.value = Math.min(1, s.b * fl * (T.bellI ?? 1.15)); u.uT.value = now; u.uFade.value = far;
        q.model.updateMatrixWorld(); INV.copy(q.model.matrixWorld).invert();
        bellUniforms(s, cam, INV);
      }
      s.wing.visible = s.w > .02 && far > 0;
      if (s.wing.visible) for (const m of s.wing.userData.mats) { m.uniforms.uI.value = s.w * fl * (T.wingI ?? 1.2); m.uniforms.uT.value = now; m.uniforms.uFade.value = far; }
      // wingtip trails: add points while pulling; a pause starts a new streak
      for (let k = 0; k < 2; k++) {
        const t = s.tr[k];
        if (I > .02 && q.alive) {
          A.set(k ? -s.sh.span * .98 : s.sh.span * .98, s.sh.cy, s.sh.tipZ).applyMatrix4(q.model.matrixWorld);
          const L = t.pts[t.pts.length - 1], L2 = t.pts[t.pts.length - 2];
          if (L && L2 && L.p.distanceToSquared(L2.p) < 9) L.p.copy(A), L.a = I; else t.pts.push({ p: A.clone(), t: now, a: I });
        } else if (t.pts.length) { s.dead.push(t); s.tr[k] = { pts: [] }; }
      }
    }
    build(cam, now);
  }
  function build(cam, now) {
    let n = 0, m = 0; const cp = cam.position;
    const emit = (pts) => {
      let k = 0; while (k < pts.length && now - pts[k].t > LIFE) k++; k && pts.splice(0, k);
      if (pts.length < 2 || n + pts.length * 2 > MAXP * 2 || m + pts.length * 6 > MAXP * 6) return;
      const base = n;
      for (let i = 0; i < pts.length; i++) {
        const P = pts[i], age = now - P.t, f = 1 - age / LIFE;
        B.copy(pts[Math.min(pts.length - 1, i + 1)].p).sub(pts[Math.max(0, i - 1)].p); C.copy(cp).sub(P.p); D.crossVectors(B, C);
        const l = D.length(); l > 1e-6 ? D.multiplyScalar(1 / l) : D.set(0, 1, 0);
        // a thin, crisp vortex line that slowly spreads; the newest bit fades in at the wingtip
        const w = Math.min(T.trailMax ?? 1.1, (T.trailW ?? .16) + age * .35), head = Math.min(1, (pts.length - 1 - i) / 3 + .3);
        const dc = Math.sqrt(C.x * C.x + C.y * C.y + C.z * C.z), a = Math.min(1, P.a) * Math.pow(f, 1.1) * head * ss(30, 90, dc) * (1 - ss(2500, 4500, dc)) * (T.trailA ?? 1.9);
        const j = n * 3; E.copy(P.p).addScaledVector(D, w); pos[j] = E.x; pos[j + 1] = E.y; pos[j + 2] = E.z; E.copy(P.p).addScaledVector(D, -w); pos[j + 3] = E.x; pos[j + 4] = E.y; pos[j + 5] = E.z;
        alp[n] = alp[n + 1] = a; n += 2;
        if (i > 0) { const v = base + (i - 1) * 2; idx[m++] = v; idx[m++] = v + 1; idx[m++] = v + 2; idx[m++] = v + 1; idx[m++] = v + 3; idx[m++] = v + 2; }
      }
      n = base + pts.length * 2;
    };
    for (const [id, s] of st) {
      for (const t of s.tr) emit(t.pts);
      for (let i = s.dead.length - 1; i >= 0; i--) { emit(s.dead[i].pts); s.dead[i].pts.length < 2 && s.dead.splice(i, 1); }
      if (s.orphan && !s.dead.length) st.delete(id);
    }
    const g = mesh.geometry; g.setDrawRange(0, m); mesh.visible = m > 0;
    if (m > 0) { g.attributes.position.needsUpdate = true; g.attributes.aA.needsUpdate = true; g.index.needsUpdate = true; }
  }
  return { update, st };   // st: per-jet state, read by tests
})();
