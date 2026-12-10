"""Jet Duel: turbine engine sound (replaces filtered white noise), louder guns/explosions, real thunder,
softer rain hiss, and a top-down 'exhaust to cockpit' fly-through camera."""
import sys
src, dst = sys.argv[1], sys.argv[2]
s = open(src).read()
def rep(o, n):
    global s
    assert s.count(o) == 1, (s.count(o), o[:90]); s = s.replace(o, n)

# ---- engine: turbine whine + low roar + afterburner rumble (no high-frequency hiss)
OLD_ENGINE = 'engine(e){if(!this.ctx)return null;if(this.engines[e])return this.engines[e];let t=this.ctx.createBufferSource();t.buffer=this.noise,t.loop=!0;let n=this.ctx.createBiquadFilter();n.type="lowpass",n.frequency.value=400,n.Q.value=1;let i=this.ctx.createGain();i.gain.value=0,t.connect(n),n.connect(i),i.connect(this.master),t.start();let r={f:n,g:i,set:a=>{if(!this.on){i.gain.value=0;return}n.frequency.value=250+a*900,i.gain.value=.06+a*.12}};return this.engines[e]=r,r}'
NEW_ENGINE = ('engine(e){if(!this.ctx)return null;if(this.engines[e])return this.engines[e];const C=this.ctx;'
 # voice gain (stopEngines mutes this) -> main mix
 'let g=C.createGain();g.gain.value=0;g.connect(this.master);'
 # turbine whine: saw + triangle through a resonant band-pass
 'let o1=C.createOscillator(),o2=C.createOscillator();o1.type="sawtooth",o2.type="triangle";let wf=C.createBiquadFilter();wf.type="bandpass",wf.Q.value=5;let wg=C.createGain();wg.gain.value=0;o1.connect(wf),o2.connect(wf),wf.connect(wg),wg.connect(g);'
 # roar body: noise, low-passed well below the hiss range, with a slow flutter
 'let ns=C.createBufferSource();ns.buffer=this.noise,ns.loop=!0;let rl=C.createBiquadFilter();rl.type="lowpass",rl.Q.value=.6;let rl2=C.createBiquadFilter();rl2.type="lowpass",rl2.Q.value=.5;let rg=C.createGain();rg.gain.value=0;ns.connect(rl),rl.connect(rl2),rl2.connect(rg),rg.connect(g);'
 'let lfo=C.createOscillator();lfo.frequency.value=6.5;let lg=C.createGain();lg.gain.value=0;lfo.connect(lg),lg.connect(rg.gain);'
 # deep afterburner rumble straight into the compressor (skips the master low-shelf cut, like the explosions do)
 'let abf=C.createBiquadFilter();abf.type="lowpass",abf.frequency.value=150,abf.Q.value=.7;let abg=C.createGain();abg.gain.value=0;g.connect(abf),abf.connect(abg),abg.connect(this.comp);'
 'o1.start(),o2.start(),ns.start(0,Math.random()),lfo.start();'
 'let r={f:rl,g,set:a=>{const T=C.currentTime;if(!this.on){g.gain.setTargetAtTime(0,T,.05);return}g.gain.setTargetAtTime(1,T,.05);'
 'const n=Math.min(1,a/.55),ab=Math.max(0,(a-.58)/.42),f=330+n*560+ab*90;'
 'o1.frequency.setTargetAtTime(f,T,.35),o2.frequency.setTargetAtTime(f*2.01,T,.35),wf.frequency.setTargetAtTime(f*1.45,T,.35),wg.gain.setTargetAtTime(.006+n*.018,T,.2);'
 'rl.frequency.setTargetAtTime(150+n*260+ab*90,T,.2),rl2.frequency.setTargetAtTime(220+n*300,T,.2),rg.gain.setTargetAtTime(.16+n*.2+ab*.14,T,.15),lg.gain.setTargetAtTime(.015+ab*.07,T,.2);'
 'abg.gain.setTargetAtTime(.12+n*.12+ab*.55,T,.15)}};return this.engines[e]=r,r}')
rep(OLD_ENGINE, NEW_ENGINE)

