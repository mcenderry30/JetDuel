"""Jet Duel: three new manoeuvres (Tailslide, Unrestricted Climb, Inverted Spin), keys/buttons for them,
plus cinematic camera framing and camera-only rumble for every manoeuvre. Uses the existing manStep autopilot."""
import sys
src, dst = sys.argv[1], sys.argv[2]
s = open(src).read()
def rep(o, n):
    global s
    assert s.count(o) == 1, (s.count(o), o[:90]); s = s.replace(o, n)

# ---- names + minimum heights
rep('kulbit:"KULBIT",herbst:"HERBST J-TURN"};if(!N[k])return;',
    'kulbit:"KULBIT",herbst:"HERBST J-TURN",tailslide:"TAILSLIDE",climb:"UNRESTRICTED CLIMB",ispin:"INVERTED SPIN"};if(!N[k])return;')
rep('cuban:1300,kulbit:400,herbst:500}[k];', 'cuban:1300,kulbit:400,herbst:500,tailslide:900,climb:300,ispin:2200}[k];')

# ---- the three new manoeuvres (inserted at the end of the manStep switch)
NEW = r'''case"tailslide":if(m.ph===0)T=1,K=M<.8,P=1,R=Math.abs(r.y)<.6?lvl(!1):0,r.y>.97&&go(1),m.pt>7&&(done=!0);
else if(m.ph===1)T=0,B=!0,P=pt(o.y*5,-1,1),R=0,(M<.12||e.vd.y<.15||m.pt>6)&&(go(2),m.sl=0);
else if(m.ph===2){m.cob=!0,T=0,P=0,R=0,m.pe=.04;m.sl+=t;
 const k=Math.min(1,t*3);e.vd.x*=1-k,e.vd.z*=1-k,e.vd.y+=(-1-e.vd.y)*k,e.vd.normalize();
 e.speed=Math.min(n.speed*.3,Math.max(e.speed*.9,4+m.sl*m.sl*16));m.fall=70,m.fa=18;
 m.sl>1.3&&go(3)}
else if(m.ph===3){m.cob=!0,T=.2,P=0,R=0,m.pe=.15,m.fall=120,m.fa=30;
 const w=Math.min(3.6,.6+m.pt*7),al=Math.acos(pt(-r.y,-1,1));let d=Math.min(w*t,al);pitchUp(-d);
 e.vd.y+=(-1-e.vd.y)*Math.min(1,t*2),e.vd.normalize();(al<.12||m.pt>2.5)&&go(4)}
else rec(),T=1;
break;
case"climb":if(m.ph===0)K=!0,T=1,P=1,R=Math.abs(r.y)<.6?lvl(!1):0,r.y>.96&&go(1),m.pt>7&&(done=!0);
else if(m.ph===1)K=!0,T=1,P=pt(o.y*5,-1,1),R=m.pt>.6?.22:0,(M<.42||m.pt>7||e.pos.y>5050)&&go(2);
else rec(),K=!1;
break;
case"ispin":if(m.ph===0)T=.35,P=0,R=lvl(!0),(o.y<-.85||m.pt>2.5)&&go(1);
else if(m.ph===1)T=0,B=!0,P=-pt((.5+r.y)*3,-1,1),R=lvl(!0),e.speed=Math.max(n.speed*.15,e.speed-n.speed*.55*t),(M<.24||m.pt>3.5)&&(go(2),m.fs=e.speed);
else if(m.ph===2){T=0,B=!0,P=-.45,R=-.6,Y=-1,m.yk=3.4,m.pe=.1,m.fall=175,m.fa=56;
 let k=Math.min(1,t*3);e.vd.x*=1-k,e.vd.z*=1-k,e.vd.y+=(-1-e.vd.y)*k,e.vd.normalize(),(m.pt>4||agl<1100)&&go(3)}
else if(m.ph===3)T=.6,P=0,R=lvl(!1),Y=1,m.yk=2.4,(m.pt>.9&&o.y>.3||m.pt>2.5)&&go(4);
else rec(),T=1;
break;
'''
rep('(rec(),T=1);break}if(done){this.endMan(e);', '(rec(),T=1);break;' + NEW + '}if(done){this.endMan(e);')

# ---- keyboard: P1 Y/U/J, P2 numpad . + -
rep('m9:"KeyK",m10:"KeyH",', 'm9:"KeyK",m10:"KeyH",m11:"KeyY",m12:"KeyU",m13:"KeyJ",')
rep('m9:"Numpad9",m10:"Numpad0",', 'm9:"Numpad9",m10:"Numpad0",m11:"NumpadDecimal",m12:"NumpadAdd",m13:"NumpadSubtract",')
rep('t("m10")?"herbst":null', 't("m10")?"herbst":t("m11")?"tailslide":t("m12")?"climb":t("m13")?"ispin":null')

# ---- touch buttons
rep('<button class="tb mv" data-m="spin"><b>SPIN</b></button></div>',
    '<button class="tb mv" data-m="spin"><b>SPIN</b></button><button class="tb mv" data-m="tailslide"><b>TAILSLD</b></button><button class="tb mv" data-m="climb"><b>CLIMB</b></button><button class="tb mv" data-m="ispin"><b>INV SPIN</b></button></div>')

