// Fixed desktop coordinates; counter-rotate the game relative to the device's initial landscape side.
window.MarubiView=(()=>{
 const W=1600,H=900,coarse=matchMedia("(pointer: coarse)"),portrait=matchMedia("(orientation: portrait)");
 const normalize=a=>((a%360)+360)%360;
 let frame,preferred=null;
 function sensorAngle(){
  const angle=screen.orientation?.angle;
  return typeof angle==="number"&&Number.isFinite(angle)?normalize(angle):
    typeof window.orientation==="number"?normalize(window.orientation):null;
 }
 function fit(){
  const vv=window.visualViewport,css=getComputedStyle(document.documentElement);
  const safe=side=>parseFloat(css.getPropertyValue("--marubi-safe-"+side))||0;
  const ox=(vv?.offsetLeft||0)+safe("left"),oy=(vv?.offsetTop||0)+safe("top");
  const width=Math.max(1,(vv?.width||window.innerWidth)-safe("left")-safe("right"));
  const height=Math.max(1,(vv?.height||window.innerHeight)-safe("top")-safe("bottom"));
  const mobile=coarse.matches,vertical=mobile&&window.innerHeight>window.innerWidth,reported=sensorAngle();
  if(mobile&&preferred===null&&reported!==null)preferred=normalize(reported+(vertical?90:0));
  let angle=mobile&&preferred!==null&&reported!==null?normalize(preferred-reported):(vertical?90:0);
  // Viewport resize and orientation notifications can arrive separately. Never fit
  // a portrait canvas into a landscape viewport while the browser catches up.
  if((angle%180===90)!==vertical)angle=vertical?90:0;
  if(!mobile)angle=0;
  const quarter=angle/90, c=[1,0,-1,0][quarter],d=[0,1,0,-1][quarter],turn=angle%180===90;
  const scale=Math.min((turn?height:width)/W,(turn?width:height)/H);
  const cx=ox+width/2,cy=oy+height/2;
  const left=cx-(c*W-d*H)*scale/2,top=cy-(d*W+c*H)*scale/2;
  const previous=frame;
  // Ignore redundant geometry and subpixel browser chrome movements.
  if(previous&&previous.c===c&&previous.d===d&&Math.abs(previous.scale-scale)<.00001&&Math.abs(previous.left-left)<.25&&Math.abs(previous.top-top)<.25)return;
  frame={c,d,scale,left,top,cx,cy};
  const style=document.documentElement.style;
  for(const [k,v] of Object.entries({"w":W+"px","h":H+"px","left":left+"px","top":top+"px","cx":cx+"px","cy":cy+"px","scale":String(scale),"angle":angle+"deg"}))style.setProperty("--marubi-frame-"+k,v);
  document.documentElement.dataset.marubiFrame="window";
  document.documentElement.dataset.marubiRotated=String(angle!==0);
  window.dispatchEvent(new Event("marubi:framefit"));
 }
 fit();
 let pending=0,settle=0,rotatingUntil=0,lastVertical=window.innerHeight>window.innerWidth,lastAngle=sensorAngle();
 function queueFit(){
  if(!pending)pending=requestAnimationFrame(()=>{pending=0;fit()});
 }
 function refit(event){
  const vertical=window.innerHeight>window.innerWidth,angle=sensorAngle(),now=performance.now();
  const turn=event?.type==="orientationchange"||event?.type==="change"||vertical!==lastVertical||angle!==lastAngle;
  if(turn){lastVertical=vertical;lastAngle=angle;rotatingUntil=now+650;}
  clearTimeout(settle);
  if(!coarse.matches||turn||now<rotatingUntil){
   // Follow browser rotation frame by frame; keep a final fit for late safe-area updates.
   fit();queueFit();settle=setTimeout(()=>{settle=0;queueFit()},100);return;
  }
  // Ordinary address-bar / focus movement remains coalesced, not mistaken for a turn.
  settle=setTimeout(()=>{settle=0;queueFit()},150);
 }
 for(const event of ["resize","orientationchange","pageshow"])window.addEventListener(event,refit);
 screen.orientation?.addEventListener?.("change",refit);
 coarse.addEventListener?.("change",refit);portrait.addEventListener?.("change",refit);
 for(const event of ["resize","scroll"])window.visualViewport?.addEventListener(event,refit);
 const rawX=(x,y)=>frame.left+(frame.c*x-frame.d*y)*frame.scale;
 const rawY=(x,y)=>frame.top+(frame.d*x+frame.c*y)*frame.scale;
 const x=e=>(frame.c*(e.clientX-frame.left)+frame.d*(e.clientY-frame.top))/frame.scale;
 const y=e=>(-frame.d*(e.clientX-frame.left)+frame.c*(e.clientY-frame.top))/frame.scale;
 const rect=el=>{
  const r=el?.getBoundingClientRect();if(!r)return r;
  const corners=[[r.left,r.top],[r.right,r.top],[r.left,r.bottom],[r.right,r.bottom]].map(([clientX,clientY])=>[x({clientX,clientY}),y({clientX,clientY})]);
  const round=n=>Math.round(n*10000)/10000;
  const l=round(Math.min(...corners.map(p=>p[0]))),t=round(Math.min(...corners.map(p=>p[1]))),right=round(Math.max(...corners.map(p=>p[0]))),bottom=round(Math.max(...corners.map(p=>p[1])));
  return {x:l,y:t,left:l,top:t,right,bottom,width:round(right-l),height:round(bottom-t)};
 };
 return {rect,w:()=>W,h:()=>H,scale:()=>frame.scale,x,y,rawX,rawY,at:(x,y)=>document.elementFromPoint(rawX(x,y),rawY(x,y))};
})();
"use strict";
(()=>{
const TAU=2*Math.PI, vec=(a,b)=>a.map((v,i)=>v-b[i]), dot=(a,b)=>a.reduce((q,v,i)=>q+v*b[i],0),
cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
norm=a=>{let t=Math.hypot(...a)||1;return a.map(x=>x/t)};
function look(eye,aim){let z=norm(vec(eye,aim)),x=norm(cross([0,1,0],z)),y=cross(z,x);return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1];}
function projection(ar){let f=1/Math.tan(.59/2),n=.1,d=100;return [f/ar,0,0,0,0,f,0,0,0,0,(d+n)/(n-d),-1,0,0,2*d*n/(n-d),0]}
function mult(a,b){return Array.from({length:16},(_,i)=>{let r=i%4,c=i-r;return a[r]*b[c]+a[4+r]*b[c+1]+a[8+r]*b[c+2]+a[12+r]*b[c+3]})}
function world(x,y,z,sx,sy,sz,ry=0,rz=0){let c=Math.cos(ry),s=Math.sin(ry),k=Math.cos(rz),j=Math.sin(rz);return [c*k*sx,j*sx,-s*k*sx,0,-c*j*sy,k*sy,s*j*sy,0,s*sz,0,c*sz,0,x,y,z,1]}
function turnMatrix(q){
 const {rotateQ}=window.Takoyaki;
 return [...rotateQ([1,0,0],q),0,...rotateQ([0,1,0],q),0,...rotateQ([0,0,1],q),0,0,0,0,1];
}
function spinMat(x,z){const c=Math.cos(x),d=Math.sin(x);return mult([1,0,0,0,0,c,d,0,0,-d,c,0,0,0,0,1],world(0,0,0,1,1,1,0,z));}
function mesh(){const a=[];const triangle=(v,w,t,ns)=>{const n=norm(cross(vec(w,v),vec(t,v)));[v,w,t].forEach((p,i)=>a.push(...p,...(ns?ns[i]:n)))};
 return {a,triangle,quad:(p,q,r,s)=>{triangle(p,q,r);triangle(p,r,s)}}}
function box(){
 const b=mesh();
 for(const [p,q,r,s] of [[[0,1,1],[1,1,1],[1,1,0],[0,1,0]],[[0,0,0],[1,0,0],[1,0,1],[0,0,1]],[[0,0,1],[1,0,1],[1,1,1],[0,1,1]],[[1,0,0],[0,0,0],[0,1,0],[1,1,0]],[[0,0,0],[0,0,1],[0,1,1],[0,1,0]],[[1,0,1],[1,0,0],[1,1,0],[1,1,1]]])b.quad(...[p,q,r,s].map(v=>v.map(x=>x-.5)));
 return b.a;
}
// One static mesh and draw call: inset stone faces with a real bevel over recessed grout.
function tiledFloor(){
 const m=mesh();
 for(let i=-7;i<=7;i++)for(let j=-6;j<=6;j++){
  const ring=(r,y)=>[[-r,-r],[-r,r],[r,r],[r,-r]].map(([x,z])=>[i*2.8+x,y,j*2.8+z]);
  const face=ring(1.345,.045),bevel=ring(1.381,.012);
  m.quad(...face);
  for(let k=0;k<4;k++){const n=(k+1)%4;m.quad(face[k],bevel[k],bevel[n],face[n]);}
 }
 return m.a;
}
function shadowCard(){
 const b=mesh();b.quad([-1,0,-1],[-1,0,1],[1,0,1],[1,0,-1]);return b.a;
}
function softBox(){
 const b=mesh(),shape=[];
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2, center=[Math.cos(a+Math.PI/4)*.605,Math.sin(a+Math.PI/4)*.605];
  for(let n=0;n<=4;n++){const t=a+n*Math.PI/8;shape.push([center[0]+Math.cos(t)*.072,center[1]+Math.sin(t)*.072]);}
 }
 const cuts=[[.92,-.50],[.985,-.39],[1,-.24],[1,.24],[.985,.39],[.92,.50]];
 const pt=(j,s)=>[shape[s][0]*cuts[j][0],cuts[j][1],shape[s][1]*cuts[j][0]];
 for(let i=0;i<shape.length;i++){
  const a=(i+1)%shape.length;
  b.triangle([0,.5,0],pt(5,a),pt(5,i));b.triangle([0,-.5,0],pt(0,i),pt(0,a));
  for(let j=0;j<cuts.length-1;j++)b.quad(pt(j,i),pt(j+1,i),pt(j+1,a),pt(j,a));
 }
 return b.a;
}
function roundTop(){
 const m=mesh(),outline=[];
 // A tabletop mesh with a consistent 63 cm visual corner radius in scene units.
 const rx=.072,rz=.118;
 for(let q=0;q<4;q++)for(let j=0;j<=12;j++){
  const a=(q+j/12)*Math.PI*.5,b=(q+.5)*Math.PI*.5;
  outline.push([Math.sign(Math.cos(b))*(1-rx)+rx*Math.cos(a),Math.sign(Math.sin(b))*(1-rz)+rz*Math.sin(a)]);
 }
 const bands=[[-.50,.974],[-.40,.997],[.35,1],[.50,.990]];
 const point=(i,j)=>[outline[i][0]*bands[j][1],bands[j][0],outline[i][1]*bands[j][1]];
 for(let i=0;i<outline.length;i++){
  const j=(i+1)%outline.length;
  m.triangle([0,.5,0],point(j,3),point(i,3));
  m.triangle([0,-.5,0],point(i,0),point(j,0));
  for(let k=0;k<3;k++)m.quad(point(i,k),point(i,k+1),point(j,k+1),point(j,k));
 }
 return m.a;
}
function fireGlyph(){
 const m=mesh(),xy=[[-.72,-.65],[-.94,-.14],[-.62,.30],[-.49,.11],[-.19,.56],[.10,1],[.47,.51],[.69,.18],[.89,.35],[.98,-.19],[.68,-.68],[.20,-.88],[-.28,-.89]];
 for(let i=0;i<xy.length;i++)m.triangle([0,-.20,0],[...xy[i],0],[...xy[(i+1)%xy.length],0],[[0,0,1],[0,0,1],[0,0,1]]);
 return m.a;
}
function sphere(n=40,m=22){
 const b=mesh(), pt=(i,j)=>{let u=TAU*i/n,t=Math.PI*j/m;return [Math.cos(u)*Math.sin(t),Math.cos(t),Math.sin(u)*Math.sin(t)]};
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){let a=pt(i,j),c=pt(i+1,j),d=pt(i,j+1),e=pt(i+1,j+1);b.triangle(a,c,d,[a,c,d]);b.triangle(c,e,d,[c,e,d]);}return b.a;
}
// Unbroken circular batter surface, slightly curved at the wall, without a sampled cut-out.
function moldSurface(natural=false){
 const m=mesh(),segments=112;
 const radii=[0,.57,.85,.96,1], heights=[0,0,.015,.14,.48];
 const at=(j,k)=>{
  const a=TAU*k/segments,r=radii[j];
  // A tiny, deterministic irregular rim after scraping only; the molded
  // cavity, collision geometry and untouched liquid keep their original form.
  const rim=natural?Math.pow(r,6)*(.019*Math.sin(9*a+.6)+.012*Math.sin(17*a+1.1)+.007*Math.sin(27*a+.4)-.008):0;
  return [r*(1+rim)*Math.cos(a),heights[j],r*(1+rim)*Math.sin(a)];
 };
 const normal=(j,k)=>{const a=TAU*k/segments,d=[0,0,.013,.06,.19][j];return norm([-d*Math.cos(a),1,-d*Math.sin(a)]);};
 for(let j=0;j<radii.length-1;j++)for(let k=0;k<segments;k++){
  const a=at(j,k),b=at(j,k+1),c=at(j+1,k+1),d=at(j+1,k);
  if(j>0)m.triangle(a,b,c,[normal(j,k),normal(j,k+1),normal(j+1,k+1)]);
  m.triangle(a,c,d,[normal(j,k),normal(j+1,k+1),normal(j+1,k)]);
 }
 return m.a;
}
function lathe(profile,k=60,normals=true){
 const m=mesh(),pt=(r,y,i)=>[r*Math.cos(TAU*i/k),y,r*Math.sin(TAU*i/k)];
 for(let q=0;q<profile.length-1;q++){
  const [r0,h0,shape0]=profile[q],[r1,h1,shape1]=profile[q+1];
  for(let i=0;i<k;i++){
   const v=(j)=>TAU*j/k, sq=(a,b,j)=>pt(a/(b?Math.max(Math.abs(Math.cos(v(j))),Math.abs(Math.sin(v(j)))):1),0,j);
   const a=sq(r0,shape0,i),b=sq(r0,shape0,i+1),c=sq(r1,shape1,i+1),d=sq(r1,shape1,i);a[1]=b[1]=h0;c[1]=d[1]=h1;
   const n=j=>norm([(h1-h0)*Math.cos(v(j)),r0-r1,(h1-h0)*Math.sin(v(j))]);
   m.triangle(a,c,b,normals?[n(i),n(i+1),n(i+1)]:null);m.triangle(a,d,c,normals?[n(i),n(i),n(i+1)]:null);
  }
 }return m.a;
}
// Thin independent fibers taper and fan out from the ferrule. Two meshes keep draw cost constant.
function brushFibers(group){
 const m=mesh(),sides=5,rows=3,cols=21,{width,depth}=window.Takoyaki.BRUSH_SPREAD;
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  if((i+j)%2!==group)continue;
  const u=(i-(cols-1)/2)/((cols-1)/2),v=j-1;
  const h=.58+.028*Math.sin(i*4.49+j*2.7)+.009*Math.cos(i*1.43),a=.0056+(i%3)*.0012;
  const pt=(k,t)=>{const q=TAU*k/sides,r=a*(1-.34*t);return [u*(.103+(.141*width-.103)*t*t)+r*Math.cos(q),.385+(h-.385)*t,v*(.038+(.050*depth-.038)*t)+r*Math.sin(q)]};
  for(let k=0;k<sides;k++){m.quad(pt(k,0),pt(k,1),pt(k+1,1),pt(k+1,0));m.triangle(pt(k,1),[u*.141*width,h,v*.050*depth],pt(k+1,1));}
 }
 return m.a;
}
function chips(){
 const m=mesh(),t=[[0,.5,0],[1,.25,.2],[.6,.44,1],[-.35,.05,.63],[-.64,.29,-.28],[.39,.5,-.65]];
 for(let i=1;i<t.length;i++){const j=i+1===t.length?1:i+1,a=t[i],b=t[j];m.triangle(t[0],b,a);m.quad(a,b,[b[0],b[1]-.20,b[2]],[a[0],a[1]-.20,a[2]]);m.triangle([0,-.22,0],[a[0],a[1]-.20,a[2]],[b[0],b[1]-.20,b[2]]);}return m.a;
}
function curve(t){return [-.52+1.02*t,Math.sin(t*4.5)*.21,Math.sin(t*2.6)*.40];}
function tentacle(){
 const m=mesh(),N=20,K=12;
 function at(i,j){const t=i/N,P=curve(t),u=TAU*j/K,T=norm(vec(curve(Math.min(1,t+.014)),curve(Math.max(0,t-.014)))),A=norm(cross(T,[0,1,0])),B=cross(T,A);
  const radius=.23*(1-.89*t)**.57; const n=[0,1,2].map(k=>A[k]*Math.cos(u)+B[k]*Math.sin(u));return [P.map((x,k)=>x+n[k]*radius),n];}
 for(let i=0;i<N;i++)for(let j=0;j<K;j++){const [x,n]=at(i,j),[y,k]=at(i+1,j),[z,l]=at(i+1,j+1),[w,h]=at(i,j+1);m.triangle(x,y,z,[n,k,l]);m.triangle(x,z,w,[n,l,h]);}return m.a;
}
// Continuous smooth tube for a thick sauce ribbon, with rounded tapered ends.
function sauceTube(path,steps=44,sides=10){
 const m=mesh(),rings=[];
 for(let i=0;i<=steps;i++){
  const t=i/steps,p=path(t),T=norm(vec(path(Math.min(1,t+.003)),path(Math.max(0,t-.003))));
  const A=norm(cross(T,Math.abs(T[1])>.92?[0,0,1]:[0,1,0])),B=cross(T,A);
  const r=p[3];
  rings.push(Array.from({length:sides},(_,j)=>{
   const a=TAU*j/sides, n=A.map((v,k)=>v*Math.cos(a)+B[k]*Math.sin(a));
   return [n.map((v,k)=>p[k]+r*v),n];
  }));
 }
 for(let i=0;i<steps;i++)for(let j=0;j<sides;j++){
  const k=(j+1)%sides,[a,na]=rings[i][j],[b,nb]=rings[i][k],[c,nc]=rings[i+1][k],[d,nd]=rings[i+1][j];
  m.triangle(a,b,c,[na,nb,nc]);m.triangle(a,c,d,[na,nc,nd]);
 }
 return m.a;
}
// Sample the same cooked mesh used for drawing, not an imaginary flat topping plane.
const servedSphere=sphere();
function crustVertex([x,y,z],rough,a){
 const wave=Math.sin((x*5.2+z*3.3)*1.64+a)*Math.cos(y*9.1-a)+.55*Math.sin(x*16.3-y*8.9+z*11.8+a*1.7);
 const hollow=Math.max(0,Math.sin(x*10.1+z*7.7+a)*Math.cos(y*9.2-z*8.2+a*.6))**6;
 const sc=1+rough*(wave*.103+Math.sin(z*4.6+a)*.076-hollow*.102);
 return [x*sc+rough*.105*(y+.2)*Math.sin(a),y*sc+rough*.069*(z-.17)*Math.cos(a*1.3),z*sc];
}
function toppingSurface(group,sx,sy,sz,rough,seed){
 const bins=Array.from({length:64},()=>[]),bx=1.18*Math.max(sx,sy,sz);
 const ix=x=>Math.max(0,Math.min(7,Math.floor(4+4*x/bx)));
 const project=(a,b,c)=>{
  const [x,y,z]=crustVertex([a,b,c],rough,seed*26);
  return [group[0]*x*sx+group[4]*y*sy+group[8]*z*sz,
   group[1]*x*sx+group[5]*y*sy+group[9]*z*sz,group[2]*x*sx+group[6]*y*sy+group[10]*z*sz];
 };
 const cache=new Map();
 function vertex(i){
  const k=servedSphere.slice(i,i+3).join(",");
  if(!cache.has(k))cache.set(k,project(...servedSphere.slice(i,i+3)));
  return cache.get(k);
 }
 for(let i=0;i<servedSphere.length;i+=18){
  const a=vertex(i),b=vertex(i+6),c=vertex(i+12),u=vec(b,a),v=vec(c,a);
  const det=u[0]*v[2]-u[2]*v[0];
  if(Math.abs(det)<1e-9)continue;
  const n=norm(cross(u,v)).map(x=>det>0?-x:x);
  const patch={a,u,v,det,n};
  for(let z=ix(Math.min(a[2],b[2],c[2]));z<=ix(Math.max(a[2],b[2],c[2]));z++)
   for(let x=ix(Math.min(a[0],b[0],c[0]));x<=ix(Math.max(a[0],b[0],c[0]));x++)bins[z*8+x].push(patch);
 }
 return (x,z)=>{
  for(let retry=0;retry<6;retry++){
   let best=null;
   for(const {a,u,v,det,n} of bins[ix(z)*8+ix(x)]){
    const X=x-a[0],Z=z-a[2],s=(X*v[2]-Z*v[0])/det,t=(u[0]*Z-u[2]*X)/det;
    if(s<-.00001||t<-.00001||s+t>1.00001)continue;
    const y=a[1]+u[1]*s+v[1]*t;
    if(!best||y>best.y)best={x,y,z,n};
   }
   if(best)return best;
   x*=.8;z*=.8;
  }
  return {x:0,y:sy,z:0,n:[0,1,0]};
 };
}
const cupRing=lathe([[.57,-.11],[.88,-.15],[1,.024],[.92,.16],[.60,.16],[.55,.03],[.57,-.11]],20);
// Sample a soft liquid field in pan space and extract its changing visible boundary.
const {PAN_X,PAN_Z,PAN_CZ,PAN_FRONT,PAN_BACK}=window.Takoyaki;
const liquidNX=192, liquidNZ=98, liquidMinX=-PAN_X, liquidMinZ=PAN_FRONT;
const gridDX=2*PAN_X/(liquidNX-1),gridDZ=2*PAN_Z/(liquidNZ-1),wetThreshold=.13;
 // Pan geometry is static. Cache the grid and cavity ownership once rather than
 // recalculating it for every deposited liquid sample on every frame.
 const liquidGrid=(()=>{
   const K=window.Takoyaki,n=liquidNX*liquidNZ;
   const xs=Float32Array.from({length:liquidNX},(_,i)=>liquidMinX+i*gridDX), zs=Float32Array.from({length:liquidNZ},(_,j)=>liquidMinZ+j*gridDZ);
   const owner=new Uint8Array(n), radial=new Float32Array(n), deck=new Uint8Array(n);
   for(let j=0;j<liquidNZ;j++)for(let i=0;i<liquidNX;i++){
    const x=xs[i],z=zs[j],k=j*liquidNX+i,ix=Math.max(0,Math.min(3,Math.floor(x/2.10+2)))+(z<-.05?0:4);
    const cx=(ix%4-1.5)*2.10,cz=ix<4?-1.10:1.00;
    owner[k]=ix;radial[k]=(x-cx)**2+(z-cz)**2;
    deck[k]=Math.abs(x)<=K.IRON_RIM[0].x+.009&&Math.abs(z-K.PAN_CZ)<=K.IRON_RIM[0].z+.009?1:0;
   }
   return {xs,zs,owner,radial,deck};
 })();
