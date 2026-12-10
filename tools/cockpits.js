/* ===== Jet Duel per-jet cockpits (inserted into game.js; uses bundled three.js classes:
   Oe=Mesh, Jt=Group, An=MeshBasicMaterial, Cn=PlaneGeometry, Rn=CanvasTexture) ===== */
var __CK=(()=>{
const US="#2e3237",USD="#1d2024",RU="#3f8a8f",RUD="#2b6467",CN="#353b3f",FR="#30343a";
// t: panel template, c: canopy frame, h: HUD, p: panel colour, d: panel dark, s: colour screens
const J={
f16:{t:"f16",c:"bubble",h:"tall",p:US,d:USD,s:0},
f15:{t:"mfd3",c:"bow",h:"wide",p:US,d:USD,s:1,v:1},
f14:{t:"f14",c:"bow",h:"round",p:"#34383c",d:"#202326",s:0},
fa18:{t:"mfd3",c:"bow",h:"wide",p:US,d:USD,s:0,v:2},
f22:{t:"f22",c:"bubble",h:"wide",p:"#2a2d31",d:"#18191c",s:0},
f35:{t:"wide",c:"bubble",h:"none",p:"#2a2c30",d:"#17181b",s:1},
su27:{t:"ru",c:"bow",h:"ru",p:RU,d:RUD,s:0,v:1},
su35:{t:"ruglass",c:"bow",h:"ru",p:RU,d:RUD,s:1,v:1},
su57:{t:"su57",c:"bubble",h:"wide",p:"#2c2f33",d:"#1a1c1f",s:1},
mig29:{t:"ru",c:"bow",h:"ru",p:"#3b8287",d:"#285c60",s:0,v:2},
typhoon:{t:"mfd3",c:"bow",h:"round",p:"#2f3338",d:USD,s:1,v:3},
rafale:{t:"frglass",c:"bow",h:"wide",p:FR,d:USD,s:1},
m2000:{t:"fr",c:"bow",h:"wide",p:"#33373b",d:"#1f2225",s:0,v:2},
m3:{t:"fr",c:"heavy",h:"ru",p:"#3a3f44",d:"#24272a",s:0,v:0},
cheetah:{t:"fr",c:"heavy",h:"wide",p:"#363b3f",d:"#212427",s:0,v:1},
gripen:{t:"mfd3",c:"bow",h:"wide",p:"#2d3135",d:USD,s:1,v:4},
j10:{t:"mfd3",c:"bow",h:"tall",p:CN,d:"#22272a",s:1,v:5},
j15:{t:"ruglass",c:"bow",h:"ru",p:"#4a7f86",d:"#2f585d",s:1,v:2},
j35:{t:"wide",c:"bubble",h:"wide",p:"#2b2e32",d:"#18191c",s:1,v:1},
mig25:{t:"ru",c:"heavy",h:"ru",p:"#4a7a8a",d:"#2f5562",s:0,v:3},
mig31:{t:"ru",c:"heavy",h:"ru",p:"#3e7f8a",d:"#295a62",s:0,v:4},
b2:{t:"b2",c:"b2",h:"none",p:"#2d3034",d:"#1a1c1f",s:1},
j20:{t:"su57",c:"bow",h:"wide",p:"#2a2e31",d:"#181a1c",s:1,v:1},
su30:{t:"ruglass",c:"bow",h:"ru",p:"#3c868b",d:"#295f62",s:1,v:3},
su34:{t:"ruglass",c:"heavy",h:"ru",p:"#3d8489",d:"#285c5f",s:1,v:4},
f4e:{t:"f4e",c:"heavy",h:"round",p:"#2f3337",d:"#1c1f22",s:0},
a10:{t:"a10",c:"heavy",h:"wide",p:"#30353a",d:"#1e2125",s:0},
su25:{t:"ru",c:"heavy",h:"ru",p:"#3f8f91",d:"#2a6466",s:0,v:5},
f117:{t:"f117",c:"facet",h:"tall",p:"#2b2e31",d:"#18191b",s:0},
f5:{t:"f4e",c:"bow",h:"wide",p:"#33373b",d:"#1f2225",s:0},
mig21:{t:"ru",c:"heavy",h:"ru",p:"#4a8590",d:"#2f5c63",s:0,v:0},
mig23:{t:"ru",c:"heavy",h:"ru",p:"#418a8f",d:"#2c6064",s:0,v:4}};
const rng=s=>{let x=0;for(const ch of s)x=(x*31+ch.charCodeAt(0))>>>0;return()=>(x=(x*1664525+1013904223)>>>0)/4294967296};
const mk=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return c};
const rr=(g,x,y,w,h,r)=>{g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()};
const shade=(hex,k)=>{const n=parseInt(hex.slice(1),16),f=v=>Math.max(0,Math.min(255,Math.round(v*k)));return`rgb(${f(n>>16)},${f(n>>8&255)},${f(n&255)})`};
const GRN="#46ff7a",GRN2="rgba(70,255,122,.55)";
function screen(g,R,x,y,w,h,kind,col){
  g.save();rr(g,x,y,w,h,6);g.clip();g.fillStyle="#020403";g.fillRect(x,y,w,h);
  const cx=x+w/2,cy=y+h/2;g.lineWidth=2;
  if(kind==="adi"&&col){g.fillStyle="#3f7fd0";g.fillRect(x,y,w,h/2+6);g.fillStyle="#8a5a2b";g.fillRect(x,cy+6,w,h);g.strokeStyle="#fff";g.lineWidth=2;for(let i=-2;i<=2;i++){if(!i)continue;const ly=cy+6-i*h*.12;g.beginPath();g.moveTo(cx-w*.15,ly);g.lineTo(cx+w*.15,ly);g.stroke()}g.strokeStyle="#ffd23f";g.lineWidth=4;g.beginPath();g.moveTo(cx-w*.3,cy+6);g.lineTo(cx-w*.08,cy+6);g.moveTo(cx+w*.08,cy+6);g.lineTo(cx+w*.3,cy+6);g.stroke();g.fillStyle="rgba(0,0,0,.55)";g.fillRect(x,y,w*.16,h);g.fillRect(x+w*.84,y,w*.16,h)}
  else if(kind==="map"&&col){g.fillStyle="#5d7a52";g.fillRect(x,y,w,h);for(let i=0;i<9;i++){g.fillStyle=["#7f9a62","#4e6b49","#a9a77a","#3d6a8a"][i%4];g.beginPath();g.ellipse(x+R()*w,y+R()*h,20+R()*w*.25,14+R()*h*.2,R()*3,0,7);g.fill()}g.strokeStyle="#e9e2c8";g.lineWidth=2;for(let i=0;i<4;i++){g.beginPath();g.moveTo(x,y+R()*h);g.bezierCurveTo(x+w*.3,y+R()*h,x+w*.6,y+R()*h,x+w,y+R()*h);g.stroke()}g.fillStyle="#fff";g.beginPath();g.moveTo(cx,cy-10);g.lineTo(cx-8,cy+10);g.lineTo(cx+8,cy+10);g.fill()}
  else if(kind==="radar"){const c=col?"#4dffb0":GRN;g.strokeStyle=c;g.globalAlpha=.85;const r=Math.min(w,h)*.9;for(let k=1;k<=3;k++){g.beginPath();g.arc(cx,y+h-6,r*k/3,Math.PI*1.2,Math.PI*1.8);g.stroke()}for(const a of[1.2,1.35,1.5,1.65,1.8]){g.beginPath();g.moveTo(cx,y+h-6);g.lineTo(cx+Math.cos(a*Math.PI)*r,y+h-6+Math.sin(a*Math.PI)*r);g.stroke()}g.fillStyle=col?"#ff5a4a":GRN;for(let i=0;i<4;i++){g.fillRect(cx+(R()-.5)*w*.6,y+h*(.2+R()*.5),8,8)}}
  else if(kind==="hsi"){g.strokeStyle=col?"#e8f6ff":GRN;g.fillStyle=g.strokeStyle;const r=Math.min(w,h)*.38;g.beginPath();g.arc(cx,cy,r,0,7);g.stroke();for(let i=0;i<36;i++){const a=i/36*Math.PI*2,l=i%3?6:13;g.beginPath();g.moveTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r);g.lineTo(cx+Math.cos(a)*(r-l),cy+Math.sin(a)*(r-l));g.stroke()}g.strokeStyle=col?"#ff3df0":GRN;g.lineWidth=3;const a=R()*6.28;g.beginPath();g.moveTo(cx+Math.cos(a)*r*.8,cy+Math.sin(a)*r*.8);g.lineTo(cx-Math.cos(a)*r*.8,cy-Math.sin(a)*r*.8);g.stroke()}
  else if(kind==="eng"){const c=col?"#7dd3ff":GRN;g.fillStyle=c;g.strokeStyle=c;for(let i=0;i<6;i++){const bx=x+w*.1+i*w*.14,bh=h*.6*(.3+R()*.7);g.strokeRect(bx,y+h*.2,w*.08,h*.6);g.fillRect(bx,y+h*.8-bh,w*.08,bh)}}
  else if(kind==="text"){g.fillStyle=col?"#7dffcf":GRN;for(let i=0;i<Math.floor(h/14);i++)g.fillRect(x+8+R()*10,y+8+i*14,w*(.3+R()*.55),5)}
  else if(kind==="tsd"){g.fillStyle="#08131c";g.fillRect(x,y,w,h);g.strokeStyle="#2b6b8f";g.lineWidth=1;for(let i=1;i<6;i++){g.beginPath();g.arc(cx,cy,i*Math.min(w,h)*.12,0,7);g.stroke()}const sym=(sx,sy,c)=>{g.fillStyle=c;g.beginPath();g.moveTo(sx,sy-9);g.lineTo(sx+8,sy+7);g.lineTo(sx-8,sy+7);g.fill()};for(let i=0;i<4;i++)sym(x+R()*w,y+R()*h*.6,"#ff4d4d");for(let i=0;i<3;i++)sym(x+R()*w,y+h*.4+R()*h*.5,"#4dc3ff");sym(cx,cy,"#fff")}
  else {g.strokeStyle=GRN;g.beginPath();g.arc(cx,cy,Math.min(w,h)*.3,0,7);g.stroke()}
  g.restore();g.globalAlpha=1;
  // glass sheen
  const gr=g.createLinearGradient(x,y,x+w,y+h);gr.addColorStop(0,"rgba(255,255,255,.10)");gr.addColorStop(.4,"rgba(255,255,255,0)");g.fillStyle=gr;rr(g,x,y,w,h,6);g.fill();
}
function mfd(g,R,x,y,w,h,kind,col,btn=5){
  g.fillStyle="#141619";rr(g,x-16,y-16,w+32,h+32,10);g.fill();g.strokeStyle="#3a3e43";g.lineWidth=2;g.stroke();
  g.fillStyle="#5b6168";for(let i=0;i<btn;i++){const bx=x+(i+.5)*w/btn-7;g.fillRect(bx,y-13,14,9);g.fillRect(bx,y+h+4,14,9)}
  const sb=Math.max(3,Math.round(btn*h/w));for(let i=0;i<sb;i++){const by=y+(i+.5)*h/sb-6;g.fillRect(x-13,by,9,12);g.fillRect(x+w+4,by,9,12)}
  screen(g,R,x,y,w,h,kind,col);
}
function gauge(g,R,x,y,r,ru){
  g.fillStyle=ru?"#1d2a2b":"#202326";g.beginPath();g.arc(x,y,r+6,0,7);g.fill();
  g.fillStyle="#050505";g.beginPath();g.arc(x,y,r,0,7);g.fill();
  g.strokeStyle="#e8e8e8";g.lineWidth=Math.max(1,r/18);
  for(let i=0;i<=20;i++){const a=Math.PI*.75+i/20*Math.PI*1.5,l=i%5?r*.12:r*.24;g.beginPath();g.moveTo(x+Math.cos(a)*r*.92,y+Math.sin(a)*r*.92);g.lineTo(x+Math.cos(a)*(r*.92-l),y+Math.sin(a)*(r*.92-l));g.stroke()}
  if(ru&&R()<.4){g.strokeStyle="#ff5b3b";g.lineWidth=r/10;g.beginPath();g.arc(x,y,r*.8,Math.PI*.1,Math.PI*.25);g.stroke()}
  const a=Math.PI*.75+R()*Math.PI*1.5;g.strokeStyle=R()<.2?"#ffb000":"#fff";g.lineWidth=Math.max(2,r/9);g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*r*.78,y+Math.sin(a)*r*.78);g.stroke();
  g.fillStyle="#666";g.beginPath();g.arc(x,y,r*.1,0,7);g.fill();
  g.fillStyle="rgba(255,255,255,.08)";g.beginPath();g.arc(x-r*.2,y-r*.25,r*.6,0,7);g.fill();
}
function adiBall(g,x,y,r){g.save();g.beginPath();g.arc(x,y,r,0,7);g.clip();g.fillStyle="#e8e8e8";g.fillRect(x-r,y-r,2*r,r);g.fillStyle="#222";g.fillRect(x-r,y,2*r,r);g.fillStyle="#7a7a7a";g.fillRect(x-r,y-2,2*r,4);g.restore();g.fillStyle="#1d2023";g.beginPath();g.arc(x,y,r+8,0,7);g.arc(x,y,r,0,7,true);g.fill();g.strokeStyle="#ffb000";g.lineWidth=4;g.beginPath();g.moveTo(x-r*.55,y);g.lineTo(x-r*.15,y);g.lineTo(x,y+r*.12);g.lineTo(x+r*.15,y);g.lineTo(x+r*.55,y);g.stroke()}
function keypad(g,x,y,cols,rows,cw,ch,bg){g.fillStyle=bg||"#15171a";rr(g,x-8,y-8,cols*cw+16,rows*ch+16,6);g.fill();for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){g.fillStyle="#4a4f55";rr(g,x+i*cw+2,y+j*ch+2,cw-5,ch-5,3);g.fill();g.fillStyle="#cfd3d6";g.fillRect(x+i*cw+cw*.35,y+j*ch+ch*.38,cw*.25,3)}}
function lights(g,R,x,y,n,sz=16){for(let i=0;i<n;i++){g.fillStyle=["#ffb000","#36d35a","#ff3b2f","#7a7f85","#7a7f85"][Math.floor(R()*5)];g.fillRect(x+i*(sz+5),y,sz,sz*.7)}}
function toggles(g,R,x,y,n){for(let i=0;i<n;i++){g.fillStyle="#111";g.beginPath();g.arc(x+i*26,y,7,0,7);g.fill();g.strokeStyle="#c9ccd0";g.lineWidth=4;g.beginPath();g.moveTo(x+i*26,y);g.lineTo(x+i*26+(R()<.5?-5:5),y-14);g.stroke()}}
function stripes(g,x,y,w,h){g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.fillStyle="#f2c500";g.fillRect(x,y,w,h);g.strokeStyle="#111";g.lineWidth=7;for(let i=-h;i<w+h;i+=16){g.beginPath();g.moveTo(x+i,y+h);g.lineTo(x+i+h,y);g.stroke()}g.restore()}
// ---------------- instrument panel canvas (2048x606 -> plane 4.4 x 1.3)
function panel(id,cf){
  const W=2048,H=606,c=mk(W,H),g=c.getContext("2d"),R=rng(id),ru=cf.t==="ru"||cf.t==="ruglass",col=!!cf.s,P=cf.p;
  // side consoles / sills
  const sg=g.createLinearGradient(0,250,0,H);sg.addColorStop(0,shade(cf.d,1.1));sg.addColorStop(1,shade(cf.d,.6));g.fillStyle=sg;
  g.beginPath();g.moveTo(0,300);g.lineTo(560,250);g.lineTo(1488,250);g.lineTo(W,300);g.lineTo(W,H);g.lineTo(0,H);g.fill();
  for(let i=0;i<2;i++){const sx=i?1560:130;g.fillStyle=shade(P,.85);rr(g,sx,330,360,H,8);g.fill();toggles(g,R,sx+30,380,6);lights(g,R,sx+30,410,7,22);keypad(g,sx+40,450,6,2,45,34,shade(cf.d,.8))}
  // main panel with hood
  const top=cf.t==="b2"?200:154,l=cf.t==="wide"||cf.t==="b2"?520:580,r=W-l;
  const pg=g.createLinearGradient(0,top,0,H);pg.addColorStop(0,shade(P,1.08));pg.addColorStop(1,shade(P,.75));g.fillStyle=pg;
  g.beginPath();g.moveTo(l,top+40);g.lineTo(l+70,top);g.lineTo(r-70,top);g.lineTo(r,top+40);g.lineTo(r+50,H);g.lineTo(l-50,H);g.closePath();g.fill();
  // glareshield coaming
  g.fillStyle=shade(cf.d,.55);g.beginPath();g.moveTo(l-24,top+44);g.lineTo(l+60,top-16);g.lineTo(r-60,top-16);g.lineTo(r+24,top+44);g.lineTo(r-6,top+56);g.lineTo(r-76,top+14);g.lineTo(l+76,top+14);g.lineTo(l+6,top+56);g.closePath();g.fill();
  g.strokeStyle="rgba(255,255,255,.18)";g.lineWidth=3;g.beginPath();g.moveTo(l+60,top-15);g.lineTo(r-60,top-15);g.stroke();
  // panel screws/edges
  g.strokeStyle="rgba(0,0,0,.35)";g.lineWidth=2;g.beginPath();g.moveTo(l+20,top+70);g.lineTo(r-20,top+70);g.stroke();
  const cx=1024,y0=top+40;
  switch(cf.t){
  case"f16":
    keypad(g,934,y0,4,3,45,34);screen(g,R,934,y0+112,180,30,"text",0);
    gauge(g,R,700,y0+28,40);lights(g,R,650,y0+84,5);
    mfd(g,R,690,y0+150,190,170,"radar",0);mfd(g,R,1168,y0+150,190,170,"hsi",0);
    gauge(g,R,960,y0+210,38);gauge(g,R,1088,y0+210,38);adiBall(g,1024,y0+300,48);
    gauge(g,R,1330,y0+30,30);gauge(g,R,1330,y0+100,30);stripes(g,600,y0+330,40,90);break;
  case"mfd3":{
    const v=cf.v||0,kinds=[["radar","adi","hsi"],["radar","map","tsd"],["radar","map","hsi"],["tsd","adi","map"],["map","adi","tsd"],["radar","adi","map"]][v];
    keypad(g,934,y0-2,4,2,45,36);screen(g,R,926,y0+80,196,52,"text",col);
    const big=v===4?1.18:1;mfd(g,R,640,y0+40,230*big,200*big,kinds[0],col);mfd(g,R,1178-(big-1)*230,y0+40,230*big,200*big,kinds[2],col);
    mfd(g,R,924,y0+170,200,180,kinds[1],col);
    if(v===3){gauge(g,R,1024,y0+410,40)}else{gauge(g,R,866,y0+340,34);gauge(g,R,1182,y0+340,34)}
    lights(g,R,640,y0-30,6,14);lights(g,R,1260,y0-30,6,14);if(v===2||v===1)stripes(g,1430,y0+60,30,120);break}
  case"f22":
    mfd(g,R,670,y0+10,150,110,"text",1);mfd(g,R,1228,y0+10,150,110,"text",1);keypad(g,920,y0-6,5,2,42,34);
    mfd(g,R,628,y0+170,230,210,"tsd",1);mfd(g,R,909,y0+120,230,230,"hsi",0);mfd(g,R,1190,y0+170,230,210,"radar",0);break;
  case"wide":
    g.fillStyle="#0d0e10";rr(g,600,y0+10,848,300,14);g.fill();
    screen(g,R,620,y0+30,268,260,cf.v?"tsd":"map",1);screen(g,R,896,y0+30,256,260,"adi",1);screen(g,R,1160,y0+30,268,260,cf.v?"map":"tsd",1);
    g.fillStyle="#0d0e10";rr(g,972,y0-40,104,44,6);g.fill();screen(g,R,980,y0-34,88,32,"adi",1);
    keypad(g,700,y0+340,6,1,44,34);keypad(g,1090,y0+340,6,1,44,34);break;
  case"su57":
    keypad(g,900,y0-4,6,2,42,34);screen(g,R,880,y0+82,288,40,"text",1);
    mfd(g,R,620,y0+160,380,250,cf.v?"tsd":"adi",1,6);mfd(g,R,1048,y0+160,380,250,cf.v?"adi":"map",1,6);
    gauge(g,R,600,y0+60,30);lights(g,R,1330,y0+40,4);break;
  case"ru":{
    const v=cf.v||0;keypad(g,950,y0-6,3,1,48,30,"#121a1b");
    adiBall(g,1024,y0+120,62);gauge(g,R,1024,y0+260,46,1);
    const cols=[760,880,1168,1288];for(const gx of cols)for(let j=0;j<3;j++)gauge(g,R,gx,y0+70+j*110,42,1);
    for(let j=0;j<3;j++){gauge(g,R,650,y0+90+j*100,32,1);gauge(g,R,1398,y0+90+j*100,32,1)}
    if(v!==3&&v!==5)mfd(g,R,v===4?1150:1230,y0-10,v===4?150:120,v===4?110:90,"radar",0,4);
    for(let j=0;j<4;j++)lights(g,R,700,y0+390+j*22,4,18);g.fillStyle="#d2302a";g.fillRect(1340,y0+390,26,60);
    g.fillStyle="#111";for(let k=0;k<3;k++)g.fillRect(1100+k*30,y0+370,14,90);g.fillStyle="#2bd94f";for(let k=0;k<3;k++)g.fillRect(1100+k*30,y0+370+R()*70,14,8);break}
  case"ruglass":{
    const v=cf.v||0;g.fillStyle="#161b1c";rr(g,930,y0-12,188,64,6);g.fill();toggles(g,R,950,y0+30,7);
    const wd=v===4?360:320;mfd(g,R,cx-wd-30,y0+110,wd,240,v===2?"radar":"adi",1);mfd(g,R,cx+30,y0+110,wd,240,v===3?"tsd":"map",1);
    gauge(g,R,650,y0+60,34,1);gauge(g,R,1398,y0+60,34,1);gauge(g,R,760,y0+50,30,1);gauge(g,R,1288,y0+50,30,1);
    if(v!==4){gauge(g,R,cx,y0+400,40,1);gauge(g,R,cx-110,y0+410,30,1);gauge(g,R,cx+110,y0+410,30,1)}else{keypad(g,cx-135,y0+380,6,2,45,34,"#121a1b")}
    lights(g,R,1260,y0+380,5);break}
  case"f14":
    lights(g,R,880,y0-26,12,14);gauge(g,R,cx,y0+190,110);g.save();g.beginPath();g.arc(cx,y0+190,104,0,7);g.clip();g.fillStyle="#03140a";g.fillRect(cx-110,y0+80,220,220);g.restore();screen(g,R,cx-75,y0+115,150,150,"radar",0);
    for(const[gx,gy,r]of[[800,y0+60,40],[900,y0+50,36],[1148,y0+50,36],[1248,y0+60,40],[760,y0+170,46],[1288,y0+170,46],[790,y0+290,40],[1258,y0+290,40],[680,y0+110,32],[1368,y0+110,32]])gauge(g,R,gx,gy,r);
    stripes(g,1380,y0+220,30,110);keypad(g,920,y0+340,5,2,42,32);break;
  case"fr":{
    const v=cf.v||0;screen(g,R,944,y0+8,160,140,"radar",0);g.strokeStyle="#16181a";g.lineWidth=14;g.strokeRect(937,y0+1,174,154);
    adiBall(g,cx,y0+235,58);
    const gs=v===0?[[760,y0+40],[860,y0+60],[1188,y0+60],[1288,y0+40],[740,y0+170],[850,y0+190],[1198,y0+190],[1308,y0+170],[780,y0+300],[1268,y0+300]]:[[780,y0+60],[1268,y0+60],[880,y0+330],[1168,y0+330]];
    for(const[gx,gy]of gs)gauge(g,R,gx,gy,40);
    if(v>0){mfd(g,R,690,y0+150,170,150,v===2?"hsi":"text",0,4);mfd(g,R,1188,y0+150,170,150,v===2?"eng":"radar",0,4)}
    lights(g,R,640,y0+380,6);toggles(g,R,1220,y0+400,5);break}
  case"frglass":
    screen(g,R,874,y0-4,300,110,"adi",1);g.strokeStyle="#111";g.lineWidth=10;g.strokeRect(869,y0-9,310,120);
    mfd(g,R,646,y0+130,220,200,"tsd",1);mfd(g,R,1182,y0+130,220,200,"map",1);mfd(g,R,934,y0+170,180,170,"eng",1);
    gauge(g,R,1024,y0+410,34);lights(g,R,640,y0+380,6);break;
  case"f4e":
    gauge(g,R,cx,y0+140,92);g.save();g.beginPath();g.arc(cx,y0+140,86,0,7);g.clip();screen(g,R,cx-86,y0+54,172,172,"radar",0);g.restore();
    adiBall(g,cx,y0+320,52);
    for(const[gx,gy,r]of[[820,y0+60,42],[830,y0+180,42],[840,y0+300,40],[1228,y0+60,42],[1218,y0+180,42],[1208,y0+300,40],[700,y0+120,34],[700,y0+240,34],[1348,y0+120,34],[1348,y0+240,34]])gauge(g,R,gx,gy,r);
    stripes(g,620,y0+330,34,100);lights(g,R,880,y0-28,12,14);break;
  case"a10":
    keypad(g,880,y0-14,9,1,34,30);
    mfd(g,R,640,y0+60,170,150,"tsd",0,4);mfd(g,R,1238,y0+60,170,150,"text",0,4);
    adiBall(g,cx,y0+130,62);gauge(g,R,cx,y0+290,48);
    for(const[gx,gy]of[[880,y0+80],[1168,y0+80],[880,y0+200],[1168,y0+200],[880,y0+320],[1168,y0+320],[760,y0+300],[1288,y0+300],[700,y0+400],[1348,y0+400]])gauge(g,R,gx,gy,38);
    g.fillStyle="#c62828";g.fillRect(600,y0+250,30,80);lights(g,R,1260,y0+250,5);break;
  case"b2":
    for(let i=0;i<4;i++)mfd(g,R,620+i*214,y0+30,170,170,["tsd","adi","map","eng"][i],1);
    keypad(g,700,y0+260,8,2,44,34);keypad(g,1100,y0+260,6,2,44,34);lights(g,R,640,y0-20,30,16);break;
  case"f117":
    mfd(g,R,680,y0+80,220,200,"text",0);mfd(g,R,1148,y0+80,220,200,"tsd",1);
    adiBall(g,cx,y0+110,64);gauge(g,R,cx,y0+270,44);keypad(g,940,y0+340,4,2,42,32);
    gauge(g,R,620,y0+40,30);gauge(g,R,1428,y0+40,30);lights(g,R,880,y0-24,12,14);break;
  }
  // centre stick grip (only seen when the view widens)
  g.fillStyle="#141414";rr(g,cf.t==="f16"||cf.t==="f22"||cf.t==="wide"?1500:cx-32,520,64,120,24);g.fill();g.fillStyle="#2b2b2b";rr(g,(cf.t==="f16"||cf.t==="f22"||cf.t==="wide"?1500:cx-32)+12,532,40,26,8);g.fill();
  // subtle grime/vignette
  const vg=g.createRadialGradient(cx,top+200,200,cx,top+200,1100);vg.addColorStop(0,"rgba(0,0,0,0)");vg.addColorStop(1,"rgba(0,0,0,.35)");g.fillStyle=vg;g.globalCompositeOperation="source-atop";g.fillRect(0,0,W,H);g.globalCompositeOperation="source-over";
  return c;
}
// ---------------- canopy frame canvas (2048x1024 -> plane 5.2 x 2.6)
function canopy(cf){
  const W=2048,H=1024,c=mk(W,H),g=c.getContext("2d"),fc=cf.t==="ru"||cf.t==="ruglass"?shade(cf.p,.75):"#2a2d31",hi="rgba(255,255,255,.22)";
  const ax=1024,ay=670,rx=780,ry=405;
  const arch=(t)=>{g.lineWidth=t;g.strokeStyle=fc;g.beginPath();g.ellipse(ax,ay,rx,ry,0,Math.PI,0);g.stroke();g.lineWidth=3;g.strokeStyle=hi;g.beginPath();g.ellipse(ax,ay,rx-t/2+3,ry-t/2+3,0,Math.PI*1.05,Math.PI*1.95);g.stroke()};
  const post=(x0,x1,t)=>{const y1=ay-Math.sqrt(Math.max(0,1-((x1-ax)/rx)**2))*ry;g.lineCap="round";g.lineWidth=t;g.strokeStyle=fc;g.beginPath();g.moveTo(x0,ay+8);g.lineTo(x1,y1);g.stroke();g.lineWidth=3;g.strokeStyle=hi;g.beginPath();g.moveTo(x0-t/3,ay);g.lineTo(x1-t/3,y1+6);g.stroke()};
  if(cf.c==="bubble"){arch(22);g.strokeStyle="rgba(200,220,255,.06)";g.lineWidth=60;g.beginPath();g.ellipse(ax,ay,rx-120,ry-90,0,Math.PI*1.15,Math.PI*1.45);g.stroke()}
  else if(cf.c==="bow"||cf.c==="heavy"){arch(cf.c==="heavy"?30:24)}
  else if(cf.c==="facet"){g.lineWidth=46;g.strokeStyle=fc;g.lineJoin="round";g.beginPath();g.moveTo(200,720);g.lineTo(560,260);g.lineTo(1488,260);g.lineTo(1848,720);g.moveTo(820,720);g.lineTo(760,260);g.moveTo(1228,720);g.lineTo(1288,260);g.stroke()}
  else if(cf.c==="b2"){g.fillStyle=fc;g.fillRect(0,0,W,300);g.lineWidth=54;g.strokeStyle=fc;g.beginPath();g.moveTo(120,720);g.lineTo(300,300);g.lineTo(1748,300);g.lineTo(1928,720);g.moveTo(1024,720);g.lineTo(1024,300);g.moveTo(560,720);g.lineTo(640,300);g.moveTo(1488,720);g.lineTo(1408,300);g.stroke()}
  return c;
}
// ---------------- HUD combiner glass canvas (256x256 -> plane .36 x .36)
function hud(cf){
  if(cf.h==="none")return null;
  const c=mk(256,256),g=c.getContext("2d"),fr="#1b1d20";
  g.fillStyle="rgba(140,255,190,.08)";g.strokeStyle=fr;g.lineWidth=8;
  if(cf.h==="round"){g.beginPath();g.ellipse(128,120,92,100,0,0,7);g.fill();g.stroke()}
  else if(cf.h==="tall"){g.beginPath();g.moveTo(76,250);g.lineTo(60,24);g.lineTo(196,24);g.lineTo(180,250);g.closePath();g.fill();g.stroke()}
  else if(cf.h==="ru"){g.fillRect(40,30,176,190);g.strokeRect(40,30,176,190);g.fillStyle=fr;g.fillRect(20,210,216,46);g.fillRect(28,30,14,190);g.fillRect(214,30,14,190)}
  else {g.beginPath();g.moveTo(30,250);g.lineTo(20,40);g.lineTo(236,40);g.lineTo(226,250);g.closePath();g.fill();g.stroke()}
  g.fillStyle="rgba(255,255,255,.10)";g.beginPath();g.moveTo(60,60);g.lineTo(120,60);g.lineTo(70,200);g.lineTo(50,200);g.fill();
  return c;
}
function tex(cv){const t=new Rn(cv);t.colorSpace="srgb";t.anisotropy=4;return t}
function quad(cv,w,h,x,y,z,ro){const m=new Oe(new Cn(w,h),new An({map:tex(cv),transparent:!0,depthTest:!1,depthWrite:!1,fog:!1,toneMapped:!1}));m.position.set(x,y,z);m.renderOrder=ro;m.frustumCulled=!1;return m}
// real 3D cockpit models (pilot eye at origin, metres, facing -Z); drawn cockpit shows until they load
// real 3D cockpits: only the two clean ones are kept (F-14 scan, Gripen); every jet alternates between them
const F14=["f14_scan","f14_parts"],GRI=["gripen"];
// every jet uses the glass cockpit seen in the F/A-18 Super Hornet (the Gripen scan); the F-14 scan is kept on disk but unused
const realFor=id=>GRI;
const CREDIT={f14:'"F-14 Front Cockpit Photogrammetry" by VTX (sketchfab.com/VTX_car), CC BY-NC-SA 4.0, simplified and repositioned; used for alternate jets',
 gripen:'"SAAB Jas 39A Gripen (Detailed Cockpit)" by ngkoret (sketchfab.com/ngkoret), CC BY 4.0, cockpit section only, simplified; used for alternate jets'};
