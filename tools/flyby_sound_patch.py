"""Jet Duel: use the supplied flyby recording — engine roar loop for the player's jet, timed flyby one-shots
for other jets passing close. Per-jet loudness and pitch."""
import sys
src, dst = sys.argv[1], sys.argv[2]
s = open(src).read()
def rep(o, n):
    global s
    assert s.count(o) == 1, (s.count(o), o[:90]); s = s.replace(o, n)

# load the samples when audio starts
rep('this.mf.connect(this.ctx.destination),this.guns=[]}catch{this.ctx=null}}',
    'this.mf.connect(this.ctx.destination),this.guns=[],this._loadSnd()}catch{this.ctx=null}}')

# engine: add the recorded roar as the main layer once loaded; per-jet loudness (lf) and pitch (pf)
rep('let r={f:rl,g,set:a=>{const T=C.currentTime;if(!this.on){g.gain.setTargetAtTime(0,T,.05);return}g.gain.setTargetAtTime(1,T,.05);',
    'let r={f:rl,g,lf:1,pf:1,J:null,'
    'jet:J=>{r.J=J;r.lf=jdLoud(J);r.pf=jdPitch(J)},'
    'attach:buf=>{if(r.src)return;let sr=C.createBufferSource();sr.buffer=buf,sr.loop=!0;let sf=C.createBiquadFilter();sf.type="lowpass",sf.frequency.value=5e3;let sg=C.createGain();sg.gain.value=0;sr.connect(sf),sf.connect(sg),sg.connect(g),sr.start(0,Math.random()*buf.duration),r.src=sr,r.sg=sg,r.sf=sf},'
    'set:a=>{const T=C.currentTime;if(!this.on){g.gain.setTargetAtTime(0,T,.05);return}g.gain.setTargetAtTime(1,T,.05);')
rep('rl.frequency.setTargetAtTime(150+n*260+ab*90,T,.2),rl2.frequency.setTargetAtTime(220+n*300,T,.2),rg.gain.setTargetAtTime(.16+n*.2+ab*.14,T,.15),lg.gain.setTargetAtTime(.015+ab*.07,T,.2);'
    'abg.gain.setTargetAtTime(.12+n*.12+ab*.55,T,.15)}};return this.engines[e]=r,r}',
    'const L=r.lf,S=r.src?.55:1;'
    'rl.frequency.setTargetAtTime(150+n*260+ab*90,T,.2),rl2.frequency.setTargetAtTime(220+n*300,T,.2),rg.gain.setTargetAtTime((.16+n*.2+ab*.24)*L*S,T,.15),lg.gain.setTargetAtTime(.015+ab*.07,T,.2);'
    'abg.gain.setTargetAtTime((.12+n*.12+ab*.8)*L,T,.15);'
    'r.src&&(r.src.playbackRate.setTargetAtTime((.8+n*.3+ab*.12)*r.pf,T,.3),r.sg.gain.setTargetAtTime((.12+n*.24+ab*.42)*L,T,.15),r.sf.frequency.setTargetAtTime(2200+n*2600+ab*1500,T,.2))'
    '}};this._snd&&this._snd.roar&&r.attach(this._snd.roar);return this.engines[e]=r,r}')