# ---- thunder: crack + long rolling rumble with a deep sweep
rep('thunder(e=2e3){if(!this.ctx||!this.on)return;let t=Math.max(.15,1-e/5e3);this._noise(.25,900,.7,.5*t),this._noise(3.2,260,.6,.45*t)}',
    'thunder(e=2e3){if(!this.ctx||!this.on)return;let t=Math.max(.2,1-e/6e3);e<2500&&(this._noise(.16,2400,.8,.55*t,"bandpass"),this._noise(.4,900,.7,.45*t));'
    'this._noise(4.5,170,.6,.65*t),this._noise(3.2,420,.7,.3*t);try{let c=this.ctx,n=c.currentTime,o=c.createOscillator(),g=c.createGain();o.type="sine",o.frequency.setValueAtTime(46,n),o.frequency.exponentialRampToValueAtTime(24,n+3.5),'
    'g.gain.setValueAtTime(1e-4,n),g.gain.exponentialRampToValueAtTime(.55*t,n+.08),g.gain.exponentialRampToValueAtTime(1e-4,n+4),o.connect(g),g.connect(this.comp),o.start(n),o.stop(n+4.1)}catch{}'
    'for(let k of[.45,1.1,1.9])setTimeout(()=>this._noise(1.6,220+Math.random()*200,.7,(.3+Math.random()*.15)*t),k*1e3)}')

# ---- rain: lower, softer hiss
rep('n.type="bandpass",n.frequency.value=2600,n.Q.value=.5;', 'n.type="bandpass",n.frequency.value=1700,n.Q.value=.6;')
rep('this.rainNode.gain.value=this.on?e*.14:0', 'this.rainNode.gain.value=this.on?e*.08:0')

# ---- louder guns and explosions
rep('c.gain.linearRampToValueAtTime(.42,o+.012)', 'c.gain.linearRampToValueAtTime(.55,o+.012)')
rep('blast(e=0){if(this._xPlay(e,1.25)){', 'blast(e=0){if(this._xPlay(e,1.55)){')
rep('boom(e=0){if(this._xPlay(e,.7))return;let t=Math.max(.05,1-e/4e3);this._noise(1.3,520,.7,.42*t),this._noise(.25,1600,.8,.22*t)}',
    'boom(e=0){if(this._xPlay(e,.9))return;let t=Math.max(.05,1-e/4e3);this._noise(1.3,520,.7,.52*t),this._noise(.25,1600,.8,.26*t)}')

# ---- fly-through camera: glide over the top of the jet from the exhaust to the cockpit while zooming in
rep('s.fly=1.9;', 's.fly=2.4;')
rep('let p=1-Math.max(0,s.fly)/1.9,', 'let p=1-Math.max(0,s.fly)/2.4,')
rep('if(B>0){let r=e.J.len;__bP.set(s.flySide*r*.65,r*.12,-(r*.55+3)).applyQuaternion(e.q).add(e.pos);n.position.lerp(__bP,B);'
    '__bQ2.copy(n.quaternion),n.up.set(0,1,0).applyQuaternion(e.q),n.lookAt(__bV.set(0,0,r*.2).applyQuaternion(e.q).add(e.pos)),n.up.set(0,1,0),__bQ2.slerp(n.quaternion,B),n.quaternion.copy(__bQ2);'
    'n.fov+=(40-n.fov)*B,n.updateProjectionMatrix()}',
    'if(B>0){let r=e.J.len,q=Math.min(1,Math.max(0,1-s.fly/2.4)),u=q*q*(3-2*q),cz=-r*.62+r*.74*u,cy=r*.27-r*.15*u;'
    '__bP.set(0,cy,cz).applyQuaternion(e.q).add(e.pos);n.position.lerp(__bP,B);'
    '__bQ2.copy(n.quaternion),n.up.set(0,1,0).applyQuaternion(e.q),n.lookAt(__bV.set(0,cy*.15,cz+r*.6).applyQuaternion(e.q).add(e.pos)),n.up.set(0,1,0),__bQ2.slerp(n.quaternion,B),n.quaternion.copy(__bQ2);'
    'n.fov+=(52-14*u-n.fov)*B,n.updateProjectionMatrix()}')
open(dst, 'w').write(s)
print('ok')