// seat/eye adjustment per cockpit (x,y,z): eye raised and moved closer to the windscreen for a bigger, clearer view
const VIEW={f14_scan:[0,-.2,.3],gripen:[0,-.12,.25]};
let creditsAdded=!1;
function addCredits(){if(creditsAdded)return;creditsAdded=!0;try{for(const k in CREDIT)Eh.push("Cockpit ("+k+"): "+CREDIT[k])}catch(e){}}
function addReal(id,gr){
  const files=realFor(id);if(!files||!(Ie.quality>=.5))return;
  addCredits();const inner=new Jt;inner.scale.setScalar(4);const ov=(window.__CKOFF&&window.__CKOFF[files[0]])||VIEW[files[0]]||[0,0,0];inner.position.set(ov[0],ov[1],ov[2]);inner.visible=!1;gr.add(inner);let left=files.length;
  const L=new Mh;L.setMeshoptDecoder(H0);
  for(const f of files)$0("models/cockpits/"+f+".glb","arraybuffer").then(buf=>new Promise((res,rej)=>L.parse(buf,"models/cockpits/",res,rej))).then(g=>{
    g.scene.traverse(o=>{if(!o.isMesh)return;o.frustumCulled=!1;const scan=f.endsWith("_scan");o.material=(Array.isArray(o.material)?o.material:[o.material]).map(m=>{m.map&&(m.map.anisotropy=8);if(scan&&m.map){const b=new An({map:m.map,fog:!1});m.dispose();return b}if(m.name==="dynamic_mfd"){const b=new An({color:1386014,fog:!1});m.dispose();return b}m.name==="dynamic_mirror"&&m.color&&(m.color.setHex(9345443),m.metalness=1,m.roughness=.12);m.fog=!1;"envMapIntensity"in m&&(m.envMapIntensity=.6);
      // the cockpit fills the whole screen, so full PBR lighting on it is the most expensive pixel work in the frame; below Ultra use Lambert (same textures/colours, far cheaper per pixel)
      if(Ie.gfx!=="ultra"&&m.isMeshStandardMaterial&&m.name!=="dynamic_mirror"){const b=new zs({map:m.map,color:m.color,emissive:m.emissive,emissiveMap:m.emissiveMap,transparent:m.transparent,opacity:m.opacity,alphaTest:m.alphaTest,side:m.side,depthWrite:m.depthWrite,vertexColors:m.vertexColors,fog:!1});b.name=m.name;b.color.multiplyScalar(1.15);m.dispose();return b}
      return m});o.material.length===1&&(o.material=o.material[0])});
    inner.add(g.scene);
    if(--left===0){inner.visible=!0;for(const c of gr.children)c!==inner&&(c.visible=!1)}
  }).catch(e=>console.warn("cockpit model failed",f,e));
}
function build(id){
  const gr0=buildDrawn(id);addReal(id,gr0);return gr0;
}
function buildDrawn(id){
  const cf=J[id]||J.f16,gr=new Jt;
  gr.add(quad(canopy(cf),5.2,2.6,0,.2,-1.5,9997));
  const hc=hud(cf);if(hc){const hm=quad(hc,.3,.3,0,-.07,-1.36,9998);hm.rotation.x=-.12;gr.add(hm)}
  const sc=mk(64,64),sx=sc.getContext("2d"),sgr=sx.createLinearGradient(0,0,0,64);sgr.addColorStop(0,shade(cf.d,1.05));sgr.addColorStop(1,shade(cf.d,.5));sx.fillStyle=sgr;sx.fillRect(0,0,64,64);
  gr.add(quad(sc,7,.9,0,-.95,-1.41,9998.5));
  const pm=quad(panel(id,cf),3.3,.975,0,-.44,-1.4,9999);pm.rotation.x=-.08;gr.add(pm);
  gr.userData.jet=id;return gr;
}
function dispose(gr){gr.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.map&&o.material.map.dispose();o.material.dispose()}})}
return{J,panel,canopy,hud,
 sync(views,a,l,on,scene){
  for(const b of views)b.ck&&(b.ck.visible=!1);
  if(!scene||!l||!l.J)return;
  // build (and start loading) the player's cockpit at match start, hidden, so switching to cockpit view never hitches
  if(!a.ck||a.ck.userData.jet!==l.J.id||a.ck.parent!==scene){a.ck&&(a.ck.parent&&a.ck.parent.remove(a.ck),dispose(a.ck));a.ck=build(l.J.id);scene.add(a.ck)}
  if(!on)return;
  a.ck.visible=!0;a.ck.position.copy(a.cam.position);a.ck.quaternion.copy(a.cam.quaternion);a.ck.updateMatrixWorld(!0);
 }};
})();