# ---- cinematic framing + camera rumble for manoeuvres (runs after JDCAM, like the explosion camera)
rep('function __blastPost(s,e,t){if(!e.alive){s.fly=0;return}let n=s.cam,B=__blastCam(s,e,t);',
    'function __manCam(s,e,t){let n=s.cam,m=e.alive&&e.man,big=m&&/cobra|kulbit|herbst|tailslide|hammer|bell|climb|spin|ispin|cuban/.test(m.k),'
    'tg=big&&s.mode!=="cockpit"&&!(s.fly>0)?1:0;s.mvB=(s.mvB||0)+(tg-(s.mvB||0))*Math.min(1,t*1.6);let B=s.mvB*s.mvB*(3-2*s.mvB);'
    'if(B>.002){let r=e.J.len;s.mvSide||(s.mvSide=Math.random()<.5?-1:1);m||(s.mvSide=0);'
    '__bP.set((s.mvSide||1)*r*.9,r*.25,-r*.6).applyQuaternion(e.q).add(e.pos).sub(n.position).multiplyScalar(B*.55);n.position.add(__bP);'
    '__bQ2.copy(n.quaternion),n.up.set(0,1,0),n.lookAt(e.pos),__bQ2.slerp(n.quaternion,B*.6),n.quaternion.copy(__bQ2);n.fov+=6*B,n.updateProjectionMatrix()}'
    'let rb=0;m&&(m.cob?rb=.22:m.k==="climb"&&m.ph===1?rb=.3:(m.k==="spin"||m.k==="ispin")&&m.ph===2&&(rb=.16));'
    's.mvR=(s.mvR||0)+(rb-(s.mvR||0))*Math.min(1,t*4);if(s.mvR>.01){let j=s.mvR*(s.mode==="cockpit"?.12:.5);n.position.x+=(Math.random()-.5)*j,n.position.y+=(Math.random()-.5)*j,n.position.z+=(Math.random()-.5)*j;n.rotateZ((Math.random()-.5)*s.mvR*.012)}}'
    'function __blastPost(s,e,t){__manCam(s,e,t);if(!e.alive){s.fly=0;return}let n=s.cam,B=__blastCam(s,e,t);')

# ---- refinements found by the flight test
# Cuban eight: full afterburner through both loops, ease the pull when slow so it never stalls at the top
rep('if(pull){K=M<1,T=1,P=1,R=o.y>.2&&Math.abs(r.y)<.85?lvl(!1)*.6:0;',
    'if(pull){K=!0,T=1,P=M<.38?.7:1,R=o.y>.2&&Math.abs(r.y)<.85?lvl(!1)*.6:0;')
rep('m.inv&&r.y<-.62&&o.y<0&&(m.inv=!1,go(m.ph+1));m.pt>9&&(done=!0)}',
    'm.inv&&r.y<-.62&&o.y<0&&(m.inv=!1,go(m.ph+1));m.pt>12&&(done=!0)}')
# Immelmann: after the half-roll, ease the nose down to the horizon on afterburner instead of ending nose-high and slow
rep('case"immel":m.ph===0?(K=!0,T=1,P=1,R=r.y<.5&&o.y>0?lvl(!1):0,o.y<-.3&&r.y<.25&&m.pt>.8&&go(1),m.pt>9&&(done=!0)):(T=1,P=r.y<-.05?.4:0,R=lvl(!1),(o.y>.92||m.pt>4)&&(done=!0));',
    'case"immel":m.ph===0?(K=!0,T=1,P=1,R=r.y<.5&&o.y>0?lvl(!1):0,o.y<-.3&&r.y<.25&&m.pt>.8&&go(1),m.pt>9&&(done=!0)):m.ph===1?(K=!0,T=1,P=r.y<-.05?.4:0,R=lvl(!1),(o.y>.92||m.pt>4)&&go(2)):(K=!0,T=1,R=lvl(!1),P=pt(-r.y*2.2,-.45,.3),(Math.abs(r.y)<.06&&m.pt>.4||m.pt>3)&&(done=!0));')
# Unrestricted climb: smooth push-over at the top (no snap roll), then level off
rep('else if(m.ph===1)K=!0,T=1,P=pt(o.y*5,-1,1),R=m.pt>.6?.22:0,(M<.42||m.pt>7||e.pos.y>5050)&&go(2);\nelse rec(),K=!1;',
    'else if(m.ph===1)K=!0,T=1,P=pt(o.y*5,-1,1),R=m.pt>.6&&m.pt<5?.22:0,(M<.42||m.pt>7||e.pos.y>5050)&&go(2);\nelse if(m.ph===2)T=.8,R=0,P=-Math.min(.75,.25+m.pt*.8),(r.y<.12||m.pt>4)&&go(3);\nelse T=.9,R=lvl(!1)*.6,P=pt(-r.y*2,-.4,.3),(Math.abs(r.y)<.08&&o.y>.9&&m.pt>.3||m.pt>3)&&(done=!0);')

rep('manStep(e,t){let m=e.man,i=e.input,n=e.S;if(!e.alive){e.man=null;return}',
    'manStep(e,t){let m=e.man,i=e.input,n=e.S;if(!e.alive){e.man=null;return}e.vd||(e.vd=this.fwd(e,vt()));')
open(dst, 'w').write(s)
print('ok')
