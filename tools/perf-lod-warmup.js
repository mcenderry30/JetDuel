/* ===== Jet Duel performance: distance LOD for aircraft (uses bundled three.js classes:
   Oe=Mesh, Jt=Group, It=MeshStandardMaterial, jt=BufferGeometry, Ut=Float32BufferAttribute;
   game: Ah=build aircraft model, Bt=jet list, Ie=prefs) ===== */
var __LOD=(()=>{
const cache={},cv=document.createElement("canvas");cv.width=cv.height=1;const cg=cv.getContext("2d",{willReadFrequently:!0});
function colorOf(m){
  const c=m.color?[m.color.r,m.color.g,m.color.b]:[.6,.6,.6];
  const img=m.map&&m.map.image;
  if(img&&(img.width||img.videoWidth)){try{cg.clearRect(0,0,1,1);cg.drawImage(img,0,0,1,1);const d=cg.getImageData(0,0,1,1).data,lin=v=>Math.pow(v/255,2.2);return[c[0]*lin(d[0]),c[1]*lin(d[1]),c[2]*lin(d[2])]}catch(e){}}
  return c;
}
function proxy(J){
  if(cache[J.id])return cache[J.id];
  const idx=Bt.indexOf(J),root=Ah0(idx<0?0:idx,0,{});root.updateMatrixWorld(!0);
  const pos=[],nor=[],col=[];
  root.traverse(o=>{
    if(!o.isMesh||!o.visible||!o.geometry||!o.geometry.attributes.position)return;
    const mat=Array.isArray(o.material)?o.material[0]:o.material;
    if(mat&&mat.transparent&&mat.opacity<.5)return;
    let g=o.geometry.clone().applyMatrix4(o.matrixWorld);if(g.index){const n=g.toNonIndexed();g.dispose();g=n}
    if(!g.attributes.normal)g.computeVertexNormals();
    const c=mat?colorOf(mat):[.6,.6,.6],P=g.attributes.position,N=g.attributes.normal;
    for(let i=0;i<P.count;i++){pos.push(P.getX(i),P.getY(i),P.getZ(i));nor.push(N.getX(i),N.getY(i),N.getZ(i));col.push(c[0],c[1],c[2])}
    g.dispose();
  });
  const geo=new jt;geo.setAttribute("position",new Ut(pos,3));geo.setAttribute("normal",new Ut(nor,3));geo.setAttribute("color",new Ut(col,3));geo.computeBoundingSphere();
  return cache[J.id]={geo,mat:new It({vertexColors:!0,metalness:.35,roughness:.55})};
}
// projected-size threshold (pixels of aircraft length) below which the light model is used
const PX=()=>{const v=Ie.view||1;return Math.max(10,24/v)};  // follows the View distance setting
function prep(m){
  // move the detailed parts into one sub-group once, so we can switch them with a single flag
  const b=m.userData.burners||[],det=new Jt;det.userData.isLodDetail=!0;
  for(const ch of[...m.children])if(!b.includes(ch))det.add(ch);
  m.add(det);m.userData.__det=det;
}
function update(planes,cam,viewH,self){
  const f=viewH/2/Math.tan(cam.fov*Math.PI/360),lim=PX();
  for(const q of planes.values()){
    const m=q.model;if(!m||!m.visible||!q.J)continue;
    const px=q===self?1e9:q.J.len*f/Math.max(1,q.pos.distanceTo(cam.position));
    let pr=m.userData.__lod;const far=pr&&pr.visible?px<lim*1.2:px<lim;
    if(far&&!pr){if(!m.userData.__det)prep(m);const c=proxy(q.J);pr=new Oe(c.geo,c.mat);pr.userData.isLodProxy=!0;m.add(pr);m.userData.__lod=pr}
    if(pr){pr.visible=far;m.userData.__det.visible=!far}
  }
}
// shader warm-up: compile every material in the scene (hidden ones too) so nothing compiles mid-flight
let warmFor=null,warmT=[];
function warm(g,cam){
  if(!g||!g.scene)return;
  if(warmFor!==g){warmFor=g;warmT=[];for(let x=.3;x<31;x+=1.5)warmT.push(x);
    // one invisible explosion far underground so the effect shaders compile now, not in the first dogfight
    try{g.fx&&g.fx.explosion(new O(0,-2e4,0),.5);g.fx.blasts&&(g.fx.blasts.length=0)}catch(e){}}
  const t=g.time||0;if(!warmT.length||t<warmT[0])return;warmT.shift();
  for(const q of g.planes.values()){const m=q.model;if(!m||!q.J||m.userData.__lod)continue;if(!m.userData.__det)prep(m);const c=proxy(q.J),pr=new Oe(c.geo,c.mat);pr.userData.isLodProxy=!0;pr.visible=!1;m.add(pr);m.userData.__lod=pr}
  const hid=[];g.scene.traverse(o=>{o.visible||(hid.push(o),o.visible=!0)});
  try{Vn.compile(g.scene,cam)}catch(e){}
  for(const o of hid)o.visible=!1;
}
return{update,proxy,warm};
})();