function liquidMeshes(pan,spots,wiped,wipeCoverage=null,folds=[]){
 const K=window.Takoyaki, pools=K.wellPools(pan,spots), solidTops=pan.map(K.wellBatterSurface), joined=pan.map((p,i)=>K.joinedBatterSurface(p,i));
 const poolByKey=new Map(pools.map(p=>[p.j+':'+p.k,p]));
 const mergedAt=new Uint8Array(liquidNX*liquidNZ);
 const {xs,zs,owner,radial,deck}=liquidGrid;
 const erased=wiped?Uint8Array.from({length:liquidNX*liquidNZ},(_,i)=>wiped(xs[i%liquidNX],zs[Math.floor(i/liquidNX)])?1:0):null;
 const coverage=wipeCoverage?Float32Array.from({length:liquidNX*liquidNZ},(_,i)=>wipeCoverage(xs[i%liquidNX],zs[Math.floor(i/liquidNX)])):null;
 // The blade mask itself is the sole authority. Do not expand the
 // cleaned region by closing holes or preparing entire mold outlines.
 const layers=new Map(), strongest=new Float32Array(liquidNX*liquidNZ), runnerUp=new Float32Array(liquidNX*liquidNZ), owners=new Uint8Array(liquidNX*liquidNZ);
 function stamp(kind,x,z,a,b,y,amplitude,angle=0,brown=0,patch=null,cure=0){
  if(a<=0||b<=0||amplitude<=0)return;
  if(!layers.has(kind))layers.set(kind,{id:layers.size+1,m:new Float32Array(liquidNX*liquidNZ),y:new Float32Array(liquidNX*liquidNZ),cure:new Float32Array(liquidNX*liquidNZ),tone:new Float32Array(liquidNX*liquidNZ),toneWeight:new Float32Array(liquidNX*liquidNZ),fresh:new Float32Array(liquidNX*liquidNZ),freshTone:new Float32Array(liquidNX*liquidNZ),freshCure:new Float32Array(liquidNX*liquidNZ),brown:0,total:0});
  const f=layers.get(kind), rad=Math.max(a,b), c=Math.cos(angle),s=Math.sin(angle);
  f.brown+=brown*amplitude;f.total+=amplitude;
  const i0=Math.max(0,Math.floor((x-rad-liquidMinX)/gridDX)), i1=Math.min(liquidNX-1,Math.ceil((x+rad-liquidMinX)/gridDX));
  const j0=Math.max(0,Math.floor((z-rad-liquidMinZ)/gridDZ)), j1=Math.min(liquidNZ-1,Math.ceil((z+rad-liquidMinZ)/gridDZ));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const px=xs[i],pz=zs[j],dx=px-x,dz=pz-z,id=j*liquidNX+i;
    // A blade only wipes the iron deck; a coarse wipe-mask cell must
    // never punch a hole into the liquid in a joined, filled cavity.
    const preservePool=kind==="batter"&&joined[owner[id]]&&radial[id]<K.WELL.radius**2&&(patch?.deck||patch?.joinedPool);
    const deckCut=kind==="batter"&&(patch?.deck||patch?.ribbon)&&!patch?.cx&&!preservePool;
    const cleared=deckCut&&coverage?coverage[id]:(erased?.[id]||0);
    // Only enclosed pinholes are removed categorically. The actual blade edge
    // uses graded coverage, joining the mesh at a smooth contour.
    if(!preservePool&&cleared>=.995)continue;
   // Do not Z-fight the continuous pool with a second layer at its waterline.
   if(kind==="batter"||kind==="oil"){
    const ix=owner[id],cover=solidTops[ix],radial2=radial[id];
     const merges=kind==="batter"&&joined[ix]&&(patch?.deck||patch?.joinedPool);
      if(cover&&radial2<cover.radius**2&&!merges)continue;
      // Empty or partially filled wells remain open. Only joined, full wells
      // can be part of the same top layer, including their rim.
      if(patch?.deck&&((radial2<.938**2&&!merges)||!deck[id]))continue;
   }
   if(patch?.cx!=null){
    const radial=Math.hypot(px-patch.cx,pz-patch.cz);
    if(radial>=.932||K.wellFloor(radial)>y-.001)continue;
    if(kind==="oil"&&patch.cover&&radial<patch.cover.radius*.99)continue;
   }
   const rr=((dx*c+dz*s)/a)**2+((-dx*s+dz*c)/b)**2;
   if(rr>=1)continue;
   let rimFold=1;
    if(kind==="batter"&&(patch?.deck||patch?.ribbon)&&!preservePool){const fold=folds[owner[id]]||0,dist2=radial[id];if(fold>0&&dist2<1.14**2){const u=Math.max(0,Math.min(1,(dist2-.938**2)/(1.14**2-.938**2)));rimFold=1-.46*fold*(1-u*u*(3-2*u));}}
    const weight=amplitude*(1-rr)**2*(preservePool?1:1-cleared)*rimFold;
    // Softly unite adjacent wet batter packets as one puddle, avoiding gaps
    // between barely overlapping droplets. Keep the underlying liquid volume.
    const previous=f.m[id];
    const blend=kind==="batter"&&cleared<.02?(patch?.blendSheet?.86:patch?.mergeDrops?.72:.52):0;
    // Smooth union of wet neighboring sheets. Overlap increases coverage
    // continuously as real overflow arrives, without creating any new volume.
    const merged=blend>0&&previous>0?Math.min(1.10,Math.max(previous,weight)+blend*Math.min(previous,weight)):Math.max(previous,weight);
   if(weight>strongest[id]){runnerUp[id]=strongest[id];strongest[id]=weight;owners[id]=f.id;mergedAt[id]=patch?.pool||patch?.ribbon||kind==="batter"&&cure<.45?1:0;}
   else if((patch?.pool||patch?.ribbon||kind==="batter"&&cure<.45)&&owners[id]===f.id&&weight>wetThreshold)mergedAt[id]=1;
   else if(weight>runnerUp[id])runnerUp[id]=weight;
   if(kind==="batter"&&weight>0){
      f.tone[id]+=brown*weight;f.toneWeight[id]+=weight;
      // A fresh packet on the deck is a new visible layer, not the old well color.
      if(patch?.freshDeck&&cure<.45&&weight>f.fresh[id]){f.fresh[id]=weight;f.freshTone[id]=brown;f.freshCure[id]=cure;}
     }
    if(merged>previous){
     const priorY=previous>1e-8?f.y[id]/previous:y;
     const level=weight>=previous?y:priorY;
     f.m[id]=merged;f.y[id]=merged*level;if(weight>=previous)f.cure[id]=cure;
    }
    if(blend>0&&merged>strongest[id]){owners[id]=f.id;strongest[id]=merged;mergedAt[id]=1;}
  }
 }
 for(const p of pools){
  if(p.radius<.038||(p.k==="batter"&&solidTops[p.j]))continue;
  const [cx,cz]=coord(p.j), fade=p.k==="batter"?Math.min(1,Math.max(0,(.30-(pan[p.j].gel||0))/.105)):1;
  const support=p.radius/Math.sqrt(1-Math.sqrt(wetThreshold/.93));
  stamp(p.k,cx,cz,support,support,p.y,.93*fade,0,pan[p.j]?.filmBrown||0,
    {cx,cz,pool:true,cover:poolByKey.get(p.j+':batter')},p.k==="batter"?(pan[p.j].gel||0):0);
 }
 for(const v of spots){
  if(v.k!=="oil"&&v.k!=="batter"&&window.Takoyaki.materials[v.k]?.phase!=="liquid")continue;
  const thin=v.k==="oil", wet=v.v||0, cure=v.gel||0, visc=window.Takoyaki.materials[v.k]?.viscosity??.75;
  const speed=Math.hypot(v.vx||0,v.vz||0), angle=Math.atan2(v.vz||0,v.vx||0);
  const radius=Math.max(.085,v.size*(.61+wet*(thin?1.60:1.11-visc*.43)));
  const filmSpread=v.k==="batter"&&!v.well?1+.42*wet*(1-cure):1;
   const a=radius*filmSpread*(1+Math.min(.48,speed*.32)), b=radius*filmSpread*(.79+wet*.13);
  const y=v.y>=.177?Math.max(.183+K.rimSurface(v.x,v.z).h,v.y)+(thin?.003:v.k==="batter"? .014+.006*cure:.026):v.y;
  const remain=1-(v.settle||0);
  if(v.well){
   if(remain<.14||(v.k==="batter"&&solidTops[v.j]))continue;
   const [cx,cz]=coord(v.j), p=poolByKey.get(v.j+':'+v.k);
   const localY=Math.min(.175,Math.max(v.y,p?.y??-.5)+.012);
   stamp(v.k,v.x,v.z,a,b,localY,(.46+Math.sqrt(v.mass)*1.55)*remain,angle,pan[v.j]?.filmBrown||0,{cx,cz,cover:poolByKey.get(v.j+':batter')},cure);
  }else stamp(v.k,v.x,v.z,a,b,y,Math.min(1.13,.36+Math.sqrt(v.mass)*2.1)*(1-.06*cure),angle,v.k==="batter"?(v.brown||0):0,v.k==="batter"?{deck:true,mergeDrops:true,freshDeck:true}:null,cure);
 }
 for(let i=0;i<8;i++){
  const p=pan[i], [x,z]=coord(i);
  // Keep excess batter outside this well. Only its near edge folds toward the ball.
   const sheet=K.spillSheet(p,i)||(p.batter&&!p.served&&(p.lifted||p.half||p.turns)?K.spillSheet({...p,half:false,turns:0},i):null);
    if(joined[i]){
     const support=(K.WELL.radius+.035)/Math.sqrt(1-Math.sqrt(wetThreshold/.89));
     stamp("batter",x,z,support,support,K.WELL.lip+.022,.89,0,p.filmBrown||0,{ribbon:true,deck:true,joinedPool:true},p.gel||0);
    }
    if(sheet)stamp("batter",sheet.x,sheet.z,sheet.a,sheet.b,sheet.y,sheet.amplitude,sheet.angle,p.filmBrown||0,{ribbon:true,deck:true,blendSheet:true},p.gel||0);
   // Early directional trickles remain; after the liquid sheet has formed,
   // avoid drawing many isolated overlapping lobes on its boundary.
   const fade=sheet?Math.max(0,Math.min(1,(.65-p.overflow)/.50)):1;
    if(fade>.015)for(const f of K.spillRibbon(p,i)){
     stamp("batter",f.x,f.z,f.a,f.b,f.y,(.59+.35*f.body)*fade,f.angle,p.filmBrown||0,{ribbon:true,deck:true},p.gel||0);
    }
  if(p.bridges)for(let j=0;j<8;j++){
   const vol=p.bridges[j]||0;if(vol<.012||pan[j].served)continue;
   const [u,v]=coord(j), angle=Math.atan2(v-z,u-x), size=.092+.18*Math.min(1,Math.sqrt(vol));
   for(const t of [.418,.455,.492,.529,.566,.603])stamp("batter",x+(u-x)*t,z+(v-z)*t,size*1.25,size,.201,.65,angle,p.filmBrown||0,{ribbon:true},p.gel||0);
  }
 }
 const meshes=[];
 for(const [kind,{id,m,y,cure,tone,toneWeight,fresh,freshTone,freshCure,brown,total}] of layers){
  // A thin valley between competing packets shows their individual outlines.
  for(let i=0;i<m.length;i++){
   if(owners[i]!==id){m[i]=0;y[i]=0;continue;}
   if(kind!=="batter"&&!mergedAt[i]&&runnerUp[i]>wetThreshold){
    const q=Math.min(1,Math.max(0,(runnerUp[i]/strongest[i]-.82)/.18));
    const valley=1-.70*q*q*(3-2*q);
    m[i]*=valley;y[i]*=valley;
   }
  }
  const points=m.map((v,i)=>v>1e-5?y[i]/v:.181),data=[],verticesAt=new Array(m.length);
   function localTone(i){return toneWeight[i]>0?tone[i]/toneWeight[i]:0;}
   function freshBlend(i){const t=Math.max(0,Math.min(1,(fresh[i]-.07)/.32));return t*t*(3-2*t);}

  function point(i){
   if(verticesAt[i])return verticesAt[i];
   const x=i%liquidNX,z=Math.floor(i/liquidNX);
   const mAt=(j)=>m[j]??m[i];
    const left=mAt(x>0?i-1:i),right=mAt(x+1<liquidNX?i+1:i),up=mAt(z>0?i-liquidNX:i),down=mAt(z+1<liquidNZ?i+liquidNX:i);
    // Meniscus at the actual wet/dry boundary only; never create shiny ridges
    // where different patches of the same liquid meet on a flat iron deck.
    const interior=Math.min(m[i],left,right,up,down);
    const edge=kind==="batter"?Math.max(0,Math.min(1,(.23-interior)/.13)):1;
    const meniscus=kind==="batter"?.025:.019;
    const nx=(right-left)*(-meniscus/gridDX)*edge;
    const nz=(down-up)*(-meniscus/gridDZ)*edge;
   return verticesAt[i]=[liquidMinX+x*gridDX,points[i],liquidMinZ+z*gridDZ,m[i],...norm([nx,1,nz]),cure[i]*(1-freshBlend(i))+freshCure[i]*freshBlend(i),localTone(i)*(1-freshBlend(i))+freshTone[i]*freshBlend(i)];
  }
  function connect(a,b){
   const t=(wetThreshold-a[3])/(b[3]-a[3]), high=a[3]>b[3]?a:b;
   const yy=(a[3]<=1e-5||b[3]<=1e-5)?high[1]:a[1]+(b[1]-a[1])*t;
   return [a[0]+(b[0]-a[0])*t,yy-.003,a[2]+(b[2]-a[2])*t,wetThreshold,...norm([4,5,6].map(i=>a[i]+(b[i]-a[i])*t)),high[7],high[8]];
  }
  function cut(a,b,c){
   if(Math.max(m[a],m[b],m[c])<wetThreshold)return;
   const va=point(a),vb=point(b),vc=point(c);
   if(m[a]>=wetThreshold&&m[b]>=wetThreshold&&m[c]>=wetThreshold){
    for(const p of [va,vb,vc])data.push(p[0],p[1],p[2],p[4],p[5],p[6],p[7],p[8]);
    return;
   }
   const vertices=[va,vb,vc],poly=[];
   for(let i=0;i<3;i++){
    const a=vertices[i], b=vertices[(i+1)%3], wet=a[3]>=wetThreshold;
    if(wet)poly.push(a);
    if(wet!==(b[3]>=wetThreshold))poly.push(connect(a,b));
   }
   if(poly.length<3)return;
   for(let k=1;k+1<poly.length;k++)for(const p of [poly[0],poly[k],poly[k+1]])data.push(p[0],p[1],p[2],p[4],p[5],p[6],p[7],p[8]);
  }
  for(let j=0;j<liquidNZ-1;j++)for(let i=0;i<liquidNX-1;i++){const a=j*liquidNX+i,b=a+liquidNX;cut(a,b,a+1);cut(a+1,b,b+1);}
  if(data.length)meshes.push({kind,data,brown:brown/Math.max(1,total)});
 }
 return meshes;
}
const rippleMesh=lathe([[.84,0],[.90,.018],[1,.0],[.95,-.014],[.84,0]],28);
const octShape=lathe([[0,-.46],[.53,-.52],[.93,-.28],[.96,.3],[.72,.53],[.22,.64],[0,.62]],10);
const bowl=lathe([[0,-.28],[.52,-.28],[.81,-.16],[1,.25],[.96,.32],[.86,.32],[.70,.01],[.44,-.07],[0,-.07]],42);
// Open plastic tub: tapered body, rounded-square corners, rim and visible interior.
const tub=lathe([[0,-.50],[.77,-.50,1],[.83,-.42,1],[.94,.27,1],[1,.32,1],[1,.44,1],[.98,.50,1],[.88,.50,1],[.87,.39,1],[.72,-.36,1],[0,-.36]],64,false);
const oilBand=lathe([[.964,-.13],[.974,-.11],[.974,.18],[.964,.20]],32);
function ironPlate(){
 const g=mesh(), N=72, {radius,depth:cavityDepth,lip:edge}=window.Takoyaki.WELL, bottom=-.66;
 const depth=Array.from({length:23},(_,j)=>{
  const theta=(1-j/22)*Math.PI*.5;
  return [radius*Math.sin(theta),-cavityDepth*Math.cos(theta),theta];
 });
 const rings=(cx,cz,j,a)=>{
  const [r,h,t]=depth[j], inwards=Math.sin(t)/radius,up=Math.cos(t)/cavityDepth;
  return [[cx+r*Math.cos(a),edge+h,cz+r*Math.sin(a)],norm([-inwards*Math.cos(a),up,-inwards*Math.sin(a)])];
 };
 for(let i=0;i<8;i++){
  const inner=window.Takoyaki.IRON_RIM[0];
  const [x,z]=coord(i), l=i%4===0?-inner.x:x-1.05, r=i%4===3?inner.x:x+1.05;
  const front=i<4?PAN_CZ-inner.z:PAN_CZ, back=i<4?PAN_CZ:PAN_CZ+inner.z;
  const outer=a=>{
   const c=Math.cos(a),d=Math.sin(a), t=Math.min(c>1e-9?(r-x)/c:c<-1e-9?(l-x)/c:Infinity,d>1e-9?(back-z)/d:d<-1e-9?(front-z)/d:Infinity);
   return [x+t*c,edge,z+t*d];
  };
  // Include the four tile corners exactly so unequal edge lengths never leave cracks.
  const aa=[...Array.from({length:N},(_,i)=>i*TAU/N),...[[l,front],[r,front],[l,back],[r,back]].map(([a,b])=>(Math.atan2(b-z,a-x)+TAU)%TAU)]
   .sort((a,b)=>a-b).filter((v,i,arr)=>i===0||v-arr[i-1]>1e-7);
  for(let j=0;j<aa.length;j++){
   const a=aa[j], b=aa[(j+1)%aa.length], A=outer(a), B=outer(b), up=[0,1,0];
   const L=rings(x,z,0,a)[0], R=rings(x,z,0,b)[0];
   g.triangle(A,L,B,[up,up,up]);g.triangle(B,L,R,[up,up,up]);
   for(let k=0;k<depth.length-1;k++){
    const [p,n]=rings(x,z,k,a),[u,m]=rings(x,z,k,b),[v,h]=rings(x,z,k+1,a),[w,t]=rings(x,z,k+1,b);
    g.triangle(p,v,u,[n,h,m]);if(depth[k+1][0]>0)g.triangle(u,v,w,[m,h,t]);
   }
  }
 }
 const rims=[...window.Takoyaki.IRON_RIM.map(q=>({x:q.x,z:q.z,y:edge+q.h})),{x:PAN_X,z:PAN_Z,y:edge},{x:PAN_X,z:PAN_Z,y:bottom}];
 const boundary=({x,z,y})=>[[-x,y,PAN_CZ-z],[x,y,PAN_CZ-z],[x,y,PAN_CZ+z],[-x,y,PAN_CZ+z]];
 // A single continuous perimeter connects the deck to the raised border, with the wells unchanged.
 for(let n=0;n<rims.length-1;n++){
  const a=boundary(rims[n]),b=boundary(rims[n+1]);
  for(let j=0;j<4;j++)g.quad(a[j],a[(j+1)%4],b[(j+1)%4],b[j]);
 }
 return g.a;
}
const flask=lathe([[0,-.52],[.77,-.52],[.93,-.45],[.96,-.32],[.96,.20],[.87,.32],[.49,.49],[.34,.54],[.34,.63],[0,.63]],32);
const squeeze=lathe([[0,-.56],[.83,-.56],[.95,-.49],[1,-.25],[1,.24],[.91,.44],[.64,.53],[.35,.57],[.0,.57]],32);
const cheeseTube=lathe([[0,-.56],[.87,-.56],[.93,-.43],[1,-.19],[.98,.21],[.75,.43],[.33,.57],[0,.57]],28);
const foldedFlake=(()=>{
 const m=mesh();
 const v=(i,k)=>{const t=i/8,x=(t-.5)*1.55;return [x,.37*Math.cos(t*TAU)+.17*t,k*(.38+.13*Math.sin(t*Math.PI))+.22*Math.sin(t*5)]};
 for(let i=0;i<8;i++){const a=v(i,-1),b=v(i,1),c=v(i+1,1),d=v(i+1,-1);m.quad(a,b,c,d);m.quad(d,c,b,a);}
 return m.a;
})();
const spiceJar=lathe([[0,-.50],[.88,-.50],[1,-.43],[1,.42],[.93,.49],[0,.49]],28);
const halfShell=lathe([[0,-.14],[.81,-.14],[.98,-.04],[.98,.05],[.90,.28],[.72,.50],[.49,.68],[.24,.77],[0,.80]],40);
const ring=lathe([[.77,-.12],[1,-.12],[1,.12],[.80,.12],[.77,-.12]],16);
// The split is exactly on the original taper shoulder: neither half changes scale or placement.
const steelPick=lathe([[0,-.5],[1,-.37],[1,.43],[.85,.5],[0,.5]],20);
const steelTip=lathe([[0,-.5],[1,-.37]],20);
const steelShaft=lathe([[1,-.37],[1,.43],[.85,.5],[0,.5]],20);
const peg=lathe([[0,-.5],[1,-.5],[1,.5],[0,.5]],24);
const board=lathe([[0,-.5],[.95,-.5,1],[1,-.28,1],[1,.35,1],[.93,.5,1],[0,.5]],32,false);
const V='attribute vec3 p; attribute vec3 n; attribute float liquidSet; attribute float liquidBrown; varying float setHere,brownHere; uniform mat4 vp,m; uniform vec2 roughForm,carryShift; uniform float shellOpen,shellCrease; varying vec3 N,W,L; void main(){  vec3 q=p; vec3 nn=n; setHere=liquidSet; brownHere=liquidBrown; if(shellOpen>0.){if(p.y>=0.){q.y*=mix(1.,.98,shellOpen);}else{float inside=-p.y;float thickness=.34+.10*inside;q.y=mix(p.y,-thickness*inside,shellOpen);float slope=mix(1.,.34+.20*inside,shellOpen);nn=normalize(vec3(n.x,n.y/max(.30,slope),n.z));}}if(shellCrease>0.)q*=1.-.026*shellCrease*exp(-pow(p.y/.105,2.)); if(roughForm.x>0.){   float a=roughForm.y;   float wave=sin((p.x*5.2+p.z*3.3)*1.64+a)*cos(p.y*9.1-a)+.55*sin(p.x*16.3-p.y*8.9+p.z*11.8+a*1.7);   float hollows=pow(max(0.,sin(p.x*10.1+p.z*7.7+a)*cos(p.y*9.2-p.z*8.2+a*.6)),6.);q*=1.+roughForm.x*(wave*.103+sin(p.z*4.6+a)*.076-hollows*.102);   q.x+=roughForm.x*.105*(p.y+.2)*sin(a);   q.y+=roughForm.x*.069*(p.z-.17)*cos(a*1.3);  }  vec4 w=m*vec4(q,1.0); W=w.xyz; L=p; N=normalize(mat3(normalize(m[0].xyz),normalize(m[1].xyz),normalize(m[2].xyz)) * (nn/vec3(length(m[0].xyz),length(m[1].xyz),length(m[2].xyz))));gl_Position=vp*w;gl_Position.xy+=carryShift*gl_Position.w;}';
const F=`precision mediump float; uniform vec3 base,eye,second; uniform sampler2D contacts,oilTint; uniform vec4 freshFilm,coatFlow; varying float setHere,brownHere; uniform float gloss,kind,duo,thermal,contactRow,skin,panFood,lux; varying vec3 N,W,L; float rand(vec3 x){return fract(sin(dot(x,vec3(17.43,42.78,63.12)))*14342.17);}
 float stoneNoise(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(rand(vec3(i,4.)),rand(vec3(i+vec2(1.,0.),4.)),f.x),mix(rand(vec3(i+vec2(0.,1.),4.)),rand(vec3(i+1.,4.)),f.x),f.y);
 }
 // The UV plane is world-horizontal for the floor and panel-relative for the screen.
 float decorHash(vec2 x){
  // Keep values small enough for mobile mediump arithmetic to preserve detail.
  vec3 p=fract(vec3(x.x,x.y,x.x)*(vec3(.1083,.1137,.1379)));
  p+=dot(p,p.yzx+7.17);return fract((p.x+p.y)*p.z);
 }
 float decorNoise(vec2 q){
  vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
  return mix(mix(decorHash(i),decorHash(i+vec2(1.,0.)),f.x),mix(decorHash(i+vec2(0.,1.)),decorHash(i+vec2(1.)),f.x),f.y);
 }
 float decorPattern(vec2 q,float m){
  if(m<.5){
   vec2 tile=q*.52;float grout=smoothstep(.459,.493,max(abs(fract(tile.x)-.5),abs(fract(tile.y)-.5)));
   return .27+.25*decorHash(floor(tile)+13.)+.26*decorNoise(q*.8)-.33*grout;
  }
  if(m<1.5){
   float n=decorNoise(q*.57), n2=decorNoise(q*2.03);
   return .25+.42*n+.29*pow(.5+.5*sin(q.x*2.1+q.y*2.8+5.3*n+1.8*n2),10.);
  }
  if(m<2.5)return .20+.48*decorNoise(q*.93)+.27*decorNoise(q*13.);
  if(m<3.5){
   float warp=decorNoise(q*vec2(.46,3.2)), seam=smoothstep(.473,.497,abs(fract(q.y*.65)-.5));
   return .22+.24*warp+.31*sin(q.y*43.+2.7*warp+q.x*.57)*.5+.19*decorNoise(q*vec2(.9,17.))-.22*seam;
  }
  if(m<4.5){
   vec2 f=fract(q*7.)-.5;float fleck=decorHash(floor(q*7.)+6.);
   return .18+.13*decorNoise(q*2.)+.69*step(.7,fleck)*(1.-smoothstep(.25,.43,length(f*vec2(1.,.9))));
  }
  if(m<5.5)return .29+.20*decorNoise(q*.69)+.15*sin(q.y*62.+q.x*.07)+.25*sin((q.x+q.y)*.79);
  if(m<6.5)return .30+.27*decorNoise(q*.56)+.12*decorNoise(q*11.)-.17*smoothstep(.486,.497,abs(fract(q.x*.34)-.5));
  if(m<7.5){
   vec2 tile=q*2.6, i=floor(tile);float joint=smoothstep(.425,.490,max(abs(fract(tile.x)-.5),abs(fract(tile.y)-.5)));
   return .22+.68*decorHash(i+2.)-.26*joint;
  }
  if(m<8.5){
   float n=decorNoise(q*vec2(1.7,3.6));return .24+.34*n+.16*sin(dot(q,vec2(4.1,17.))+n*9.);
  }
  vec2 reed=fract(q*vec2(22.,13.));return .26+.21*step(.50,reed.x)+.15*step(.53,reed.y)+.19*decorNoise(q*1.2);
 }
 void main(){
 if(kind==25.0||kind==26.0){
  bool floorView=kind==25.;
  vec2 uv=floorView?W.xz:L.xy*vec2(2.05,2.92);
  vec3 n=normalize(N), v=normalize(eye-W), li=normalize(vec3(-.42,.9,.34));
  float d=.62+.38*max(0.,dot(n,li)), k=clamp(decorPattern(uv,skin),.035,.98);
  float ground=floorView?1.-.34*exp(-dot(W.xz/vec2(5.8,3.1),W.xz/vec2(5.8,3.1))*1.24):1.;
  float glaze=pow(max(0.,dot(n,normalize(v+li))),mix(14.,42.,gloss));
  gl_FragColor=vec4(mix(base,second,k)*d*ground+mix(vec3(1.,.86,.69),mix(second,vec3(1.),.66),lux)*glaze*gloss*(.37+.27*lux),1.);return;
 }
 if(kind==20.0){
  vec2 q=W.xz, tile=floor(q/2.8+.5);
  float warp=stoneNoise(q*.59+vec2(3.1,8.4)), cloud=stoneNoise(q*1.52+vec2(6.7,1.2));
  float line=q.x*.81+q.y*.93+(warp-.5)*2.8+(cloud-.5)*.38;
  float vein=abs(sin(line*2.5)), ribbon=1.-smoothstep(.032,.185,vein);
  vec3 normFloor=normalize(N);
  float relief=.52+.48*max(0.,dot(normFloor,normalize(vec3(-.59,.83,.33))));
  vec3 marble=mix(base,second,clamp(.2+.45*warp+.20*cloud+(rand(vec3(tile,1.9))-.5)*.32,0.,1.));
  marble=mix(marble,vec3(.13,.145,.17),ribbon*.43);
  float nearEdge=max(abs(fract(q.x/2.8+.5)-.5),abs(fract(q.y/2.8+.5)-.5));
  float contact=exp(-dot(q/vec2(5.8,3.1),q/vec2(5.8,3.1))*1.24);
  float sheen=pow(max(0.,dot(normFloor,normalize(normalize(eye-W)+normalize(vec3(-.42,.9,.24))))),28.);
  gl_FragColor=vec4(marble*relief*(1.-contact*.44)*(1.-.19*smoothstep(.47,.496,nearEdge))+vec3(.16,.135,.10)*sheen,1.);return;
 }
 if(kind==27.0||kind==28.0||kind==29.0||kind==30.0){
  vec3 n=normalize(N),v=normalize(eye-W),light=normalize(vec3(-.47,.91,-.48));
  bool tub=kind==30.;
  vec2 uv=tub?L.xz*4.4:W.xz;
  float diffuse=.59+.41*max(0.,dot(n,light));
  float edge=pow(1.-max(0.,dot(n,v)),3.6);
  float shine=pow(max(0.,dot(n,normalize(v+light))),mix(10.,48.,gloss));
  float trim=0., tone=.0;
  if(tub){
   tone=.13+.46*decorPattern(uv,skin);
   trim=smoothstep(.20,.51,L.y)*.82;
  }else if(kind==27.){tone=.035; }
  else if(kind==28.){tone=smoothstep(-9.2,9.2,W.x+.51*W.z)*.88; }
  else {
   float cloud=decorNoise(uv*.49)*.70+decorNoise(uv*1.46)*.30;
   float v1=abs(sin((uv.x*.87+uv.y*.72)*1.76+cloud*7.9));
   float vein=1.-smoothstep(.015,.165,v1);
   float texture=decorPattern(uv*.66,skin);
   tone=clamp(.08+.36*cloud+.48*vein+.17*texture,0.,.95);
   if(lux>.5){
    float inlay=abs(sin((uv.x*.41-uv.y*.73)*2.42+cloud*9.2));
    float metal=(1.-smoothstep(.013,.042,inlay))*vein;
    trim=.68*metal;
   }
  }
  vec3 rimTint=mix(second,vec3(1.,.87,.70),lux*.45);
  vec3 c=mix(mix(base,second,tone),rimTint,trim)*diffuse;
  c+=mix(vec3(.74,.87,.92),rimTint,lux*.55)*gloss*(.28*shine+.091*edge+.24*lux*shine);
  gl_FragColor=vec4(c,1.);return;
 }
 if(kind==9.0){
  vec2 edge=abs(W.xz-vec2(0.,.05))-vec2(8.52,4.92);
  if(length(max(edge,vec2(0.)))>.63)discard;
  float alpha=(1.0-smoothstep(.035,1.0,dot(L.xz,L.xz)))*gloss;
  gl_FragColor=vec4(base,alpha);return;
 }
 // The iron deck hides food below its lip; only the eight real cavities remain open.
 if(panFood>1.5 && (abs(W.x)>${PAN_X.toFixed(3)} || abs(W.z-${"("+PAN_CZ.toFixed(3)+")"})>${PAN_Z.toFixed(3)}))discard;
 if(panFood>.5 && W.y<.178){
  float x=clamp(floor(W.x/2.10+2.0),0.,3.)*2.10-3.15;
  float z=W.z<-.05?-1.10:1.00;
  float y=(W.y-${window.Takoyaki.WELL.lip})/${window.Takoyaki.WELL.depth};
  float r=${window.Takoyaki.WELL.radius}*sqrt(max(0.,1.-y*y));
  if(y< -1.||length(W.xz-vec2(x,z))>max(0.,r-.005))discard;
 }
 vec3 N1=normalize(N);float forkLight=(skin<-.5&&(kind==1.0||kind==4.0))?-1.0:1.0;vec3 key=normalize(vec3(-0.55,0.9,-0.54));vec3 rim=normalize(vec3(0.53,0.2,0.83));vec3 view=normalize(eye-W);float tex=stoneNoise(L.xz*22.0+L.y*vec2(6.3,9.8));float shade=0.39+0.52*max(dot(N1,key),0.0)+0.17*max(dot(N1,rim),0.0);float sp=pow(max(dot(N1,normalize(key+view)),0.0),mix(21.0,68.0,gloss));vec3 material=mix(base,second,smoothstep(-.28,.45,L.y)*duo);
 if(kind==13.0){float browning=clamp(brownHere,0.,1.);material=vec3(.98-.18*browning,.86-.38*browning,.58-.40*browning);}
 float toastedCrust=0.;
 if(thermal>.001){
  vec3 dir=normalize(L);
  float u=atan(dir.z,dir.x)/6.2831853+.5;
  float v=acos(clamp(dir.y,-1.,1.))/3.14159265;
  float crust=texture2D(contacts,vec2(u,(contactRow*22.+clamp(v*22.,.5,21.5))/374.)).r;
  crust=clamp(crust+(tex-.49)*crust*.09,0.,1.);
  toastedCrust=crust;
  vec3 cream=vec3(1.,.91,.63), gold=vec3(1.,.64,.25), toast=vec3(.57,.29,.093), dark=vec3(.058,.038,.025);
  material=mix(cream,gold,smoothstep(.045,.39,crust));material=mix(material,toast,smoothstep(.69,.96,crust));material=mix(material,dark,smoothstep(.92,1.0,crust));
  if(kind==14.0)material=mix(base,material,smoothstep(.08,.86,crust)*max(thermal,smoothstep(.78,.96,crust)));
 }
 vec3 c=material*(shade+(tex-.5)*0.075);if(kind==1.0){c*=0.86+.14*sin(W.x*forkLight*4.0+sin(W.z*2.4)+sin(W.x*forkLight*41.0)*.28);c+=vec3(.025,.010,0.0)*(tex-.5);} if(kind==2.0){float p=rand(floor(L*25.0));c*=.88+.23*p; c-=max(p-.83,0.0)*vec3(.65,.49,.28); c+=material*max(L.y,0.0)*.09;}if(kind==6.0){
  vec3 cell=floor(L*30.0);
  vec3 f=fract(L*30.0);
  float r=rand(cell);
  vec3 shift=vec3(rand(cell+1.),rand(cell+2.),rand(cell+3.))*.34+.33;
  float radi=mix(.12,.34,rand(cell+7.));
  vec3 off=(f-shift)*vec3(1.0,1.16,.84);
  float d=length(off);
  float well=(1.-smoothstep(radi*.28,radi,d))*step(.34,r);
  float lip=(smoothstep(radi*.65,radi,d)-smoothstep(radi,radi*1.31,d))*step(.34,r);
  float coarse=stoneNoise(L.xz*10.+L.y*vec2(8.,5.))-.5;
  c*=1.+smoothstep(.20,.96,skin)*((tex-.5)*.21+coarse*.13+lip*.15-well*.34);
  c+=vec3(.035,.019,.004)*lip*smoothstep(.22,.86,skin);
 }if(kind==4.0){vec2 fin=vec2(W.x*forkLight*116.0+W.z*2.7,W.x*forkLight*251.0);
 #ifdef MARUBI_DERIV
 vec2 filt=1.0-smoothstep(vec2(.62),vec2(2.65),fwidth(fin));
 #else
 vec2 filt=vec2(.75,.28);
 #endif
 float grain=dot(sin(fin)*filt,vec2(.013,.007)); c+=grain+vec3(.10,.20,.25)*pow(1.0-max(dot(N1,view),0.0),2.7);c+=vec3(.07,.13,.20)*max(dot(N1,rim),0.0)*.31;}if(kind==5.0){float f=pow(1.0-max(dot(N1,view),0.0),3.0);c=mix(vec3(.31,.25,.14)*shade,c,.62+f*.38);c+=vec3(.62,.43,.16)*sp*.55+vec3(.32,.24,.08)*f*.22;}if(kind==3.0){vec2 q=(W.xz)/vec2(5.7,2.7);float sh=exp(-dot(q,q)*1.45);c*=1.0-.44*sh;}
 if(kind==11.0||kind==12.0||kind==13.0||kind==14.0){
  float edge=pow(1.0-max(dot(N1,view),0.0),3.);
  float gel=kind==13.0?clamp(setHere,0.,1.):skin;
  float wet=1.-smoothstep(.05,.73,gel);
  c=material*(.64+.35*shade);
  c+=vec3(1.,.91,.76)*sp*(.026+.55*wet)+vec3(.24,.23,.19)*edge*(.024+.33*wet);
  if(kind==13.0||kind==14.0){
   float skinUp=smoothstep(.16,.91,gel);
   // Blend the same fine batter grain along the surface, including curved sides.
   vec3 weights=abs(N1);weights*=weights;weights/=max(.001,weights.x+weights.y+weights.z);
   float cloud=dot(weights,vec3(stoneNoise(W.zy*8.2),stoneNoise(W.xz*8.2),stoneNoise(W.xy*8.2)));
   float grit=dot(weights,vec3(stoneNoise(W.zy*68.),stoneNoise(W.xz*68.),stoneNoise(W.xy*68.)));
   float pores=pow(max(0.,grit-.47)*1.82,3.);
   c*=mix(.975+.05*cloud, .92+.17*cloud-.18*pores,skinUp);
   if(kind==14.0){
    // Thin cooking-oil sheen on a golden bubbly crust; carbonized contact patches stay matte.
    float black=smoothstep(.78,.98,toastedCrust);
    float coat=skinUp*(1.-black), speck=smoothstep(.49,.84,grit);
    vec3 halfV=normalize(key+view);
    float broad=pow(max(0.,dot(halfV,N1)),16.), glossy=pow(max(0.,dot(halfV,N1)),72.);
    c+=vec3(.99,.74,.36)*coat*(.105*broad+.18*glossy*(.80+.20*speck)+.13*edge);
    c*=1.-black*.16;
    if(freshFilm.w>.001){
     float strength=clamp(freshFilm.w,0.,1.);
     vec3 local=normalize(L),up=normalize(coatFlow.xyz);
     float run=clamp(coatFlow.w,0.,1.),noise=(decorNoise(L.xz*7.+L.y*vec2(3.,5.))-.5);
     float patch=dot(local,freshFilm.xyz)+noise*.10;
     float boundary=mix(.975,.74,sqrt(strength));
     float contact=smoothstep(boundary-.085,boundary+.075,patch);
     // Follow gravity on the curved surface from the actual material-local contact.
     // A narrow attached rivulet expands downward without floating or rebuilding meshes.
     float start=dot(freshFilm.xyz,up),h=dot(local,up);
     vec3 tangent=freshFilm.xyz-up*start,side=local-up*h;
     float tlen=length(tangent),slen=length(side);
     vec3 axis=normalize(cross(up,abs(up.x)<.8?vec3(1.,0.,0.):vec3(0.,0.,1.)));
     float sideDot=dot(side/(slen+.001),tangent/(tlen+.001));
     float stripe=dot(side,axis);
     float radialLane=1.-smoothstep(.065,.24+strength*.16,abs(stripe+noise*.11));
     float directedLane=smoothstep(.66,.94,sideDot+noise*.12);
     float lane=mix(radialLane,directedLane,smoothstep(.08,.40,tlen));
     float flowEnd=start-run*(.70+.72*strength);
     float down=smoothstep(flowEnd-.12,flowEnd+.10,h)*(1.-smoothstep(start+.035,start+.25,h));
     float rivulet=lane*down*smoothstep(.015,.24,run);
     float coatMask=max(contact,rivulet*.82)*sqrt(strength);
     // Preserve the original cooked palette underneath this localized wet film.
     vec3 batter=vec3(.98,.86,.58)*(.64+.35*shade)+vec3(1.,.91,.76)*sp*(.16+.17*rivulet);
     c=mix(c,batter,coatMask*.84);
    }
   }
   // Gel changes gloss and pore contrast, never the hue of the batter base.
  }
  if(kind==12.0)c=mix(c,material*(.58+.42*shade),.43);
 }if(kind==10.0){
  vec3 weight=abs(N1);weight*=weight;weight/=max(.001,weight.x+weight.y+weight.z);
  float casting=dot(weight,vec3(stoneNoise(W.zy*71.),stoneNoise(W.xz*71.),stoneNoise(W.xy*71.)));
  float grain=(casting-.5)*.079+(stoneNoise(W.xz*12.+W.y*8.)-.5)*.058;
  c+=vec3(.42,.53,.63)*sp*.16;
  float hollow=(1.-smoothstep(-.50,.17,W.y))*max(N1.y,0.);
  c*=1.-.31*hollow;
  c+=vec3(grain)+vec3(.07,.072,.075)*pow(1.-max(dot(N1,view),0.),3.);
  // A satin highlight makes the raised metal rim readable even on dark skins.
  float liftedRim=smoothstep(.205,.383,W.y);
  c=mix(c,c*1.12+vec3(.108,.115,.126)*(max(N1.y,0.)*.62+.38),liftedRim);
  float brushed=texture2D(oilTint,(W.xz+vec2(${PAN_X.toFixed(3)},${(-PAN_FRONT).toFixed(3)}))/vec2(${(PAN_X*2).toFixed(3)},${(PAN_Z*2).toFixed(3)})).r*smoothstep(.02,.40,N1.y);
  c=mix(c,c*vec3(1.15,1.10,.77)+vec3(.22,.17,.065),brushed*.85);
  // A thin wet coat has a sharper lantern reflection than the iron underneath.
  if(brushed>.002){
   vec3 R=reflect(-view,N1);
   float wet=pow(clamp(brushed*1.45,0.,1.),.72);
   float soft=exp(-14.*pow(R.z+.40,2.))*smoothstep(-.92,.32,R.x);
   float strip=exp(-86.*pow(R.z+.40,2.))*smoothstep(-.83,-.43,R.x)*(1.-smoothstep(.32,.81,R.x));
   float pin=pow(max(0.,dot(R,normalize(vec3(-.62,.67,.34)))),42.);
   float grazing=pow(1.-max(dot(N1,view),0.),3.);
   c+=wet*(vec3(1.,.89,.65)*(.12*soft+.38*strip+.19*pin)+vec3(.22,.29,.35)*grazing*.22);
  }
 }
 if(kind==7.0){
  // Layered polished jade: broad cloudy fields, broken mineral veins and a glossy top coat.
  vec2 q=W.xz;
  float fog=stoneNoise(q*.49)*.62+stoneNoise(q*1.62)*.27+stoneNoise(q*4.1)*.11;
  float v=abs(sin((q.x*.72+q.y*.89)*2.25+fog*7.8+sin(q.y*.51)*1.22));
  float branch=abs(sin((q.x*.48-q.y*.81)*3.9+fog*10.4));
  float cloud=1.-smoothstep(.11,.53,v),spine=1.-smoothstep(.014,.083,v);
  float hair=(1.-smoothstep(.013,.054,branch))*(.24+.76*cloud);
  vec3 jade=mix(vec3(.017,.065,.059),vec3(.108,.269,.217),smoothstep(.17,.83,fog));
  jade=mix(jade,vec3(.69,.80,.72),cloud*.23+spine*.40+hair*.11);
  jade+=vec3(.36,.22,.089)*hair*cloud*.40;
  vec3 R=reflect(-view,N1);
  float fresnel=pow(1.-max(dot(N1,view),0.),4.);
  float strip=pow(max(0.,1.-abs(R.z+.39)*2.5),7.)*smoothstep(-.25,.93,R.x);
  float strip2=pow(max(0.,1.-abs(R.x*.57+R.z+.35)*4.0),5.)*smoothstep(-.5,.6,-R.x);
  c=jade*(.56+.47*shade)+vec3(.47,.68,.64)*strip*.24+vec3(.44,.30,.60)*strip2*.18;
  c+=vec3(.25,.39,.45)*fresnel*.20+vec3(.80,.60,.43)*pow(max(0.,dot(R,normalize(vec3(-.45,.81,-.36)))),24.)*.24;
 }
 if(kind==8.0){
  // Tinted lacquered slats: defined seams, subtle brushed vertical fibers, and a soft warm falloff.
  float fiber=stoneNoise(vec2(W.x*61.,W.y*2.8));
  float slat=fract(W.x*5.45);
  float seam=1.-smoothstep(.026,.125,min(slat,1.-slat));
  float shoulder=exp(-48.*(slat-.21)*(slat-.21));
  float warm=exp(-.28*pow(W.y-1.94,2.))*pow(.52+.48*cos(W.x*.54),2.);
  vec3 lacquer=mix(base,second,.13+.19*warm+.14*shoulder);
  c=lacquer*(.57+.39*shade+.13*fiber-.32*seam);
  c+=second*(.17*sp+.046*shoulder)+vec3(.35,.20,.12)*warm*.18;
 }
 if(kind==15.0){
  // Warm brass / anodized steel: energy concentrates into a narrow directional highlight.
  vec3 R=reflect(-view,N1);
  float strip=pow(max(0.,1.-abs(dot(R,normalize(vec3(.85,.17,.46))))),6.0);
  float brushing=stoneNoise(vec2(W.x*8.+W.z*21.,W.y*142.));
  float edge=pow(1.-max(dot(view,N1),0.),3.0);
  c=material*(.35+.61*shade+.10*(brushing-.5));
  c+=mix(vec3(.62,.38,.22),vec3(1.,.87,.61),.61*edge+.24)*(.21*strip+.11*edge+.59*sp)*gloss;
 }
 if(kind==16.0){
  // Food-safe frosted plastic and painted caps without changing the tray silhouette.
  float edge=pow(1.-max(dot(view,N1),0.),2.);
  float satin=stoneNoise(W.xz*72.+W.y*vec2(37.,-27.));
  float band=smoothstep(.18,.92,abs(L.y));
  c=material*(.63+.39*shade+.074*(satin-.5));
  c+=mix(vec3(.63,.76,.79),material,.25)*(.31*sp+.15*edge+.046*band)*gloss;
 }
 if(kind==17.0){
  // Moist produce and seafood, with specimen-scale fibers and a thin hydrated edge.
  float fiber=stoneNoise(L.xz*16.+L.y*vec2(24.,11.));
  float tissue=stoneNoise(L.xz*5.8+L.y*vec2(2.2,-4.7));
  float translucency=pow(1.-max(0.,dot(N1,view)),2.0);
  float veins=smoothstep(.55,.77,stoneNoise(vec2(L.x*14.+tissue*.8,L.y*18.+L.z*12.)));
  vec3 fresh=mix(material*.82,material*1.13+vec3(.036,.020,.008),tissue);
  c=fresh*(.52+.59*shade+.097*(fiber-.5))+mix(vec3(.024,.011,.024),material,.45)*veins*.125;
  c+=mix(material,vec3(1.,.84,.59),.47)*(.18*translucency+.27*sp)*gloss;
 }
 if(kind==18.0){
  // Oiled end-grain and long wood fibers wrapping across the same serving tray.
  float warp=stoneNoise(vec2(W.x*.74,W.z*4.1+W.y*3.8));
  float grain=stoneNoise(vec2(W.x*2.2,(W.z+W.y*.71)*46.+warp*4.));
  float pore=pow(stoneNoise(vec2(W.x*4.,W.z*91.+W.y*56.)),6.);
  c=material*(.60+.38*shade+.33*(grain-.50)+.15*(warp-.5)-.11*pore);
  c+=vec3(.89,.61,.37)*(.27*sp+.036)*gloss;
 }
 if(kind==23.0){
  float soft=clamp(dot(N1,normalize(vec3(-.38,.66,.64))),0.,1.);
  float broad=pow(max(dot(N1,normalize(normalize(vec3(-.48,.66,.58))+view)),0.),8.);
  float rimSkin=pow(1.-max(dot(N1,view),0.),2.);
  c=base*(.72+.27*soft)+mix(base,vec3(1.,.77,.63),.39)*(.102*broad+.051*rimSkin);
 }
 if(kind==24.0){
  float satin=.62+.33*shade+.055*max(dot(N1,rim),0.);
  c=material*satin+mix(material,vec3(.91,.81,.74),.23)*(.10*sp+.036*gloss);
 }
 if(kind==22.0){c=base*(.81+.24*smoothstep(-.72,.93,L.y))+base*.24*sp;}
 if(kind==21.0){
  float kiln=stoneNoise(W.xz*12.+W.y*9.),f=pow(1.-max(0.,dot(N1,view)),3.);
  float glaze=sin(L.y*38.+kiln*1.4)*.036;
  c=mix(material,second,.18+kiln*.26)*(.65+.39*shade+glaze);
  c+=vec3(.74,.82,.86)*(.39*sp+.09*f)*gloss;
 }
 if(kind==19.0){
  // Luminous amber paper; softly lit core and ribbing stay visible.
  float ribs=pow(abs(sin(L.y*33.)),9.);
  float paper=stoneNoise(L.xz*17.+L.y*4.0);
  float heart=exp(-1.12*(L.y+.16)*(L.y+.16));
  c=material*(.56+.34*shade+.19*heart-.13*ribs+.12*(paper-.5));
  c+=vec3(1.,.51,.18)*heart*.28;
 }
 if(lux>.5){float patina=sin((L.x*5.1+L.y*4.0+L.z*3.2)*13.);float foil=pow(1.-max(dot(N1,view),0.),3.2);c+=mix(second,vec3(1.,.92,.73),.58)*(.29*sp+.067*foil+.019*patina)*gloss;}
 float sheen=kind==6.0?mix(1.12,.42,smoothstep(.08,.90,skin)):kind==10.0?.39:1.;
 if(kind<11.0)c+=vec3(1.0,.83,.60)*sp*gloss*.56*sheen;c+=vec3(.28,.52,.61)*max(dot(N1,rim),0.0)*gloss*.14; gl_FragColor=vec4(c,1.0);}`;
