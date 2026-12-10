/* ===== Jet Duel canopy rain: water on the OUTSIDE of the cockpit glass (cockpit view only).
   The drops live on a transparent sheet placed just beyond the canopy frame, in the cockpit group,
   so the frame, HUD posts and instrument panel (all nearer the eye) hide it naturally.
   Drops bead up, then the slipstream drags them back across the glass leaving fading streaks;
   the faster you fly the faster and longer they run. Uses three.js classes from the bundle:
   Oe=Mesh, Cn=PlaneGeometry, An=MeshBasicMaterial, Rn=CanvasTexture. ===== */
var JDRAIN=(()=>{
const TW=448,TH=288,D=2.6; // texture size; sheet distance in metres (beyond the canopy bow)
const views=[];
function st(o){
  let v=views[o];if(v)return v;
  const cv=document.createElement("canvas");cv.width=TW;cv.height=TH;
  const cx=cv.getContext("2d");const tex=new Rn(cv);tex.colorSpace="srgb";tex.generateMipmaps=!1;tex.minFilter=tex.magFilter=1006;
  const mesh=new Oe(new Cn(1,1),new An({map:tex,transparent:!0,depthWrite:!1,fog:!1,toneMapped:!1}));
  mesh.frustumCulled=!1;mesh.renderOrder=5;mesh.visible=!1;mesh.name="canopyRain";
  return views[o]={cv,cx,tex,mesh,drops:[],acc:0};
}
function spawn(v,big){
  v.drops.push({x:Math.random(),y:Math.random()*.95,r:big?3.2+Math.random()*4:1.4+Math.random()*2.4,a:0,life:0,max:1.8+Math.random()*2.8,stuck:.2+Math.random()*.6});
}
function hide(v){if(v.mesh.visible){v.mesh.visible=!1;v.cx.clearRect(0,0,TW,TH);v.drops.length=0;v.acc=0}}
function update(a,o,g,l,dt,inCockpit){
  const v=st(o);
  let rain=0;
  try{
    rain=g.wx&&g.wx.precip?g.wx.precip.u.uRain.value:0;
    const cl=g.sky&&g.sky.M&&g.sky.M.clouds;
    // rain falls from the cloud deck; above the cloud tops the glass dries off
    if(cl)rain*=Math.max(0,Math.min(1,(cl.y1+150-l.pos.y)/300));
  }catch(e){rain=0}
  if(!inCockpit||!l||!l.alive||!a.ck||(rain<=.02&&!v.drops.length)){hide(v);return}
  if(v.mesh.parent!==a.ck)a.ck.add(v.mesh);
  dt=Math.min(.1,dt||.016);
  // size the sheet to exactly fill the view at distance D (the cockpit group follows the camera)
  const cam=a.cam,h=2*D*Math.tan(cam.fov*Math.PI/360),w=h*(cam.aspect||1.6);
  v.mesh.position.set(0,0,-D);v.mesh.scale.set(w,h,1);v.mesh.visible=!0;
  const sp=Math.max(0,Math.min(1.5,(l.speed||0)/260));
  if(rain>.02){v.acc+=dt*rain*(45+55*sp);while(v.acc>=1&&v.drops.length<120){v.acc-=1;spawn(v,Math.random()<.22)}}
  const cx=v.cx,s=TW/700;
  // fade the previous frame instead of clearing it: moving drops leave water streaks that dry away
  cx.globalCompositeOperation="destination-out";cx.fillStyle="rgba(0,0,0,"+Math.min(1,dt*(3+4*(1-sp))).toFixed(3)+")";cx.fillRect(0,0,TW,TH);
  cx.globalCompositeOperation="source-over";
  // the slipstream flows back and outward from a point low in front of the pilot
  const fx=.5,fy=1.08;
  for(let i=v.drops.length-1;i>=0;i--){
    const d=v.drops[i];d.life+=dt;
    if(d.life>d.max){v.drops.splice(i,1);continue}
    d.a=Math.min(1,d.life*6)*Math.min(1,(d.max-d.life)*2);
    const ox=d.x,oy=d.y,go=d.life>d.stuck?1:0;
    let dx=d.x-fx,dy=d.y-fy;const L=Math.hypot(dx,dy)||1;dx/=L;dy/=L;
    const pull=go*sp*sp*(.3+d.r*.07);
    d.x+=dx*pull*dt*1.5;d.y+=dy*pull*dt*1.5+go*(1-Math.min(1,sp*1.5))*.05*dt*d.r;
    if(d.x<-.05||d.x>1.05||d.y<-.05||d.y>1.05){v.drops.splice(i,1);continue}
    const X=d.x*TW,Y=d.y*TH,R=d.r*s,PX=ox*TW,PY=oy*TH;
    // running drops paint a wet trail (it fades out over the next frames)
    if(Math.abs(X-PX)+Math.abs(Y-PY)>.15){
      cx.strokeStyle="rgba(205,220,238,"+(.4*d.a).toFixed(3)+")";cx.lineWidth=Math.max(.8,R*1.1);cx.lineCap="round";
      cx.beginPath();cx.moveTo(PX,PY);cx.lineTo(X,Y);cx.stroke();
    }
    // the bead: dark refracted rim, lighter body and a bright glint
    cx.globalAlpha=d.a;
    cx.fillStyle="rgba(12,20,30,.35)";cx.beginPath();cx.arc(X,Y,R,0,6.283);cx.fill();
    cx.fillStyle="rgba(215,228,242,.45)";cx.beginPath();cx.arc(X,Y+R*.16,R*.74,0,6.283);cx.fill();
    cx.fillStyle="rgba(255,255,255,.85)";cx.beginPath();cx.arc(X-R*.3,Y-R*.32,Math.max(.6,R*.27),0,6.283);cx.fill();
    cx.globalAlpha=1;
  }
  v.tex.needsUpdate=!0;
}
return{update};
})();

