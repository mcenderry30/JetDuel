/* ===== Jet Duel vapour: wingtip vortex trails, over-wing vapour and the transonic vapour cone.
   Driven by the G each jet is actually pulling (from its flight-path turn rate x speed) and by airbrake use
   at speed; wetter air (rain, low altitude) makes more vapour. All trails share ONE ribbon mesh (one draw call);
   the over-wing clouds and cone are 3 soft sprites per jet. Bundle aliases: O=Vector3, Oe=Mesh, jt=BufferGeometry,
   Pt=BufferAttribute, An=MeshBasicMaterial, oo=Sprite, oa=SpriteMaterial, Rn=CanvasTexture, Gt=ShaderMaterial, Jt=Group, pi=SphereGeometry. ===== */
var JDVAPOR=(()=>{
const LIFE=3.6,MAXP=3200,st=new Map(),geo={};let mesh=null,pos=null,alp=null,idx=null,tex=null,lastT=-1,scene=null;
const A=new O,B=new O,C=new O,D=new O,E=new O,T=new O;
const ss=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)};
function softTex(){
  if(tex)return tex;const c=document.createElement("canvas");c.width=c.height=128;const x=c.getContext("2d");
  // a puffy, uneven blob rather than a perfect disc
  for(let i=0;i<14;i++){const r=24+Math.random()*30,px=64+(Math.random()-.5)*44,py=64+(Math.random()-.5)*30,g=x.createRadialGradient(px,py,0,px,py,r);
    g.addColorStop(0,"rgba(255,255,255,.42)");g.addColorStop(1,"rgba(255,255,255,0)");x.fillStyle=g;x.fillRect(0,0,128,128)}
  tex=new Rn(c);tex.colorSpace="srgb";return tex;
}
function ensureMesh(sc){
  if(mesh&&scene===sc)return;
  scene=sc;const g=new jt;pos=new Float32Array(MAXP*2*3);alp=new Float32Array(MAXP*2);idx=new Uint32Array(MAXP*6);
  const sd=new Float32Array(MAXP*2);for(let i=0;i<MAXP*2;i++)sd[i]=i&1?-1:1;
  g.setAttribute("position",new Pt(pos,3));g.setAttribute("aA",new Pt(alp,1));g.setAttribute("aS",new Pt(sd,1));g.setIndex(new Pt(idx,1));
  g.attributes.position.setUsage(35048);g.attributes.aA.setUsage(35048);g.index.setUsage(35048);
  // own tiny shader with an explicit alpha attribute (some mobile GPUs ignored per-vertex colour alpha, drawing the trails solid white)
  mesh=new Oe(g,new Gt({transparent:!0,depthWrite:!1,side:2,
    vertexShader:"attribute float aA; attribute float aS; varying float vA; varying float vS; void main(){ vA = aA; vS = aS; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader:"varying float vA; varying float vS; void main(){ float e = 1.0 - vS * vS; gl_FragColor = vec4(0.93, 0.95, 0.98, clamp(vA, 0.0, 1.0) * e * e); }"}));mesh.frustumCulled=!1;mesh.renderOrder=3;mesh.name="vapourTrails";sc.add(mesh);
}
// wingtips, wing centre and size in the model's own space (measured once per jet type from its geometry)
function shape(q){
  const id=q.J.id;if(geo[id])return geo[id];
  const m=q.model;m.updateMatrixWorld(!0);const inv=m.matrixWorld.clone().invert(),bx={min:new O(1e9,1e9,1e9),max:new O(-1e9,-1e9,-1e9)};
  m.traverse(o=>{if(!o.isMesh||!o.geometry||o.userData.isLodProxy||o.isSprite||o.userData.isVapour)return;for(let p=o;p&&p!==m;p=p.parent)if(p.userData&&p.userData.isLodProxy)return;
    o.geometry.boundingBox||o.geometry.computeBoundingBox();const b=o.geometry.boundingBox;if(!b||!isFinite(b.min.x))return;
    const M=inv.clone().multiply(o.matrixWorld);
    for(let i=0;i<8;i++){A.set(i&1?b.max.x:b.min.x,i&2?b.max.y:b.min.y,i&4?b.max.z:b.min.z).applyMatrix4(M);bx.min.min(A);bx.max.max(A)}});
  if(!isFinite(bx.min.x))return null;
  const span=Math.max(-bx.min.x,bx.max.x),len=bx.max.z-bx.min.z,cz=(bx.max.z+bx.min.z)/2,cy=(bx.max.y+bx.min.y)/2;
  return geo[id]={span,len,tipZ:cz-len*.17,cy,cz};
}
// vapour envelope (the cloud that wraps a jet pulling hard in humid air): two nested, squashed domes over the
// wings and fuselage. A dome is visible from any angle; denser towards its silhouette so it reads as a volume of mist,
// with wisps that stream backwards, open at the nose and thinning out behind the tail.
const ENV_VS="varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * mv; }";
const ENV_FS="uniform float uI; uniform float uT; uniform float uL; uniform float uSeed; varying vec3 vP; varying vec3 vN; varying vec3 vV;"+
 "float h(vec2 p){ p = fract(p * vec2(127.1, 311.7) + uSeed); p += dot(p, p + 19.19); return fract(p.x * p.y); }"+
 "float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }"+
 "void main(){ float z = vP.z, y = vP.y;"+                                              // unit sphere: z +1 = nose, -1 = tail
 " float m = smoothstep(0.85, 0.2, z) * smoothstep(-1.0, -0.5, z) * smoothstep(-0.75, 0.05, y);"+
 " float fr = 1.0 - abs(dot(normalize(vN), normalize(vV)));"+                            // denser towards the silhouette
 " float vol = 0.25 + 0.75 * pow(fr, 1.4);"+
 " vec2 q = vec2(atan(vP.x, max(0.05, y + 0.3)) * 2.2, z * 4.0 + uT * 3.0 + uL * 2.3);"+  // wisps streaming back
 " float f = n(q) * 0.55 + n(q * 2.2 + 3.7) * 0.3 + n(q * 4.6 - 1.3) * 0.15;"+
 " float a = uI * m * vol * smoothstep(0.2, 0.75, f);"+
 " gl_FragColor = vec4(vec3(0.95, 0.96, 0.985), clamp(a * 1.15, 0.0, 0.82)); }";
let envGeo=null;
function envelope(sh,id){
  envGeo||(envGeo=new pi(1,24,12));
  const g=new Jt;g.userData.isVapour=!0;g.visible=!1;const mats=[];
  for(let i=0;i<2;i++){
    const m=new Gt({uniforms:{uI:{value:0},uT:{value:0},uL:{value:i},uSeed:{value:(id*.137+i*.31)%1}},vertexShader:ENV_VS,fragmentShader:ENV_FS,transparent:!0,depthWrite:!1});
    const me=new Oe(envGeo,m);me.frustumCulled=!1;me.userData.isVapour=!0;me.renderOrder=4+i;
    const k=i?.78:1;
    me.position.set(0,sh.cy+sh.span*.1,sh.cz-sh.len*.14);
    me.scale.set(sh.span*1.12*k,sh.span*.42*k,sh.len*.62*k);
    g.add(me);mats.push(m);
  }
  g.userData.mats=mats;return g;
}
function puff(){const s=new oo(new oa({map:softTex(),transparent:!0,depthWrite:!1,opacity:0,fog:!0}));s.visible=!1;s.userData.isVapour=!0;return s}
function stateFor(q){
  let s=st.get(q.id);if(s&&s.model===q.model)return s;
  if(s)drop(s);
  const sh=shape(q);if(!sh)return null;
  s={model:q.model,sh,vp:q.vd?q.vd.clone():new O(0,0,1),g:0,tr:[{pts:[]},{pts:[]}],dead:[],sp:[puff(),puff(),puff()]};
  const k=sh.span;s.sp[0].position.set(k*.55,sh.cy+k*.05,sh.cz-sh.len*.1);s.sp[1].position.set(-k*.55,sh.cy+k*.05,sh.cz-sh.len*.1);s.sp[2].position.set(0,sh.cy,sh.cz-sh.len*.08);
  for(const p of s.sp)q.model.add(p);
  s.env=envelope(sh,q.id);q.model.add(s.env);
  st.set(q.id,s);return s;
}
function drop(s){for(const p of s.sp){p.parent&&p.parent.remove(p);p.material.dispose()}if(s.env){s.env.parent&&s.env.parent.remove(s.env);s.env.userData.mats.forEach(m=>m.dispose());s.env=null}}
function update(g,cam,dtReal){
  if(!g||!g.scene||!g.planes)return;ensureMesh(g.scene);
  const now=g.time||0,dt=lastT<0?0:Math.max(0,Math.min(.1,now-lastT));lastT=now;
  let wet=1;try{wet=1+(g.wx&&g.wx.precip?g.wx.precip.u.uRain.value:0)*.6}catch(e){}
  for(const [id,s] of [...st]){if(s.orphan)continue;if(!g.planes.has(id)||g.planes.get(id).model!==s.model){drop(s);s.tr.forEach(t=>t.pts.length&&s.dead.push(t));st.delete(id);s.dead.length&&(st.set("dead"+id+now,{dead:s.dead,tr:[],sp:[],orphan:!0}))}}
  for(const q of g.planes.values()){
    if(!q.model||!q.J||!q.vd)continue;const s=stateFor(q);if(!s)continue;
    let I=0,V=0,cone=0,E=0;
    if(q.alive&&dt>0){
      // G from how fast the flight path is turning at this speed
      const w=s.vp.angleTo(q.vd)/dt,gl=w*(q.speed||0)/9.81;s.vp.copy(q.vd);
      s.g+=(gl-s.g)*Math.min(1,dt*6);
      const S=q.S&&q.S.speed||300,fast=ss(.3,.55,(q.speed||0)/S),low=1+.35*ss(2500,300,q.pos.y);
      I=Math.min(1,ss(6,15,s.g)*fast*wet*low*3);   // game turn rates are arcade-scale: a full pull is ~35 G here
      q.braking&&(I=Math.max(I,.9*(q.brk||1)*fast));
      // speed boost: the afterburner sprint pulls vapour off the wings too (strongest on the double-tap dash)
      const bo=q.dash?1:q.boosting?1:0;bo&&(I=Math.max(I,bo*ss(.4,.7,(q.speed||0)/S)));
      // flying flat out: the wings leave vapour trails even in a straight line
      I=Math.max(I,ss(.82,.98,(q.speed||0)/S));
      V=Math.min(1,ss(11,24,s.g)*fast*wet*low*3+(q.braking?1:0)*fast+bo*ss(.45,.8,(q.speed||0)/S));
      // the full envelope: sharp turns and the airbrake at speed
      E=Math.min(1,ss(9,22,s.g)*fast*wet*low*1.6+(q.braking?.9*fast:0)+bo*.35*ss(.5,.85,(q.speed||0)/S));
      const M=(q.speed||0)/340;cone=Math.max(0,1-Math.abs(M-1)/.06)*(1+.5*V);
    }
    // over-wing vapour flickers like the real thing; the cone is a brief ring of mist at the sound barrier
    const fl=.75+.25*Math.sin(now*29+q.id*1.7)*Math.sin(now*17.3);
    for(let k=0;k<2;k++){const p=s.sp[k],o=Math.min(.85,V*1.8*fl);p.visible=o>.01;p.material.opacity=o;const z=s.sh.span*(.75+.45*V);p.scale.set(z,z*.55,1)}
    if(s.env){s.e=(s.e||0)+(E-(s.e||0))*Math.min(1,(dt||.016)*(E>(s.e||0)?5:2.5));s.env.visible=s.e>.02;
      if(s.env.visible)for(const m of s.env.userData.mats){m.uniforms.uI.value=s.e*(.85+.15*fl);m.uniforms.uT.value=now}}
    {const p=s.sp[2],o=Math.min(.7,cone*.6);p.visible=o>.01;p.material.opacity=o;const z=s.sh.span*2.1;p.scale.set(z,z,1)}
    // wingtip trails: add points while pulling; a pause starts a new streak
    for(let k=0;k<2;k++){
      const t=s.tr[k];
      if(I>.02&&q.alive){
        A.set(k?-s.sh.span*.98:s.sh.span*.98,s.sh.cy,s.sh.tipZ).applyMatrix4(q.model.matrixWorld);
        const L=t.pts[t.pts.length-1],L2=t.pts[t.pts.length-2];
        if(L&&L2&&L.p.distanceToSquared(L2.p)<9)L.p.copy(A),L.a=I;else t.pts.push({p:A.clone(),t:now,a:I});
      }else if(t.pts.length){s.dead.push(t);s.tr[k]={pts:[]}}
    }
  }
  build(cam,now);
}
function build(cam,now){
  let n=0,m=0;const cp=cam.position;
  const emit=(pts)=>{
    // expire old points
    let k=0;while(k<pts.length&&now-pts[k].t>LIFE)k++;k&&pts.splice(0,k);
    if(pts.length<2||n+pts.length*2>MAXP*2||m+pts.length*6>MAXP*6)return;
    const base=n;
    for(let i=0;i<pts.length;i++){
      const P=pts[i],age=now-P.t,f=1-age/LIFE;
      B.copy(pts[Math.min(pts.length-1,i+1)].p).sub(pts[Math.max(0,i-1)].p);C.copy(cp).sub(P.p);D.crossVectors(B,C);
      const l=D.length();l>1e-6?D.multiplyScalar(1/l):D.set(0,1,0);
      // the vortex core starts thin and spreads as it ages; the newest bit fades in at the wingtip
      // real wingtip vortices are thin lines
      const w=Math.min(3.2,.36+age*1.05),head=Math.min(1,(pts.length-1-i)/3+.3);
      // fade out near the camera: the chase camera flies right through its own jet's wake, and up close a
      // trail would fill the screen as a flat white sheet
      const dc=Math.sqrt(C.x*C.x+C.y*C.y+C.z*C.z),a=Math.min(1,P.a)*Math.pow(f,1.3)*head*ss(30,90,dc)*(1-ss(2500,4500,dc))*2.25;
      const j=n*3;E.copy(P.p).addScaledVector(D,w);pos[j]=E.x;pos[j+1]=E.y;pos[j+2]=E.z;E.copy(P.p).addScaledVector(D,-w);pos[j+3]=E.x;pos[j+4]=E.y;pos[j+5]=E.z;
      alp[n]=alp[n+1]=a;
      n+=2;
      if(i>0){const v=base+(i-1)*2;idx[m++]=v;idx[m++]=v+1;idx[m++]=v+2;idx[m++]=v+1;idx[m++]=v+3;idx[m++]=v+2}
    }
    n=base+pts.length*2;
  };
  // n counts vertices here
  for(const [id,s] of st){for(const t of s.tr)emit(t.pts);for(let i=s.dead.length-1;i>=0;i--){emit(s.dead[i].pts);s.dead[i].pts.length<2&&s.dead.splice(i,1)}
    if(s.orphan&&!s.dead.length)st.delete(id)}
  const g=mesh.geometry;g.setDrawRange(0,m);mesh.visible=m>0;
  if(m>0){g.attributes.position.needsUpdate=!0;g.attributes.aA.needsUpdate=!0;g.index.needsUpdate=!0;
    g.attributes.position.updateRanges&&(g.attributes.position.clearUpdateRanges(),g.attributes.position.addUpdateRange(0,n*3),g.attributes.aA.clearUpdateRanges(),g.attributes.aA.addUpdateRange(0,n),g.index.clearUpdateRanges(),g.index.addUpdateRange(0,m))}
}
return{update};
})();