function shader(gl,type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
const ingr={octo:[.80,.34,.40],cabbage:[.66,.82,.27],onion:[.94,.87,.72],scallion:[.21,.68,.26]}, dressColors={sauce:[.32,.073,.027],mayo:[1,.974,.839],nori:[.088,.355,.118],bonito:[.92,.59,.50],mustard:[1,.79,.074],cheese:[1,.47,.082],mentaiko:[.92,.216,.295],sesame:[.94,.83,.58]};
const hot=(h)=>{const t=Math.min(22,h)/22;return [1-t*.63,.83-t*.71,.45-t*.38]};
const tintFilm=(brown=0)=>[.98-brown*.18,.86-brown*.38,.58-brown*.40];
const doughTint=p=>tintFilm(window.Takoyaki.surfaceToast(p)*.58);
const coord=(i)=>[(i%4-1.5)*2.10, i<4?-1.10:1.00];
const reduce=matchMedia("(prefers-reduced-motion: reduce)");
function initialize(stage,wells,plate){
 const canvas=document.createElement("canvas");canvas.className="kitchen3d";canvas.setAttribute("aria-hidden","true");stage.prepend(canvas);
 let gl;try{gl=canvas.getContext("webgl",{antialias:true,alpha:false,depth:true,powerPreference:"low-power",preserveDrawingBuffer:false});if(!gl)throw Error("WebGL unavailable");
 const pr=gl.createProgram();gl.attachShader(pr,shader(gl,gl.VERTEX_SHADER,V));const deriv=gl.getExtension("OES_standard_derivatives");gl.attachShader(pr,shader(gl,gl.FRAGMENT_SHADER,(deriv?"#extension GL_OES_standard_derivatives : enable\n#define MARUBI_DERIV\n":"")+F));gl.linkProgram(pr);
 if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));
 gl.useProgram(pr);gl.enable(gl.DEPTH_TEST);
 const loc=Object.fromEntries(["vp","m","base","eye","gloss","kind","second","duo","thermal","contacts","oilTint","contactRow","roughForm","carryShift","skin","panFood","lux","shellOpen","shellCrease","freshFilm","coatFlow"].map(n=>[n,gl.getUniformLocation(pr,n)])), pp=gl.getAttribLocation(pr,"p"),nn=gl.getAttribLocation(pr,"n"),cs=gl.getAttribLocation(pr,"liquidSet"),cb=gl.getAttribLocation(pr,"liquidBrown");
 gl.enableVertexAttribArray(pp);gl.enableVertexAttribArray(nn);
 const hitMesh={},hitCache=new Map();let hitSampler=null,hitLayout="",hitSelection=Object.create(null);
 const ms=Object.fromEntries(Object.entries({box:box(),tiledFloor:tiledFloor(),softBox:softBox(),shade:shadowCard(),tableTop:roundTop(),fireGlyph:fireGlyph(),board,cup:bowl,tub,oilBand,halfShell,flask,squeeze,spiceJar,iron:ironPlate(),ball:servedSphere,guestOval:sphere(28,20),drop:sphere(12,8),oct:tentacle(),chip:chips(),ring,peg,steelPick,steelTip,steelShaft,suction:cupRing,ripple:rippleMesh,moldSurface:moldSurface(),moldLower:sphere(28,14),moldSurfaceNatural:moldSurface(true),brushLight:brushFibers(0),brushDark:brushFibers(1),cheeseTube,foldedFlake}).map(([id,data])=>{
  const v=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
  const keys=new Set();hitMesh[id]=[];
  for(let i=0;i<data.length;i+=6){const pt=[data[i],data[i+1],data[i+2]],k=pt.map(a=>a.toFixed(3)).join(",");if(!keys.has(k)){keys.add(k);hitMesh[id].push(pt);}}
  return [id,[v,data.length/6]]}));
 // Retain one vertex buffer per liquid material; use the same full-resolution mesh until its inputs change.
 let liquidCacheKey="",liquidShapeKey="",liquidCacheAt=-Infinity,liquidCacheState=null,liquidCachePan=null,liquidCache=[];
 function liquidSignature(pan,state,folds,geometryOnly=false){
  const q=(v,s=200)=>Math.round((v||0)*s);
  const wells=pan.map(window.Takoyaki.wellBatterSurface);
  // Ignore raw packets already hidden by the retained mold surface; quantize
  // sub-pixel changes so static liquid does not force repeat mesh generation.
  return JSON.stringify([state?.wipeRevision||0,folds,pan.map(p=>[p.seed,q(p.batter,1000),p.served,p.half,!!p.turns,p.lifted,geometryOnly?0:q(p.gel),q(p.wellInflow,1000),geometryOnly?0:q(p.filmBrown),q(p.overflow,1000),q(p.spillReach),p.spillVector?.map(x=>q(x)),p.spillLanes?.map(v=>[v.index,q(v.angle),q(v.mass,1000),q(v.run)]),p.bridges?.map(x=>q(x,1000))]),(state?.spots||[]).filter(v=>!(v.k==="batter"&&v.well&&wells[v.j])).map(v=>[v.k,v.j,v.well,q(v.x,100),q(v.z,100),q(v.y),q(v.v),q(v.size),q(v.vx,75),q(v.vz,75),geometryOnly?0:q(v.gel),geometryOnly?0:q(v.brown),q(v.mass,1000),q(v.settle)])]);
 }
 function cachedLiquidMeshes(pan,liquid,folds,now){
  const state=liquid?.state, key=liquidSignature(pan,state,folds);
  if(key===liquidCacheKey&&state===liquidCacheState&&pan===liquidCachePan)return liquidCache;
  const shapeKey=liquidSignature(pan,state,folds,true);
  // Temperature/cure alone changes over seconds, not at display-refresh speed.
  // Rebuild immediately for any changed mass, sweep mask, spill motion, or fold.
  // On stationary iron refresh the thermal surface at least every 80 ms.
  if(shapeKey===liquidShapeKey&&state===liquidCacheState&&pan===liquidCachePan&&now-liquidCacheAt<80)return liquidCache;
  const spots=state?.spots||[];
  const hasLiquid=spots.length||pan.some(p=>p.wellInflow>.0005||p.overflow>.012||p.bridges?.some(v=>v>=.012));
  const meshes=hasLiquid?liquidMeshes(pan,spots,state?.wipeRevision?liquid.wiped:null,state?.wipeRevision?liquid.wipeCoverage:null,folds):[];
  for(const f of meshes){
   const id="spillSurface:"+f.kind;f.id=id;
   if(!ms[id])ms[id]=[gl.createBuffer(),0];
   gl.bindBuffer(gl.ARRAY_BUFFER,ms[id][0]);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(f.data),gl.DYNAMIC_DRAW);ms[id][1]=f.data.length/8;delete f.data;current="";
  }
  liquidCacheKey=key;liquidShapeKey=shapeKey;liquidCacheAt=now;liquidCacheState=state;liquidCachePan=pan;liquidCache=meshes;
  return meshes;
 }
 ms.mayoStream=[gl.createBuffer(),0];
  ms.batterStream=[gl.createBuffer(),0];
 ms.mayoCoat=[gl.createBuffer(),0];
 const mapW=window.Takoyaki.contactWidth,mapH=window.Takoyaki.contactHeight, mapTex=gl.createTexture();
 const mapBytes=new Uint8Array(mapW*mapH*17*4);const mapLast=Array(17).fill(null);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,mapTex);gl.uniform1i(loc.contacts,0);
 for(const name of ["TEXTURE_WRAP_S","TEXTURE_WRAP_T"])gl.texParameteri(gl.TEXTURE_2D,gl[name],gl.CLAMP_TO_EDGE);
 for(const name of ["TEXTURE_MIN_FILTER","TEXTURE_MAG_FILTER"])gl.texParameteri(gl.TEXTURE_2D,gl[name],gl.LINEAR);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,mapW,mapH*17,0,gl.RGBA,gl.UNSIGNED_BYTE,mapBytes);
 const {OIL_W,OIL_H}=window.Takoyaki, tintTex=gl.createTexture(), clearTint=new Uint8Array(OIL_W*OIL_H);
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tintTex);gl.uniform1i(loc.oilTint,1);
 for(const name of ["TEXTURE_WRAP_S","TEXTURE_WRAP_T"])gl.texParameteri(gl.TEXTURE_2D,gl[name],gl.CLAMP_TO_EDGE);
 for(const name of ["TEXTURE_MIN_FILTER","TEXTURE_MAG_FILTER"])gl.texParameteri(gl.TEXTURE_2D,gl[name],gl.LINEAR);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,OIL_W,OIL_H,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,clearTint);
 gl.activeTexture(gl.TEXTURE0);
 let tintState=null,tintRev=-1;
 function uploadTint(state){
  if(state===tintState&&(state?.oilRevision??0)===tintRev)return;
  tintState=state;tintRev=state?.oilRevision??0;
  gl.activeTexture(gl.TEXTURE1);
  gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,OIL_W,OIL_H,gl.LUMINANCE,gl.UNSIGNED_BYTE,state?.oilMask||clearTint);
  gl.activeTexture(gl.TEXTURE0);
 }
 function uploadMap(pan){
  const pieces=[...pan,...(pan.plated??Array(8).fill(null)),pan.carried??null];
  // Only copy and upload changed contact-map bands; all 17 retain exact texel resolution.
  const dirty=[], stride=mapW*mapH*4;
  for(let i=0;i<17;i++){
   const p=pieces[i], token=p?p.seed+":"+(p.contactRevision||0):"-";
   if(mapLast[i]===token)continue;mapLast[i]=token;dirty.push(i);
   const map=p?.contactMap;
   for(let j=0;j<mapW*mapH;j++){const at=i*stride+j*4;mapBytes[at]=Math.round((map?.[j]||0)*255);mapBytes[at+3]=255;}
  }
  for(let j=0;j<dirty.length;){
   const first=dirty[j++];let end=first+1;
   while(j<dirty.length&&dirty[j]===end){end++;j++;}
   gl.texSubImage2D(gl.TEXTURE_2D,0,0,first*mapH,mapW,(end-first)*mapH,gl.RGBA,gl.UNSIGNED_BYTE,mapBytes.subarray(first*stride,end*stride));
  }
 }
  const maxRenderbuffer=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
 canvas.dataset.nativeMSAA=String(Boolean(gl.getContextAttributes()?.antialias));
 let panFood=0;
 let last="",draws=0,spills=0,frames=0,proj=0,cam=0,w=0,h=0,current="",cameraKey="";
 const skinKey={floor:"skinFloor",screen:"skinScreen",griddle:"skinGriddle",tray:"skinTray",bin:"skinBin",scraper:"skinScraper",skewer:"skinSkewer",transfer:"skinTransfer",brush:"skinBrush",table:"skinTable",stock:"skinStock"};
 let skins={};
 const toned=(c,s)=>c.map(v=>v*s);
 const blend=(c,d,t)=>c.map((v,i)=>v+(d[i]-v)*t);
 const luxe=skin=>skin?.rarity==="legendary";
  const uniformCache=Object.create(null);
  function scalar(name,value){if(uniformCache[name]!==value){uniformCache[name]=value;gl.uniform1f(loc[name],value);}}
  function vector3(name,value){const prev=uniformCache[name];if(!prev||prev[0]!==value[0]||prev[1]!==value[1]||prev[2]!==value[2]){uniformCache[name]=[...value];gl.uniform3fv(loc[name],value);}}
  function filmValue(name,value){const prev=uniformCache[name];if(!prev||prev.some((x,i)=>x!==value[i])){uniformCache[name]=[...value];gl.uniform4fv(loc[name],value);}}
  function roughPair(value,seed){const prev=uniformCache.roughForm;if(!prev||prev[0]!==value||prev[1]!==seed){uniformCache.roughForm=[value,seed];gl.uniform2f(loc.roughForm,value,seed);}}
  function shadowFootprint(x,z,sx,sz,height){const h=Math.max(0,height);return [x+.16*h,z+.14*h,sx*.98+.13*h,sz*.98+.11*h];}
 function draw(id,x,y,z,sx,sy,sz,col,g=.08,kind=0,ry=0,rz=0,extra=null){
  const [buffer,count]=ms[id];if(current!==id){current=id;gl.bindBuffer(gl.ARRAY_BUFFER,buffer);const surface=id.startsWith("spillSurface:"),stride=surface?32:24;
   gl.vertexAttribPointer(pp,3,gl.FLOAT,false,stride,0);gl.vertexAttribPointer(nn,3,gl.FLOAT,false,stride,12);
   if(surface){gl.enableVertexAttribArray(cs);gl.vertexAttribPointer(cs,1,gl.FLOAT,false,stride,24);gl.enableVertexAttribArray(cb);gl.vertexAttribPointer(cb,1,gl.FLOAT,false,stride,28);}
   else{gl.disableVertexAttribArray(cs);gl.vertexAttrib1f(cs,0);gl.disableVertexAttribArray(cb);gl.vertexAttrib1f(cb,0);}}
  let M=world(x,y,z,sx,sy,sz,ry,rz);
  if(extra?.group)M=mult(extra.group,M);
  if(extra?.spin){const T=world(x,y,z,1,1,1);M=mult(mult(T,spinMat(...extra.spin)),world(0,0,0,sx,sy,sz,ry,rz));}
   if(hitSampler&&hitMesh[id])for(const [a,b,c] of hitMesh[id]){
    hitSampler.push(project(M[0]*a+M[4]*b+M[8]*c+M[12],M[1]*a+M[5]*b+M[9]*c+M[13],M[2]*a+M[6]*b+M[10]*c+M[14]));
   }
   scalar("panFood",panFood);scalar("lux",extra?.lux?1:0);scalar("shellOpen",extra?.shellOpen||0);scalar("shellCrease",extra?.shellCrease||0);filmValue("freshFilm",extra?.freshFilm||[0,1,0,0]);filmValue("coatFlow",extra?.coatFlow||[0,1,0,0]);
   gl.uniformMatrix4fv(loc.m,false,M);vector3("base",col);vector3("second",extra?.second||col);scalar("duo",extra?.second?1:0);scalar("gloss",g);scalar("kind",kind);scalar("skin",extra?.skin||0);roughPair(extra?.rough||0,(extra?.seed||0)*26);scalar("thermal",Number.isInteger(extra?.row)?(extra?.thermal??1):0);if(Number.isInteger(extra?.row))scalar("contactRow",extra.row);gl.drawArrays(gl.TRIANGLES,0,count);draws++;if(id.startsWith("spill"))spills++;
 }
 function convexOutline(points){
  if(points.length<3)return [];
  points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  function chain(pp){const edge=[];for(const p of pp){while(edge.length>1&&cross(edge.at(-2),edge.at(-1),p)<=.0001)edge.pop();edge.push(p)}return edge.slice(0,-1);}
  return chain(points).concat(chain(points.slice().reverse()));
 }
  // The fascia decal and brass knob are drawn into this WebGL framebuffer,
  // at the pan's projected fascia positions, before any foreground tool body.
  // The original HTML slider remains a transparent, accessible hit target.
  const fasciaNodes=["heatAdvice","thermalReading","grillHeatReading","grillDial"].map(id=>stage.querySelector("#"+id));
  const fasciaInk=document.createElement("canvas"),fc=fasciaInk.getContext("2d");
  const fp=gl.createProgram();
  gl.attachShader(fp,shader(gl,gl.VERTEX_SHADER,"attribute vec2 a; uniform vec4 rect; varying mediump vec2 uv; void main(){uv=a;gl_Position=vec4(rect.x+a.x*rect.z,rect.y-a.y*rect.w,0.,1.);}"));
  gl.attachShader(fp,shader(gl,gl.FRAGMENT_SHADER,"precision mediump float; uniform sampler2D ink; varying mediump vec2 uv; void main(){gl_FragColor=texture2D(ink,uv);}"));
  gl.bindAttribLocation(fp,pp,"a");gl.linkProgram(fp);
  if(!gl.getProgramParameter(fp,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(fp));
  const fRect=gl.getUniformLocation(fp,"rect"),fInk=gl.getUniformLocation(fp,"ink");
  const fBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,fBuffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,0,1,1,0,1,1]),gl.STATIC_DRAW);
  const fTexture=gl.createTexture();gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,fTexture);
  for(const k of ["TEXTURE_WRAP_S","TEXTURE_WRAP_T"])gl.texParameteri(gl.TEXTURE_2D,gl[k],gl.CLAMP_TO_EDGE);
  for(const k of ["TEXTURE_MIN_FILTER","TEXTURE_MAG_FILTER"])gl.texParameteri(gl.TEXTURE_2D,gl[k],gl.LINEAR);
  gl.activeTexture(gl.TEXTURE0);
  let fasciaKey="",fasciaBox=null;
  function fasciaState(){
   const [advice,thermal,reading,dial]=fasciaNodes;
   return [advice?.textContent,thermal?.textContent,reading?.textContent,dial?.style.getPropertyValue("--angle"),dial?.matches(":focus-visible")];
  }
  function paintFascia(){
   if(!fc||fasciaNodes.some(n=>!n))return;
   const origin=window.MarubiView.rect(stage),rects=fasciaNodes.map(n=>window.MarubiView.rect(n));
   if(rects.some(r=>!r.width||!r.height))return;
   const boxes=rects.map(r=>({x:r.left-origin.left,y:r.top-origin.top,w:r.width,h:r.height}));
   const styles=fasciaNodes.slice(0,3).map(n=>getComputedStyle(n));
   const fonts=styles.map(c=>[c.fontWeight,c.fontSize,c.fontFamily,c.color]);
   const state=fasciaState(), key=JSON.stringify([boxes.map(r=>[r.x,r.y,r.w,r.h].map(v=>Math.round(v*20)/20)),fonts,state,devicePixelRatio,window.MarubiView.scale()]);
   if(key!==fasciaKey){
    fasciaKey=key;
    const left=Math.floor(Math.min(...boxes.map(r=>r.x))-11),top=Math.floor(Math.min(...boxes.map(r=>r.y))-11);
    const right=Math.ceil(Math.max(...boxes.map(r=>r.x+r.w))+11),bottom=Math.ceil(Math.max(...boxes.map(r=>r.y+r.h))+14);
    const W=right-left,H=bottom-top,scale=Math.min(2.25,Math.max(1.5,window.MarubiView.scale()*(devicePixelRatio||1)),2048/Math.max(W,H));
    fasciaInk.width=Math.ceil(W*scale);fasciaInk.height=Math.ceil(H*scale);
    fc.setTransform(fasciaInk.width/W,0,0,fasciaInk.height/H,-left*fasciaInk.width/W,-top*fasciaInk.height/H);
    fc.clearRect(left,top,W,H);
    for(let i=0;i<3;i++){
     const r=boxes[i],[weight,size,family,color]=fonts[i];
     fc.save();fc.font=weight+" "+size+" "+family;fc.textBaseline="middle";fc.textAlign=i===0?"left":i===1?"right":"center";
     fc.fillStyle=color;fc.shadowColor="#050b12";fc.shadowBlur=2.3;fc.shadowOffsetY=1.1;
     fc.fillText(state[i]||"",i===0?r.x:i===1?r.x+r.w:r.x+r.w/2,r.y+r.h/2,Math.max(1,r.w+1));fc.restore();
    }
    const d=boxes[3],x=d.x+d.w/2,y=d.y+d.h/2,r=Math.min(d.w,d.h)/2;
    const circle=(cx,cy,rr,fill,stroke=null,line=1)=>{fc.beginPath();fc.arc(cx,cy,Math.max(.01,rr),0,Math.PI*2);fc.fillStyle=fill;fc.fill();if(stroke){fc.strokeStyle=stroke;fc.lineWidth=line;fc.stroke()}};
    const gradient=(ox,oy,rad,stops)=>{const g=fc.createRadialGradient(ox,oy,0,x,y,rad);for(const [a,c] of stops)g.addColorStop(a,c);return g};
    fc.save();
    fc.shadowColor="#1c0d09a0";fc.shadowBlur=4;fc.shadowOffsetY=4;
    circle(x,y+2.8,r-.7,"#664126");fc.shadowColor="transparent";circle(x,y+1.3,r-.45,"#8b532e");
    circle(x,y,r-.55,gradient(x-r*.42,y-r*.58,r,[[0,"#fff1cc"],[.24,"#ddaa68"],[.57,"#bd8046"],[.84,"#8b5331"],[1,"#a57245"]]),"#e5bc83",1.15);
    circle(x,y,r*.75,gradient(x-r*.28,y-r*.48,r*.8,[[0,"#ffefd1"],[.4,"#e1ac71"],[.81,"#a66d43"],[1,"#815032"]]),"#6b432b",.8);
    circle(x,y,r*.69,gradient(x-r*.29,y-r*.42,r*.73,[[0,"#f4d5a3"],[.58,"#c58c62"],[1,"#9b633c"]]),"#f5d5a0",.65);
    const a=(parseFloat(state[3])||0)*Math.PI/180;
    fc.lineCap="round";fc.beginPath();fc.moveTo(x+Math.sin(a)*r*.09,y-Math.cos(a)*r*.09);fc.lineTo(x+Math.sin(a)*r*.54,y-Math.cos(a)*r*.54);
    fc.strokeStyle="#ffe4ae";fc.lineWidth=Math.max(2.7,r*.15);fc.stroke();fc.strokeStyle="#5e3525";fc.lineWidth=Math.max(1.6,r*.096);fc.stroke();
    if(state[4]){fc.beginPath();fc.arc(x,y,r+3,0,Math.PI*2);fc.strokeStyle="#fff0a6";fc.lineWidth=1.6;fc.stroke()}
    fc.restore();
    fasciaBox={left,top,W,H};
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,fTexture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,fasciaInk);
    gl.activeTexture(gl.TEXTURE0);
   }
   if(!fasciaBox)return;
   const {left,top,W,H}=fasciaBox;
   // A single textured draw on the same color buffer, with the scene depth intact.
   gl.useProgram(fp);gl.disable(gl.DEPTH_TEST);gl.depthMask(false);
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
   gl.bindBuffer(gl.ARRAY_BUFFER,fBuffer);gl.enableVertexAttribArray(pp);gl.vertexAttribPointer(pp,2,gl.FLOAT,false,0,0);
   if(nn!==pp)gl.disableVertexAttribArray(nn);if(cs!==pp)gl.disableVertexAttribArray(cs);
   gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,fTexture);gl.uniform1i(fInk,2);
   gl.uniform4f(fRect,left/w*2-1,1-top/h*2,W/w*2,H/h*2);
   gl.drawArrays(gl.TRIANGLES,0,6);
   gl.activeTexture(gl.TEXTURE0);gl.disable(gl.BLEND);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);
   gl.useProgram(pr);gl.enableVertexAttribArray(pp);gl.enableVertexAttribArray(nn);current="";
   stage.dataset.fasciaRendered="webgl";stage.dataset.hudOcclusion="0";
  }
 function withHit(selector,renderMesh){
  const button=stage.querySelector("#nearbyStock "+selector);
  const layout=hitLayout+"|"+(hitSelection[selector]||"");
  if(!button||hitCache.get(selector)===layout){renderMesh();return;}
  const points=[];hitSampler=points;renderMesh();hitSampler=null;
  const padded=button.matches('[data-tool=turn],[data-tool=transfer],[data-scene-clean]');
  const pad=Math.max(7,Math.min(16,w*.012));
  const outline=padded?points.flatMap(([x,y])=>Array.from({length:8},(_,i)=>[x+Math.cos(i*Math.PI/4)*pad,y+Math.sin(i*Math.PI/4)*pad])):points;
  const visualHull=convexOutline(points.slice());
  if(visualHull.length>=3)button.dataset.glowPoints=visualHull.map(([x,y])=>x.toFixed(2)+","+y.toFixed(2)).join(" ");
  else delete button.dataset.glowPoints;
  const hull=padded?convexOutline(outline):visualHull;if(hull.length<3)return;
  const l=Math.min(...hull.map(p=>p[0])),rr=Math.max(...hull.map(p=>p[0])),t=Math.min(...hull.map(p=>p[1])),b=Math.max(...hull.map(p=>p[1]));
  const ww=Math.max(1,rr-l),hh=Math.max(1,b-t);
  const polygon=hull.map(([x,y])=>((x-l)/ww*100).toFixed(2)+"% "+((y-t)/hh*100).toFixed(2)+"%").join(",");
  Object.assign(button.style,{left:(l+ww/2)+"px",top:(t+hh/2)+"px",clipPath:"polygon("+polygon+")"});
  button.style.setProperty("--hot-w",ww+"px");button.style.setProperty("--hot-h",hh+"px");button.dataset.hitOutline="mesh";hitCache.set(selector,layout);
 }
 function project(x,y,z){const p=proj, t=p[3]*x+p[7]*y+p[11]*z+p[15];return [(p[0]*x+p[4]*y+p[8]*z+p[12])/t*w*.5+w*.5,h*.5-(p[1]*x+p[5]*y+p[9]*z+p[13])/t*h*.5]}
  const placeCache=new WeakMap();
 function place(el,x,y,z,r){
  const key=[cameraKey,x,y,z,r].join(":");if(placeCache.get(el)===key)return;placeCache.set(el,key);
  const p=project(x,y,z),a=project(x-r,y,z),b=project(x+r,y,z),c=project(x,y,z-r),d=project(x,y,z+r), s=Math.max(18,Math.hypot(a[0]-b[0],a[1]-b[1]),Math.hypot(c[0]-d[0],c[1]-d[1]));
  el.style.left=p[0].toFixed(2)+"px";el.style.top=p[1].toFixed(2)+"px";el.style.width=s.toFixed(2)+"px";el.style.height=(s*.89).toFixed(2)+"px";
 }
 function planeAt(clientX,clientY,y){
  if(!proj||!w||!h)return null;
  const r=window.MarubiView.rect(stage),nx=2*(clientX-r.left)/w-1,ny=1-2*(clientY-r.top)/h,p=proj;
  const a=p[0]-nx*p[3], b=p[8]-nx*p[11], c=nx*(p[7]*y+p[15])-(p[4]*y+p[12]);
  const d=p[1]-ny*p[3], e=p[9]-ny*p[11], f=ny*(p[7]*y+p[15])-(p[5]*y+p[13]),det=a*e-b*d;if(Math.abs(det)<1e-6)return null;
  const x=(c*e-b*f)/det,z=(a*f-c*d)/det;
  return {x,z};
 }
 // The projected handle, 3D model and physical emission share this exact transform.
 function toolPose(kind,clientX,clientY,pouring=false,pan=null){
  const meta=palette[kind];if(!meta||!proj)return null;
  if(!pouring){
   const gripY=kind==="batter"?.40:.82,g=planeAt(clientX,clientY,gripY);if(!g)return null;
   const {size,tilt}=propRest(kind),base=kind==="batter"?.594*size:0;
   return {group:world(g.x,gripY+base,g.z,size,size,size,0,tilt),screen:[clientX,clientY],mouth:[clientX,clientY]};
  }
  if(kind==="oil"){
   const {size}=propRest(kind),up=norm([-.23,-.962,.12]),side=norm(cross(up,[0,0,1])),front=cross(side,up);
   const grip=-.275,gy=window.Takoyaki.TOOL_PLANE_Y-up[1]*(.58-grip)*size, g=planeAt(clientX,clientY,gy);if(!g)return null;
   const org=[g.x,gy,g.z].map((v,i)=>v-up[i]*grip*size),tip=org.map((v,i)=>v+up[i]*.58*size),r=window.MarubiView.rect(stage);
   const K=window.Takoyaki,len=Math.hypot(front[0],front[2])||1;
   const dims={dx:front[0]/len,dz:front[2]/len,width:.146*size*K.BRUSH_SPREAD.width,depth:.067*size*K.BRUSH_SPREAD.depth};
   const contact=K.toolTouchesPan(tip[0],tip[2],dims);
   const [bx,by]=project(...tip);
   const group=[...side.map(v=>v*size),0,...up.map(v=>v*size),0,...front.map(v=>v*size),0,...org,1];
   const foot={...dims,y:tip[1],planar:true};
   const landing=K.panLanding(tip[0],tip[2]), cell=pan?.[landing.i];
   const depth=landing.inside&&cell&&!cell.batter&&!cell.served?Math.max(0,K.WELL.lip-K.wellFloor(landing.r)):0;
   // Keep the handle on its original plane. Only the bristles bend into an empty well.
   const flex=depth/(depth+.26)*.20;
   return {group,flex,tip:{x:tip[0],y:tip[1],z:tip[2]},foot,contact,screen:[r.left+bx,r.top+by],mouth:[r.left+bx,r.top+by]};
  }
  const {size}=propRest(kind);
  const gy=meta.mesh==="cup"?.83:1.00,g=planeAt(clientX,clientY,gy), left=planeAt(clientX-48,clientY,gy);
  if(!g||!left)return null;
  const horizontal=norm([left.x-g.x,0,left.z-g.z]);
  const tilt=pouring?(meta.mesh==="cup"?1.78:1.39):0;
  const up=norm([horizontal[0]*Math.sin(tilt),Math.cos(tilt),horizontal[2]*Math.sin(tilt)]);
  const side=norm(cross(up,[0,0,1])), front=cross(side,up);
  const gy0=kind==="batter"?-.594:meta.mesh==="cup"?-.02:0;
  const lip=kind==="oil"?.807:meta.mesh==="spiceJar"?.588:meta.mesh==="cup"?.015:.80;
  const localX=meta.mesh==="cup"?.46:0;
  const grip=[g.x,gy,g.z], origin=grip.map((v,i)=>v-up[i]*gy0*size);
  const tip=origin.map((v,i)=>v+(up[i]*lip+side[i]*localX)*size);
  const at=project(tip[0],.18,tip[2]),spout=project(...tip),rect=window.MarubiView.rect(stage);
  const group=[...side.map(v=>v*size),0,...up.map(v=>v*size),0,...front.map(v=>v*size),0,...origin,1];
  return {group,tip:{x:tip[0],y:tip[1],z:tip[2]},screen:at.map((v,i)=>v+(i===0?rect.left:rect.top)),mouth:spout.map((v,i)=>v+(i===0?rect.left:rect.top))};
 }
 const tableBack=-5.50, tableHeight=-.925;
 function heldBrushPose(x,y,pan){return toolPose("oil",x,y,true,pan);}
 function panNear(x,y){
  const p=planeAt(x,y,.18);
  return !!p&&window.Takoyaki.panWorkArea(p.x,p.z);
 }
 function panAt(x,y){const p=planeAt(x,y,.18);return p&&window.Takoyaki.panContains(p.x,p.z)?p:null;}
 function tableAt(x,y){
  const p=planeAt(x,y,tableHeight);
  if(!p)return false;
  const tx=Math.abs(p.x),tz=Math.abs(p.z-.05),r=.65,a=Math.max(0,tx-(9.15-r)),b=Math.max(0,tz-(5.55-r));
  return tx<=9.15&&tz<=5.55&&Math.hypot(a,b)<=r;
 }
 function plateAt(x,y){
  const p=planeAt(x,y,-.55);
  return !!p&&Math.abs(p.x)<=tray.halfX&&Math.abs(p.z-tray.midZ)<=tray.halfZ;
 }
 function needleAt(x,y,pan){
  const high=planeAt(x,y,1.8), low=planeAt(x,y,-1.15);
  return high&&low?window.Takoyaki.needleImpact(pan,[high.x,1.8,high.z],[low.x,-1.15,low.z]):null;
 }
 const ingredient=(key,x,y,z,i,sz=1,parent=null,cook=null)=>{
  const cooked=cook?.cooked||0, toast=cook?.toast||0;
  const mature=key==="octo"?[.91,.56,.45]:key==="onion"?[.98,.73,.43]:key==="cabbage"?[.64,.62,.24]:[.36,.56,.19];
  const tone=col=>col.map((v,i)=>(v+(mature[i]-v)*cooked*(i===0?.52:.55))*(1-toast*(.47+i*.10)));
  sz*=1-cooked*(key==="octo"?.10:.21);
  const mesh=(id,x,y,z,sx,sy,sz,col,g,kind=0,ry=0,rz=0,opt={})=>
   draw(id,x,y,z,sx,sy,sz,tone(col),g+cooked*.07-toast*.16,17,ry,rz,
     {...opt,second:opt.second?tone(opt.second):undefined,group:parent?(opt.group?mult(parent,opt.group):parent):opt.group});
  const col=ingr[key];if(!col)return;
  if(key==="octo"){
   const group=world(x,y+.015*sz,z,sz*.58,sz*.58,sz*.58,i*.47,.18);
   mesh("oct",0,0,0,1,1,1,[.62,.135,.26],.63,2,0,0,{group,second:[.98,.49,.51]});
   mesh("ball",-.516,0,0,.045,.195,.199,[.98,.87,.80],.33,0,0,0,{group});
   for(let j=0;j<7;j++){
    const t=.13+j*.117,P=curve(t), k=.082*(1-.52*t);
    for(const side of [-1,1]){
     mesh("suction",P[0],P[1]-.10+.068*t,P[2]+.10+side*.048,k,.069,k,[.94,.72,.69],.39,0,0,1.13,{group});
    }
   }
  }else if(key==="scallion"){
   mesh("suction",x,y+.02*sz,z,.126*sz,.19*sz,.092*sz,[.15,.56,.27],.35,0,i*.82,.24,{second:[.63,.87,.35]});
   mesh("ring",x+.026*sz,y+.021*sz,z+.010*sz,.073*sz,.17*sz,.048*sz,[.66,.84,.43],.13,0,i*.66,.2);
  }else if(key==="onion"){
   mesh("chip",x,y,z,.14*sz,.15*sz,.11*sz,[.98,.91,.80],.37,0,i*.78,.21,{second:[.77,.45,.73]});
   mesh("chip",x+.039*sz,y+.043*sz,z+.036*sz,.075*sz,.061*sz,.077*sz,[1,.96,.84],.39,0,i*.4,.16);
  }else{
   mesh("chip",x,y,z,.20*sz,.12*sz,.15*sz,[.39,.70,.21],.28,0,i*.83,.25,{second:[.81,.95,.49]});
   mesh("chip",x+.03*sz,y+.047*sz,z,.15*sz,.074*sz,.10*sz,[.82,.88,.55],.21,0,i*1.05,.32);
  }
 };
 function ingredientPile(key,x,y,z,rot,size,parent,cook){
  const count=cook?.pile||1;
  const lift=count>1?Math.min(.24,.065*Math.log2(count)):0;
  ingredient(key,x,y+(cook?.anchor?0:lift*.55),z,rot,size,parent,cook);
  if(count>2){
   const n=count>=7?2:1, radius=Math.min(.155,.09*size+.026);
   for(let k=0;k<n;k++){
    const a=rot+k*2.4;
    ingredient(key,x+Math.cos(a)*radius,y+lift*(.84+.29*k),z+Math.sin(a)*radius,a,size*.60,parent,cook);
   }
  }
 }
 function seatedIngredient(item,scale,radius,parent,portionScale=1,tint=tintFilm(),gel=0,embed=0){
  const {origin,normal}=window.Takoyaki.foodBatterSeat(item,scale,radius);
  const axis=Math.abs(normal[2])>.9?[1,0,0]:[0,0,1];
  const side=norm(cross(normal,axis)), front=cross(side,normal);
  const sz=item.size*portionScale;
  const bury=embed*sz*(item.key==="octo"?.19:item.key==="scallion"?.115:.10);
  const seated=origin.map((v,k)=>v-normal[k]*bury);
  const basis=[...side,0,...normal,0,...front,0,...seated,1],seat=mult(parent,basis);
  ingredientPile(item.key,0,0,0,item.rot,sz,seat,item);
  if(item.batterCoat>.45&&embed<.55){
   const width=(item.key==="octo"?.20:.13)*sz;
   draw("ball",0,-.008,0,width,.017*sz,width*.78,tint,.68,14,0,0,{group:seat,skin:gel});
  }
 }
 function immersion(sample,depth){
  const p=[sample.x,sample.y,sample.z],n=sample.n,A=norm(cross(n,[0,0,1])),B=cross(A,n);
  const tangent=Math.hypot(...A)>.5?A:[1,0,0],front=Math.hypot(...B)>.5?B:[0,0,1];
  return [...tangent,0,...n,0,...front,0,...p.map((v,k)=>v-depth*n[k]),1];
 }
 function drawSauceTube(id,path,steps,color,gloss){
  const data=sauceTube(path,steps);
  gl.bindBuffer(gl.ARRAY_BUFFER,ms[id][0]);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);
  ms[id][1]=data.length/6;current="";
  draw(id,0,0,0,1,1,1,color,gloss);
 }
 function attachedRibbon(path,surface,width){
  const m=mesh(),rows=[];
  for(let i=0;i<=72;i++){
   const t=i/72,[x,z]=path(t),[ax,az]=path(Math.max(0,t-.003)),[bx,bz]=path(Math.min(1,t+.003));
   const l=Math.hypot(bx-ax,bz-az)||1,ux=-(bz-az)/l,uz=(bx-ax)/l;
   const r=width*(.87+.13*Math.cos(t*TAU*3))*Math.min(1,t*25,(1-t)*25);
   rows.push(Array.from({length:5},(_,j)=>{
    const v=(j-2)/2,at=surface(x+ux*r*v,z+uz*r*v);
    return [[at.x,at.y+.005+.018*(1-v*v)*Math.min(1,t*25,(1-t)*25),at.z],at.n];
   }));
  }
  for(let i=0;i<72;i++)for(let j=0;j<4;j++){
   const [a,na]=rows[i][j],[b,nb]=rows[i][j+1],[c,nc]=rows[i+1][j+1],[d,nd]=rows[i+1][j];
   m.triangle(a,b,c,[na,nb,nc]);m.triangle(a,c,d,[na,nc,nd]);
  }
  return new Float32Array(m.a);
 }
 // Thin, irregular bonito shavings sampled directly from the crust mesh.
 const bonitoTones=[[.66,.27,.18],[.91,.47,.32],[.98,.69,.52]];
 function attachedBonito(surface,sx,sz,seed,dose){
  const batches=bonitoTones.map(()=>mesh()),count=Math.min(21,13+Math.floor(Math.log2(dose)*3));
  for(let j=0;j<count;j++){
   const angle=j*2.39996+seed,reach=.22+.47*Math.sqrt((j+.5)/count);
   const cx=Math.cos(angle)*reach*sx,cz=(Math.sin(angle)*reach+.08)*sz;
   const yaw=j*1.97+seed*.7,ux=Math.cos(yaw),uz=Math.sin(yaw);
   const length=.12+.045*(.5+.5*Math.sin(j*3.7+seed)),width=.043+.021*(.5+.5*Math.cos(j*2.3+seed));
   const rows=[];
   for(let k=0;k<5;k++){
    const u=k/4,v=(u-.5)*length,shape=[.30,.87,1,.72,.18][k],curve=Math.sin(u*Math.PI)*width*.35;
    rows.push(Array.from({length:3},(_,l)=>{
     const side=l-1,local=side*width*.5*shape+curve,at=surface(cx+ux*v-uz*local,cz+uz*v+ux*local);
     // Minimum offset avoids z-fighting; a millimetric crease suggests a real dried flake.
     const relief=.007+.013*Math.sin(u*Math.PI)*(l===1?1:.4)+.003*(l===2?1:0);
     return [[at.x,at.y+relief,at.z],at.n];
    }));
   }
   for(let k=0;k<4;k++)for(let l=0;l<2;l++){
    const [a,na]=rows[k][l],[b,nb]=rows[k][l+1],[c,nc]=rows[k+1][l+1],[d,nd]=rows[k+1][l];
    const m=batches[(j+(l===0&&j%3===0?1:0))%batches.length];
    m.triangle(a,b,c,[na,nb,nc]);m.triangle(a,c,d,[na,nc,nd]);
   }
  }
  return batches.map(b=>new Float32Array(b.a));
 }
 function finish(keys,i,doses={},surface,dimensions,newRecipe=false,memo=null,group=null){
  const [sx,sz]=dimensions;
  const visualKeys=keys.includes("bonito")?[...keys.filter(k=>k!=="bonito"),"bonito"]:keys;
  for(const key of visualKeys){
   const c=dressColors[key];if(!c)continue;
   const extra=Math.log2(doses[key]||1),bulk=1+Math.min(1,extra*.19);
   if(key==="bonito"){
    const dose=doses[key]||1,prior=memo?.bonito;
    const data=prior?.dose===dose?prior.data:attachedBonito(memo?.local||surface,sx,sz,i,dose);
    if(memo&&prior?.dose!==dose)memo.bonito={dose,data};
    for(let n=0;n<data.length;n++){
     gl.bindBuffer(gl.ARRAY_BUFFER,ms.mayoCoat[0]);gl.bufferData(gl.ARRAY_BUFFER,data[n],gl.DYNAMIC_DRAW);
     ms.mayoCoat[1]=data[n].length/6;current="";
     draw("mayoCoat",group?group[12]:0,group?group[13]:0,group?group[14]:0,1,1,1,bonitoTones[n],.21);
    }
   }else if(key==="mayo"||key==="sauce"||key==="mustard"||newRecipe&&(key==="cheese"||key==="mentaiko")){
    const mayo=key==="mayo",shift=mayo?-.015:.31;
    const path=t=>[(2*t-1)*.72*sx,(Math.sin(t*TAU*(mayo?2.15:1.95)+(mayo?0:1.72))*(mayo?.23:.20)+shift)*sz];
    const dose=doses[key]||1,cache=memo?(memo.ribbons??=new Map()):null,prior=cache?.get(key);
    const data=prior?.dose===dose?prior.data:attachedRibbon(path,memo?.local||surface,(mayo?.044:.041)*bulk);
    if(cache&&prior?.dose!==dose)cache.set(key,{dose,data});
    gl.bindBuffer(gl.ARRAY_BUFFER,ms.mayoCoat[0]);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);
    ms.mayoCoat[1]=data.length/6;current="";
    draw("mayoCoat",group?group[12]:0,group?group[13]:0,group?group[14]:0,1,1,1,c,mayo?.59:.52);
   }else for(let j=0;j<Math.min(19,7+Math.floor(extra*3));j++){
    const a=j*2.4+i,reach=.18+.48*Math.sqrt((j+.5)/19),at=surface(Math.cos(a)*reach*sx,Math.sin(a)*reach*sz);
    const bead=key==="mentaiko"||key==="sesame",thin=key==="nori"||bead;
    draw(bead?"ball":newRecipe&&key==="bonito"?"foldedFlake":"chip",0,0,0,thin?.045:.075,thin?.019:.024,key==="cheese"?.065:.048,c.map((v,i)=>v*(.88+(j%4)*.055)+(i===0?.018:0)),.18,0,j,.02,{group:immersion(at,.009)});
   }
  }
 }
 const toppingCache=new WeakMap();
 const palette={
  oil:{body:[.98,.72,.15],cap:[.19,.41,.29],mark:[.31,.65,.36],mesh:"flask"},
  batter:{body:[.97,.86,.58],cap:[.77,.27,.24],mark:[.97,.91,.69],mesh:"squeeze"},
  sauce:{body:[.21,.074,.047],cap:[.91,.10,.06],mark:[.72,.06,.035],mesh:"flask"},
  mayo:{body:[.99,.94,.76],cap:[.035,.21,.62],mark:[1,.73,.15],mesh:"squeeze"},
  mustard:{body:[.93,.57,.14],cap:[.32,.45,.25],mark:[.97,.87,.49],mesh:"squeeze"},
  nori:{body:[.28,.48,.23],cap:[.22,.59,.40],mark:[.55,.81,.53],mesh:"spiceJar"},
  bonito:{body:[.79,.72,.60],cap:[.93,.59,.29],mark:[.12,.27,.36],mesh:"cup"},
  sesame:{body:[.78,.69,.56],cap:[.69,.57,.37],mark:[.97,.85,.66],mesh:"spiceJar"},
  cheese:{body:[1,.69,.028],cap:[.86,.065,.055],mark:[1,.93,.46],mesh:"cheeseTube"},
  mentaiko:{body:[.96,.49,.44],cap:[.65,.12,.21],mark:[.97,.75,.63],mesh:"squeeze"}
 };
 function bottle(k,x,y,z,s,tilt=0,pose=null,part="all",flex=0){
  const p=palette[k], group=pose||world(x,y,z,s,s,s,0,tilt), opt={group,lux:k==="oil"&&luxe(skins.brush)};
  if(k==="oil"){
   const skin=skins.brush;
   if(part!=="contact"){
   draw("peg",0,.06,0,.155,.67,.155,skin?.base||[.075,.05,.041],skin?.gloss??.65,0,0,0,{...opt,second:skin?.accent||[.17,.105,.081]});
   draw("peg",0,.26,0,.177,.12,.176,skin?.accent||[.17,.115,.081],.69,0,0,0,opt);
   draw("drop",.115,.10,.115,.035,.04,.024,[.68,.71,.69],.86,4,0,0,opt);
   draw("peg",0,.369,0,.13,.105,.09,skin?.accent||[.55,.43,.29],.30,0,0,0,{...opt,second:skin?blend(skin.accent,[1,1,1],.39):[.78,.64,.44]});
   }
   if(part!=="body"){
   let fibers=group;
   if(flex>0){
    fibers=group.slice();
    // Stretch from the ferrule, preserving the brush head's horizontal contact patch.
    fibers[5]*=1+flex/.195;
    fibers[13]-=group[5]*.385*flex/.195;
   }
   draw("brushLight",0,0,0,1,1,1,[.64,.47,.29],.19,0,0,0,{group:fibers,second:[.95,.83,.61]});
   draw("brushDark",0,0,0,1,1,1,[.50,.36,.21],.14,0,0,0,{group:fibers,second:[.79,.64,.43]});
   }
   return;
  }
  if(part==="contact")return;
  if(k==="bonito"){
   draw("peg",0,-.36,0,.30,.08,.30,[.15,.30,.37],.74,21,0,0,{...opt,second:[.31,.46,.52]});
   draw("cup",0,-.27,0,.56,.46,.56,p.body,.72,21,0,0,{...opt,second:[.87,.91,.88]});
   draw("ring",0,.014,0,.543,.015,.543,p.mark,.59,21,0,0,{...opt,second:[.31,.52,.61]});
   for(let j=0;j<21;j++){
    const a=j*2.39996,r=.11+Math.sqrt(j/20)*.29;
    const tone=[[.88,.60,.41],[.68,.37,.24],[.96,.75,.54],[.83,.52,.32]][j%4];
    draw("foldedFlake",Math.cos(a)*r,.045+(j%6)*.032,Math.sin(a)*r,.145,.045,.133,tone,.20,17,a,.18*Math.sin(a),opt);
   }return;
  }
  if(p.mesh==="cup"){
   draw("cup",0,-.22,0,.50,.63,.45,p.body,.63,16,0,0,opt);
   for(let j=0;j<9;j++){const a=j*2.4,r=.12+j%3*.078;draw(k==="cheese"?"chip":"drop",Math.cos(a)*r,-.13+(j%3)*.026,Math.sin(a)*r,k==="cheese"?.12:.066,.070,.083,p.cap,.48,17,a,0,opt)}
   draw("peg",.18,.05,-.13,.035,.73,.035,[.80,.67,.49],.78,0,.15,-.57,opt);return;
  }
  const wide=k==="sauce"?.41:.36;
  draw(p.mesh,0,0,0,wide,1.06,.34,p.body,.82,16,0,0,{...opt,second:p.body.map(v=>Math.min(1,v*1.24+.023))});
  if(k==="sauce"){
   draw("peg",0,-.22,0,.389,.30,.330,[.09,.045,.047],.42,16,0,0,opt);
   for(const y of [-.40,-.075])draw("peg",0,y,0,.397,.071,.335,p.cap,.57,16,0,0,opt);
   draw("softBox",0,-.22,.329,.30,.12,.024,[1,.83,.66],.46,0,0,0,opt);
  }
  if(k==="mayo"){
   draw("peg",0,-.05,0,.365,.32,.346,p.cap,.60,16,0,0,opt);
   draw("softBox",0,-.055,.343,.37,.23,.025,p.mark,.28,0,0,0,opt);
  }
  if(k==="cheese")draw("softBox",0,-.54,0,.39,.059,.33,[.98,.58,.029],.41,16,0,0,opt);
  draw("peg",0,p.mesh==="spiceJar"?.52:.60,0,p.mesh==="spiceJar"?.365:.22,.12,p.mesh==="spiceJar"?.35:.215,p.cap,.75,p.mesh==="spiceJar"?15:16,0,0,opt);
  if(p.mesh!=="spiceJar")draw("peg",0,.72,0,.084,.17,.082,p.cap,.61,16,0,0,opt);
  else for(let j=0;j<5;j++)draw("drop",(j-2)*.092,.586,.06*Math.cos(j),.021,.011,.021,[.15,.13,.11],.2,0,0,0,opt);
  if(k!=="sauce"&&k!=="mayo")draw("board",0,.02,.307,.24,.28,.035,p.mark,.16,0,0,0,opt);
  draw("ball",0,.035,.343,.074,.076,.017,p.cap,.31,0,0,0,opt);
  draw("board",0,-.054,.341,.135,.016,.011,p.cap,.19,0,0,0,opt);
 }
 const compactPantry=()=>w<=350||h<290;
 const pantry=["sauce","mayo","nori","bonito","mustard","cheese","mentaiko","sesame"];
 const foods=["octo","cabbage","onion","scallion"];
 const worldDepthProp=k=>pantry.includes(k);
 const forkYaw=f=>f===1?.68:Math.PI-.68, forkScale=.75*1.30, forkDockX=4.58, leftForkDockX=3.68;
 const tray=window.Takoyaki.TRAY, bin={x:-6.0,z:4.65,r:.51,y:-.05};
 const transferDock=[6.24,-.79,1.88], forkLike=k=>k==="fork"||k==="transfer";
 const batterDock=[7.25,-.158,4.13],scraperDock=[8.10,-.899,-1.82],scraperYaw=.13,scraperScale=1.2;
 const propRest=k=>k==="oil"?{size:1.42,tilt:.08}:k==="batter"?{size:1.29,tilt:0}:{size:palette[k].mesh==="cup"?.82:.73,tilt:0};
 // Read a normalized rotation from the model matrix; blend rigid poses, not mesh vertices.
 function dockOrientation(m){
  const v=i=>m[i]/Math.hypot(...m.slice(i-i%4,i-i%4+3));
  const a=v(0),b=v(4),c=v(8),d=v(1),e=v(5),f=v(9),g=v(2),h=v(6),i=v(10);
  let u;
  if(a+e+i>0){const s=2*Math.sqrt(1+a+e+i);u=[(h-f)/s,(c-g)/s,(d-b)/s,s/4];}
  else if(a>e&&a>i){const s=2*Math.sqrt(1+a-e-i);u=[s/4,(b+d)/s,(c+g)/s,(h-f)/s];}
  else if(e>i){const s=2*Math.sqrt(1-a+e-i);u=[(b+d)/s,s/4,(f+h)/s,(c-g)/s];}
  else{const s=2*Math.sqrt(1-a-e+i);u=[(c+g)/s,(f+h)/s,s/4,(d-b)/s];}
  return norm(u);
 }
 function utensilDock(kind,facing){
  if(kind==="oil")return world(7.68,-.55,1.03,1.42,1.42,1.42,0,.08);
  if(kind==="clean")return world(...scraperDock,scraperScale,scraperScale,scraperScale,scraperYaw);
  const p=kind==="transfer"?transferDock:[facing===1?-leftForkDockX:forkDockX,-.79,3.96],f=kind==="transfer"?-1:facing;
  return world(...p,forkScale,forkScale,forkScale,forkYaw(f),Math.PI/2);
 }
 function utensilReturnMatrix(p,d,q,straighten){
  if(q>=1)return d;
  const m=turnMatrix(window.Takoyaki.blendOrientation(dockOrientation(p),dockOrientation(d),straighten));
  for(const start of [0,4,8]){
   const from=Math.hypot(...p.slice(start,start+3)),to=Math.hypot(...d.slice(start,start+3)),scale=from+(to-from)*q;
   for(let i=start;i<start+3;i++)m[i]*=scale;
  }
  for(let i=12;i<=14;i++)m[i]=p[i]+(d[i]-p[i])*q;
  m[13]+=.32*Math.sin(q*Math.PI);
  return m;
 }
 function batterReturnMatrix(m,q,straighten){
  const dock=world(...batterDock,1.29,1.29,1.29);
  if(q>=1)return dock;
  const mix=(a,b,t)=>a+(b-a)*t,scale=mix(Math.hypot(m[4],m[5],m[6]),1.29,q);
  const up=norm([4,5,6].map(i=>mix(m[i]/Math.hypot(m[4],m[5],m[6]),dock[i]/1.29,straighten)));
  const side=norm(cross(up,[0,0,1])),front=cross(side,up);
  const p=[12,13,14].map(i=>mix(m[i],dock[i],q));p[1]+=Math.sin(q*Math.PI)*.32;
  return [...side.map(v=>v*scale),0,...up.map(v=>v*scale),0,...front.map(v=>v*scale),0,...p,1];
 }
 // One definition of each footprint for both the resting dock and every animated hand.
 function toolShadow(kind,facing=1,pose=null){
  const specs={batter:[.48,.43,1.55,.53],oil:[.33,.32,1.15,.49],clean:[.82,.29,.12,.44],fork:[.98,.14,.16,.43],transfer:[.96,.20,.18,.45]};
  const spec=specs[kind];if(!spec)return null;
  const dock=kind==="batter"?world(...batterDock,1.29,1.29,1.29):utensilDock(kind,facing);
  const m=pose||dock,[sx,sz,h,strength]=spec;
  const lift=Math.max(0,m[13]-dock[13]),isFork=forkLike(kind);
  const angle=kind==="clean"?Math.atan2(-m[2],m[0]):isFork?Math.atan2(-m[6],m[4]):0;
  return [m[12],m[14],sx,sz,h+lift,strength*(1-.14*Math.min(1,lift)),angle];
 }
 function freeHandPose(kind,x,y,facing=1,using=false,pan=null){
  if(!proj)return null;
  const scale=forkLike(kind)?forkScale:kind==="clean"?scraperScale:1;
  const grip=forkLike(kind)?[0,.89,0]:kind==="clean"?[.69,.062,0]:[0,0,0];
  let M=world(0,0,0,scale,scale,scale,forkLike(kind)?forkYaw(facing):kind==="clean"?scraperYaw:0,forkLike(kind)?Math.PI/2:0);
  // A held skewer translates only; the tip is projected from its unchanged mesh.
  if(using&&kind==="clean"){
   M=world(0,0,0,scale,scale,scale,.03,.10);
  }else if(using&&foods.includes(kind)){
   M=world(0,0,0,1,1,1,0,-.66);
  }
  const carryTip=kind==="clean"?[-.634,.025,0]:forkLike(kind)?[0,-1.06,0]:[0,0,0];
  const K=window.Takoyaki,workingScraper=kind==="clean"&&using;
  let gy=workingScraper?K.TOOL_PLANE_Y-(M[1]*(carryTip[0]-grip[0])+M[5]*(carryTip[1]-grip[1])):.56;
  function attach(y0){
   const g=planeAt(x,y,y0);if(!g)return false;
   for(let i=0;i<3;i++)M[12+i]=[g.x,y0,g.z][i]-(M[i]*grip[0]+M[i+4]*grip[1]+M[i+8]*grip[2]);
   return true;
  }
  if(!attach(gy))return null;
  const tip=[0,1,2].map(i=>M[12+i]+M[i]*carryTip[0]+M[i+4]*carryTip[1]+M[i+8]*carryTip[2]);
  let foot=null,contact=false;
  if(kind==="clean"&&using){
   const len=Math.hypot(M[0],M[2])||1, dims={dx:M[0]/len,dz:M[2]/len,width:.237*scraperScale,depth:.050*scraperScale,blade:true};
   contact=K.toolTouchesPan(tip[0],tip[2],dims);
   foot={...dims,y:tip[1],planar:true};
  }
  const at=project(tip[0],forkLike(kind)||kind==="clean"?tip[1]:.18,tip[2]), r=window.MarubiView.rect(stage);
  return {group:M,tip:{x:tip[0],y:tip[1],z:tip[2]},foot,contact,screen:[r.left+at[0],r.top+at[1]]};
 }
 function transferWellAt(x,y,pan){
  const t=freeHandPose("transfer",x,y,-1,true,pan);if(!t)return null;
  const r=window.MarubiView.rect(stage);
  // Each drawn steel point, rather than the pointer or wooden handle, can hook a piece.
  const hits=[];
  for(const side of [-.102,.102]){
   const [u,v]=project(t.tip.x+t.group[8]*side,t.tip.y+t.group[9]*side,t.tip.z+t.group[10]*side);
   const hit=needleAt(r.left+u,r.top+v,pan);
   if(hit)hits.push(hit);
  }
  return hits.sort((a,b)=>a.t-b.t)[0]||null;
 }
 function plateSlotAt(x,y){
  const t=freeHandPose("transfer",x,y,-1,true);
  const p=t&&planeAt(...t.screen,-.20);
  return p?window.Takoyaki.traySlot(p.x,p.z):-1;
 }
 function transferTrayAt(x,y,pan){
   const t=freeHandPose("transfer",x,y,-1,true,pan);if(!t)return -1;
   const hits=[];
   for(const side of [-.102,.102]){
    const at=project(t.tip.x+t.group[8]*side,t.tip.y+t.group[9]*side,t.tip.z+t.group[10]*side);
    for(let i=0;i<8;i++){
     if(!pan.plated?.[i])continue;
     const [sx,sz]=window.Takoyaki.trayPosition(i),center=project(sx,-.24,sz);
     const rx=Math.max(7,Math.abs(project(sx+.45,-.24,sz)[0]-center[0]));
     const ry=Math.max(7,Math.abs(project(sx,.15,sz)[1]-center[1]));
     const d=((at[0]-center[0])/rx)**2+((at[1]-center[1])/ry)**2;
     if(d<=1)hits.push([d,i]);
    }
   }
   return hits.sort((a,b)=>a[0]-b[0])[0]?.[1]??-1;
  }
  function guestAt(x,y){
  if(!proj||!Number(stage.dataset.guests))return false;
  const [cx,cy]=project(0,.61,-5.82),[edge]=project(.86,.61,-5.82);
  const [,top]=project(0,1.78,-5.89),[,bottom]=project(0,-1.12,-5.57);
  const r=window.MarubiView.rect(stage),localX=x-r.left,localY=y-r.top;
  const h=Math.max(12,(bottom-top)*.5),mid=(top+bottom)*.5;
  return ((localX-cx)/Math.max(12,Math.abs(edge-cx)))**2+((localY-mid)/h)**2<=1;
 }
 function trashAt(x,y){
  const t=freeHandPose("transfer",x,y,-1,true), p=t&&planeAt(...t.screen,bin.y);
  return !!p&&Math.hypot(p.x-bin.x,p.z-bin.z)<=bin.r;
 }
 function forkModel(group,part="all",double=false,mirror=false){
  const skin=skins[double?"transfer":"skewer"], opt={group,lux:luxe(skin),skin:mirror&&!double?-1:0};
  if(part!=="contact"){
  draw("peg",0,.44,0,.105,.80,.105,skin?.base||(double?[.13,.29,.25]:[.33,.155,.089]),skin?.gloss??.40,1,0,0,opt);
  draw("ball",0,.845,0,.105,.10,.105,skin?.accent||[.40,.21,.115],.38,1,0,0,opt);
  draw("peg",0,.015,0,.096,.10,.096,skin?blend([.64,.72,.77],skin.accent,.46):[.64,.72,.77],.94,4,0,0,opt);
  }
  const steel=part==="contact"?"steelTip":part==="body"?"steelShaft":"steelPick";
  if(double){
   if(part!=="contact")draw("softBox",0,-.126,0,.10,.24,.24,[.65,.73,.77],.91,4,0,0,opt);
   for(const v of [-.102,.102])draw(steel,0,-.59,v,.031,.94,.031,[.76,.84,.87],.98,4,0,0,opt);
  }else draw(steel,0,-.53,0,.027,1.06,.027,[.72,.79,.82],.98,4,0,0,opt);
 }
 function scraperModel(group,part="all"){
  const skin=skins.scraper,opt={group,lux:luxe(skin)};
  if(part!=="body"){
  draw("softBox",-.29,.043,0,.67,.084,.49,skin?blend([.86,.90,.87],skin.accent,.50):[.86,.90,.87],.28,0,0,0,{...opt,second:skin?.accent||[1,.98,.91]});
  draw("softBox",-.55,.015,0,.23,.036,.47,skin?blend([.95,.96,.91],skin.accent,.46):[.95,.96,.91],.21,0,0,0,opt);
  }
  if(part!=="contact"){
  draw("softBox",.34,.046,0,.67,.089,.151,skin?.base||[.27,.64,.75],skin?.gloss??.58,0,0,0,{...opt,second:skin?.accent||[.59,.84,.90]});
  draw("ring",.69,.062,0,.084,.034,.084,skin?.accent||[.29,.68,.77],.59,0,0,0,opt);
  }
 }
 function foodTub(name,group,lift=0){
  const skin=skins.stock;
  // Lift the insert with the display pile so the front rim does not hide selected food.
  const fillLift=.24*lift;
  draw("tub",0,0,0,.75,.51,.76,skin?.base||[.41,.58,.63],skin?.gloss??.91,skin?30:16,0,0,{group,second:skin?.accent||[.70,.85,.88],skin:skin?.material,lux:luxe(skin)});
  draw("board",0,-.174+fillLift,0,.51,.031,.51,skin?toned(skin.base,.85):[.33,.50,.54],.64,16,0,0,skin?{group,second:skin.accent,lux:luxe(skin)}:{group});
  const traySampler=hitSampler;
  if(lift>0)hitSampler=null; // Keep the selected outline on the container, not on food pieces.
  for(let j=0;j<(name==="octo"?7:16);j++){
   const a=j*2.39996,R=.10+Math.sqrt(j/(name==="octo"?6:15))*(name==="octo"?.32:.42);
   ingredient(name,Math.cos(a)*R,-.04+(j%3)*.035+fillLift,Math.sin(a)*R,j,name==="octo"?.98:1.22,group);
  }
  hitSampler=traySampler;
 }
  const stockSpot=i=>[-(5.75+(i%2)*1.82),(i<2?-.16:2.13)+.72];
 // Center each pair of left-side jars on the same axis as the ingredient trays.
 const pantrySpot=i=>{
  const slot=i%4,column=6.66+(slot%2?1:-1)*.89;
  // Both sides share the same two columns and two rows, mirrored at the pan center.
  return [i<4?-column:column,-4.36+Math.floor(slot/2)*1.69+(slot>=2?.72:0)];
 };
 function fireBank(heat,now){
  const h=Math.pow(Math.max(0,Math.min(1,heat/(window.Takoyaki.MAX_HEAT||250))),.66);
  const span=2*h;
  canvas.dataset.fireScale=h.toFixed(4);
  canvas.dataset.fireHeight=h>0?(.031+.115*span).toFixed(4):"0.0000";
  if(h<=0)return;
  const phase=reduce.matches?0:now/170;
  for(let i=-2;i<=2;i++){
   const k=Math.abs(i), sway=Math.sin(phase+k*.85)*Math.sign(i),pulse=Math.sin(phase*1.19+k*.67);
   const x=i*.60+sway*(.014+.036*h),y=-.355+.053*span+(pulse+1)*.006,z=2.37;
   const tone=[.98,.31+.16*h,.075];
   draw("fireGlyph",x,y,z,.041+span*.069,.031+.115*span+.007*pulse,1,tone,.30,22,0,-sway*.26);
   draw("fireGlyph",x,y-.023,z+.003,.024+.044*span,.014+.075*span,1,[1,.81,.30],.34,22,0,-sway*.22);
  }
 }
 const forming=Array(8).fill(null),easeFold=v=>{const q=Math.max(0,Math.min(1,v));return q*q*(3-2*q);};
 function foldState(p,i,now){
  const pool=window.Takoyaki.wellBatterSurface(p);
  if(!p.batter||p.served){forming[i]=null;return {lift:1,close:1,fold:0,pool:null,mass:0};}
  let f=forming[i];
  if(pool){forming[i]={p,pool,active:false,half:false,turned:false,start:now,closeStart:now,mass:p.batter,massAt:now};return {lift:1,close:0,fold:0,pool,mass:p.batter};}
  if(!f||f.p!==p)f=forming[i]={p,pool:null,active:true,half:p.half&&!p.turns,turned:!!p.turns,start:now-1000,closeStart:now-1000,mass:p.batter,massAt:now};
  else if(!f.active){f.active=true;f.start=now;f.closeStart=p.turns?now+150:Infinity;}
  else if(!f.turned&&p.turns)f.closeStart=now;
  f.half=p.half&&!p.turns;f.turned=!!p.turns;
  const lift=reduce.matches?1:easeFold((now-f.start)/390),close=!p.turns?0:reduce.matches?1:easeFold((now-f.closeStart)/600);
  // A formed ball grows over several frames rather than ballooning the instant
  // the model absorbs the retained batter; no mass or scoring rule is changed.
  const dt=Math.min(100,Math.max(0,now-(f.massAt??now)));f.massAt=now;
  const previous=f.mass??p.batter;
  f.mass=reduce.matches||!p.turns||p.batter<=previous? p.batter:previous+(p.batter-previous)*(1-Math.exp(-dt/470));
  if(Math.abs(p.batter-f.mass)<.002)f.mass=p.batter;
  return {lift,close,fold:Math.round(lift*8)/8,pool:f.pool,mass:f.mass};
 }
 function blendOrientation(q,t){const sign=q[3]<0?-1:1,a=q.map((v,i)=>v*sign*t+(i===3?1-t:0)),len=Math.hypot(...a)||1;return a.map(v=>v/len);}
 function drawTrayBoard(traySkin){
  draw("board",0,-.72,tray.midZ,tray.halfX,.15,tray.halfZ,traySkin?.base||[.53,.30,.16],traySkin?.gloss??.56,18,0,0,traySkin?{second:traySkin.accent,lux:luxe(traySkin)}:null);
  for(const s of [-1,1]){
   draw("board",0,-.56,tray.midZ+s*(tray.halfZ-.058),tray.halfX,.19,.058,traySkin?.accent||[.84,.55,.28],.57,18,0,0,traySkin?{lux:luxe(traySkin)}:null);
   draw("board",s*(tray.halfX-.07),-.56,tray.midZ,.07,.19,tray.halfZ,traySkin?toned(traySkin.accent,.91):[.75,.49,.25],.54,18);
  }
 }
  function drawPlated(p,x,y,z,row){
   const q=p.visualOrientation||p.orientation||window.Takoyaki.fromSpin(p.spin), round=p.roundness||0;
   const sx=.417-.032*round,sy=.279+.115*round,sz=.401-.016*round,rough=.32-.22*round;
   const group=mult(world(x,y+(sy-.38)*.48,z,1,1,1),turnMatrix(q));
   draw("ball",0,0,0,sx,sy,sz,doughTint(p),.62,14,0,0,{row,thermal:window.Takoyaki.surfaceToast(p),group,skin:Math.max(.56,p.gel||0),rough,seed:p.seed});
   for(const it of p.scatter||[])if(it.anchor)seatedIngredient(it,[sx,sy,sz],1,group,.76,doughTint(p),p.gel||0,1);
   return {q,sx,sy,sz,group,rough};
  }
 function render(pan,heat,angle,zoom,now,liquid,effect,bodies=[],loose=[],hand=null,otherHands=[]){
 const hands=hand?[...otherHands,hand]:otherHands;
 const hasHand=(kind,facing)=>hands.some(h=>h.kind===kind&&(facing==null||h.facing===facing));
  const r=window.MarubiView.rect(stage);if(!r.width||!r.height)return;
  const viewScale=window.MarubiView.scale(),scalePref=devicePixelRatio||1;
   const quality=document.body.dataset.renderQuality||'high',qualityFactor=quality==='medium'?.75:quality==='low'?.55:1;
  const reaction=stage.dataset.guestReaction||"", reactionAge=Math.max(0,now-(Number(stage.dataset.guestReactionAt)||now)), exits=stage.dataset.guestReactionExit==="true";
  const motion=!!reaction&&!reduce.matches, movePhase=motion?Math.floor(reactionAge/49):0;
  const equipped=Object.values(skinKey).map(key=>stage.dataset[key]||"0");
  const pickedSeason=stage.dataset.seasonPicked||"";
  const liftFraction=pickedSeason?(reduce.matches?1:Math.min(1,Math.max(0,(now-Number(stage.dataset.seasonPickedAt||now))/210))):0;
  const liftAmount=1-(1-liftFraction)**3;
  const pickedStock=stage.dataset.selectedStock||"";
  const stockFraction=pickedStock?(reduce.matches?1:Math.min(1,Math.max(0,(now-Number(stage.dataset.stockPickedAt||now))/210))):0;
  const stockLift=1-(1-stockFraction)**3;
  const formingNow=pan.map((p,i)=>foldState(p,i,now)),folds=formingNow.map(f=>f.fold);
  const motionKey=formingNow.map(f=>[Math.round(f.lift*60),Math.round(f.close*60),Math.round(f.mass*180)]);
  const key=JSON.stringify([motionKey,fasciaState(),pickedSeason,Math.round(liftAmount*28),pickedStock,Math.round(stockLift*28),equipped,reaction,stage.dataset.guestReactionAt,exits,movePhase,r.width,r.height,scalePref,viewScale,quality,heat,heat>0&&!reduce.matches?Math.floor(now/47):0,angle,zoom,hands.map(h=>[h.kind,h.x-r.left,h.y-r.top,h.inside,h.visible,h.facing,h.returning&&Math.round(h.returning.q*200),h.returningTool&&Math.round(h.returningTool.q*200)]),Array.from(stage.querySelectorAll(".order-ticket"),b=>b.dataset.order),stage.dataset.guests,stage.dataset.guestQueue,stage.dataset.guestAcc,stage.dataset.lantern,stage.dataset.renderer,stage.dataset.sesame,loose.map(s=>[s.x,s.z,s.y,s.size,s.pile,s.batterCoat,Math.round((s.cooked||0)*80),Math.round((s.toast||0)*80)]),bodies.map(b=>[b.kind,b.i,b.key,Math.round(b.age*60)]),effect?.kind,effect?.key,effect?.slot,Math.max(0,effect?Math.floor((now-effect.start)/16):0),stage.dataset.deliverySlot,stage.dataset.deliveryX,stage.dataset.deliveryY,pan.plated?.map(p=>p&&[p.seed,p.contactRevision,p.dress,p.dressCount]),pan.carried?.seed,pan.map(p=>[p.batter,p.wellInflow,p.lifted,p.overflow,Math.round((p.spillReach||0)*160),p.spillVector,p.spillLanes?.map(v=>[v.index,Math.round(v.mass*220),Math.round(v.run*170)]),p.half,Math.floor((p.refilled||0)*120),Math.floor((p.freshCoat||0)*80),p.coatAnchor,p.coatUp,Math.round((p.coatRun||0)*40),Math.floor((p.seam||0)*80),Math.floor((p.closing||0)*70),p.bridges,p.oil,Math.floor((p.oilFilm||0)*20),Math.floor((p.form||0)*90),Math.floor((p.roundness||0)*140),Math.floor((p.gel||0)*50),p.scatter?.map(s=>[s.dx,s.dz,s.size,s.pile,s.anchor,s.batterCoat,Math.round((s.cooked||0)*80),Math.round((s.toast||0)*80)]),p.side,Math.floor((p.filmBrown||0)*70),p.contactRevision,p.seed,p.heat.map(h=>Math.floor(h*5)),p.turns,p.served,p.fill,p.dress,p.dressCount,(p.visualOrientation||p.orientation||p.spin).map(n=>Math.round(n*300)),Math.round(p.tempPlate)]) , liquid?.state.tilt>.014||liquid?.state.drops.length||liquid?.state.rings.length ? Math.floor(now/16):0,liquid?.state.wipeRevision||0,liquid?.state.oilRevision||0,liquid?.state.spots.map(s=>[s.k,s.j,s.well,Math.round((s.vx||0)*100),Math.round((s.vz||0)*100),Math.round((s.gel||0)*35),Math.round((s.brown||0)*70),Math.round(s.size*120),Math.round(s.v*45),Math.round(s.x*120),Math.round(s.z*120),Math.round(s.y*120),Math.round(s.mass*160),Math.round((s.settle||0)*120)])]);
  uploadTint(liquid?.state);if(last===key)return false;last=key;w=r.width;h=r.height;draws=0;spills=0;uploadMap(pan);
  skins=Object.fromEntries(Object.entries(skinKey).map(([slot,key])=>{
   const id=Number(stage.dataset[key])||0;return [slot,id?window.MarubiSkins?.get?.(slot,id):null];
  }));
  const {floor,screen,griddle,tray:traySkin,table}=skins;

  const servingKey=effect?.key??effect?.k, servingSlot=effect?.slot??effect?.i;
  const servingAge=effect?now-effect.start:Infinity;
  const servingVisible=["serve-spice","dress"].includes(effect?.kind)&&servingAge>=0&&servingAge<660;
  const liftedSeasoning=effect?.kind==="serve-spice"&&servingVisible&&pan.plated?.[servingSlot]?servingKey:null;
  const oilWells=new Set((liquid?.state.spots||[]).filter(v=>v.k==="oil"&&(v.well||v.brush)).map(v=>v.j));
  const physicalW=w*viewScale,physicalH=h*viewScale;
  const small=physicalW<700, area=physicalW*physicalH, budget=small?1_180_000:2_500_000;
  const hardwareLimit=Math.min(maxRenderbuffer,2600);
  const desired=Math.min(small?2.05:2.15,Math.max(small?1.42:1.52,scalePref));
  const dpr=Math.max(.75,Math.min(desired,Math.sqrt(budget/area),hardwareLimit/Math.max(physicalW,physicalH)))*qualityFactor;
  const vw=Math.max(1,Math.round(physicalW*dpr)),vh=Math.max(1,Math.round(physicalH*dpr));
  if(canvas.width!==vw||canvas.height!==vh){canvas.width=vw;canvas.height=vh}
  canvas.dataset.pixelScale=dpr.toFixed(2);canvas.dataset.renderQuality=quality;canvas.dataset.renderPixels=String(vw*vh);
  const nextCamera=[w,h,angle,zoom].join(":");
  if(cameraKey!==nextCamera){cameraKey=nextCamera;stage.dataset.outlineWidth=String(w);stage.dataset.outlineHeight=String(h);
  const deg=angle*Math.PI/180;
  const referenceAspect=16/9;
  const frameWidth=Math.min(w,h*referenceAspect),frameHeight=frameWidth/referenceAspect;
  const dx=(w-frameWidth)*.5,dy=(h-frameHeight)*.5,margin=frameWidth/1490;
  const lens=projection(referenceAspect);
  // Open the projection around the fixed composition, using the same scale
  // for both axes and the same projection for point picking.
  for(let i=0;i<16;i+=4){lens[i]*=frameWidth/w;lens[i+1]*=frameHeight/h;}
  let dist=zoom?14.3:16.1;
  const silhouettes=[[-8.40,-.92,3.05],[-8.40,-.37,3.05],[-8.55,-.21,-.91],[8.64,-.92,1.70],[8.64,-.35,1.70],[8.64,.69,.50],
   [7.92,.46,-4.52],[-7.92,.46,-4.52],[-6.46,-.87,4.78],[6.46,-.87,4.78],[-3.85,-.62,4.76],[3.85,-.62,4.76],
   [-7.02,-.88,5.51],[7.76,-.92,4.61],[7.53,.91,4.25],[8.95,-.84,-1.81]];
  for(let attempt=0;attempt<15;attempt++){
   cam=[Math.sin(deg)*dist*.68,dist*.60,Math.cos(deg)*dist*.78];
   proj=mult(lens,look(cam,[0,.47,.43]));
   if(silhouettes.every(a=>{const [x,y]=project(...a);return x>=dx+12*margin&&x<=dx+frameWidth-12*margin&&y>=dy+10*margin&&y<=dy+frameHeight-17*margin;})&&[...[-tray.halfX,0,tray.halfX]].every(x=>project(x,-.78,tray.midZ+tray.halfZ)[1]<=dy+frameHeight-34*margin))break;
   dist*=1.058;
  }
  }
  hitLayout=cameraKey;hitSelection=Object.create(null);
  if(pickedSeason)hitSelection["[data-prop="+pickedSeason+"]"]=String(Math.round(liftAmount*28));
  if(pickedStock)hitSelection["[data-stock="+pickedStock+"]"]=String(Math.round(stockLift*28));
  gl.viewport(0,0,vw,vh);gl.clearColor(.28,.275,.285,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniformMatrix4fv(loc.vp,false,proj);gl.uniform3fv(loc.eye,cam);current="";
  draw("box",0,-1.72,0,44,.15,38,[.095,.087,.083],.16,3);
  draw("tiledFloor",0,-1.64,0,1,1,1,floor?.base||[.33,.36,.41],floor?.gloss??.67,floor?25:20,0,0,{second:floor?.accent||[.68,.65,.60],skin:floor?.material,lux:luxe(floor)});
  draw("box",0,3.15,-8.12,25,9,.40,screen?toned(screen.base,.54):[.102,.075,.153],.36,8,0,0,{second:screen?toned(screen.accent,.64):[.48,.20,.60]});
  const jewel=[[.105,.27,.33],[.24,.11,.36],[.105,.27,.24],[.31,.13,.28],[.105,.25,.34]];
  const reflection=[[.23,.68,.82],[.65,.40,.90],[.45,.79,.64],[.90,.49,.65],[.39,.58,.86]];
  const brass=[.71,.44,.21];
  for(let i=0;i<5;i++){
   const x=(i-2)*4.15, face=screen?blend(screen.base,screen.accent,(i%2?.15:.05)+i*.033):jewel[i], trim=screen?.accent||reflection[i];
   draw("board",x,1.82,-7.74,1.99,3.0,.10,screen?toned(trim,.73):brass,.87,15,0,0,{second:screen?blend(trim,[1,1,1],.40):[.95,.72,.40]});
   draw("board",x,1.82,-7.62,1.94,2.92,.06,face,screen?.gloss??.84,screen?26:8,0,0,{second:trim,skin:screen?.material,lux:luxe(screen)});
   draw("box",x,-.29,-7.50,3.91,.027,.11,trim,.64);
   for(const dx of [-1,1]){
    draw("box",x+dx*1.99,1.66,-7.45,.12,5.63,.16,[.22,.105,.16],.52);
    draw("box",x+dx*1.93,1.66,-7.32,.031,5.58,.029,[.84,.61,.33],.89,15);
   }
   if(i%2===0){
    draw("board",x,1.98,-7.39,.33,.61,.056,[.70,.44,.23],.83,15);
    draw("peg",x,1.99,-7.28,.085,.83,.067,[.98,.76,.43],.88,15);
   }
  }
  for(const y of [-.90,-.34,3.82,4.35])draw("box",0,y,-7.39,24.1,.05,.071,y<0?[.67,.46,.26]:[.84,.69,.47],.85,15);
  for(const x of [-5.9,5.9]){
   draw("peg",x,3.56,-5.85,.025,.80,.025,[.74,.50,.30],.78,15);
   draw("ball",x,2.78,-5.85,.28,.48,.28,[.98,.62,.35],.72,19,0,0,{second:[1,.78,.56]});
   for(const y of [2.54,2.99])draw("ring",x,y,-5.85,.29,.073,.29,brass,.86,15);
  }
  // Decorative rear shelves, glazed serviceware and tea vessels remain off the work surface.
  for(const side of [-1,1]){
   const x=side*7.72, z=-7.02,y=.98;
   draw("board",x,y,z,2.58,.105,.62,[.36,.19,.12],.64,18,0,0,{second:[.59,.31,.16]});
   draw("board",x,y-.07,z+.5,2.59,.035,.055,[.64,.43,.24],.72,15);
   for(const d of [-.77,.77])draw("softBox",x+d,y-.22,z,.082,.34,.16,[.36,.24,.14],.49,18);
   for(let j=0;j<3;j++){
    const u=x+(j-1)*.74,col=[[.21,.53,.46],[.86,.76,.52],[.32,.42,.64]][side===1?2-j:j];
    draw("cup",u,y+.16,z+.10,.34,.62,.31,col,.69,21,0,0,{second:col.map(a=>Math.min(1,a*.8+.19))});
    draw("ring",u,y+.24,z+.10,.29,.042,.27,[.82,.72,.50],.55,15);
   }
   draw("squeeze",x+side*1.32,y+.30,z-.05,.27,.55,.27,[.42,.63,.51],.66,21,0,0,{second:[.80,.91,.74]});
   draw("ball",x+side*1.32,y+.59,z-.05,.12,.07,.12,[.84,.58,.30],.74,15);
   draw("ball",side*5.9,2.77,-5.85,.17,.34,.18,[1,.79,.47],.76,19,0,0,{second:[1,.89,.64]});
  }
  const tableKind={solid:27,gradient:28,marble:29}[table?.finish]??27;
  const tableFinish=table?{second:table.accent,skin:table.material,lux:luxe(table)}:null;
  draw("tableTop",0,-1.18,.05,9.13,.41,5.53,table?toned(table.base,.67):[.06,.14,.135],table?.gloss??.67,table?tableKind:7,0,0,tableFinish);
  draw("tableTop",0,-1.057,.05,9.16,.044,5.57,table?.accent||[.72,.48,.23],.89,15,0,0,table?{second:table.base,lux:luxe(table)}:null);
  draw("tableTop",0,-.97,.05,9.15,.09,5.55,table?.base||[.08,.23,.18],table?.gloss??.86,table?tableKind:7,0,0,tableFinish);
  // Props keep the same physical worktop coordinates on the inset marble ledges.
  // Contact shadows fall on the same slab, without raised trim or harsh borders.
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
  // Compact contact-cast footprint; use the same matrix and shape at rest, in the hand and on return.
  const shadeAt=(x,z,sx,sz,height,strength,angle=0)=>{
   const [cx,cz,rx,rz]=shadowFootprint(x,z,sx,sz,height);
   draw("shade",cx,-.916,cz,rx,1,rz,[.027,.031,.037],strength,9,angle);
  };
  const shadowTool=(kind,facing,m)=>{const footprint=toolShadow(kind,facing,m);if(footprint)shadeAt(...footprint);};
  shadeAt(0,PAN_CZ,4.53,2.48,1.10,.49);
  shadeAt(0,PAN_CZ,4.53,2.48,.10,.20);
  shadeAt(0,tray.midZ,tray.halfX,tray.halfZ,.30,.49);
  if(!hasHand("transfer"))shadowTool("transfer",-1);
  for(let i=0;i<4;i++){const [x,z]=stockSpot(i),lift=pickedStock===foods[i]?stockLift:0;shadeAt(x,z+.12*lift,.75,.76,.51+.29*lift,.49);}
  for(let i=0;i<8;i++){
   const k=pantry[i];if(i===7&&stage.dataset.sesame!=="true"||hand?.kind===k||liftedSeasoning===k)continue;
   const [x,z]=pantrySpot(i),lift=pickedSeason===k?liftAmount:0,isCup=palette[k].mesh==="cup";
   shadeAt(x,z+.12*lift,isCup?.40:.29,isCup?.40:.29,(isCup?.39:.88)+.29*lift,isCup?.43:.48);
  }
  if(!hasHand("batter")&&(!liquid?.state.tilt||liquid.state.tilt<.10))shadowTool("batter",1);
  if(!hasHand("oil"))shadowTool("oil",1);
  if(!hasHand("clean"))shadowTool("clean",1);
  shadeAt(bin.x,bin.z,.54,.54,.84,.49);
  for(const f of [1,-1])if(!hasHand("fork",f))shadowTool("fork",f);
  const returnMatrices=new Map();
  for(const hnd of hands){
   const {kind,x,y,facing,inside}=hnd;
   if(hnd.visible===false&&!hnd.returning&&!hnd.returningTool)continue;
   const pose=kind==="oil"?heldBrushPose(x,y,pan):palette[kind]?toolPose(kind,x,y,inside,pan):freeHandPose(kind,x,y,facing,kind==="clean"||inside,pan);
   if(!pose?.group)continue;let m=pose.group;
   if(hnd.returningTool){m=utensilReturnMatrix(m,utensilDock(kind,facing),hnd.returningTool.q,hnd.returningTool.straighten);returnMatrices.set(hnd,m);}
   if(hnd.returning){m=batterReturnMatrix(m,hnd.returning.q,hnd.returning.straighten);returnMatrices.set(hnd,m);}
   if(Math.abs(m[12])>9.15||Math.abs(m[14]-.05)>5.55)continue;
   if(forkLike(kind)||["clean","oil","batter"].includes(kind))shadowTool(kind,facing,m);
   else if(foods.includes(kind))shadeAt(m[12],m[14],.22,.20,Math.max(.10,m[13]+.94),.35);
   else if(palette[kind]){const cup=palette[kind].mesh==="cup";shadeAt(m[12],m[14],cup?.40:.29,cup?.40:.29,Math.max(.12,m[13]+.94)+(cup?.39:.88),.42);}
  }
  gl.depthMask(true);gl.disable(gl.BLEND);
  canvas.dataset.groundShadows="soft";
  draw("board",0,-.81,PAN_CZ,4.53,.28,2.48,griddle?toned(griddle.base,.56):[.20,.090,.10],.71,15);
  draw("board",0,-.75,PAN_CZ,4.52,.21,2.43,griddle?.base||[.55,.17,.21],griddle?.gloss??.87,15,0,0,{second:griddle?.accent||[.89,.37,.23],lux:luxe(griddle)});
  const plateWarmth=Math.max(0,Math.min(1,(pan.reduce((v,p)=>v+p.tempPlate,0)/8-100)/150));
  draw("iron",0,0,0,1,1,1,griddle?blend([.26+plateWarmth*.055,.277+plateWarmth*.016,.29-plateWarmth*.022],griddle.accent,.42):[.26+plateWarmth*.055,.277+plateWarmth*.016,.29-plateWarmth*.022],.30,10);
  const F=window.Takoyaki.FASCIA;
  draw("board",0,F.rowY,F.fireDepth,F.fire,.21,.10,[.17,.11,.10],.36);
  const fasciaCenter=x=>[.22,-.66].map(y=>project(x,y,PAN_BACK)[1]).reduce((a,b)=>a+b,0)*.5;
  const stageHeat=stage.querySelector("#stageHeat"),thermal=stage.querySelector("#thermalReading"),advice=stage.querySelector("#heatAdvice"),plated=stage.querySelector("#count");
  const [lx,ly]=project(-F.edge,F.rowY,F.rowZ),[rx,ry]=project(F.edge,F.rowY,F.rowZ),[cx,cy]=project(F.dial,F.rowY,F.rowZ);
  const [cl]=project(F.dial-.34,F.rowY,F.rowZ),[cr]=project(F.dial+.34,F.rowY,F.rowZ);
  const L=window.Takoyaki.fasciaLayout(lx,rx,cx,Math.abs(cr-cl)*1.05);
  const yAt=x=>ly+(ry-ly)*(x-lx)/Math.max(1,rx-lx);
  if(stageHeat){
   stageHeat.style.setProperty("--grill-size",L.size+"px");
   stageHeat.style.left=L.dial+"px";stageHeat.style.top=yAt(L.dial)+"px";
   stage.dataset.heatBadgePlacement="iron-fascia";
   stageHeat.dataset.fireLineY=yAt(L.dial).toFixed(3);
  }
  for(const [node,x,space,align,edge] of [[advice,L.start,L.adviceWidth,"left",-F.edge],[thermal,L.end,L.thermalWidth,"right",F.edge]]){
   if(!node)continue;
   node.style.left=x+"px";node.style.top=fasciaCenter(edge)+"px";
   node.style.setProperty("--fascia-slot",space+"px");
   node.dataset.edge=align;node.dataset.compact=String(space<(align==="left"?142:77));
  }
  if(plated){
   const front=tray.midZ+tray.halfZ,[x]=project(0,-.78,front), edge=Math.max(...[-tray.halfX,0,tray.halfX].map(u=>project(u,-.78,front)[1]));
   plated.style.left=x+"px";plated.style.top=(edge+7)+"px";
   plated.dataset.trayEdge=edge.toFixed(2);
  }
  fireBank(heat,now);

  const guests=Number(stage.dataset.guests)||0;
  const orderButtons=stage.querySelectorAll(".order-ticket"), guestQueue=stage.dataset.guestQueue?.split(",").map(Number),guestAcc=stage.dataset.guestAcc?.split(",").map(Number);
  for(let i=0;i<guests+(reaction&&exits?1:0);i++){
   const departing=i>=guests,mood=departing||i===0&&!exits?reaction:"";
   const wave=motion?Math.sin(reactionAge*.018)*Math.max(.21,1-reactionAge/1650):0;
   const button=i===0&&!departing?orderButtons[0]:null,gx=departing?2.95+(motion?Math.min(.57,reactionAge/2400):0):-i*3.12,z=-6.12;
   const person=Math.max(0,(departing?Number(stage.dataset.guestReactionAvatar):(guestQueue?.[i]??(Number(button?.dataset.customer)||i)))%10);
   const model=window.MarubiStall?.guestStyle(person);
   if(model){
    const hex=n=>[1,3,5].map(k=>parseInt(n.slice(k,k+2),16)/255), mix=(a,b,w)=>a.map((v,k)=>v+(b[k]-v)*w);
    const coat=hex(model.body),a=hex(model.accent), dark=hex(model.trim), skin=hex(model.skin), hair=hex(model.hair);
    const seam=mix(coat,[.04,.04,.078],.30),trim=mix(a,[1,.87,.72],.19), hairLight=mix(hair,[.64,.38,.33],.26);
    const egg=(x,y,d,sx,sy,sz,c,g=.24,k=0,rz=0,opt)=>draw("guestOval",gx+x,y,z+d,sx,sy,sz,c,g,k,0,rz,opt);
    const skinPart=(x,y,d,sx,sy,sz,c=skin)=>egg(x,y,d,sx,sy,sz,c,.28,23);
    const knit=(x,y,d,sx,sy,sz,c=coat,rz=0)=>egg(x,y,d,sx,sy,sz,c,.22,24,rz);
    knit(0,-.49,.04,.76,.89,.49);
    skinPart(0,.21,.17,.24,.23,.23);
    const hands=[];
    for(const side of [-1,1]){
     if(!mood){
      knit(side*.66,-.31,.27,.27,.64,.32,model.i===2?a:coat,-side*.23);
      knit(side*.72,-.55,.49,.20,.18,.15,model.i===2?dark:seam);
      hands.push([side*.71,-.58,.62]);
     }else{
      const happy=mood==="happy", shoulder=[side*.50,-.07,.25];
      const elbow=happy?[side*(.89+wave*.07),.43+wave*.05,.35]:[side*.93,-.48,.46];
      const wrist=happy?[side*(.97+wave*.15),1.29+wave*.14,.43]:[side*.52,-.65,.60];
      function segment(a,b,width,c){
       const dx=b[0]-a[0],dy=b[1]-a[1];
       knit((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,width,Math.hypot(dx,dy)*.58+.07,width,c,Math.atan2(-dx,dy));
      }
      segment(shoulder,elbow,.22,model.i===2?a:coat);segment(elbow,wrist,.155,coat);hands.push(wrist);
     }
     skinPart(...hands.at(-1),.155,.148,.132);
    }
    const band=(x,y,d,sx,sy,c,rz=0)=>egg(x,y,d,sx,sy,.047,c,.22,24,rz);
    const notch=(x,y,rz,c=a)=>band(x,y,.487,.142,.058,c,rz);
    const button=(x,y,c=trim)=>egg(x,y,.537,.027,.027,.017,c,.35);
    switch(model.i){
     case 0:
     case 6:
      knit(0,-.34,.455,.28,.62,.125,a);
      for(const sign of [-1,1]){
       notch(sign*.27,-.055,sign*.66);band(sign*.28,-.38,.50,.126,.027,trim);
       band(sign*.18,-.48,.51,.023,.415,seam,sign*.065);
      }for(const y of [-.2,-.37,-.53])button(0,y,seam);break;
     case 1:
      knit(0,.09,.22,.42,.29,.30,dark);knit(0,-.49,.48,.28,.19,.08,seam);
      for(const sign of [-1,1])band(sign*.135,-.19,.56,.014,.207,a,sign*.1);
      break;
     case 2:
      knit(0,-.034,.25,.42,.082,.26,dark);band(0,-.48,.501,.021,.46,a);
      for(const sign of [-1,1]){band(sign*.40,-.48,.46,.12,.03,a,sign*.31);band(sign*.67,-.53,.56,.107,.021,a);}
      for(const y of [-.22,-.4,-.58])button(.065,y);break;
     case 3:
      for(let j=0;j<4;j++)band(0,-.22-j*.145,.493,.49-j*.035,.031,j%2?a:dark,.025);break;
     case 4:
      for(const sign of [-1,1])notch(sign*.13,.08,sign*.68);
      band(0,-.28,.523,.065,.32,dark,-.07);egg(0,-.019,.53,.068,.069,.037,dark);break;
     case 5:
      knit(0,-.62,.48,.36,.32,.103,dark);
      for(const sign of [-1,1]){band(sign*.23,-.22,.51,.066,.29,dark,-sign*.14);button(sign*.23,-.42);}
      band(0,-.56,.570,.17,.041,a);break;
     case 7:
      for(const sign of [-1,1]){notch(sign*.23,-.019,sign*.62,a);band(sign*.27,-.049,.526,.14,.024,dark,sign*.62);}
      egg(0,-.18,.543,.09,.074,.037,a);notch(-.056,-.29,.74,a);notch(.056,-.29,-.74,a);break;
     case 8:
      knit(0,.105,.245,.32,.155,.25,a);
      for(let j=0;j<5;j++)band((j-2)*.155,-.41,.496,.021,.29,mix(coat,a,.30),.04);break;
     case 9:
      knit(0,.054,.235,.30,.12,.27,dark);
      band(0,-.42,.537,.029,.455,dark);
      for(const sign of [-1,1]){band(sign*.41,-.32,.47,.143,.036,a,sign*.26);band(sign*.33,-.47,.491,.097,.025,a,sign*.66);}
      button(.055,-.17,trim);break;
    }
    const faceY=.89,faceZ=.075,fx=.674,fy=.653,fz=.604;
    skinPart(0,faceY,faceZ,fx,fy,fz);
    const surface=(x,y)=>faceZ+fz*Math.sqrt(Math.max(.02,1-(x/fx)**2-((y-faceY)/fy)**2));
    const pigment=mix(skin,[1,.22,.34],.34), line=[.27,.11,.16], iris=mix(hair,[.13,.082,.12],.48);
    const path=(coords,c,width=.019,offset=.010)=>{
     for(let j=2;j<coords.length;j+=2){
      const x=(coords[j-2]+coords[j])/2,y=(coords[j-1]+coords[j+1])/2,dx=coords[j]-coords[j-2],dy=coords[j+1]-coords[j-1];
      egg(x,y,surface(x,y)+offset,Math.hypot(dx,dy)*.57+width,width,.025,c,.22,0,Math.atan2(dy,dx));
     }
    };
    const e=mood==="happy"?{left:0,right:0,tilt:0,mouth:[.235,.101],teeth:true}:mood==="angry"?{left:.63,right:.63,tilt:-.02,mouth:[-.16,-.29,0,-.212,.16,-.29]}:model.face;
    for(const sign of [-1,1]){
     skinPart(sign*.65,.84,.045,.124,.172,.148);
     skinPart(sign*.721,.845,.158,.05,.085,.049,pigment);
     const x=sign*.236, ey=.902+(sign===1?e.tilt*.35:0), height=sign<0?e.left:e.right;
     const browY=ey+.154+(model.i===2?.043:0)+(model.i===6&&sign===1?.046:0);
     if(mood==="angry")path([x-.082,browY-.05-sign*.045,x+.082,browY-.05+sign*.045],hair,.027,.015);
     else path([x-.077,browY-.015-sign*e.tilt,x,browY+.015,x+.077,browY-.014+sign*e.tilt],hair,.017,.015);
     if(height){
      egg(x,ey,surface(x,ey)+.006,.082,.077*height,.037,[.998,.923,.857],.17);
      const look=x+(model.i===6?.018:model.i===8?-.016:0);
      egg(look,ey,surface(x,ey)+.041,.054,.066*height,.018,iris,.40);
      egg(look-.015,ey+.027*height,surface(x,ey)+.056,.014,.017,.009,[1,.97,.92],.1);
      egg(look+.017,ey-.026*height,surface(x,ey)+.053,.007,.009,.008,[.87,.70,.61],.1);
     }else path([x-.074,ey-.013,x,ey+.033,x+.074,ey-.013],line,.016,.015);
     const cx=sign*.392,cy=.766;
     // Flush satin highlights rather than raised seams or rough food textures.
     egg(cx,cy,surface(cx,cy)-.019,.092,.048,.026,pigment,.11,23,sign*.16);
    }
    skinPart(0,.799,surface(0,.799)+.008,.058,.048,.042,mix(skin,pigment,.15));
    if(e.mouth.length===2){
     const my=faceY-.255,[sx,sy]=e.mouth;
     egg(0,my,surface(0,my)+.010,sx,sy,.037,line,.25);
     egg(0,my-sy*.49,surface(0,my)+.042,sx*.60,.025,.012,[.86,.31,.38],.26);
     if(e.teeth)egg(0,my+sy*.42,surface(0,my)+.043,sx*.72,.018,.013,[1,.91,.80],.16);
    }else path(e.mouth.map((v,k)=>k%2?v+faceY:v),line,.019,.016);
    egg(0,1.206,-.112,.683,.489,.594,hair,.48,24,0,{second:hairLight});
    const sidePart=model.i%3===0?-.18:model.i%3===1?.13:.022;
    for(let j=0;j<4;j++){
     const dx=(j-1.5)*.17+sidePart;
     egg(dx,1.328-.056*Math.abs(dx/.4),.353,.192,.218-Math.abs(dx)*.059,.183,mix(hair,hairLight,j*.15),.40,24,-.54+sidePart+j*.13);
    }
    if(model.i===0||model.i===7){
     egg(model.i===0?-.29:.29,1.47,-.17,.22,.204,.224,hairLight,.38,24);
     egg(model.i===0?-.31:.31,1.43,.02,.135,.087,.08,a,.41,24,.19);
    }else if(model.i===2||model.i===9){
     egg(-.055,1.51,-.115,.56,.19,.49,coat,.32,24,-.08);
     egg(.19,1.389,.39,.445,.056,.27,dark,.32,24,.04);
    }else if(model.i===4||model.i===6||model.i===8){
     const sign=model.i===6?-1:1;
     egg(sign*.414,1.269,.429,.099,.036,.021,trim,.53,0,sign*.46);
    }
    const jewel=window.MarubiStall.guestAccessories(departing?Number(stage.dataset.guestReactionStyle):guestAcc?.[i]),metal=[[.99,.76,.35],[.78,.88,.94],[.95,.65,.64]][jewel.tone],gem=mix(a,[.98,.73,.91],.33);
    const bead=(x,y,d,s,c=metal)=>egg(x,y,d,s,s,s*.70,c,.83,0);
    if(jewel.head===1){
     const cap=model.i===2||model.i===9;
     for(let j=-4;j<=4;j++){const k=j/4;egg(k*.47,(cap?1.56:1.45)-.106*k*k,.287+(.13-k*k*.15),.075,.023,.025,metal,.75,0,-k*.32);}
    }else if(jewel.head===2){
     for(const y of [1.314,1.361])egg(.374,y,.456,.151,.019,.025,metal,.88,0,.36);
    }else if(jewel.head===3){
     egg(-.42,1.383,.454,.13,.066,.045,gem,.56,0,.48);
     egg(-.54,1.443,.427,.10,.052,.040,gem,.56,0,-.56);bead(-.48,1.404,.482,.048);
    }else if(jewel.head===4){
     for(let j=0;j<5;j++){const d=j*TAU/5;egg(-.38+.063*Math.cos(d),1.35+.057*Math.sin(d),.478,.043,.043,.027,gem,.39);}
     bead(-.38,1.35,.513,.035);
    }
    if(jewel.neck){
     for(let j=-4;j<=4;j++){const k=j/4;bead(k*.229,.041+.146*k*k,.509-.070*k*k,jewel.neck===3?.027:.018);}
     if(jewel.neck<=2)egg(0,.007,.532,.055,.070,.024,jewel.neck===1?metal:gem,.88);
    }
    if(jewel.wrist){
     const w=hands[jewel.wrist===3?0:1],x=w[0],wy=mood?w[1]-.085:-.464,wz=mood?w[2]+.037:.633;
     egg(x,wy,wz,.157,.035,.091,metal,.72,0,Math.sign(x)*.11);
     if(jewel.wrist===2){egg(x,wy+.011,wz+.087,.075,.068,.028,dark,.61);egg(x,wy+.014,wz+.107,.047,.045,.015,gem,.85);}
    }
    if(jewel.extra===1){
     for(const side of [-1,1]){
      const x=side*.236;
      for(let j=0;j<8;j++){
       const theta=j*TAU/8;
       const phi=(j+1)*TAU/8;
       path([x+.105*Math.cos(theta),.907+.092*Math.sin(theta),x+.105*Math.cos(phi),.907+.092*Math.sin(phi)],dark,.012,.067);
      }
     }
     path([-.134,.923,.134,.923],dark,.012,.069);
    }else if(jewel.extra===2){
     for(const side of [-1,1]){bead(side*.687,.762,.210,.036);bead(side*.678,.719,.218,.025,gem);}
    }else if(jewel.extra===3){
     egg(.295,-.268,.509,.062,.078,.030,metal,.74,0,-.24);bead(.295,-.266,.542,.034,gem);
    }
   }
   if(button){
    const qp=project(gx+1.12,1.20,z);
    const cap=person===2||person===9;
    const bun=person===0||person===7;
    const top=Math.min(project(gx,1.695,z-.11)[1],
      project(gx+(bun?(person===0?-.29:.29):-.055),cap?1.70:bun?1.674:1.66,z-.115)[1]);
    button.style.setProperty("--bx",qp[0]+6+"px");
    // --by is the desired bottom edge; the top-edge safety clamp lives in CSS.
    button.style.setProperty("--by",(Math.max(top+6,qp[1]-18))+"px");
   }
  }
  if(stage.dataset.lantern==="true"){for(const x of [-4,4])draw("ball",x,1.45,-5.70,.32,.42,.32,[1,.48,.19],.72,19);}
for(let i=0;i<8;i++){
    panFood=0;
    const [x,z]=coord(i),p=pan[i],wbtn=wells.children[i];
    panFood=1;
    if(p.oil&&!p.brushedOil&&!p.batter&&!oilWells.has(i)){
    for(let k=0;k<Math.ceil((p.oilFilm||0)*13);k++){
     const angle=k*.83+p.seed*TAU,rr=.055+k*.049;
     const floor=window.Takoyaki.wellFloor(rr);
     const bloom=Math.min(1,Math.max(.15,(p.oilFilm||0)*13-k));
     if(!liquid?.wiped?.(x+Math.cos(angle)*rr,z+Math.sin(angle)*rr))draw("drop",x+Math.cos(angle)*rr,floor+.019,z+Math.sin(angle)*rr,(.14+rr*.18)*bloom,.013,(.13+rr*.13)*bloom,[.77,.53,.15],.95,5,angle);
    }
   }
   if(!p.batter&&!p.served)for(const item of p.scatter){
     const d=Math.hypot(item.dx,item.dz),y=window.Takoyaki.wellFloor(d)+.036;
     ingredientPile(item.key,x+item.dx,y,z+item.dz,item.rot,item.size,null,item);
   }
   if(p.batter&&!p.served){
    const f=formingNow[i],unturned=window.Takoyaki.wellBatterSurface(p);
    const visual=p.turns&&Math.abs(f.mass-p.batter)>.002?{...p,batter:f.mass}:p;
    const pose=window.Takoyaki.doughPose(visual),{fill,form,gel,roundness,open}=pose;
    const initial=f.pool,lift=initial?f.lift:1;
    const mix=(a,b,t)=>a+(b-a)*t;
    const held=!p.turns&&(p.half||p.lifted),morph=held?1:1-f.close;
    // Render a full-thickness half shell. Keep the collision/heat pose intact,
    // and interpolate toward the original closed pose independently of seam state.
    const closed=morph>.001?window.Takoyaki.doughPose({...visual,half:false,seam:0,turns:Math.max(1,p.turns||0)}):pose;
    const [sx,sy,sz]=closed.scale,halfRadius=sy;
    const targetX=sx,targetY=sy,targetZ=sz;
    // Lift from the true waterline into the volume-scaled ball; a full well and
    // its formed ball share the same diameter, including the half/closed transition.
    const curl=1-(1-lift)*(1-lift);
    const size=mix(initial?.radius??targetX,targetX,curl),height=mix(.055,targetY,lift),depth=mix(initial?.radius??targetZ,targetZ,curl);
    const targetYPos=closed.y+.035*morph,y=mix((initial?.y??targetYPos)+.012,targetYPos,lift);
    const orientation=blendOrientation(pose.orientation,lift);
    const doughGroup=mult(world(x,y,z+pose.z*lift*morph,1,1,1),turnMatrix(orientation));
    const fillNow=p.refilled||0,wet=p.freshCoat||0;
    const skinColor=doughTint(p),thermal=window.Takoyaki.surfaceToast(p);
    if(unturned){
     panFood=0;
     if(!window.Takoyaki.joinedBatterSurface(p,i))draw("moldSurface",x,unturned.y,z,unturned.radius,.033,unturned.radius,skinColor,.86,14,0,0,{skin:unturned.skin});
     panFood=1;
    }else{
     // The shallow rounded underside gives the lifted shell volume, rather
     // than folding the entire lower hemisphere up into a thin face.
     const grain=.025+(.17*gel+.10*form)*(1-roundness*.73);
     const crease=(held?0:Math.sin(Math.PI*f.close))*.28;
     const coatAnchor=p.coatAnchor||window.Takoyaki.rotateQ([0,1,0],pose.orientation,true);
     const freshFilm=[...coatAnchor,Math.max(0,Math.min(1,wet))],coatFlow=[...(p.coatUp||[0,1,0]),Math.max(0,Math.min(1,p.coatRun||0))];
     draw("ball",0,0,0,size,height,depth,skinColor,.68,14,0,0,{row:i,thermal,group:doughGroup,skin:gel,rough:grain*lift,seed:p.seed,shellOpen:morph,shellCrease:crease,freshFilm,coatFlow});
     // The lower batter starts at the real waterline, remains nested in
     // the cavity, and rises into the closing shell before it is occluded.
     // A low-cost rounded mesh replaces the detached flat disk.
     if(morph>.035){
      const openRadius=initial?.radius??Math.min(.93,halfRadius*1.10);
      const lowerRadius=mix(openRadius,Math.min(.91,halfRadius*.86+.08*fillNow),curl);
      const join=1-morph, radius=lowerRadius*(1-.34*join);
      const lowerHeight=Math.max(.045,sy*.30+.06*fillNow);
      const startTop=(initial?.y??window.Takoyaki.WELL.lip)-.014;
      // Lower liquid stays in the cavity, below the shell's equilibrium center.
      // Only the covered part is narrowed during closing, no upward disk jump.
      const lowerTop=mix(startTop,Math.min(startTop-.025,closed.y-sy*.30)+.05*fillNow,lift)+.05*join;
      const raw=tintFilm(),lowerColor=skinColor.map((v,j)=>mix(raw[j],v,.54+.38*join));
      draw("moldLower",x,lowerTop-lowerHeight,z,radius,lowerHeight,radius,lowerColor,.79,14,0,0,{skin:gel*.35});
     }else if(p.turns&&fillNow>.025){
      // Retained excess follows the concave cavity, underneath the body.
      // One existing static mesh only, not another simulated liquid surface.
      const pocket=window.Takoyaki.wellFill(Math.min(1,fillNow/1.05));
      draw("moldSurface",x,pocket.y+.012,z,pocket.radius,.027,pocket.radius,tintFilm(),.84,14,0,0,{skin:Math.max(0,gel*.18)});
     }
    }
    for(const item of p.scatter){
     if(item.anchor&&!unturned){
      const embed=lift*(p.half?.25+.18*gel:p.turns?.42+.58*f.close:.22+.25*gel);
      seatedIngredient(item,[size,height,depth],pose.skinRadius,doughGroup,1,skinColor,gel,embed);
     }else{
      const [dx,top,dz]=window.Takoyaki.foodVisibleOffset(p,item,pose);
      ingredientPile(item.key,x+dx,top,z+dz,item.rot,item.size,null,item);
     }
    }
   }
   if(wbtn)place(wbtn,x,p.batter&&!p.served?.31:.10,z,.86);
  }
   panFood=0;
   function spotButton(selector,x,y,z,bw=40,bh=38){
   const b=stage.querySelector("#nearbyStock "+selector);if(!b)return;
   const [u,v]=project(x,y,z);
   b.style.left=Math.max(bw/2+1,Math.min(w-bw/2-1,u))+"px";b.style.top=Math.max(bh/2+1,Math.min(h-bh/2-1,v))+"px";
   b.style.setProperty("--hot-w",bw+"px");b.style.setProperty("--hot-h",bh+"px");
  }
  const bottleZ=1.03,oilX=7.68;
  withHit("[data-prop=oil]",()=>{if(!hasHand("oil"))bottle("oil",oilX,-.55,bottleZ,1.42,.08);});
  withHit("[data-prop=batter]",()=>{if(!hasHand("batter")&&(!liquid?.state.tilt||liquid.state.tilt<.10))bottle("batter",...batterDock,1.29);});
  let animatedBottle=null, heldModel=null, mayoSpout=null, foregroundSeasoning=null;
   const heldFoodModels=[];
   for(const f of cachedLiquidMeshes(pan,liquid,folds,now)){
    const oil=f.kind==="oil", batter=f.kind==="batter";
    const color=oil?[.29,.244,.15]:batter?tintFilm():palette[f.kind]?.body||[.90,.77,.52];
    panFood=2;
    draw(f.id,0,0,0,1,1,1,color,oil?.88:batter?.74:.76,oil?12:batter?13:11,0,0);
   }
   if(liquid){
    panFood=1;
   const q=liquid.state,c=[.98,.86,.60],oil=[.94,.64,.19],liquidTone=k=>k==="oil"?oil:c;
   panFood=1;
    for(const r of q.rings){
     const isOil=r.k==="oil",k=(.065+r.t*(isOil?.58:.42))*(.65+r.q*.55);
     draw("ripple",r.x,r.y+.004,r.z,k,(isOil?.013:.0045)*(1-r.t/.44),k,isOil?oil:[1,.94,.76],isOil?.85:.27,isOil?5:11);
    }
   // Join the real falling packets; no separate volume source.
    const packets=q.drops.filter(v=>v.k==="batter"&&!v.garnish&&!v.done).sort((a,b)=>a.life-b.life);
    const runs=[];let run=[];
    if(q.emitting&&q.outlet&&q.tilt>.19&&packets.length&&Math.hypot(packets[0].x-q.outlet.x,packets[0].z-q.outlet.z,packets[0].y-q.outlet.y)<.48)run.push(q.outlet);
    for(const v of packets){
     const a=run.at(-1);
     if(a&&Math.hypot(v.x-a.x,v.y-a.y,v.z-a.z)>.48){if(run.length>1)runs.push(run);run=[];}
     run.push(v);
    }
    if(run.length>1)runs.push(run);
    const linked=new Set();
    for(const points of runs){
     points.forEach(p=>linked.add(p));
     const center=points.map((p,i)=>{
      if(i===0||i===points.length-1)return p;
      const a=points[i-1],b=points[i+1];return {x:.22*a.x+.56*p.x+.22*b.x,y:p.y,z:.22*a.z+.56*p.z+.22*b.z};
     });
     drawSauceTube("batterStream",t=>{
      const u=t*(center.length-1),i=Math.min(center.length-2,Math.floor(u)),f=u-i,a=center[i],b=center[i+1];
      return [a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f,a.z+(b.z-a.z)*f,.028+.013*Math.sin(t*Math.PI)];
     },Math.min(48,Math.max(12,points.length*2)),c,.71);
    }
    for(const v of q.drops){
     if(linked.has(v))continue;
     const rr=v.radius||(v.garnish?.012:.023);
    draw("drop",v.x,v.y,v.z,rr,rr*(v.garnish?1.28:1.38+Math.min(.95,Math.abs(v.vy)*.12)),rr,liquidTone(v.k),v.k==="oil"?.88:.72,v.k==="oil"?12:11);
   }
    panFood=0;
    if(!hasHand("batter")&&!q.outlet&&q.target>=0&&q.tilt>.014){
     const lift=1.10+(1-q.tilt)*.45, a=q.tilt*1.92, k=1.03;
     animatedBottle=[q.kind,q.x-.096-Math.sin(a)*.78*k,lift-Math.cos(a)*.78*k,q.z,k,-a];
    }
  }
  const heldModels=[];
  for(const hand of hands){
  if(hand?.returning){
    const group=returnMatrices.get(hand);
    if(group)bottle("batter",0,0,0,1,0,group);
    stage.dataset.bottlePose="return";stage.dataset.toolGrip="";stage.dataset.toolOutlet="";stage.dataset.toolLanding="";
   }else if(hand?.returningTool){
    const {kind,facing}=hand,pose=returnMatrices.get(hand);
    if(pose){
     if(kind==="oil")bottle(kind,0,0,0,1,0,pose);
     else if(kind==="clean")scraperModel(pose,"all");
     else forkModel(pose,"all",kind==="transfer",facing===1);
    }
    stage.dataset.bottlePose="";stage.dataset.toolGrip="";stage.dataset.toolOutlet="";stage.dataset.toolLanding="";
  }else if(hand){
    const container=Boolean(palette[hand.kind]), pose=hand.visible?(container?(hand.kind==="oil"?heldBrushPose(hand.x,hand.y,pan):toolPose(hand.kind,hand.x,hand.y,hand.inside,pan)):freeHandPose(hand.kind,hand.x,hand.y,hand.facing,hand.kind==="clean"||hand.inside,pan)):null;
    if(pose){
     // Keep a held seasoning container above all food and garnish geometry.
     if(worldDepthProp(hand.kind)){
      foregroundSeasoning=()=>bottle(hand.kind,0,0,0,1,0,pose.group);
      if(hand.kind==="mayo"&&hand.inside)mayoSpout=[pose.tip.x,pose.tip.y,pose.tip.z];
     }
     else if(container)heldModel=part=>bottle(hand.kind,0,0,0,1,0,pose.group,part,hand.kind==="oil"&&hand.inside?pose.flex:0);
     else if(forkLike(hand.kind)){
      const transfer=hand.kind==="transfer";
      heldModel=part=>forkModel(pose.group,part,transfer,hand.facing===1);
      if(transfer&&pan.carried)drawTrayPiece(pan.carried,16,pose.tip.x,pose.tip.z,true,pose.tip.y+.19);
     }
     else if(hand.kind==="clean")heldModel=part=>{if(part==="body")scraperModel(pose.group,"all");};
     else if(foods.includes(hand.kind)){
      // The tray stays on the counter; carry just a small portion of its contents.
      heldFoodModels.push(()=>{
       const count=hand.kind==="octo"?1:5;
       for(let j=0;j<count;j++){
        const a=j*2.39996,r=j?.115+Math.sqrt(j)*.056:0;
        ingredient(hand.kind,Math.cos(a)*r,.04+(j%3)*.029,Math.sin(a)*r,j,hand.kind==="octo"?.96:1.04,pose.group);
       }
      });
     }
    }
    stage.dataset.bottlePose=hand.kind==="oil"?"head-down":(hand.inside?"pour":"upright");
    if(pose){
     stage.dataset.toolGrip=[hand.x,hand.y].map(v=>v.toFixed(2)).join(",");
     stage.dataset.toolOutlet=(pose.mouth||pose.screen).map(v=>v.toFixed(2)).join(",");
     stage.dataset.toolLanding=pose.screen.map(v=>v.toFixed(2)).join(",");
    }
   }
   if(heldModel){heldModels.push({model:heldModel,hand});heldModel=null;}
  }
  if(!hands.length){
    stage.dataset.bottlePose=liquid?.state.tilt>.014&&liquid.state.target>=0&&!liquid.state.outlet?"pour":"";
    stage.dataset.toolGrip="";stage.dataset.toolOutlet="";stage.dataset.toolLanding="";
   }
  panFood=0;
  drawTrayBoard(traySkin);
  const toppingTargets=new Map();
  for(let i=0;i<8;i++){
   const p=stage.dataset.deliverySlot===String(i)?null:pan.plated?pan.plated[i]:pan[i]?.served?pan[i]:null,[x,z]=window.Takoyaki.trayPosition(i);
   const b=plate.querySelector('[data-i="'+i+'"]');if(b)place(b,x,-.16,z,.43);
   if(!p){
    if(pan.plated)draw("board",x,-.591,z,.323,.021,.323,traySkin?toned(traySkin.base,.60):[.35,.17,.085],.43,18);
    continue;
   }
   drawTrayPiece(p,i,x,z,false);
  }
  function drawTrayPiece(p,i,x,z,dragging,y=-.24){
   const {q,sx,sy,sz,group,rough}=drawPlated(p,x,y,z,i===16?16:pan.plated?i+8:i);
   if(p.dress?.length||!dragging&&(effect?.slot??effect?.i)===i&&["dress","serve-spice"].includes(effect.kind)){
    const k=[q.map(a=>Math.round(a*4000)),sx,sy,sz,rough,p.seed].join("|");
    let memo=toppingCache.get(p);
    if(memo?.key!==k){memo={key:k,local:toppingSurface(group,sx,sy,sz,rough,p.seed)};toppingCache.set(p,memo);}
    // Reuse the translation-free hull but bind its points to the current ball on every draw.
    const surface=(dx,dz)=>{const at=memo.local(dx,dz);return {x:at.x+group[12],y:at.y+group[13],z:at.z+group[14],n:at.n};};
    if(!dragging)toppingTargets.set(i,surface);
    finish(p.dress||[],(p.seed||0)*6.283185307179586,p.dressCount,surface,[sx,sz],Boolean(pan.plated),memo,group);
   }
  }
  // Camera-readable scoop/pour arc. No seasoning is generated on the pan.
  if(servingVisible&&worldDepthProp(servingKey)&&toppingTargets.has(servingSlot)){
   const t=servingAge/660, rise=Math.min(1,t*8,(1-t)*8), shake=reduce.matches?0:Math.sin(t*TAU*5.5)*.072*rise;
   const [x,z]=window.Takoyaki.trayPosition(servingSlot),paletteItem=palette[servingKey];
   const dry=["bonito","nori","sesame"].includes(servingKey),color=dressColors[servingKey]||paletteItem.body;
   const scale=.74,tilt=(dry?-2.16:-2.48)*(.52+.48*rise)+shake, y=.72+.30*rise+Math.abs(shake)*.44;
   const spout=servingKey==="bonito"?.08:dry?.53:.78;
   const gx=x+Math.sin(tilt)*scale*spout+shake;
   if(effect.kind==="serve-spice"||!hand?.visible)foregroundSeasoning=()=>bottle(servingKey,gx,y,z,scale,tilt);
   const surface=toppingTargets.get(servingSlot), from=mayoSpout||[gx-Math.sin(tilt)*scale*spout,y+Math.cos(tilt)*scale*spout,z];
   if(!dry){
    const at=surface(Math.sin(t*TAU*1.6)*.22,Math.cos(t*TAU*1.25)*.11),to=[at.x,at.y,at.z];
    drawSauceTube("mayoStream",u=>[
     from[0]+(to[0]-from[0])*u+.025*Math.sin(u*Math.PI+t*TAU*2)*Math.sin(u*Math.PI),
     from[1]+(to[1]-from[1])*(.73*u+.27*u*u),
     from[2]+(to[2]-from[2])*u,
     rise*(.027-.011*u)*Math.min(1,(1-u)*30+.08)
    ],30,color,.63);
   }else for(let j=0;j<12;j++){
    const a=(t*2.8+j*.083)%1,dx=Math.sin(j*2.14)*.29,dz=Math.cos(j*2.14)*.23;
    const at=surface(dx,dz);
    const kind=servingKey==="bonito"?"foldedFlake":servingKey==="nori"?"chip":"drop";
    const width=servingKey==="bonito"?.09:.033;
    draw(kind,from[0]*(1-a)+at.x*a,from[1]*(1-a*a)+at.y*a*a,from[2]*(1-a)+at.z*a,width,.038,width*.64,color,.39,17,j*.7+a*3,shake*3);
   }
  }
  const drawFood=(k,x,y,z,rot,size,cook)=>{
   if(ingr[k])ingredientPile(k,x,y,z,rot,size,null,cook);
   else draw(k==="sesame"||k==="mentaiko"?"drop":"chip",x,y,z,.22*size,.15*size,.22*size,dressColors[k]||[.88,.68,.39],.27,0,rot);
  };
   panFood=1;
   for(const s of loose){
   drawFood(s.key,s.x,s.y,s.z,s.rot,s.size,s);
   if(s.batterCoat){
    const n=.075+.07*s.batterCoat;
    draw("drop",s.x,s.y+.015,s.z,n*s.size,.019+s.batterCoat*.025,n*s.size*.8,[.98,.86,.61],.70,2,s.rot,0,{rough:.5,seed:s.rot});
   }
  }
   for(const b of bodies)drawFood(b.key,b.x,b.y,b.z,b.rot+b.age*3,b.size);
   panFood=0;
  for(let i=0;i<4;i++){
   const name=foods[i],[x,z]=stockSpot(i);
   withHit("[data-stock="+name+"]",()=>{const lift=pickedStock===name?stockLift:0;foodTub(name,world(x,-.663+.29*lift,z+.12*lift,1,1,1,0,-.14*lift),lift);});
  }
  withHit("[data-trash]",()=>{
   const {x,y,z,r}=bin, skin=skins.bin;
   draw("peg",x,-.52,z,.57,.58,.55,skin?.base||[.18,.30,.27],skin?.gloss??.59,1,0,0,skin?{second:skin.accent,lux:luxe(skin)}:null);
   draw("peg",x,y-.045,z,.63,.13,.61,skin?.accent||[.48,.66,.59],.72,4,0,0,skin?{second:skin.accent,lux:luxe(skin)}:null);
   draw("peg",x,y+.027,z,r,.026,r,[.026,.043,.037],.15);
   for(let j=0;j<10;j++){
    const t=j*TAU/10;
    draw("peg",x+Math.cos(t)*.517,-.51,z+Math.sin(t)*.50,.029,.41,.029,skin?blend(skin.base,skin.accent,.38):[.26,.41,.35],.62);
   }
  });
  for(const facing of [1,-1]){
   withHit("[data-facing='"+facing+"']",()=>{
    if(!hasHand("fork",facing))forkModel(utensilDock("fork",facing),"all",false,facing===1);
   });
  }
  if(stage.querySelector("#nearbyStock [data-tool=transfer]"))withHit("[data-tool=transfer]",()=>{
   if(!hasHand("transfer"))forkModel(world(...transferDock,forkScale,forkScale,forkScale,forkYaw(-1),Math.PI/2),"all",true);
  });
  withHit("[data-scene-clean]",()=>{
   if(!hasHand("clean"))scraperModel(world(...scraperDock,scraperScale,scraperScale,scraperScale,scraperYaw));
  });
  if(animatedBottle)heldModels.push({model:part=>bottle(...animatedBottle,null,part),hand:null});
   // Draw the fascia once before held food and tools; they occlude it naturally.
   paintFascia();
   for(const model of heldFoodModels)model();
   // Keep fork contact depth-tested against the pan before foreground passes.
   const forkEntry=entry=>entry.hand&&forkLike(entry.hand.kind);
   for(const entry of heldModels)if(forkEntry(entry))entry.model("contact");
  const carryIndex=Number(stage.dataset.deliverySlot),carryFood=pan.plated?.[carryIndex];
  if(carryFood&&Number.isInteger(carryIndex)&&stage.dataset.deliveryX!=null&&stage.dataset.deliveryY!=null){
   const r=window.MarubiView.rect(stage),[x,z]=window.Takoyaki.trayPosition(carryIndex);
   const px=Number(stage.dataset.deliveryX)-r.left,py=Number(stage.dataset.deliveryY)-r.top;
   if(Number.isFinite(px)&&Number.isFinite(py)){
    const sy=.279+.115*(carryFood.roundness||0),[originX,originY]=project(x,-.24+(sy-.38)*.48,z);
    // Translate only after projection: identical screen size, lighting, crust, toppings and orientation.
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(loc.carryShift,2*(px-originX)/w,-2*(py-originY)/h);
    drawTrayPiece(carryFood,carryIndex,x,z,true);
    gl.uniform2f(loc.carryShift,0,0);
    canvas.dataset.carriedPlate="true";
   }
  }else delete canvas.dataset.carriedPlate;
  // A screen-space carried ball cannot write meaningful scene depth. Restore
  // the pantry's foreground visibility without changing its coordinates or hit areas.
  if(canvas.dataset.carriedPlate==="true")gl.clear(gl.DEPTH_BUFFER_BIT);
  for(const [i,k] of pantry.entries()){
   if(k==="sesame"&&stage.dataset.sesame!=="true")continue;
   const [x,z]=pantrySpot(i), mesh=palette[k].mesh, size=mesh==="cup"?.82:.73;
   const base=mesh==="cup"?.397:mesh==="spiceJar"?.53:.594;
   const grip=-.923+base*size;
   const lift=pickedSeason===k?liftAmount:0;
   withHit("[data-prop="+k+"]",()=>{if(hand?.kind!==k&&liftedSeasoning!==k)bottle(k,x,grip+.29*lift,z+.12*lift,size,(i<4?-.17:.11)*lift);});
  }
   if(heldModels.length){
    gl.clear(gl.DEPTH_BUFFER_BIT);
    for(const entry of heldModels)if(!forkEntry(entry))entry.model("contact");
    for(const entry of heldModels)entry.model("body");
   }
  // Render the selected seasoning container last; keep internal depth testing for the model.
  if(foregroundSeasoning){gl.clear(gl.DEPTH_BUFFER_BIT);foregroundSeasoning();}
  frames++;canvas.dataset.frames=frames;canvas.dataset.drawCalls=draws;canvas.dataset.spillPatches=spills;return true;
 }

 let scoreTarget=null;
 function releaseScorePreview(){
  if(!scoreTarget)return;
  if(!gl.isContextLost()){
   gl.deleteFramebuffer(scoreTarget.framebuffer);gl.deleteRenderbuffer(scoreTarget.depth);gl.deleteTexture(scoreTarget.texture);
  }
  scoreTarget=null;
 }
 function prepareScorePreview(target,quality){
  const dims=quality==="low"?[432,252]:quality==="medium"?[576,336]:[768,448];
  const [width,height]=dims;
  if(scoreTarget?.width===width&&scoreTarget?.height===height&&scoreTarget.target===target)return scoreTarget;
  releaseScorePreview();
  const oldUnit=gl.getParameter(gl.ACTIVE_TEXTURE);
  gl.activeTexture(gl.TEXTURE3);const oldTexture=gl.getParameter(gl.TEXTURE_BINDING_2D);
  const texture=gl.createTexture(),framebuffer=gl.createFramebuffer(),depth=gl.createRenderbuffer();
  try{
   gl.bindTexture(gl.TEXTURE_2D,texture);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
   gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,width,height);
   gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Score preview framebuffer incomplete");
   target.width=width;target.height=height;const ctx=target.getContext("2d");if(!ctx)throw Error("Score preview canvas unavailable");
   scoreTarget={target,width,height,texture,framebuffer,depth,ctx,pixels:new Uint8Array(width*height*4),image:ctx.createImageData(width,height)};
   return scoreTarget;
  }catch(e){gl.deleteFramebuffer(framebuffer);gl.deleteRenderbuffer(depth);gl.deleteTexture(texture);throw e;}
  finally{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindRenderbuffer(gl.RENDERBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,oldTexture);gl.activeTexture(oldUnit);}
 }
 function renderScorePreview(target,pan,elapsed){
  if(gl.isContextLost()||stage.dataset.renderer!=="webgl"||!pan.plated?.some(Boolean))return false;
  const quality=document.body.dataset.renderQuality||"high",s=prepareScorePreview(target,quality);
  const intro=reduce.matches?1:Math.max(0,Math.min(1,elapsed/1050)),u=intro*intro*(3-2*intro);
  const swing=reduce.matches?0:Math.sin(Math.max(0,elapsed-1050)/5700*TAU)*.225;
  const distance=10.4+(5.85-10.4)*u,aim=[0,-.30,tray.midZ],eye=[Math.sin(swing)*distance*.82,aim[1]+distance*.62,aim[2]+Math.cos(swing)*distance*.78];
  const prior={proj,cam,panFood,draws,spills};
  try{
   uploadMap(pan);proj=mult(projection(s.width/s.height),look(eye,aim));cam=eye;panFood=0;current="";
   gl.bindFramebuffer(gl.FRAMEBUFFER,s.framebuffer);gl.viewport(0,0,s.width,s.height);
   gl.clearColor(.20,.17,.15,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);
   gl.uniformMatrix4fv(loc.vp,false,proj);gl.uniform3fv(loc.eye,eye);
   const skin=slot=>{const id=Number(stage.dataset[skinKey[slot]])||0;return id?window.MarubiSkins?.get?.(slot,id):null;};
   const table=skin("table"),traySkin=skin("tray"),tableKind=table?({solid:27,gradient:28,marble:29}[table.finish]??27):7;
   const tableFinish=table?{second:table.accent,skin:table.material,lux:luxe(table)}:null;
   draw("tableTop",0,-.97,.05,9.15,.09,5.55,table?.base||[.08,.23,.18],table?.gloss??.86,tableKind,0,0,tableFinish);
   drawTrayBoard(traySkin);
   for(let i=0;i<8;i++){
    const p=pan.plated[i],[x,z]=window.Takoyaki.trayPosition(i);
    if(!p){draw("board",x,-.591,z,.323,.021,.323,traySkin?toned(traySkin.base,.60):[.35,.17,.085],.43,18);continue;}
    const {q,sx,sy,sz,group,rough}=drawPlated(p,x,-.24,z,i+8);
    if(p.dress?.length){
     const key=[q.map(a=>Math.round(a*4000)),sx,sy,sz,rough,p.seed].join("|");
     let memo=toppingCache.get(p);if(memo?.key!==key){memo={key,local:toppingSurface(group,sx,sy,sz,rough,p.seed)};toppingCache.set(p,memo);}
     const surface=(dx,dz)=>{const at=memo.local(dx,dz);return {x:at.x+group[12],y:at.y+group[13],z:at.z+group[14],n:at.n};};
     finish(p.dress,(p.seed||0)*TAU,p.dressCount,surface,[sx,sz],true,memo,group);
    }
   }
   gl.readPixels(0,0,s.width,s.height,gl.RGBA,gl.UNSIGNED_BYTE,s.pixels);
   const stride=s.width*4;
   for(let y=0;y<s.height;y++)s.image.data.set(s.pixels.subarray((s.height-y-1)*stride,(s.height-y)*stride),y*stride);
   s.ctx.putImageData(s.image,0,0);
   target.dataset.scorePhase=intro<1?"approach":"orbit";
   target.dataset.scoreYaw=swing.toFixed(3);target.dataset.scoreDistance=distance.toFixed(3);
   return true;
  }finally{
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,canvas.width,canvas.height);
   proj=prior.proj;cam=prior.cam;panFood=prior.panFood;draws=prior.draws;spills=prior.spills;current="";
   if(proj&&cam){gl.uniformMatrix4fv(loc.vp,false,proj);gl.uniform3fv(loc.eye,cam);}
  }
 }
 // Snapshot the exact plated food rendered by WebGL, before the drawing buffer is discarded.
 // This is a visual-only close-up: no camera changes, new physics or picking coordinates.
 function captureScoreTray(target,...args){
  if(gl.isContextLost()||stage.dataset.renderer!=="webgl")return false;
  last=null;
  if(!render(...args)||!proj||!w||!h)return false;
  const points=[];
  for(const x of [-tray.halfX-.14,tray.halfX+.14])
   for(const y of [-.88,.35])
    for(const z of [tray.midZ-tray.halfZ-.10,tray.midZ+tray.halfZ+.10])points.push(project(x,y,z));
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const left=Math.max(0,Math.floor(Math.min(...xs))),top=Math.max(0,Math.floor(Math.min(...ys)));
  const right=Math.min(w,Math.ceil(Math.max(...xs))),bottom=Math.min(h,Math.ceil(Math.max(...ys)));
  if(right<=left||bottom<=top)return false;
  const sx=canvas.width/w,sy=canvas.height/h;
  target.width=Math.max(1,Math.round((right-left)*sx));target.height=Math.max(1,Math.round((bottom-top)*sy));
  const ctx=target.getContext("2d");if(!ctx)return false;
  ctx.drawImage(canvas,left*sx,top*sy,(right-left)*sx,(bottom-top)*sy,0,0,target.width,target.height);
  return true;
 }

 canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();delete stage.dataset.fasciaRendered;stage.classList.remove("webgl3d");stage.dataset.renderer="fallback";});
 canvas.addEventListener("webglcontextrestored",()=>{stage.dataset.renderer="reload";});
 stage.classList.add("webgl3d");stage.dataset.renderer="webgl";
 return {captureScoreTray,renderScorePreview,releaseScorePreview,panAt,panNear,plateAt,plateSlotAt,transferTrayAt,trashAt,guestAt,transferWellAt,tableAt,needleAt,toolPose,heldBrushPose,freeHandPose,projectPanPoint:(x,z)=>{if(!proj)return null;const r=window.MarubiView.rect(stage),[u,v]=project(x,.205,z);return [r.left+u,r.top+v];},rollFrame:()=>window.Takoyaki.cameraRollFrame(cam?vec(cam,[0,.58,-.05]):[0,.60,.78]),render:(...args)=>{if(!gl.isContextLost()&&stage.dataset.renderer==="webgl")return render(...args);return false;}};
 }catch(error){console.warn("WebGL fallback:",error.message);canvas.remove();stage.dataset.renderer="fallback";return null}
}
window.Kitchen3D={initialize};
})();
