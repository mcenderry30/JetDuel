/* ===== Jet Duel canopy rain: water on the OUTSIDE of the cockpit glass (cockpit view only).
   Drawn in the existing full-screen post pass (au, the motion-blur/heat-haze pass): every bead is a tiny lens
   that refracts the real scene behind it (shrunken and flipped), with a dark rim and a glint; a few big drops run
   along wiggly paths, wiping the beads and leaving a wet trail of residue. The scene depth keeps water off the
   canopy frame and instrument panel (anything nearer than 3 m). Gravity pulls drops down when slow; in fast
   flight the slipstream drives them up and back over the canopy. This module only feeds the pass its inputs. ===== */
var JDRAIN=(()=>{
const S=[];
function update(a,o,g,l,dt,inCockpit){
  const b=a.blur;if(!b)return;
  const s=S[o]||(S[o]={w:0,t:0,sp:0});
  let rain=0;
  try{
    rain=g.wx&&g.wx.precip?g.wx.precip.u.uRain.value:0;
    const cl=g.sky&&g.sky.M&&g.sky.M.clouds;
    // rain falls from the cloud deck; above the cloud tops the glass dries off
    if(cl)rain*=Math.max(0,Math.min(1,(cl.y1+150-l.pos.y)/300));
  }catch(e){rain=0}
  dt=Math.min(.1,dt||.016);
  // the glass wets up over a few seconds and dries more slowly
  const target=inCockpit&&l&&l.alive?Math.min(1,rain*1.35):0;
  s.w+=(target-s.w)*Math.min(1,dt*(target>s.w?.6:.35));
  const sp=l&&l.alive?Math.max(0,Math.min(1,(l.speed||0)/320)):0;
  s.sp+=(sp-s.sp)*Math.min(1,dt*2);s.t+=dt;
  // switch off as soon as we leave the cockpit view (no fade on the chase camera)
  b.rain=inCockpit?s.w:0;b.rainT=s.t;b.rainSpd=s.sp;
}
return{update};
})();

