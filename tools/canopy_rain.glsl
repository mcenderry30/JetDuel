uniform float uRain; uniform float uRT; uniform float uSpd; uniform sampler2D tDepth; uniform float uNear; uniform float uFar;
        // ---- water on the canopy glass (procedural, screen space; the glass moves with the pilot's eye) ----
        float rh1(vec2 p){ p = fract(p * vec2(233.34, 851.73)); p += dot(p, p + 23.45); return fract(p.x * p.y); }
        float rLinZ(vec2 q){ float d = texture2D(tDepth, q).x; return uNear * uFar / (uFar - d * (uFar - uNear)); }
        // static beads: one random drop per cell that appears, sits, then evaporates or is swept off
        // F = airflow direction over the glass (up and outward); fl = how much the slipstream is driving the water
        vec3 rBeads(vec2 P, float sc, float t, float dens, vec2 F, float fl){
          // at speed the beads keep their size but slide along the airflow, stretched into streaks
          vec2 p = (P - F * t * fl * 0.18) * sc; vec2 id = floor(p); vec2 f = fract(p) - 0.5;
          float a = rh1(id), b = rh1(id + 11.3), c = rh1(id + 47.9);
          if (c > dens) return vec3(0.0);
          float life = fract(t * (0.03 + 0.07 * b) * (1.0 + 3.0 * uSpd) + a);
          float on = smoothstep(0.0, 0.04, life) * smoothstep(1.0, 0.7, life);
          vec2 d = f - (vec2(a, b) - 0.5) * 0.55;
          d.y *= 1.0 + 0.25 * b * (1.0 - fl);                     // slightly egg-shaped, heavier at the bottom
          float rad = (0.08 + 0.2 * b * b) * on;
          vec2 Fp = vec2(-F.y, F.x); float al = dot(d, F), pe = dot(d, Fp);
          al = al > 0.0 ? al / (1.0 + 0.6 * fl) : al / (1.0 + 5.0 * fl);   // round head, long tail trailing behind
          d = al * F + pe * Fp;
          float L = length(d); float m = smoothstep(rad, rad * 0.72, L);
          return vec3(d / max(rad, 1e-4), m) * step(1e-4, rad);
        }
        // running drops: a big drop slides along a wiggly path, clears the beads and leaves a wet trail with residue
        vec4 rRun(vec2 P, float t, out float trail){
          trail = 0.0;
          float cols = 140.0; vec2 p = vec2(P.x * cols, P.y);      // 20x smaller running drops
          float id = floor(p.x); float r = rh1(vec2(id, 3.1)), r2 = rh1(vec2(id, 9.7));
          if (r2 > 0.14 + 0.1 * uRain) return vec4(0.0);
          float sp = (0.06 + 0.1 * r) * (1.0 + 1.3 * uSpd * uSpd);
          float ph = fract(t * sp + r);
          float yD = 1.15 - ph * 1.3;                              // drop position: from the top, running down
          // gravity drops move in stick-slip bursts; slipstream-driven ones move steadily
          float wig = sin(p.y * (9.0 + 6.0 * r) + r * 20.0) * 0.18 + sin(p.y * 31.0 + r * 7.0) * 0.05;
          float xc = id + 0.5 + (r - 0.5) * 0.4 + wig;
          float dx = p.x - xc;
          float dy = (p.y - yD) * cols;                            // same units as x
          float R = 0.16 + 0.12 * r;
          vec2 dd = vec2(dx, dy * (dy > 0.0 ? 0.75 : 1.15));       // rounder head, slightly pointed tail
          float m = smoothstep(R, R * 0.7, length(dd));
          // trail above the drop (where it has been): a cleared channel with tiny residue beads
          float tl = smoothstep(0.0, 0.02, p.y - yD) * smoothstep(0.45 + 0.4 * r, 0.0, p.y - yD);
          float w = smoothstep(R * 0.55, R * 0.2, abs(dx));
          trail = tl * w;
          float bead = 0.0; vec2 bd = vec2(0.0);
          if (trail > 0.01){
            float k = p.y * 38.0; float bi = floor(k); float fy = fract(k) - 0.5; float rb = rh1(vec2(id, bi));
            vec2 q = vec2(dx * 5.0 + (rb - 0.5) * 0.6, fy); float rr = 0.18 + 0.15 * rb;
            bead = smoothstep(rr, rr * 0.6, length(q)) * step(0.45, rb) * tl;
            bd = q / rr;
          }
          vec2 n = dd / R;
          if (bead > m) return vec4(bd, bead, 0.35);
          return vec4(n, m, 1.0);
        }
        void rainFx(vec2 uv, out vec2 off, out float mask, out float rim, out float spec){
          off = vec2(0.0); mask = 0.0; rim = 0.0; spec = 0.0;
          if (rLinZ(uv) < 10.0) return;                            // cockpit (frame, panel, seat; the scans are scaled up) in front: no glass there
          vec2 P = vec2(uv.x * uAsp, uv.y);
          // fast flight: the slipstream drives water up and back over the canopy instead of down it
          float fl = smoothstep(0.6, 1.05, uSpd);
          vec2 Q = vec2(P.x + (uv.x - 0.5) * (1.0 - uv.y) * 0.6 * fl, mix(P.y, 1.0 - P.y, fl));
          float tr; vec4 run = rRun(Q, uRT, tr);
          vec2 F = normalize(vec2((uv.x - 0.5) * 0.9, 1.0));
          // drops that are moving in the slipstream shrink, down to 1/20 of their size at full speed
          float kk = mix(1.0, 20.0, fl);
          vec3 b1 = rBeads(P, 26.0 * kk, uRT, 0.45 + 0.5 * uRain, F, fl);
          vec3 b2 = rBeads(P + 0.37, 58.0 * kk, uRT * 1.3, 0.4 + 0.55 * uRain, F, fl);
          vec3 b3 = rBeads(P + 0.71, 110.0 * kk, uRT * 1.7, 0.3 + 0.5 * uRain, F, fl);
          float clr = 1.0 - tr;                                    // running drops wipe the beads off their path
          vec3 bb = b1.z * clr > b2.z * clr ? b1 * vec3(1.0, 1.0, clr) : b2 * vec3(1.0, 1.0, clr);
          float sz = (b1.z * clr > b2.z * clr ? 1.0 / 26.0 : 1.0 / 58.0) / kk;
          if (b3.z * clr > bb.z){ bb = b3 * vec3(1.0, 1.0, clr); sz = 1.0 / (110.0 * kk); }
          vec2 n; float s;
          if (run.z > bb.z){ n = run.xy; mask = run.z; s = run.w * 0.003; } else { n = bb.xy; mask = bb.z; s = sz * 0.9; }
          mask *= uRain > 0.0 ? 1.0 : 0.0;
          if (mask <= 0.0) return;
          // a drop is a tiny lens: it shows a shrunken, flipped image of the scene behind it
          float L = clamp(length(n), 0.0, 1.0);
          off = -n * s * (0.6 + 0.8 * L) * vec2(1.0 / uAsp, 1.0) * mask;
          rim = smoothstep(0.55, 1.0, L) * mask;
          spec = smoothstep(0.32, 0.0, length(n - vec2(-0.3, 0.38))) * mask;
          if (rLinZ(uv + off) < 10.0) off = vec2(0.0);            // never pull the frame into a drop
        }
        vec3 rainShade(vec3 col, float mask, float rim, float spec){
          col = mix(col, col * 1.12 + 0.03, mask * 0.7);           // focused light makes the bead a little brighter
          col *= 1.0 - rim * 0.55;                                 // dark refracting edge
          return col + spec * 0.55;
        }