# sample loader + flyby one-shots for nearby jets (inserted as methods of the sound class)
rep('stopEngines(){for(let e of this.engines)e&&(e.g.gain.value=0);',
    '_loadSnd(){if(this._snd||!this.ctx)return;this._snd={};const U=typeof window<"u"&&window.JD_SND||{flyby:"snd/flyby.mp3",roar:"snd/roar_loop.wav"};'
    'for(const k in U)fetch(U[k]).then(r=>r.arrayBuffer()).then(b=>this.ctx.decodeAudioData(b)).then(buf=>{this._snd[k]=buf;k==="roar"&&this.engines.forEach(e=>e&&e.attach&&e.attach(buf))}).catch(()=>{})}'
    'flybys(G,me,cam){if(!this.ctx||!this.on||!this._snd||!this._snd.flyby||!me||!G)return;const B=this._snd.flyby,PK=5.42,now=this.ctx.currentTime,P=cam.position,Q=cam.quaternion;this._fb=this._fb||new Map;'
    'const rx=1-2*(Q.y*Q.y+Q.z*Q.z),ry=2*(Q.x*Q.y+Q.w*Q.z),rz=2*(Q.x*Q.z-Q.w*Q.y),mv=me.alive&&me.vd?me.speed:0;'
    'for(const q of G.planes.values()){if(q===me||!q.alive||!q.vd||!q.J)continue;const dx=q.pos.x-P.x,dy=q.pos.y-P.y,dz=q.pos.z-P.z,d2=dx*dx+dy*dy+dz*dz;if(d2>1e6)continue;'
    'const vx=q.vd.x*q.speed-(mv?me.vd.x*mv:0),vy=q.vd.y*q.speed-(mv?me.vd.y*mv:0),vz=q.vd.z*q.speed-(mv?me.vd.z*mv:0),vv=vx*vx+vy*vy+vz*vz;if(vv<400)continue;'
    'const tca=-(dx*vx+dy*vy+dz*vz)/vv;if(tca<0||tca>PK)continue;const mx=dx+vx*tca,my=dy+vy*tca,mz=dz+vz*tca,miss=Math.sqrt(mx*mx+my*my+mz*mz),lf=jdLoud(q.J);if(miss>280*lf)continue;'
    'const last=this._fb.get(q.id)||-99;if(now-last<7)continue;this._fb.set(q.id,now);'
    'const rate=jdPitch(q.J)*(.9+Math.min(.35,Math.sqrt(vv)/900)),off=Math.max(0,PK-tca*rate),d=Math.sqrt(d2)||1,'
    'vol=lf*Math.min(1,1.15-miss/320)*(.6+.4*Math.min(1,q.speed/q.S.speed))*(q.boosting?1.25:1)*.9,pan=Math.max(-.9,Math.min(.9,(dx*rx+dy*ry+dz*rz)/d));'
    'try{const sr=this.ctx.createBufferSource();sr.buffer=B,sr.playbackRate.value=rate;const g=this.ctx.createGain();g.gain.value=Math.max(.05,vol);const p=this.ctx.createStereoPanner?this.ctx.createStereoPanner():null;'
    'sr.connect(g),p?(p.pan.value=pan,g.connect(p),p.connect(this.master)):g.connect(this.master),sr.start(now,off)}catch(e){}}'
    '}stopEngines(){for(let e of this.engines)e&&(e.g.gain.value=0);')

# per-jet loudness / pitch helpers (module level, before the sound class)
rep('Hh=class{constructor(){this.ctx=null,this.on=!0,this.engines=[]}',
    'Hh=class{static{globalThis.jdLoud=J=>J?({b2:.6,f117:.7,a10:.8,su25:.85,f5:.9,gripen:.9,rafale:.95,j35:1,j10:1,typhoon:1,m2000:1,f16:1,fa18:1.05,su57:1.05,j20:1.05,m3:1.05,cheetah:1.05,'
    'f22:1.1,su27:1.1,su30:1.1,su35:1.1,mig29:1.1,j15:1.1,mig21:1.1,f35:1.15,f15:1.15,su34:1.15,mig23:1.15,f14:1.2,f4e:1.2,mig25:1.25,mig31:1.25})[J.id]||1:1;'
    'globalThis.jdPitch=J=>{if(!J)return 1;let p=Math.max(.85,Math.min(1.2,1.12-((J.len||16)-15)*.02));J.id==="a10"||J.id==="su25"?p*=1.1:J.id==="b2"&&(p*=.9);return p}}'
    'constructor(){this.ctx=null,this.on=!0,this.engines=[]}')

# frame loop: tell the engine voice which jet it is; trigger flybys for the first view
rep('let u=ti.engine(o);u&&u.set(l.alive&&sn==="play"?l.throttle:0)',
    'let u=ti.engine(o);u&&(u.J!==l.J&&u.jet&&u.jet(l.J),u.set(l.alive&&sn==="play"?l.throttle:0))')
rep('ti.remoteGuns(p)}if(tt.wx){', 'ti.remoteGuns(p)}o===0&&ti.flybys&&ti.flybys(tt,l,a.cam);if(tt.wx){')
open(dst, 'w').write(s)
print('ok')
