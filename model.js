"use strict";
(function(root){
const TAU=2*Math.PI, ambient=24, MAX_HEAT=250, PREHEAT=220, CHAR_HEAT=15.5, SMOKE_SECONDS=5;
const ingredients=Object.freeze(["octo","cabbage","onion","scallion"]);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), approach=(x,y,dt,tau)=>x+(y-x)*-Math.expm1(-dt/tau);
const PAN_X=4.31,PAN_Z=2.21,PAN_CZ=-.05,PAN_FRONT=PAN_CZ-PAN_Z,PAN_BACK=PAN_CZ+PAN_Z;
// An equal amount of working space on every side, measured on the iron plane.
const TOOL_EDGE=1.12;
const panWorkArea=(x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&Math.abs(x)<=PAN_X+TOOL_EDGE&&Math.abs(z-PAN_CZ)<=PAN_Z+TOOL_EDGE;
const position=i=>[(i%4-1.5)*2.10,i<4?-1.10:1.00];
const panContains=(x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&Math.abs(x)<=PAN_X&&z>=PAN_FRONT&&z<=PAN_BACK;
function panLanding(x,z){
 if(!panContains(x,z))return {i:-1,r:Infinity,inside:false};
 let i=0,best=Infinity;
 for(let j=0;j<8;j++){const [a,b]=position(j),d=(a-x)**2+(b-z)**2;if(d<best){i=j;best=d;}}
 return {i,r:Math.sqrt(best),inside:best<.932*.932};
}
// One elliptical half-sphere for solid and liquid contact, iron mesh and clipping.
const WELL=Object.freeze({radius:.94,depth:.80,lip:.18});
// Shared bevel profile for the iron mesh, kinetic collisions and height gradient.
const IRON_RIM=Object.freeze([
 {x:PAN_X-.164,z:PAN_Z-.164,h:0},
 {x:PAN_X-.125,z:PAN_Z-.125,h:.114},
 {x:PAN_X-.092,z:PAN_Z-.092,h:.211},
 {x:PAN_X-.046,z:PAN_Z-.046,h:.218},
 {x:PAN_X-.019,z:PAN_Z-.019,h:.197},
 {x:PAN_X,z:PAN_Z,h:.161}
].map(Object.freeze));
// Both tools slide on the same working plane; treatment is projected onto their own footprint.
// Spread the bristle footprint just enough for continuous strokes along the molded lip.
const BRUSH_AREA_GAIN=1.30,brushLinear=Math.sqrt(BRUSH_AREA_GAIN);
const BRUSH_SPREAD=Object.freeze({width:1.30*brushLinear*1.12,depth:1.15*brushLinear*1.10});
// Keep the existing fixed-height tool plane independent of the newly raised outer lip.
const TOOL_PLANE_Y=WELL.lip+.074;
function toolTouchesPan(x,z,f){
 const ex=Math.abs(f.dz)*f.width+Math.abs(f.dx)*f.depth,ez=Math.abs(f.dx)*f.width+Math.abs(f.dz)*f.depth;
 if(x+ex < -PAN_X||x-ex>PAN_X||z+ez<PAN_FRONT||z-ez>PAN_BACK)return false;
 if(panContains(x,z))return true;
 for(const u of [-1,-.70,0,.70,1])for(const v of [-1,-.70,0,.70,1]){
  if(!f.blade&&u*u+v*v>1)continue;
  if(panContains(x+f.dz*u*f.width+f.dx*v*f.depth,z-f.dx*u*f.width+f.dz*v*f.depth))return true;
 }
 return false;
}
function rimSurface(x,z){
 const zz=z-PAN_CZ, dx=Math.abs(x),dz=Math.abs(zz);
 for(let i=1;i<IRON_RIM.length;i++){
  const a=IRON_RIM[i-1],b=IRON_RIM[i];
  if(dx>b.x+1e-8||dz>b.z+1e-8)continue;
  const u=(dx-a.x)/(b.x-a.x),v=(dz-a.z)/(b.z-a.z);
  if(u<=0&&v<=0)return {h:0,gx:0,gz:0};
  const d=b.h-a.h;
  return {h:a.h+d*Math.max(u,v),gx:u>=v?d/(b.x-a.x)*Math.sign(x):0,gz:v>u?d/(b.z-a.z)*Math.sign(zz):0};
 }
 return {h:0,gx:0,gz:0};
}
function slopeAt(pan,x,z,foot=0,lift=0){
 const hit=panLanding(x,z);if(hit.i<0)return {h:WELL.lip,ax:0,az:0,hit};
 const rim=rimSurface(x,z),p=pan[hit.i],[cx,cz]=position(hit.i),dx=x-cx,dz=z-cz,r=hit.r;
 let gx=rim.gx,gz=rim.gz,h=WELL.lip+rim.h;
 const gap=r-.932, pool=gap<foot?wellBatterSurface(p):null, full=pool?.full;
 // The exact center of the iron stays still; only a packet overlapping a lower edge drains.
 const overlap=gap<=0?1:foot>0?clamp(1-gap/foot,0,1):0;
 if(!full&&!p?.served&&!p?.turns&&!p?.half&&r>.001&&overlap>0&&rim.h<.025){
  const rs=Math.min(.891,r),dr=WELL.depth*rs/(WELL.radius**2*Math.sqrt(Math.max(.08,1-(rs/WELL.radius)**2)));
  const cavity=wellFloor(r),liquid=pool?.y??-1;
  const exposed=cavity>=liquid-.002;
  if(exposed){gx=dx/r*dr*overlap;gz=dz/r*dr*overlap;}
  if(hit.inside)h=Math.max(cavity,liquid);
 }else if(hit.inside){h=full?Math.max(WELL.lip,pool.y):wellFloor(r);}
 const strength=9.5/(1+gx*gx+gz*gz);
 return {h:h+lift,ax:-gx*strength,az:-gz*strength,hit};
}
// Contact samples use the same world-space footprint as the visible tool head.
function toolSurface(pan,x,z){
 const hit=panLanding(x,z);if(hit.i<0)return null;
 const p=pan?.[hit.i];
 const floor=hit.inside?wellFloor(hit.r):WELL.lip+rimSurface(x,z).h;
 if(!hit.inside||!p||p.served||!p.batter)return floor;
 const [a,b]=position(hit.i),skinned=(p.gel||0)>.16||p.turns||p.lifted;
 const liquid=wellBatterSurface(p);
 return Math.max(floor,liquid&&hit.r<=liquid.radius?liquid.y:-Infinity,skinned?(doughSurface(p,x-a,z-b)?.y??-Infinity):-Infinity);
}
function footMetric(x,z,cx,cz,f){
 const dx=x-cx,dz=z-cz;
 if(!f)return Math.hypot(dx,dz)/SCRAPER_RADIUS;
 const across=(dx*f.dz-dz*f.dx)/f.width,along=(dx*f.dx+dz*f.dz)/f.depth;
 return f.blade?Math.max(Math.abs(across),Math.abs(along)):Math.hypot(across,along);
}
function contactSupport(pan,x,z,foot){
 let h=null;
 for(const u of [-.80,0,.80])for(const v of [-.75,0,.75]){
  if(!foot.blade&&u*u+v*v>=1)continue;
  const dx=foot.dz*u*foot.width+foot.dx*v*foot.depth,dz=-foot.dx*u*foot.width+foot.dz*v*foot.depth;
  const sample=toolSurface(pan,x+dx,z+dz);if(sample!=null)h=Math.max(h??-Infinity,sample);
 }
 return h;
}
// Fit the text and dial inside the projected front face in both renderers.
const FASCIA=Object.freeze({edge:4.22,fire:2.16,dial:2.20,rowY:-.285,rowZ:2.34,fireDepth:2.24});
function fasciaLayout(left,right,knob,desiredSize){
 const span=Math.max(1,right-left),pad=Math.max(2,Math.min(10,span*.027));
 const size=Math.max(22,Math.min(58,desiredSize,span*.111));
 const dial=Math.max(left+span*.68,Math.min(right-pad-size*.5-span*.145,knob));
 const end=right-pad,start=left+pad;
 const adviceWidth=Math.max(10,span*.29-pad),thermalWidth=Math.max(10,end-dial-size*.5-3);
 return {dial,size,start,end,adviceWidth,thermalWidth};
}
function wellFloor(r){return WELL.lip-WELL.depth*Math.sqrt(Math.max(0,1-(r/WELL.radius)**2));}
function wellFill(fraction){
 const f=clamp(fraction,0,1);let a=0,b=1;
 if(f>0&&f<1)for(let i=0;i<14;i++){
  const h=(a+b)*.5;
  if(h*h*(3-h)*.5<f)a=h;else b=h;
 }
 const h=f===0?0:f===1?1:(a+b)*.5;
 return {radius:WELL.radius*Math.sqrt(h*(2-h)),y:WELL.lip-WELL.depth*(1-h)};
}
function wellBatterSurface(p){
 if(!p||p.served||p.half||p.turns||p.lifted||!(p.batter>.0005))return null;
 const fill=clamp(p.batter/1.05,0,1), q=wellFill(fill);
 // Read retained volume, not settled visual drops: a full mold is never drawn half-empty.
 const topped=fill>=1-1e-7;
 return {fill,full:topped,radius:topped?WELL.radius-.001:Math.max(.020,q.radius-.002),
  y:topped?WELL.lip+.011:Math.min(WELL.lip+.011,q.y+.011),
  skin:clamp(p.gel||0,0,1)};
}
function wellPools(pan,spots){
 const pools=new Map();
 for(const s of spots){
  if(!s.well||!((s.settle||0)>.0005)||pan[s.j]?.served)continue;
  const k=s.j+':'+s.k, v=pools.get(k)||{j:s.j,k:s.k,mass:0};
  v.mass+=s.mass*s.settle;pools.set(k,v);
 }
 for(let j=0;j<pan.length;j++){
  const p=pan[j], mass=p.wellInflow||0;
  if(mass<=.0005||p.gel>=.30||p.turns||p.served)continue;
  const k=j+':batter', v=pools.get(k)||{j,k:"batter",mass:0};
  v.mass+=mass;pools.set(k,v);
 }
 return Array.from(pools.values(),v=>{
  const f=clamp(v.mass/(v.k==="batter"?1.05:v.k==="oil"?.78:1.03),0,1);
  // Early fill rises from the deepest point; upper walls open faster per unit of height.
  const {radius,y}=wellFill(f);
  return {...v,radius:Math.min(.935,radius),y:Math.min(WELL.lip+.004,y+.012)};
 });
}
function heatIngredient(s,iron,d,coated=false){
 if(!ingredients.includes(s.key))return;
 const h=clamp((iron-(coated?58:52))/154,0,1);
 const rate=({octo:.086,cabbage:.104,onion:.097,scallion:.118})[s.key];
 s.cooked=clamp((s.cooked||0)+d*h*rate*(coated?.82:1),0,1);
 const dry=clamp((iron-(coated?190:166))/79,0,1);
 s.toast=clamp((s.toast||0)+d*dry*.085*clamp((s.cooked-.65)/.35,0,1),0,1);
}
const materials=Object.freeze({
 batter:{phase:"liquid",viscosity:.75},oil:{phase:"liquid",viscosity:.20},
 sauce:{phase:"liquid",viscosity:.64},mayo:{phase:"liquid",viscosity:.94},mustard:{phase:"liquid",viscosity:.81},
 octo:{phase:"solid",restitution:.42,friction:.20},cabbage:{phase:"solid",restitution:.17,friction:.42},onion:{phase:"solid",restitution:.28,friction:.32},
 scallion:{phase:"solid",restitution:.23,friction:.36},nori:{phase:"solid",restitution:.12,friction:.52},bonito:{phase:"solid",restitution:.12,friction:.53},
 cheese:{phase:"solid",restitution:.19,friction:.45},mentaiko:{phase:"solid",restitution:.13,friction:.54},sesame:{phase:"solid",restitution:.33,friction:.26}
});
const SCRAPER_RADIUS=.32;
const OIL_W=168,OIL_H=86,OIL_DX=(2*PAN_X)/OIL_W,OIL_DZ=(2*PAN_Z)/OIL_H;
const WIPE_W=100,WIPE_H=52,WIPE_DX=(2*PAN_X)/WIPE_W,WIPE_DZ=(2*PAN_Z)/WIPE_H;
const spillAngle=(p,i)=>{
 const [x,z]=position(i), dir=p.spillVector||[0,0], len=Math.hypot(...dir);
 let a=len>.06?Math.atan2(dir[1],dir[0]):p.seed*TAU;
 const nx=Math.cos(a),nz=Math.sin(a);
 // An outlet near the raised rim bends sideways instead of drawing off the iron.
 if(!panContains(x+nx*1.25,z+nz*1.25)){
  const vx=Math.abs(x+nx*1.25)>4.12?-.31*Math.sign(x):nx;
  const vz=Math.abs(z+nz*1.25)>2.08?-.31*Math.sign(z):nz;
  a=Math.atan2(vz,vx);
 }
 return a;
};
function spillProfile(p,i){
 const mass=p.overflow;
 if(p.served||mass<=.012)return null;
 const run=p.spillReach??Math.min(.82,mass*.95), gel=p.gel||0;
 return {angle:spillAngle(p,i),run,body:clamp(mass/.83,0,1),gloss:.39+(1-gel)*.46};
}
// Every overflow outlet owns its original tabletop direction. A fresh pour can
// feed a new outlet, but it may never steer the puddle from a previous pour.
const SPILL_SECTORS=12, SPILL_SECTOR=TAU/SPILL_SECTORS;
function recordSpill(p,i,dx,dz,amount){
 if(!(amount>0))return;
 const lanes=p.spillLanes??=[];
 const major=lanes.reduce((best,q)=>!best||q.mass>best.mass?q:best,null);
 const directed=Math.hypot(dx,dz)>.095;
 const angle=directed?spillAngle({seed:p.seed,spillVector:[dx,dz]},i):major?.angle??spillAngle(p,i);
 const index=(Math.round(angle/SPILL_SECTOR)+SPILL_SECTORS)%SPILL_SECTORS;
 let lane=lanes.find(x=>x.index===index);
 if(!lane){lane={index,angle,mass:0,run:0};lanes.push(lane);}
 lane.mass+=amount;
}
function spillProfiles(p,i){
 const baseline=spillProfile(p,i);if(!baseline)return [];
 if(!p.spillLanes?.length)return [baseline];
 return p.spillLanes.filter(v=>v.mass>.008).map(v=>({angle:v.angle,run:v.run,body:clamp(v.mass/.53,0,1),gloss:baseline.gloss}));
}
// Broad connected ribbons hug the deck. Both rendering and the scraper sample the same centers.
function spillRibbon(p,i){
 const out=[],[x,z]=position(i);
 for(const f of spillProfiles(p,i)){
  const d0=f.angle,b=f.body;
  if(b<=.002)continue;
  const length=.065+f.run*.66+b*.29, start=.915, count=Math.max(4,Math.ceil(length/.062));
  for(let j=0;j<=count;j++){
   const t=j/count, d=start+t*length, a=d0+Math.sin((p.seed||0)*7.9+t*3.4)*t*.24;
   const px=clamp(x+Math.cos(a)*d,-PAN_X+.04,PAN_X-.04),pz=clamp(z+Math.sin(a)*d,PAN_FRONT+.04,PAN_BACK-.04);
   const wave=1+.20*Math.sin(t*12+(p.seed||0)*9)+.12*Math.cos(t*21-d0*3);
   const fan=(.064+.34*Math.sqrt(b))*(.63+.43*Math.sin(t*Math.PI))*(1-.19*t*t)*wave;
   out.push({x:px,z:pz,a:fan*(1.17-.14*t),b:fan,angle:a,y:WELL.lip+.020+rimSurface(px,pz).h,body:b});
   // As the trail fills, side rivulets follow different bends and make an uneven advancing edge.
   if(b>.17&&j%3===0&&t>.13&&t<.98){
    const side=Math.sin(t*10.9+(p.seed||0)*17+d0*3.7), off=side*fan*(.64+.45*b);
    const qx=clamp(px-Math.sin(a)*off,-PAN_X+.025,PAN_X-.025);
    const qz=clamp(pz+Math.cos(a)*off,PAN_FRONT+.025,PAN_BACK-.025);
    out.push({x:qx,z:qz,a:fan*.79,b:fan*.76,angle:a+side*.62,y:WELL.lip+.020+rimSurface(qx,qz).h,body:b*.82});
   }
  }
 }
 return out;
}
// The broad liquid film uses the *actual* retained overflow and its existing
// spreading clock. It never creates additional batter or changes scoring.
function spillSheet(p,i){
 if(!p||p.served||p.half||p.turns||p.batter<1.01||p.overflow<=.025)return null;
 const mass=p.overflow, [x,z]=position(i), angle=spillAngle(p,i);
 const limit=.04+clamp(mass/.92,0,1)*.96, growth=clamp((p.spillReach||0)/Math.max(.04,limit),0,1);
 if(growth<.015)return null;
 const volume=clamp(mass/1.05,0,1), reach=.94+.76*Math.min(Math.pow(volume,.92),p.spillReach||0);
 const bias=.10*(1-volume)*growth, amplitude=.89;
 // Convert the visible radius into the support of the renderer's smooth kernel.
 const cutoff=Math.sqrt(1-Math.sqrt(.13/amplitude));
 return {x:x+Math.cos(angle)*bias,z:z+Math.sin(angle)*bias,
  a:reach*(1+.07*(1-volume))/cutoff,b:reach*(1-.035*(1-volume))/cutoff,
  visibleA:reach*(1+.07*(1-volume)),visibleB:reach*(1-.035*(1-volume)),
  angle,amplitude,body:volume,y:WELL.lip+.022};
}
// A full, still-soft cavity with an established overflow film shares the same
// continuous visible surface as the surrounding batter. No gameplay state changes.
function joinedBatterSurface(p,i,wiped=null){
 const pool=wellBatterSurface(p);
 // Heat sets the film but must not abruptly disconnect its existing footprint.
 if(!(pool?.full&&spillSheet(p,i)))return false;
 // When the scraper reaches a mold perimeter, restore its analytic circular
 // surface instead of cutting a circle out of the coarse deck erase grid.
 if(typeof wiped==="function"){
  const [x,z]=position(i);let total=0,cleaned=0;
  // While sweeping a portion of a mold, retain the continuous liquid
  // around the untouched sides. Switch to the analytic circle only once
  // almost all of its accessible perimeter has actually been cleared.
  for(let j=0;j<32;j++){
   const a=j*TAU/32;
   for(const r of [.99,1.05]){
    const xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r;
    if(!panContains(xx,zz)||Math.abs(xx)>IRON_RIM[0].x||Math.abs(zz-PAN_CZ)>IRON_RIM[0].z)continue;
    total++;if(wiped(xx,zz))cleaned++;
   }
  }
  if(total&&cleaned/total>=.87)return false;
 }
 return true;
}
function advanceSpill(p,dt,i){
 if(p.overflow<=.012||p.served){p.spillReach=0;p.spillLanes=[];return;}
 const gel=p.gel||0, spread=clamp(p.overflow/.92,0,1);
 const target=.04+spread*.96;
 const prev=p.spillReach||0;
 p.spillReach=approach(prev,target,dt*(target>prev?Math.pow(1-gel,1.8):1),.47/(1+spread*.58));
 const [dx,dz]=p.spillVector||[0,0];
 const lanes=p.spillLanes??=[], total=lanes.reduce((sum,v)=>sum+v.mass,0);
 if(total+1e-6<p.overflow)recordSpill(p,i,dx,dz,p.overflow-total);
 else if(total>p.overflow+1e-6)for(const v of lanes)v.mass*=p.overflow/total;
 for(const v of lanes){
  const m=clamp(v.mass/.72,0,1), run=.02+m*.91;
  v.run=approach(v.run,run,dt*(run>v.run?Math.pow(1-gel,1.8):1),.45/(1+m*.53));
 }

}

const DEFAULT_HEAT=0;
const setpointHeat=value=>Number.isFinite(value)?clamp(value,0,MAX_HEAT):0;
const atHeat=old=>ambient+(old-ambient)*(MAX_HEAT-ambient)/(225-ambient);
// Project signed motion onto the workbench axes. Right/down move the top surface right/down.
function dragRoll(dx,dy,width,yaw=0){
 const scale=Math.PI/Math.max(25,width*.48),a=yaw*Math.PI/180, heading=Math.atan2(.68*Math.sin(a),.78*Math.cos(a));
 const horizontal=dx*.85;
 return [(dy*Math.cos(heading)+horizontal*Math.sin(heading))*scale,(dy*Math.sin(heading)-horizontal*Math.cos(heading))*scale];
}
const cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=v=>{const l=Math.hypot(...v)||1;return v.map(t=>t/l);};
const around=(axis,a)=>[...unit(axis).map(t=>t*Math.sin(a*.5)),Math.cos(a*.5)];
function multiplyQ(a,b){
 const v=a.slice(0,3),u=b.slice(0,3),c=cross3(v,u);
 return unit([...c.map((x,i)=>x+a[3]*u[i]+b[3]*v[i]),a[3]*b[3]-v.reduce((n,x,i)=>n+x*u[i],0)]);
}
const fromSpin=(s)=>multiplyQ(around([1,0,0],s[0]),around([0,0,1],s[1]));
function rotateQ(v,q,inverse=false){
 const a=q.slice(0,3).map(t=>inverse?-t:t), t=cross3(a,v).map(x=>2*x), u=cross3(a,t);
 return v.map((x,i)=>x+q[3]*t[i]+u[i]);
}
function blendOrientation(a,b,t){
 const sign=a.reduce((n,x,i)=>n+x*b[i],0)<0?-1:1;
 return unit(a.map((v,i)=>v*(1-t)+sign*b[i]*t));
}
function cameraRollFrame(vector){
 const facing=unit(vector),right=unit(cross3([0,1,0],facing));
 return {facing,right,up:cross3(facing,right)};
}
function dragOrientation(dx,dy,width,frame=cameraRollFrame([0,.60,.78])){
 const distance=Math.hypot(dx,dy);
 if(!Number.isFinite(distance)||distance===0)return {axis:[1,0,0],angle:0};
 const tangent=frame.right.map((x,i)=>x*dx-frame.up[i]*dy);
 return {axis:unit(cross3(frame.facing,tangent)),angle:.76*Math.PI*distance/Math.max(25,width*.48)};
}
const dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function trackRounding(p,before,after){
 const old=rotateQ([0,-1,0],before,true), next=rotateQ([0,-1,0],after,true);
 const track=p.roundTrack??={anchor:old,seen:[old]};
 const gel=p.gel||0, warmth=clamp((Math.max(...p.heat)-1.75)/7.4,0,1);
 // Keep a contact normal anchor, not a distance counter: shaking back and forth has no reward.
 if(gel<.27&&warmth<.22){track.anchor=next;return;}
 if(dot3(track.anchor,next)>.785)return;
 track.anchor=next;
 if(track.seen.some(v=>dot3(v,next)>.875)||track.seen.length>=18)return;
 track.seen.push(next);
 p.shapeWork=Math.min(1,(p.shapeWork||0)+.155*(.47+.41*gel+.12*warmth));
}
function rotateBy(p,axis,angle){
 const before=p.orientation||fromSpin(p.spin);
 p.orientation=multiplyQ(around(axis,angle),before);
 trackRounding(p,before,p.orientation);
 const face=rotateQ([0,1,0],p.orientation)[1],next=face<-.14?1:face>.14?0:p.side;
 if(next!==p.side){
  const alreadyFormed=p.turns>0;
  p.side=next;p.turns++;
  // Only a real face crossing wraps the exposed pocket into a formed ball.
  // Tiny motions never consume the entire pool; mass, caps and scoring remain the same.
  if(alreadyFormed&&!p.half&&(p.refilled||0)>.001){
   const amount=p.refilled<.045?p.refilled:p.refilled*.78;
   mergeRefill(p,amount);
  }
 }
}
const TRAY=Object.freeze({columns:4,rows:2,dx:1.02,dz:1.02,midZ:4.05,halfX:2.15,halfZ:1.06});
 const trayPosition=i=>[(i%TRAY.columns-1.5)*TRAY.dx,TRAY.midZ+(Math.floor(i/TRAY.columns)-.5)*TRAY.dz];
 function traySlot(x,z){
  if(Math.abs(x)>=TRAY.dx*2||Math.abs(z-TRAY.midZ)>=TRAY.dz)return -1;
  return Math.floor((z-TRAY.midZ+TRAY.dz)/TRAY.dz)*TRAY.columns+Math.floor((x+TRAY.dx*2)/TRAY.dx);
 }
 const sharedIron=new WeakMap();
const newPan=()=>{const pan=Array.from({length:8},()=>({oil:false,oilFilm:0,gel:0,form:0,roundness:0,shapeWork:0,refilled:0,freshCoat:0,seam:0,closing:0,scatter:[],batter:0,overflow:0,side:0,heat:[0,0],tempPlate:ambient,tempFace:[ambient,ambient],localFace:[ambient,ambient],turns:0,early:0,spin:[0,0],fill:{},served:false,dress:[],dressCount:{},seed:Math.random()}));for(const well of pan)sharedIron.set(well,pan);return pan;};
// Tray positions have their own state. A fork carries a single formed piece while the
// source is held in reserve; cancel restores it and depositing resets only that well.
function liftForTray(pan,i){
 const p=pan[i];
 if(pan.carried||!p||p.served||!canTurn(p)||!(p.turns||p.lifted&&p.gel>=.70))return false;
 p.served=true;pan.carried=p;pan.carriedFrom=i;pan.carriedTraySlot=-1;return true;
}
function liftFromTray(pan,slot){
 if(!Number.isInteger(slot)||slot<0||slot>=8||pan.carried)return false;
 const p=pan.plated?.[slot];if(!p||p.delivered)return false;
 pan.carried=p;pan.plated[slot]=null;pan.carriedFrom=-1;pan.carriedTraySlot=slot;return true;
}
function clearCarry(pan){
 pan.carried=null;pan.carriedFrom=-1;pan.carriedTraySlot=-1;
}
function cancelTrayLift(pan){
 if(!pan.carried)return false;
 if(pan.carriedTraySlot>=0){
  const slot=pan.carriedTraySlot;
  if(pan.plated[slot])return false;
  pan.plated[slot]=pan.carried;
 }else pan.carried.served=false;
 clearCarry(pan);return true;
}
function returnCarriedToWell(pan,i){
 if(!Number.isInteger(i)||i<0||i>=8||!pan.carried||!(pan.carriedTraySlot>=0))return false;
 const well=pan[i];
 if(!well||well.served||well.batter>0||well.overflow>0)return false;
 const p=pan.carried;
 // Only a successful return to a usable well resets seasonings.
 p.dress=[];p.dressCount={};
 p.served=false;p.tempPlate=well.tempPlate;
 p.oil=Boolean(well.oil);p.oilFilm=well.oilFilm||0;p.brushedOil=well.brushedOil;
 for(const [key,amount] of Object.entries(well.fill||{}))p.fill[key]=(p.fill[key]||0)+amount;
 const pose=doughPose(p);
 for(const raw of well.scatter||[]){
  const dx=raw.dx||0,dz=raw.dz||0,r=Math.hypot(dx,dz),gain=r>.34?.34/r:1;
  const item={...raw,dx:dx*gain,dz:dz*gain,anchor:null,side:p.side,late:true};
  const contact=foodBatterContact(p,item.dx,item.dz,pose);
  if(contact){item.anchor=contact.anchor;item.batterCoat=Math.max(item.batterCoat||0,.68);}
  p.scatter.push(item);
 }
 pan[i]=p;sharedIron.set(p,pan);bindCoveredFood(p);clearCarry(pan);return true;
}
function placeOnTray(pan,slot){
 if(!Number.isInteger(slot)||slot<0||slot>=8||!pan.carried||pan.carriedTraySlot>=0||!pan.plated||pan.plated[slot])return -1;
 pan.plated[slot]=pan.carried;return removeCarried(pan);
}
function discardCarried(pan){return pan.carried?removeCarried(pan):-1;}
function removeCarried(pan){
 if(pan.carriedTraySlot>=0){const slot=pan.carriedTraySlot;clearCarry(pan);return slot;}
 const i=pan.carriedFrom,original=pan[i],fresh=newPan()[0];
 fresh.tempPlate=original.tempPlate;
 for(const k of ["tempFace","localFace"])fresh[k]=[fresh.tempPlate,fresh.tempPlate];
 pan[i]=fresh;sharedIron.set(fresh,pan);
 clearCarry(pan);return i;
}

// Formed volume follows retained batter. Filling a well defines the exact nominal ball radius.
function formedDoughRadius(mass){
 const retained=clamp(Number.isFinite(mass)?mass:0,0,1.34);
 return Math.max(.025,WELL.radius*Math.cbrt(retained/1.05));
}
function seatedDoughCenter(radius,y){
 // Keep the lowest point inside the concave mold, and an overfilled ball above its lip.
 const rest=WELL.lip-WELL.depth+radius;
 const lip=radius>WELL.radius?WELL.lip+Math.sqrt(radius*radius-WELL.radius*WELL.radius):-Infinity;
 return Math.max(y,rest,lip);
}
// Cooked dough and ingredients share the same local pose, including when the shell is half open.
function doughPose(p){
 const fill=Math.min(p.batter,1.05),form=p.form||0,gel=p.gel||0,amount=Math.max(0,fill/1.05),roundness=p.roundness||0;
 const base=(.22+.67*Math.pow(amount,.48))*(1-.12*gel);
 const size=base+(.45+fill*.42-base)*form,pool=-.36+.41*amount;
 const thickness=.032+amount*.112+gel*(.045+amount*.061),naturalHeight=thickness+(.43+fill*.12)*form;
 const height=p.turns?Math.max(naturalHeight,size*(.76+.19*roundness)*Math.sqrt(amount)):p.lifted?Math.max(naturalHeight,size*.60*Math.sqrt(amount)):naturalHeight;
 const y=pool-.077+(.40-pool)*form+gel*.025+.28*(height-naturalHeight);
 const orientation=p.visualOrientation||p.orientation||fromSpin(p.spin);
 // A genuinely formed ball keeps the same three-axis proportions as it rotates.
 // The cubic root scales volume with the deposited batter, not the turning angle.
 const radius=formedDoughRadius(p.batter);
 if(p.turns){
  const scale=[radius,radius,radius];
  return {fill,form,gel,roundness,open:0,skinRadius:1,y:seatedDoughCenter(radius,y+.26*(radius-height)),z:0,scale,orientation};
 }
 if(p.half||p.lifted){
  // A lifted half-shell has the same volume envelope as the final ball.
  // No large well-radius shell or floating center before the first face crossing.
  const closedHeight=Math.max(naturalHeight,size*(.76+.19*roundness)*Math.sqrt(amount));
  const seated=pool-.077+(.40-pool)*form+gel*.025+.28*(closedHeight-naturalHeight)+.26*(radius-closedHeight);
  return {fill,form,gel,roundness,open:p.half?1:0,skinRadius:1,y:seatedDoughCenter(radius,seated)+.035,z:0,scale:[radius,radius,radius],orientation};
 }
 return {fill,form,gel,roundness,open:0,skinRadius:1,y,z:0,scale:[size,naturalHeight,size*(1+.09*Math.sin(p.seed*8))],orientation};
}
// R = Rx * Rz; inverse rotates world-relative contacts back into dough coordinates.
function doughRotate(v,spin,inverse=false){
 const [x,y,z]=v,[a,b]=spin,c=Math.cos(a),s=Math.sin(a),k=Math.cos(b),j=Math.sin(b);
 if(inverse){const u=c*y+s*z;return [k*x+j*u,-j*x+k*u,-s*y+c*z];}
 const u=j*x+k*y;return [k*x-j*y,c*u-s*z,s*u+c*z];
}
function needleTip(x,y,scale=1,facing=1){return [x+(facing<0?-1:1)*60*scale,y-32*scale];}
function needleImpact(pan,from,to){
 let closest=null;
 for(let i=0;i<pan.length;i++){
  const p=pan[i];if(p.served||p.batter<=.025)continue;
  const pose=doughPose(p),[cx,cz]=position(i), center=[cx,pose.y,cz+pose.z];
  const pool=wellBatterSurface(p);
  if(pool){
   // The tip can hit the batter below a topping, but toppings are never pick targets.
   const dy=to[1]-from[1];if(Math.abs(dy)<1e-9)continue;
   const t=(pool.y-from[1])/dy;if(t<0||t>1||t>=(closest?.t??Infinity))continue;
   const x=from[0]+(to[0]-from[0])*t,z=from[2]+(to[2]-from[2])*t;
   if(Math.hypot(x-cx,z-cz)<=pool.radius)closest={i,t,x,y:pool.y,z};
   continue;
  }
  const local=v=>rotateQ(v.map((q,j)=>q-center[j]),pose.orientation,true).map((q,j)=>q/pose.scale[j]);
  const a=local(from),b=local(to),d=b.map((q,j)=>q-a[j]);
  const aa=d.reduce((s,q)=>s+q*q,0), ab=d.reduce((s,q,j)=>s+q*a[j],0);
  const r=pose.open>.12?pose.skinRadius:1;
  const cc=a.reduce((s,q)=>s+q*q,0)-r*r, disc=ab*ab-aa*cc;
  if(aa<1e-9||disc<0)continue;
  for(const t of [(-ab-Math.sqrt(disc))/aa,(-ab+Math.sqrt(disc))/aa]){
   if(t<0||t>1||t>=(closest?.t??Infinity))continue;
   if(pose.open>.12&&a[1]+t*d[1]<-.13*r)continue;
   const [x,y,z]=from.map((q,j)=>q+t*(to[j]-q));
   closest={i,t,x,y,z};break;
  }
 }
 return closest;
}
function doughSurface(p,dx,dz,pose=doughPose(p)){
 if(p.served||!p.batter)return null;
 const o=rotateQ([dx,-pose.y,dz-pose.z],pose.orientation,true).map((v,j)=>v/pose.scale[j]);
 const d=rotateQ([0,1,0],pose.orientation,true).map((v,j)=>v/pose.scale[j]);
 const radius=pose.skinRadius;
 const a=d.reduce((n,v)=>n+v*v,0),b=d.reduce((n,v,j)=>n+v*o[j],0),c=o.reduce((n,v)=>n+v*v,0)-radius*radius;
 const disc=b*b-a*c;if(disc<0)return null;
 const y=(-b+Math.sqrt(disc))/a;
 const anchor=o.map((v,j)=>(v+y*d[j])/radius);
 // The open shell has no dough beyond its cut lip; don't attach garnish in that gap.
 if(pose.open>.12&&anchor[1]<-.13)return null;
 return {y,anchor};
}
function doughFoodOffset(p,item,pose=doughPose(p)){
 if(!item.anchor)return null;
 const [x,y,z]=rotateQ(item.anchor.map((v,j)=>v*pose.scale[j]*pose.skinRadius),pose.orientation);
 return [x,y+pose.y,z+pose.z];
}
function foodBatterContact(p,dx,dz,pose=doughPose(p)){
 const pool=wellBatterSurface(p);
 if(!pool)return doughSurface(p,dx,dz,pose);
 const r=Math.hypot(dx,dz);if(r>pool.radius)return null;
 const physical=doughSurface(p,dx,dz,pose);
 const radial=.96*r/pool.radius, k=r>1e-8?radial/r:0;
 const anchor=physical?.anchor||[dx*k,Math.sqrt(Math.max(0,1-radial**2)),dz*k];
 // The visible pool has a subtle meniscus rising up to .016 at its lip.
 const lip=clamp((r/pool.radius-.85)/.15,0,1);
 return {y:pool.y+.016*lip*lip,anchor};
}
// Offset from the contact surface to the model origin. These values leave the
// lower portion under batter but keep the characteristic upper shape visible.
function foodSeatOffset(item){
 const size=clamp(item.size||.5,.22,2.5);
 const bias={octo:-.020,cabbage:-.009,onion:-.006,scallion:.003}[item.key]??-.006;
 return (bias-.012*clamp(item.batterCoat||0,0,1))*size;
}
function foodBatterSeat(item,scale,radius=1){
 if(!item.anchor)return null;
 const g=item.anchor.map((v,j)=>v/Math.max(.02,scale[j]));
 const length=Math.hypot(...g)||1, normal=g.map(v=>v/length), inset=foodSeatOffset(item);
 const origin=item.anchor.map((v,j)=>v*scale[j]*radius+normal[j]*inset);
 return {origin,normal};
}
function foodVisibleOffset(p,item,pose=doughPose(p)){
 const pool=wellBatterSurface(p);
 const lift=Math.min(.077,.027+.042*(item.size||.5));
 if(pool&&item.anchor){
  const hit=foodBatterContact(p,item.dx,item.dz,pose);
  if(hit)return [item.dx,hit.y+foodSeatOffset(item),item.dz];
 }
 if(!pool&&item.anchor){
  const [x,y,z]=rotateQ(foodBatterSeat(item,pose.scale,pose.skinRadius).origin,pose.orientation);
  return [x,y+pose.y,z+pose.z];
 }
 return [item.dx,wellFloor(Math.hypot(item.dx,item.dz))+lift,item.dz];
}
function bindCoveredFood(p){
 if(!p.batter||p.served||!p.scatter.length)return;
 const pose=doughPose(p), pool=wellBatterSurface(p);
 for(const item of p.scatter){
  if(!pool&&item.anchor)continue;
  const iron=wellFloor(Math.hypot(item.dx,item.dz));
  const hit=foodBatterContact(p,item.dx,item.dz,pose);
  if(hit&&hit.y>=iron-.015){
   item.anchor=hit.anchor;
   item.batterCoat=Math.max(item.batterCoat||0,.68);
  }else if(pool)item.anchor=null;
 }
}
function surfaceToast(p){
 const gel=clamp(p?.gel||0,0,1), warmth=Math.max(0,...(p?.heat||[]));
 const set=clamp((gel-.80)/.20,0,1), exposure=clamp((warmth-5.5)/8.8,0,1);
 return set*set*(3-2*set)*(exposure**1.35)*.76;
}
// Acoustic output depends on material currently touching the iron and its actual temperature.
function panSizzle(pan,liquid={},surface=[]){
 const power=(temp,start)=>Math.pow(clamp(((temp||0)-start)/(215-start),0,1),.83);
 let total=0;
 for(const p of pan){
  if(!p.served){
   if(p.batter>.005)total+=power(p.tempPlate,68)*(.30+.70*Math.min(1,p.batter))*(.30+.70*(p.wetness??1));
   if(p.overflow>.002)total+=power(p.tempPlate,68)*Math.min(.55,.30+p.overflow*.17);
   if(p.scatter.length)total+=power(p.tempPlate,63)*Math.min(.83,.40+p.scatter.length*.09);
  }
  if(p.oil&&!p.brushedOil)total+=power(p.tempPlate,76)*Math.min(.66,.32+(p.oilFilm||0)*.30);
 }
 // The brush leaves a thin surface tint. Use current coverage, not lifetime poured volume.
 if(liquid.oilMask?.length){
  const mask=liquid.oilMask,step=4;let sum=0;
  for(let i=0;i<mask.length;i+=step)sum+=mask[i];
  if(sum>0&&pan.length){const t=pan.reduce((q,p)=>q+(p.tempPlate||0),0)/pan.length;total+=power(t,76)*Math.min(.70,.39+sum/3200);}
 }
 for(const q of surface){
  if(!panContains(q.x,q.z))continue;
  const p=pan[panLanding(q.x,q.z).i];if(p)total+=power(p.tempPlate,63)*(.22+.12*Math.min(2,q.pile||1));
 }
 for(const q of liquid.spots||[]){
  if(q.raw||q.well||q.brush||!["oil","batter"].includes(q.k)||!panContains(q.x,q.z))continue;
  const p=pan[panLanding(q.x,q.z).i];if(p)total+=power(p.tempPlate,q.k==="oil"?76:68)*Math.min(.35,Math.max(0,q.mass||0)*2);
 }
 return 1-Math.exp(-total*.76);
}
function targetHeat(level){
 return Math.max(ambient,setpointHeat(level));
}
// Texture samples are fixed to the material; contact follows rotation, not named rings/faces.
const contactWidth=40,contactHeight=22,contactCount=contactWidth*contactHeight;
const sphereSamples=Array.from({length:contactCount},(_,i)=>{
 const u=((i%contactWidth+.5)/contactWidth-.5)*TAU,v=(Math.floor(i/contactWidth)+.5)/contactHeight*Math.PI,s=Math.sin(v);
 return [Math.cos(u)*s,Math.cos(v),Math.sin(u)*s];
});
// Judge the material color, not the current camera, lighting, visible hemisphere or toppings.
 // These crust bands follow the renderer's gold -> toasted brown -> black palette.
 const SURFACE_COOKING=Object.freeze({goldColor:.45,brownColor:.85,blackColor:.96,cookedArea:.40,brownArea:.80,blackArea:.50});
 const surfaceWeights=Array.from({length:contactHeight},(_,row)=>
  (Math.cos(row*Math.PI/contactHeight)-Math.cos((row+1)*Math.PI/contactHeight))/(2*contactWidth));
 function surfaceCooking(p){
  const map=p?.contactMap,r=SURFACE_COOKING;
  let gold=0,brown=0,black=0;
  // Longitude cells have equal width, latitude cells have different spherical surface areas.
  // Use the complete 40 x 22 surface material map (including the side not facing the camera).
  if(map?.length===contactCount){
   for(let row=0;row<contactHeight;row++){
    const area=surfaceWeights[row];
    for(let col=0;col<contactWidth;col++){
     const value=map[row*contactWidth+col];if(!Number.isFinite(value))continue;
     if(value>=r.goldColor-1e-6)gold+=area;
     if(value>=r.brownColor-1e-6)brown+=area;
     if(value>=r.blackColor-1e-6)black+=area;
    }
   }
  }
  gold=clamp(gold,0,1);brown=clamp(brown,0,1);black=clamp(black,0,1);
  // Darker colors count toward the lower band too. Burnt always disqualifies delivery.
  const cooked=gold+1e-9>=r.cookedArea,burnt=brown+1e-9>=r.brownArea||black+1e-9>=r.blackArea;
  return {gold,brown,black,cooked,burnt};
 }
// Keep doneness separate from slow, dry high-temperature scorching.
const scorchPower=t=>t<70?0:Math.pow(clamp((t-69)/181,0,1),3.25);
const SCORCH_DOSE=10.1;
function doughTick(p,dt){
 const mass=.66+p.batter*.88;
 const contactIndex=p.side, away=1-contactIndex;
 const contactT=p.localFace[contactIndex], awayT=p.localFace[away], plate=p.tempPlate;
 const wet=p.wetness??1, evaporated=Math.min(wet,dt*.081*Math.max(0,contactT-atHeat(79))/(atHeat(142)-atHeat(79)));
 p.wetness=clamp(wet-evaporated,0,1);
 p.localFace[contactIndex]=clamp(contactT+dt*((plate-contactT)*.78+(awayT-contactT)*.13)/mass-13.18*evaporated,ambient,MAX_HEAT);
 p.localFace[away]=clamp(awayT+dt*((ambient+(plate-ambient)*.23-awayT)*.089+(contactT-awayT)*.13)/mass,ambient,MAX_HEAT);
 if(p.overflow>.025){
  const intensity=Math.pow(Math.max(0,(plate-atHeat(105))/(atHeat(204)-atHeat(105))),1.33);
  const limit=.59+scorchPower(plate)*.31;
  p.filmBrown=Math.max(p.filmBrown||0,Math.min(limit,(p.filmBrown||0)+dt*.058*intensity));
 }
 const heatTint=Math.pow(Math.max(0,(contactT-atHeat(108))/(atHeat(172)-atHeat(108))),1.48);
 const hasChar=p.heat[contactIndex]>=CHAR_HEAT, dryPower=scorchPower(plate);
 const warmRate=dt*.187*(.56+.44*(p.gel||0))*heatTint*(.17+.83*(1-wet));
 const burntFor=p.sustainedChar?.[contactIndex]||0;
 const goldCeiling=.60+.14*dryPower;
 const darkCeiling=goldCeiling+(1-goldCeiling)*(1-Math.exp(-burntFor/5.75));
 const rate=hasChar?dt*dryPower*.143:warmRate;
 const crustLimit=hasChar?darkCeiling:goldCeiling;
 if(!rate)return; // never darken away from iron, even if heat diffuses there
 const [nx,ny,nz]=rotateQ([0,-1,0],p.orientation||fromSpin(p.spin),true);
 const rim=p.turns||p.half?.75-p.batter*.27:.61-p.batter*.17;
 const map=p.contactMap??=new Float32Array(contactCount);
 let changed=false;
 for(let k=0;k<contactCount;k++){
  const v=sphereSamples[k],c=v[0]*nx+v[1]*ny+v[2]*nz;
  if(c<=rim||map[k]>=crustLimit)continue;
  const amount=clamp((c-rim)/.29,0,1);
  map[k]=Math.min(crustLimit,map[k]+rate*amount*amount*(3-2*amount));changed=true;
 }
 if(changed)p.contactRevision=(p.contactRevision||0)+1;
}
function blendFresh(p,oldMass,addMass,side){
 if(!(addMass>0)||!(oldMass>0))return;
 const q=clamp(addMass/(oldMass+addMass),0,1);
 p.localFace[side]=p.localFace[side]*(1-q)+ambient*q;
 p.wetness=(p.wetness??1)*(1-q)+q;
 if(!p.turns&&!p.half)p.gel=(p.gel||0)*(1-q);
}
function mergeRefill(p,amount){
 const take=Math.min(p.refilled||0,amount);
 if(!(take>0))return;
 p.refilled=Math.max(0,p.refilled-take);
 // A sufficiently formed shell traps part of the fresh batter, the rest can spill.
 const next=p.batter+take, limit=1.34;
 p.batter=Math.min(limit,next);addOverflow(p,Math.max(0,next-limit));
}
function heatTick(pan,level,dt,stable){
 if(!pan.length)return;
 // The eight wells are cast into one iron plate. Only each batter contact face has its own heat history.
 const goal=targetHeat(level),mean=pan.reduce((sum,p)=>sum+p.tempPlate,0)/pan.length;
 const next=approach(mean,goal,dt,level===0?12:5.7),plate=Math.abs(next-goal)<.025?goal:next;
 for(const p of pan){
  p.tempPlate=plate;
  if(p.oil&&!p.batter)p.oilFilm=p.brushedOil?Math.min(.29,Math.max(.15,p.oilFilm||0)):Math.min(1,(p.oilFilm||0)+dt*2.45);
  if(p.served||!p.batter)continue;
  bindCoveredFood(p);
  const cooked=p.heat[0]+p.heat[1];
  const surfaceHeat=p.localFace[p.side],setHeat=clamp((surfaceHeat-62)/42,0,1);
  p.gel=clamp((p.gel||0)+dt*.265*setHeat/(.63+p.batter*.48),0,1);
  const set=clamp(cooked/22,0,1);
  if(!p.half&&p.turns&&p.refilled>0&&p.tempPlate>atHeat(81))mergeRefill(p,dt*.155*(p.tempPlate-atHeat(68))/(atHeat(188)-atHeat(68)));
  p.freshCoat=Math.max(0,(p.freshCoat||0)-dt*(.035+.065*Math.max(0,p.tempPlate-atHeat(90))/(atHeat(230)-atHeat(90))));
  if(p.freshCoat>.001)p.coatRun=Math.min(1,(p.coatRun||0)+dt*.88);
  else p.coatRun=0;
  p.seam=Math.max(0,(p.seam||0)-dt*.40);
  p.closing=approach(p.closing||0,p.half?0:1,dt,.39);
  const balanced=clamp((Math.min(...p.heat)-1.45)/7.5,0,1), work=p.shapeWork||0, gel=p.gel||0;
  const roundTarget=p.half?.14+.19*gel:p.turns?clamp((.24+.44*work+.30*balanced)*(.39+.61*gel),0,.97):.075*gel;
  const targetForm=p.half?.39+.09*gel:p.turns?clamp(.37+.51*roundTarget+.07*gel,0,.96):p.lifted?.25+.14*gel:Math.min(.20,set*.34);
  p.roundness=approach(p.roundness||0,roundTarget,dt,1.18-.40*gel);
  p.form=approach(p.form||0,targetForm,dt,p.half?.69:(p.turns?1.35:2.4));
  const mass=.65+p.batter*.7;
  const dryIron=p.oil?1:1.42, power=scorchPower(p.tempPlate);
  const dose=p.burnDose??=[0,0],char=p.sustainedChar??=[0,0];
  // Dry cooking time belongs to the whole piece and is never reset when it rolls.
  if(power>0&&p.gel>.80&&cooked>=14){
   const dryness=.52+.48*(1-(p.wetness??1));
   p.overcookDose=(p.overcookDose||0)+dt*power*dryness*dryIron*(stable?.82:1);
  }
  const mild=clamp((182-p.tempPlate)/31,0,1);
  const excess=(p.overcookDose||0)>=8.6+5.2*mild&&cooked>=20;
  let risking=false;
  for(let i=0;i<2;i++){
   const contact=i===p.side;
   const target=contact?p.tempPlate:ambient+(p.tempPlate-ambient)*(.25+.17*Math.min(p.batter,1));
   p.tempFace[i]=approach(p.tempFace[i],target,dt,(contact?2.05:8.5)*mass);
   const energy=Math.max(0,p.tempFace[i]-atHeat(55));
   const advance=dt*(energy/(atHeat(133)-atHeat(55)))**1.14*(contact?1:.35)*(stable&&p.heat[i]>10?.70:1);
   if(p.heat[i]>=CHAR_HEAT){
    if(contact){p.heat[i]+=advance*power;char[i]+=dt*power;}
    continue;
   }
   if(contact&&power>0&&p.heat[i]>=9.6){
    dose[i]+=dt*power*dryIron*(stable?.72:1);
   }else if(power<.12)dose[i]=Math.max(0,dose[i]-dt*.12);
   const atRisk=contact&&power>0&&((dose[i]>=SCORCH_DOSE+2.2*mild&&p.heat[i]+advance>=CHAR_HEAT)||excess);
   if(atRisk){
    risking=true;
    p.overcookWarning=Math.min(SMOKE_SECONDS,(p.overcookWarning||0)+dt);
    if(p.overcookWarning+1e-8>=SMOKE_SECONDS){
     p.overcookWarning=SMOKE_SECONDS;p.heat[i]=CHAR_HEAT;
    }else p.heat[i]=Math.min(CHAR_HEAT-.0001,p.heat[i]+advance);
   }else p.heat[i]=Math.min(CHAR_HEAT-.0001,p.heat[i]+advance);
  }
  // A normal flip can pause warning accumulation, but cannot erase the warning already earned.
  p.scorchWarning=Boolean(power>0&&(risking||excess)&&(p.overcookWarning||0)>0&&(p.overcookWarning||0)<SMOKE_SECONDS);
  doughTick(p,dt);
 }
}
function spread(pan,dt){
  for(let i=0;i<pan.length;i++){
   const p=pan[i];advanceSpill(p,dt,i);if(!p.batter||p.overflow<=.16||(p.gel||0)>=.64||p.heat[p.side]>=4.4||p.served)continue;
   for(const j of [i%4<3?i+1:-1,i%4>0?i-1:-1,i<4?i+4:i-4]){
    if(j<0)continue;const n=pan[j];if(n.served||n.turns||n.half||n.batter>=1.05)continue;
    const a=spillAngle(p,i), [x,z]=position(i), [u,v]=position(j);
    const alignment=(Math.cos(a)*(u-x)+Math.sin(a)*(v-z))/2.1;
    const reach=p.spillReach||0;
    const gate=clamp((reach-(.11-.065*alignment))/.32,0,1);
    const vol=Math.min(p.overflow-.13,(p.overflow-.13)*dt*.71*gate*(.72+.34*alignment)*(1-(p.gel||0)),1.05-n.batter);
    if(vol>0){p.overflow-=vol;blendFresh(n,n.batter,vol,1);n.batter+=vol;n.wellInflow=(n.wellInflow||0)+vol;(p.bridges||=(Array(8).fill(0)))[j]+=vol;}
   }
  }
}
function step(pan,level,dt,stable=false){
 let rem=Number.isFinite(dt)?clamp(dt,0,600):0;
 while(rem>1e-8){const slice=Math.min(rem,.08);heatTick(pan,level,slice,stable);spread(pan,slice);
  for(const p of pan)if(!p.served)for(const s of p.scatter)heatIngredient(s,p.tempPlate,slice,Boolean(s.anchor||s.batterCoat>.12));
  rem-=slice;
 }
}
function smoking(p){return Boolean(p.batter&&!p.served&&p.scorchWarning);}
function canTurn(p){return Boolean(p&&!p.served&&p.batter>.18&&(p.turns>0||p.heat[p.side]>=1.7||(p.gel>=.23&&p.heat[p.side]>=.8)))}
function turn360(p,dx,dz){
 if(!p||p.served||!canTurn(p)||!Number.isFinite(dx)||!Number.isFinite(dz)||Math.max(Math.abs(dx),Math.abs(dz))>64*TAU)return false;
 if(Math.abs(dx)+Math.abs(dz)<1e-8)return false;
 prepTurn(p);
 const k=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.38));
 for(let j=0;j<k;j++){
   const a=Math.hypot(dx,dz);if(a===0)continue;
   rotateBy(p,[dx,0,dz],a/k);
   p.spin[0]+=dx/k;p.spin[1]+=dz/k;
 }
 return true;
}
// A held stroke may begin on empty iron, but both the live tip and sampled point must
// touch the same turnable dough. Never retain a target after the tool leaves that dough.
function skewerDragContact(pan,contact,sample,held){
 return skewerContact(pan,contact,sample,held);
}
// A tap only turns the piece touched on both press and release, not food or bare iron.
function skewerContact(pan,start,tip,pressed){
 if(!pressed||!start||!tip||start.i!==tip.i||!canTurn(pan[tip.i]))return null;
 return tip;
}
function skewerTap(pan,start,end,travel,half=false){
 if(!skewerContact(pan,start,end,true)||!Number.isFinite(travel)||travel>=4)return false;
 const p=pan[end.i];
 if(!p||p.served||!canTurn(p)||half&&p.half)return false;
 if(half){apply(p,"half");return true;}
 return turn360(p,Math.PI,0);
}
function prepTurn(p){
 bindCoveredFood(p);
 if(!p.lifted&&!p.turns&&!p.half){p.lifted=true;}
 if(p.half){p.half=false;p.closing=0;p.seam=1;mergeRefill(p,p.refilled||0);}
 else if(p.refilled>.04)p.seam=Math.max(.65,p.seam);
}
function turnDragged(p,dx,dy,width,frame){
 if(!p||p.served||!canTurn(p))return false;
 const {axis,angle}=dragOrientation(dx,dy,width,frame);if(!angle)return false;
 prepTurn(p);
 const count=Math.max(1,Math.ceil(angle/.30));
 for(let i=0;i<count;i++)rotateBy(p,axis,angle/count);
 p.spin[0]+=axis[0]*angle;p.spin[1]+=axis[2]*angle;
 p.visualOrientation=p.orientation;
 return true;
}
function addOverflow(p,amount){
 if(!(amount>0))return;
 const before=p.overflow||0;
 p.filmBrown=(p.filmBrown||0)*before/(before+amount);
 p.overflow=before+amount;
}
function deposit(p,amount,impact=null){
 if(p.served||!Number.isFinite(amount)||amount<=0)return 0;
 if(p.half||p.turns){
  const available=Math.max(0,2.20-p.batter-p.overflow-(p.refilled||0));
  const delivered=Math.min(available,amount);
  const pocket=p.half?.63:.46;
  const retained=Math.max(0,Math.min(delivered,pocket-(p.refilled||0)));
  coolIron(p,delivered);blendFresh(p,p.batter+(p.refilled||0),retained,1-p.side);
  p.refilled=(p.refilled||0)+retained;addOverflow(p,delivered-retained);
  if(retained>0&&impact!==false){
    // Material-local contact, not the same painted cap for every pour.
    // A pour into the exposed cavity still retains volume but does not paint the ball.
    const up=impact?.up||rotateQ([0,1,0],p.visualOrientation||p.orientation||fromSpin(p.spin),true);
    const next=impact?.anchor?unit(impact.anchor):up,old=p.coatAnchor;
    const existing=p.freshCoat||0,w=clamp(retained*2.1/Math.max(.01,existing+retained*2.1),0,1);
    const a=old&&existing>.025?old.map((v,i)=>v*(1-w)+next[i]*w):next;
    p.coatAnchor=Math.hypot(...a)>.10?unit(a):next;
    p.coatUp=up;
    if(existing<.025)p.coatRun=0;
    p.freshCoat=Math.min(1,existing+retained*2.1);
   }
  return delivered;
 }
 const before=p.batter+p.overflow;
 const delivered=Math.max(0,Math.min(amount,2.2-before));
 const retained=Math.max(0,Math.min(delivered,1.05-p.batter));
 blendFresh(p,p.batter,retained,1);p.batter+=retained;addOverflow(p,delivered-retained);
 coolIron(p,delivered);return delivered;
}
function coolIron(p,volume){
 if(!(volume>0))return;
 const plate=sharedIron.get(p)||[p];
 const mean=plate.reduce((sum,w)=>sum+w.tempPlate,0)/plate.length;
 const cooled=approach(mean,ambient,volume/plate.length,5.6);
 for(const well of plate)well.tempPlate=cooled;
}
function dressConflict(p,option){const main=["sauce","nori","mustard","cheese","mentaiko"];return main.includes(option)?(p.dress||[]).find(k=>main.includes(k)&&k!==option)||null:null;}
function apply(p,tool,option,dose=.51){
 if(!p||p.served&&tool!=="dress")return "這顆已上盤。";
 switch(tool){
 case "oil":if(p.batter)return "下了麵糊就不再刷油。";p.oil=true;return "已刷油。";
 case "batter":deposit(p,dose);return p.overflow>.08?"麵糊溢到鍋面了。":p.turns||p.half?"新麵糊留在露出的孔邊與章魚燒表面。":"已倒入麵糊。";
 case "fill":if(!ingredients.includes(option))return "請選擇有效的食材。";if(!p.batter)return "先倒麵糊，或把食材拖進空鍋孔。";p.fill[option]=(p.fill[option]||0)+1;return "已加料。";
 case "half":if(p.half||!canTurn(p))return "請等麵糊略微定型，再立起半翻。";bindCoveredFood(p);p.half=true;p.closing=0;p.orientation=multiplyQ(around([1,0,0],1.16),p.orientation||fromSpin(p.spin));p.visualOrientation=p.orientation;p.spin[0]+=(Math.PI/2-p.spin[0]%Math.PI+Math.PI)%Math.PI;return "半翻完成，可往露出的鍋孔補麵糊、加料。";
 case "turn":if(!p.batter)return "先倒麵糊再翻面。";if(!canTurn(p)){p.early++;return "這面還沒定型，等鍋面再熱一點。";}const half=p.half;turn360(p,half?Math.PI/2:Math.PI,0);return "翻過面了。也可以按住自由拖轉。";
 case "plate":if(!p.batter)return "空鍋孔不能上盤。";p.served=true;return "已上盤，可加裝飾。";
 case "dress":if(!p.served)return "請先把章魚燒上盤。";if(dressConflict(p,option))return "每顆章魚燒只能選擇一種主口味。";if(!p.dress.includes(option))p.dress.push(option);(p.dressCount??={})[option]=(p.dressCount[option]||0)+1;return "已加上裝飾。";
 default:return "";
 }
}
function score(pan){
 const plates=pan.filter(p=>p?.served&&!p.delivered);
 if(!plates.length)return {points:0,rows:[0,0,0,0,0],pieces:[],average:0,actual:0,total:0};
 // Score each complete sphere independently; darker bands are not golden score area.
 // The separate delivery thresholds and order/revenue logic are unchanged.
 const pieces=plates.map(p=>{
  const c=surfaceCooking(p),qualified=c.cooked&&!c.burnt;
  const gold=clamp(c.gold-c.brown,0,1);
  const heat=(gold+1e-9>=.95?40:gold/.95*40)*(qualified?1:.50);
  // A full well holds 1.05 units; 90% retained earns all portion points.
  const retained=Math.max(0,(Number(p.batter)||0)+(Number(p.refilled)||0));
  const portion=clamp(retained/(1.05*.90),0,1);
  const form=(portion*.55+(p.turns>0?.45:0))*24;
  // Presence of each distinct filling, not quantity, earns four points.
  const fill=p.fill||{};
  const filling=ingredients.filter(k=>Number(fill[k])>0).length*4;
  const dress=Array.isArray(p.dress)?p.dress:[];
  const garnish=(p.oil?6:0)+(dress.length>0?6:0);
  const rows=[heat,form,filling,garnish];
  return {rows,points:rows.reduce((a,b)=>a+b,0),qualified,gold,cooked:c.cooked,burnt:c.burnt};
 });
 const means=[0,1,2,3].map(i=>pieces.reduce((n,p)=>n+p.rows[i],0)/pieces.length);
 const average=means.reduce((a,b)=>a+b,0),count=Math.min(8,pieces.length);
 const rows=means.map(n=>Math.round(n*10)/10);rows.push(count);
 return {points:Math.round(clamp(average+count,0,100)),rows,pieces,average:Math.round(average*10)/10,actual:pieces.filter(p=>p.qualified).length,total:pieces.length};
}
// Visual liquid: a bounded position/velocity particle approximation, not CFD.
function createPour(random=Math.random,onImpact){
 const state={oilMask:new Uint8Array(OIL_W*OIL_H),oilRevision:0,wipe:new Uint8Array(WIPE_W*WIPE_H),wipeRevision:0,drops:[],rings:[],spots:[],target:-1,free:null,kind:"batter",surfaceVolume:0,oilVolume:0,foodHits:0,x:0,z:0,outlet:null,tilt:0,acc:0,queue:0,hits:0,wallHits:0,misses:0,loaded:0,landed:0};
 function aim(i,burst=false,amount=.22){if(i<0||i>=8)return;if(state.kind!=="batter")state.queue=0;state.kind="batter";state.free=null;state.outlet=null;if(state.target<0){[state.x,state.z]=position(i);state.acc=0;}if(i!==state.target&&!burst){state.queue=0;}state.target=i;if(burst)state.queue=Math.max(state.queue,Number.isFinite(amount)?clamp(amount,.03,.72):.22);}
 function stop(){state.queue=0;state.acc=0;state.emitting=false;lastEmission=null;}
 function aimAt(x,z,burst=true,amount=.40,kind="batter",outlet=null){
  const pos=panLanding(x,z);if(pos.i<0)return false;
  if(state.target<0){state.x=x;state.z=z;state.acc=0;}
  if(state.kind!==kind){state.queue=0;lastEmission=null;}state.kind=kind;
  state.target=pos.i;state.free={x,z};
  state.outlet=outlet&&[outlet.x,outlet.y,outlet.z].every(Number.isFinite)&&outlet.y>.18?{x:outlet.x,y:outlet.y,z:outlet.z}:null;
  if(burst)state.queue=Math.max(state.queue,Number.isFinite(amount)?clamp(amount,.03,.72):.40);
  return true;
 }
 function strokeMask(x,z,r,erased,foot=null,legal=null){
  if(!foot&&!panContains(x,z))return false;
  let changed=false, value=erased?255:0;
  const l=Math.max(0,Math.floor((x-r+PAN_X)/WIPE_DX)), right=Math.min(WIPE_W-1,Math.floor((x+r+PAN_X)/WIPE_DX));
  const top=Math.max(0,Math.floor((z-r-PAN_FRONT)/WIPE_DZ)), bottom=Math.min(WIPE_H-1,Math.floor((z+r-PAN_FRONT)/WIPE_DZ));
  for(let j=top;j<=bottom;j++)for(let i=l;i<=right;i++){
   const a=(i+.5)*WIPE_DX-PAN_X,b=(j+.5)*WIPE_DZ+PAN_FRONT,k=j*WIPE_W+i;
   if((foot?footMetric(a,b,x,z,foot)<=1:(a-x)**2+(b-z)**2<=r*r)&&(!legal||legal(a,b))&&state.wipe[k]!==value){state.wipe[k]=value;changed=true;}
  }
  if(changed)state.wipeRevision++;
  return changed;
 }
 function wiped(x,z){
  const i=clamp(Math.floor((x+PAN_X)/WIPE_DX),0,WIPE_W-1),j=clamp(Math.floor((z-PAN_FRONT)/WIPE_DZ),0,WIPE_H-1);
  return Boolean(state.wipe[j*WIPE_W+i]);
 }
 // Bilinear edge of the same wipe mask: no visible stair steps, no larger blade.
 function wipeCoverage(x,z){
  const fx=clamp((x+PAN_X)/WIPE_DX-.5,0,WIPE_W-1),fz=clamp((z-PAN_FRONT)/WIPE_DZ-.5,0,WIPE_H-1);
  const i=Math.floor(fx),j=Math.floor(fz),u=fx-i,v=fz-j,ii=Math.min(i+1,WIPE_W-1),jj=Math.min(j+1,WIPE_H-1);
  return ((1-u)*(1-v)*state.wipe[j*WIPE_W+i]+u*(1-v)*state.wipe[j*WIPE_W+ii]+(1-u)*v*state.wipe[jj*WIPE_W+i]+u*v*state.wipe[jj*WIPE_W+ii])/255;
 }
 let wipeEpoch=0,reflowClock=0;
 const freshReflow=Array(8).fill(null);
 function eraseAt(x,z,foot=null,legal=null){
  const wet=oilStroke(x,z,foot?.dx??0,foot?.dz??1,foot?.width??SCRAPER_RADIUS,foot?.depth??SCRAPER_RADIUS,null,foot,legal);
  const cut=strokeMask(x,z,foot?Math.hypot(foot.width,foot.depth):SCRAPER_RADIUS,true,foot,legal);
  if(cut){wipeEpoch++;freshReflow.fill(null);}
  return cut||wet;
 }
 function recordReflow(i,amount){
  if(!state.wipeRevision||i<0||amount<=0)return;
  const q=freshReflow[i]??={mass:0,reach:0,dirty:true};
  const next=Math.min(1.15,q.mass+amount);if(next>q.mass+1e-8){q.mass=next;q.dirty=true;}
 }
 function rewetOverflow(pan,d){
  if(!freshReflow.some(Boolean))return;
  reflowClock+=d;
  if(reflowClock<.06)return;
  const dt=reflowClock;reflowClock=0;let expanding=false;
  const sheets=[];
  for(let i=0;i<8;i++){
   const q=freshReflow[i],p=pan[i];if(!q||!p||p.served||p.turns||p.half){freshReflow[i]=null;continue;}
   const target=.04+clamp(q.mass/.92,0,1)*.96,prior=q.reach;
   q.reach=approach(prior,target,dt*Math.pow(1-(p.gel||0),1.8),.38);
   if(q.dirty||Math.abs(q.reach-prior)>.001){expanding=true;q.dirty=false;}
   const sheet=spillSheet({...p,batter:1.05,overflow:q.mass,spillReach:q.reach},i);
   if(sheet)sheets.push({...sheet,c:Math.cos(sheet.angle),s:Math.sin(sheet.angle)});
  }
  if(!expanding||!sheets.length)return;
  // Restore only cells reached by newly deposited overflow. Old scraped
  // marks elsewhere remain removed. The same smooth union as the visible sheet.
  let changed=false;
  for(let j=0;j<WIPE_H;j++)for(let i=0;i<WIPE_W;i++){
   const k=j*WIPE_W+i;if(!state.wipe[k])continue;
   const x=(i+.5)*WIPE_DX-PAN_X,z=(j+.5)*WIPE_DZ+PAN_FRONT;
   let weight=0;
   for(const a of sheets){const dx=x-a.x,dz=z-a.z,rr=((dx*a.c+dz*a.s)/a.a)**2+((-dx*a.s+dz*a.c)/a.b)**2;
    if(rr>=1)continue;const w=a.amplitude*(1-rr)**2;weight=Math.max(weight,w)+.77*Math.min(weight,w);}
   if(weight>=.13){state.wipe[k]=0;changed=true;}
  }
  if(changed)state.wipeRevision++;
 }
 function rewet(x,z,r=.18){if(state.wipeRevision)strokeMask(x,z,r,false);}
 const MAX_DROPLETS=1200, BATTER_FILMS=900;
 let dropSerial=0, lastEmission=null;
 function liquidAt(k,x,z,pan=null){
  if(!panContains(x,z)||materials[k]?.phase!=="liquid")return false;
  const hit=panLanding(x,z), p=pan?.[hit.i], inWell=hit.inside&&p&&!p.served&&!p.turns&&!p.half&&p.gel<.20;
  return film(k,x,z,.16,inWell?wellFloor(hit.r)+.022:.207,hit.i,null,false,Boolean(inWell));
 }
 function film(k,x,z,mass,y,j,impact=null,raw=false,well=false){
  if(!panContains(x,z)||mass<=0)return false;
  // Visual storage is bounded independently of the batter bottle and the pan's fill.
  const batter=k==="batter";
  const quota=batter?BATTER_FILMS:MAX_DROPLETS-BATTER_FILMS;
  if(state.spots.length>=quota){
   let n=0, oldest=-1, settled=-1;
   for(let i=0;i<state.spots.length;i++){
    const t=state.spots[i];
    if((t.k==="batter")!==batter)continue;
    if(oldest<0)oldest=i;
    if(settled<0&&!t.raw&&!t.well&&t.v>.85)settled=i;
    n++;
   }
   if(n>=quota)state.spots.splice(settled>=0?settled:oldest,1);
  }
  rewet(x,z,k==="oil"?.18:.24);
  const serial=++dropSerial;
  // Preserve each original mass and identity. Nearby impacts fan out rather than combining.
  const crowded=state.spots.slice(-32).reduce((n,v)=>n+(Math.abs(v.y-y)<.07&&Math.hypot(v.x-x,v.z-z)<.12?1:0),0);
  const a=serial*2.399963,delta=well?0:Math.min(.14,Math.sqrt(crowded)*.032);
  x=clamp(x+Math.cos(a)*delta,-PAN_X,PAN_X);z=clamp(z+Math.sin(a)*delta,PAN_FRONT,PAN_BACK);
  state.spots.push({id:serial,raw,well,settle:0,x,z,y,size:(k==="oil"?.043:.047)+Math.sqrt(mass)*(k==="oil"?.43:.37),mass,v:0,j,k,
   vx:(impact?.vx||0)+Math.cos(a)*delta*1.6,vz:(impact?.vz||0)+Math.sin(a)*delta*1.6,seed:random(),bornWipe:wipeEpoch,rewetClock:0});
  return true;
 }
 function disturb(x,z,y,key,force=.5,exact=false){
  const p=state.spots.find(s=>Math.hypot(s.x-x,s.z-z)<s.size*1.5&&Math.abs(s.y-y)<.22);
  const k=exact?key:p?.k||key;if(!k)return;
  const q=clamp(force,0,1), max=state.drops.length>130?0:(k==="oil"?4:2);
  if(state.rings.length<36)state.rings.push({x,y:y+.015,z,t:0,q,k});
  for(let j=0;j<max;j++){
   const a=random()*TAU,s=.25+random()*q*1.32;
   state.drops.push({x,y:y+.025,z,vx:Math.cos(a)*s,vy:.35+random()*q*1.45,vz:Math.sin(a)*s,vol:0,life:0,n:1,garnish:true,k,radius:(k==="oil"?.007:.011)+random()*.008});
  }
 }
 function spawn(x,z,rate,outlet=state.outlet){
  const v=.20+(random()-.5)*.28;
  const ringNoise=(random()-.5)*.046;
  if(state.drops.length>=165)return false;
  const k=state.kind, volume=(k==="oil"?.007:.015)*rate;if(k==="batter")state.loaded+=volume;
  const o=outlet;
  state.drops.push({k,x:(o?.x??x-.096)+ringNoise,y:o?.y??1.10,z:(o?.z??z)+(random()-.5)*.049,vx:o?v*.14:v,vy:-.37,vz:(random()-.5)*.26,vol:volume,life:0,n:0,garnish:false,radius:(k==="oil"?.009:.014)+random()*.012});return true;
 }
 function nearest(x,z){let best=0,min=Infinity;for(let j=0;j<8;j++){const [a,b]=position(j),q=(x-a)**2+(z-b)**2;if(q<min){min=q;best=j}}return [best,Math.sqrt(min)];}
 function simulate(pan,dt,held,deck=[]){
  // Reuse one list per simulation step; attached ingredients remain part of the dough.
  const dry=deck.map(food=>({food,x:food.x,z:food.z,y:food.y,deck:true}));
  for(let i=0;i<pan.length;i++){
   if(pan[i].served)continue;
   const [x,z]=position(i);
   for(const food of pan[i].scatter)if(!food.anchor){
    const r=Math.hypot(food.dx,food.dz);
    dry.push({food,x:x+food.dx,z:z+food.dz,y:wellFloor(r)+.036,deck:false});
   }
  }
  const d=clamp(dt,0,.07);
  if(state.target>=0){const [x,z]=state.free?[state.free.x,state.free.z]:position(state.target);state.x=approach(state.x,x,d,.05);state.z=approach(state.z,z,d,.05);}
  const active=state.target>=0&&(held||state.queue>0);state.emitting=active;
  state.tilt=approach(state.tilt,active?1:0,d,active?.14:.19);
  if(active){
   const rate=clamp((state.tilt-.16)*1.25,0,1);
   state.acc+=d*(state.kind==="oil"?70:55)*rate;
    // Same volume per second, distributed along the travelled spout path.
    const end=state.outlet?{...state.outlet}:null, start=lastEmission||end, n=Math.floor(state.acc);
    for(let j=0;j<n;j++){
     state.acc--;
     const t=(j+1)/Math.max(1,n), o=end?{x:start.x+(end.x-start.x)*t,y:start.y+(end.y-start.y)*t,z:start.z+(end.z-start.z)*t}:null;
     if(spawn(state.x,state.z,1,o)&&state.queue>0)state.queue=Math.max(0,state.queue-(state.kind==="oil"?.007:.015));
    }
    lastEmission=end;
  }else{lastEmission=null;if(state.tilt<.013&&!state.drops.length){state.target=-1;state.free=null;state.outlet=null;state.acc=0;}}
  const formedPoses=new Array(8);
  for(const v of state.drops){if(v.done)continue;
   let rem=d;
   while(rem>1e-7&&!v.done){const si=Math.min(rem,1/120);rem-=si;
    const before=v.y;v.life+=si;v.vy-=9.5*si;v.x+=v.vx*si;v.y+=v.vy*si;v.z+=v.vz*si;
    const [j,r]=nearest(v.x,v.z), [a,b]=position(j), p=pan[j], solid=p.served; 
    const inWell=r<.932&&!solid;
    const edgePool=wellFill((p.half||p.turns?p.refilled||0:p.batter)/1.05).y;
    const cap=p.turns&&!p.half&&r<.68?.10+Math.sqrt(Math.max(0,1-(r/.72)**2))*(p.form||.3)*.39:edgePool;
    const pool=Math.max(edgePool,cap);
    const bowl=wellFloor(r);
    // Resolve an actual formed-ball contact before the drop penetrates the surface.
    // Reuse the pose within the simulation frame; the existing volume accounting is unchanged.
    let surfaceHit=null,impact=null;
    if(inWell&&v.k==="batter"&&!v.garnish&&(p.turns||p.half)&&v.y<1.65&&v.vy<0){
     const pose=formedPoses[j]??=doughPose(p);
     surfaceHit=doughSurface(p,v.x-a,v.z-b,pose);
     if(surfaceHit&&surfaceHit.y>Math.max(bowl,edgePool)+.015)impact={anchor:surfaceHit.anchor,up:rotateQ([0,1,0],pose.orientation,true)};
    }
    const y=inWell?Math.max(bowl,pool,impact?surfaceHit.y:-Infinity):WELL.lip+rimSurface(v.x,v.z).h;
    if(v.k==="batter"&&!v.garnish&&!v.foodContact&&v.vy<0&&v.y<.48&&panContains(v.x,v.z)){
     for(const f of dry){
      const reach=(f.food.key==="octo"?.23:.17)*f.food.size+.018;
      const d2=((v.x-f.x)**2+(v.z-f.z)**2)/(reach*reach);
      if(d2>=1)continue;
      const top=f.y+.135*f.food.size*Math.sqrt(1-d2);
      if(top<=y||v.y>top||before<top-.018)continue;
      v.foodContact=true;state.foodHits++;onImpact?.(v.k,"food",clamp(-v.vy/6,.12,1));
      f.food.batterCoat=clamp((f.food.batterCoat||0)+v.vol*6,0,1);
      if(!(f.food.impactCooldown>0)){
       const force=clamp(-v.vy/5,.6,.95);
       f.food.impactCooldown=.16;
       disturb(v.x,v.z,top,"batter",force,true);
       if(f.deck&&!f.food.landed){
        const nx=f.x-v.x,nz=f.z-v.z,mag=Math.hypot(nx,nz);
        const ux=mag>.006?nx/mag:v.vx>=0?1:-1, uz=mag>.006?nz/mag:0;
        const nx2=f.x+ux*.075*force,nz2=f.z+uz*.075*force;
        const dest=panLanding(nx2,nz2);
        // A brief small nudge stays on the same iron surface; no free teleport into a mold.
        if(dest.i>=0&&(!dest.inside||pan[dest.i].served)){
         f.food.x=f.x=nx2;f.food.z=f.z=nz2;
        }
        f.food.rot+=.11*force;
       }
      }
      // Redirect the real drop, preserving its volume when it finally lands.
      v.vx+=v.x>=f.x?.38:-.38;v.vz+=v.z>=f.z?.24:-.24;v.vy*=.52;
      break;
     }
    }
    if(v.y<=y&&v.vy<0){
     if(v.garnish){onImpact?.(v.k,"batter",clamp(-v.vy/6,.12,1));v.done=true;continue;}
     if(!panContains(v.x,v.z)){v.done=true;continue;}
     onImpact?.(v.k,inWell&&p.batter>.03?"batter":"iron",clamp(-v.vy/6,.12,1));
     if(v.k==="oil"){
      state.oilVolume+=v.vol;
      if(inWell&&!p.batter){p.oil=true;p.oilFilm=Math.max(p.oilFilm||0,.10);}
      film("oil",v.x,v.z,v.vol,y+.019,j,v,false,inWell&&!p.turns&&!p.half&&p.gel<.20);
      if(state.rings.length<32&&(!inWell||r<.65)&&!state.rings.some(r=>r.k==="oil"&&r.t<.08&&Math.hypot(r.x-v.x,r.z-v.z)<.16))disturb(v.x,v.z,y,"oil",.55);
      v.done=true;continue;
     }
     if(inWell){
       const wall=bowl>pool+.014;if(wall)state.wallHits++;
       state.hits++;const impulse=Math.min(1,Math.abs(v.vy)/6), beforeSpill=p.overflow,beforeFill=p.batter,deposited=deposit(p,v.vol,(p.turns||p.half)?(impact||false):null);
       rewet(v.x,v.z,.16);
       if(p.overflow>beforeSpill+.0001){
        const dx=v.x-a,dz=v.z-b,reach=Math.hypot(dx,dz);
        recordSpill(p,j,dx,dz,p.overflow-beforeSpill);
        if(reach>.10){const prior=p.spillVector||[dx,dz];p.spillVector=[prior[0]*.90+dx*.10,prior[1]*.90+dz*.10];}
       }
       state.landed+=deposited;
       if(p.batter>=1.05-1e-7&&!p.turns&&!p.half)recordReflow(j,Math.max(0,p.overflow-beforeSpill)+Math.max(0,v.vol-deposited));
       const retained=p.batter-beforeFill;
       if(retained>0&&!(p.half||p.turns)&&p.gel<.30)film("batter",v.x,v.z,retained,Math.min(.165,y+.026),j,v,true,true);
       if(p.batter>=1.05-1e-7&&p.overflow>beforeSpill+.0001){
        const lane=spillRibbon(p,j);const last=lane.at(-1);
        if(last)rewet(last.x,last.z,Math.max(.10,last.b*.77));
       }
       if(deposited<v.vol-.0001){
        // Once the hole and its local ribbon are full, route excess to the lip, not beneath the saturated disc.
        const dx=v.x-a,dz=v.z-b,dir=Math.hypot(dx,dz)>.095?Math.atan2(dz,dx):spillAngle(p,j);
        const [lx,lz]=[clamp(a+Math.cos(dir)*1.075,-PAN_X+.03,PAN_X-.03),clamp(b+Math.sin(dir)*1.075,PAN_FRONT+.03,PAN_BACK-.03)];
        const extra=v.vol-deposited;
        state.surfaceVolume+=extra;
        film("batter",lx,lz,extra,WELL.lip+.022+rimSurface(lx,lz).h,j,{vx:Math.cos(dir)*.78,vz:Math.sin(dir)*.78});
       }
       if(!impact&&r<.64&&!state.rings.some(r=>r.t<.065&&Math.hypot(r.x-v.x,r.z-v.z)<.19))state.rings.push({x:v.x,y:Math.max(pool,bowl)+.025,z:v.z,t:0,q:impulse});
       if(state.rings.length>28)state.rings.shift();
     }else{
       state.misses++;state.surfaceVolume+=v.vol;
       film("batter",v.x,v.z,v.vol,.202,j,v);
     }
     if(state.drops.length<120&&Math.abs(v.vy)>2&&!v.n&&inWell&&r<.65&&state.hits%3===0){
      const nx=v.x-a,nz=v.z-b;
      state.drops.push({x:v.x,y:y+.027,z:v.z,vx:-nx*.85+(random()-.5)*1.45,vy:-v.vy*.23,vz:-nz*.85+(random()-.5)*1.14,vol:0,life:0,n:1,garnish:true,k:"batter",radius:.009+random()*.008});
     }
     v.done=true;
    }
    if(v.life>1.8||v.y<-1.15)v.done=true;
   }
  }
  state.drops=state.drops.filter(x=>!x.done);
  for(const r of state.rings)r.t+=d;state.rings=state.rings.filter(r=>r.t<.43);
  for(let i=state.spots.length-1;i>=0;i--){
   const v=state.spots[i],p=pan[v.j];
   if(v.raw&&(!p?.batter||p.served||p.gel>=.30||p.turns))state.spots.splice(i,1);
  }
  // The eight cavity centers are fixed. Each flat batter packet remembers
  // its nearby drain target; search again only periodically or when it fills.
  const canReceive=p=>p&&!p.served&&!p.turns&&!p.half&&!p.lifted&&p.gel<.23&&p.batter<1.05-1e-7;
  const drains=pan.map((p,i)=>canReceive(p)?{i,center:position(i)}:null).filter(Boolean);
  const drainFor=(v)=>{
   let best=null,bestD=1.60**2;
   for(const a of drains){
    if(!canReceive(pan[a.i]))continue;
    const dx=a.center[0]-v.x,dz=a.center[1]-v.z,r=dx*dx+dz*dz;
    if(r>1.60**2)continue;
    // Stable tie-breaking spreads a center-line pour among equally close wells.
    const rank=r+.018*((a.i+(v.id||0))%8)/8;
    if(rank<bestD){best=a.i;bestD=rank;}
   }
   return best;
  };
  for(const s of state.spots){
   if(s.brush)continue;
   if(s.well){
    const [cx,cz]=position(s.j), viscosity=materials[s.k]?.viscosity??.75;
    const r=Math.hypot(s.x-cx,s.z-cz), mobility=(1-(s.gel||0))**2/(.55+viscosity);
    const f=1-Math.exp(-d*3.85*mobility);
    s.x+=(cx-s.x)*f;s.z+=(cz-s.z)*f;
    const release=clamp(1-r/.93,.05,1);
    s.settle+=(1-s.settle)*(1-Math.exp(-d*5.3*mobility*release));
    const floor=wellFloor(Math.hypot(s.x-cx,s.z-cz))+.022;
    s.y=Math.max(floor,approach(s.y,floor,d,.084));
    if(s.v<.52&&state.wipeRevision)rewet(s.x,s.z,.10);
   }else if(s.y>=.177){
    const viscosity=materials[s.k]?.viscosity??.75, mobility=(1-viscosity*.56)*(1-(s.gel||0))**2;
    const foot=Math.min(.115,Math.max(.04,(s.size||.06)*.86)), ramp=slopeAt(pan,s.x,s.z,foot);
    const friction=Math.exp(-d*(2.2+5.2*viscosity));
    s.vx=((s.vx||0)+ramp.ax*d*2.2*mobility)*friction;s.vz=((s.vz||0)+ramp.az*d*2.2*mobility)*friction;
    let pullX=0,pullZ=0;
    if(s.k==="batter"&&s.gel<.42&&mobility>.018){
     s.drainClock=Math.max(0,(s.drainClock||0)-d);
     if(s.drainTarget!=null&&!canReceive(pan[s.drainTarget])){s.drainTarget=null;s.drainClock=0;}
     if(s.drainTarget==null&&s.drainClock<=0){s.drainTarget=drainFor(s);s.drainClock=.24;}
     if(s.drainTarget!=null){
      const [tx,tz]=position(s.drainTarget),dx=tx-s.x,dz=tz-s.z,dist=Math.hypot(dx,dz);
      if(dist>1e-5){
       // A gradual wet-film drift moves the existing packet toward a nearby lower cavity.
       const speed=.94*mobility*Math.min(1,.38+dist);
       pullX=dx/dist*speed;pullZ=dz/dist*speed;
      }
     }
    }
    s.drainX=approach(s.drainX||0,pullX,d,.16);s.drainZ=approach(s.drainZ||0,pullZ,d,.16);
    const nx=s.x+(s.vx*mobility+s.drainX)*d,nz=s.z+(s.vz*mobility+s.drainZ)*d;
    s.x=clamp(nx,-PAN_X,PAN_X);s.z=clamp(nz,PAN_FRONT,PAN_BACK);
    if(nx!==s.x)s.vx=0;if(nz!==s.z)s.vz=0;
    if(ramp.h>=WELL.lip&&rimSurface(s.x,s.z).h>.003)s.y=WELL.lip+rimSurface(s.x,s.z).h+.010;
    else if(s.y>.216)s.y=approach(s.y,.202,d,.075);
    if(mobility>.018&&(s.vx*s.vx+s.vz*s.vz+s.drainX*s.drainX+s.drainZ*s.drainZ)>.00004){
     const hit=panLanding(s.x,s.z), cell=pan[hit.i];
     if(hit.inside&&cell&&!cell.served&&!cell.turns&&!cell.half&&!cell.lifted&&cell.gel<.23){
      let captured=s.mass;
      if(s.k==="batter"){
       const fill=cell.batter;
       captured=Math.min(s.mass,Math.max(0,1.05-fill));
       if(captured>0){deposit(cell,captured);state.landed+=captured;state.surfaceVolume=Math.max(0,state.surfaceVolume-captured);}
       if(captured>0&&s.mass-captured>1e-8){
        // Retain the leftover in the same packet at its rim. No new particle
        // and no loss if a partially filled cavity reaches its capacity.
        const [x,z]=position(hit.i),r=Math.max(.001,hit.r),old=s.mass;
        s.mass=old-captured;s.size*=Math.sqrt(s.mass/old);
        s.x=x+(s.x-x)*.948/r;s.z=z+(s.z-z)*.948/r;s.y=.203;
        s.j=hit.i;s.drainTarget=null;s.drainClock=0;s.drainX=s.drainZ=0;
        s.vx=s.vz=0;rewet(s.x,s.z,.09);
        continue;
       }
       s.raw=captured>0;
      }
      if(captured>0){
       if(s.k==="oil"){cell.oil=true;cell.oilFilm=Math.max(cell.oilFilm||0,.10);}
       s.mass=captured;s.well=true;s.j=hit.i;s.settle=0;
       s.y=Math.min(s.y,WELL.lip+.008);
      }
     }
    }
   }
   s.v=Math.min(1,s.v+d*(s.k==="batter"?2.5*(1-(s.gel||0)*.78):4));
   if(state.wipeRevision&&s.k==="batter"&&!s.well&&s.bornWipe===wipeEpoch&&s.gel<.45){
    s.rewetClock=(s.rewetClock||0)+d;
    if(s.rewetClock>=.12){s.rewetClock=0;rewet(s.x,s.z,Math.max(.10,s.size*(.65+s.v*.90)));}
   }
   if(s.k==="batter"){
    const iron=pan[s.j]?.tempPlate||ambient;
    s.gel=clamp((s.gel||0)+d*.21*clamp((iron-59)/45,0,1),0,1);
     // Each thin packet starts raw, even on a previously cooked iron region.
     if(!s.well){const intensity=Math.pow(Math.max(0,(iron-atHeat(105))/(atHeat(204)-atHeat(105))),1.33),limit=.59+scorchPower(iron)*.31;
      s.brown=Math.max(s.brown||0,Math.min(limit,(s.brown||0)+d*.072*intensity*clamp((s.gel-.16)/.52,0,1)));}

   }
  }
  rewetOverflow(pan,d);
  for(const {food} of dry)food.impactCooldown=Math.max(0,(food.impactCooldown||0)-d);
 }
 // Brush strokes are a tint on the iron only: no liquid entities, volume or collision shape.
 function oilStroke(x,z,dx,dz,rx,rz,pan,foot=null,legal=null){
  if(!foot&&!panContains(x,z))return false;
  const r=foot?.blade?Math.hypot(rx,rz):Math.max(rx,rz),len=Math.hypot(dx,dz)||1,c=dx/len,s=dz/len;
  const left=Math.max(0,Math.floor((x-r+PAN_X)/OIL_DX)),right=Math.min(OIL_W-1,Math.floor((x+r+PAN_X)/OIL_DX));
  const top=Math.max(0,Math.floor((z-r-PAN_FRONT)/OIL_DZ)),bottom=Math.min(OIL_H-1,Math.floor((z+r-PAN_FRONT)/OIL_DZ));
  let touched=false,changed=false;
  for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
   const px=(i+.5)*OIL_DX-PAN_X,pz=(j+.5)*OIL_DZ+PAN_FRONT,u=px-x,v=pz-z;
   const d=foot?footMetric(px,pz,x,z,foot)**2:((u*s-v*c)/rx)**2+((u*c+v*s)/rz)**2;
   if(d>=1||!panContains(px,pz)||legal&&!legal(px,pz))continue;
   const k=j*OIL_W+i;
   if(pan){
    const hit=panLanding(px,pz),p=pan[hit.i];if(hit.inside&&(!p||p.batter||p.served))continue;
    const alpha=Math.round(195*clamp((1-d)/.57,0,1));
    if(!alpha)continue;
    if(hit.inside){p.oil=true;p.brushedOil=true;p.oilFilm=.18;}
    const next=Math.max(state.oilMask[k],alpha);if(next!==state.oilMask[k]){state.oilMask[k]=next;changed=true;}
    touched=true;
   }else if(state.oilMask[k]){state.oilMask[k]=0;changed=true;}
  }
  if(changed)state.oilRevision++;
  return pan?touched:changed;
 }
 function brushAt(pan,x,z,dx=0,dz=1,foot=null){
  if(!Math.hypot(dx,dz))dz=1;
  if(foot)return oilStroke(x,z,foot.dx,foot.dz,foot.width,foot.depth,pan,foot,footLegal(pan,foot));
  return oilStroke(x,z,dx,dz,.21*BRUSH_SPREAD.width,.105*BRUSH_SPREAD.depth,pan);
 }
 function clearWellOil(i){
  const [x,z]=position(i);let dirty=false;
  for(let j=Math.max(0,Math.floor((z-.94-PAN_FRONT)/OIL_DZ));j<Math.min(OIL_H,Math.ceil((z+.94-PAN_FRONT)/OIL_DZ));j++)
  for(let k=Math.max(0,Math.floor((x-.94+PAN_X)/OIL_DX));k<Math.min(OIL_W,Math.ceil((x+.94+PAN_X)/OIL_DX));k++){
   const xx=(k+.5)*OIL_DX-PAN_X, zz=(j+.5)*OIL_DZ+PAN_FRONT, index=j*OIL_W+k;
   if(Math.hypot(xx-x,zz-z)<.94&&state.oilMask[index]){state.oilMask[index]=0;dirty=true;}
  }
  if(dirty)state.oilRevision++;
 }
 return {state,aim,aimAt,liquidAt,brushAt,simulate,disturb,stop,eraseAt,rewet,wiped,wipeCoverage,film,clearWellOil};
}
// Visual bodies use fixed substeps. They never change scoring or cooked state.
function growPile(target,added){
 const sum=(target.pileArea||target.size**2)+(added.pileArea||added.size**2);
 target.pileArea=sum;target.pile=(target.pile||1)+(added.pile||1);
 // Keep every portion in the mass count; grow local piles sublinearly instead of adding unbounded draw calls.
 target.size=Math.sqrt(Math.log1p(sum*1.20)/1.20);
 target.cooked=Math.max(target.cooked||0,added.cooked||0); target.toast=Math.max(target.toast||0,added.toast||0);
 target.batterCoat=Math.max(target.batterCoat||0,added.batterCoat||0);
}
function createBodies(random=Math.random,onImpact){
 const bodies=[],surface=[];let contactEffects=0;
 const clampV=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
 function add(kind,i,key="",size=1){
  if(kind!=="fill")return null;
  const [sx,sz]=position(i);

  const theta=random()*TAU, radius=Math.sqrt(random())*.44, dx=Math.cos(theta)*radius,dz=Math.sin(theta)*radius;
  const b={kind,i,key,x:sx+dx*.46,y:.74+random()*.34,z:sz+dz*.46,vx:dx*1.16+(random()-.5)*.22,vy:-.54-random()*.46,vz:dz*1.16+(random()-.5)*.22,cx:sx,cz:sz,r:.13*size,size,rot:random()*TAU,age:0,hits:0};bodies.push(b);return b;
 }
 function sprinkle(i,key){
  const n=key==="octo"?1:4+Math.floor(random()*3), bearing=random()*TAU, lean=.26+random()*.42;
  for(let j=0;j<n;j++){
   const b=add("fill",i,key,key==="octo"?.89+random()*.20:.39+random()*.34);
   if(b){const a=bearing+(random()-.5)*1.04;b.vx+=Math.cos(a)*lean;b.vz+=Math.sin(a)*lean;b.spin=(random()-.5)*11;}
  }
  return n;
 }
 function sprinkleAt(x,z,key,portion=1){
  const info=panLanding(x,z);if(info.i<0||materials[key]?.phase!=="solid")return false;
  const group={key,portion,credited:false};const n=key==="octo"?1:4+Math.floor(random()*3);
  const bearing=portion>0?random()*TAU:0, lean=portion>0?.33+random()*.60:0;
  for(let j=0;j<n;j++){
   const b=add("fill",info.i,key,key==="octo"?.90+random()*.2:.38+random()*.34);
   if(!b)continue;
   b.free=true;b.group=group;b.x=x+(random()-.5)*.12;b.z=z+(random()-.5)*.12;b.vx=(random()-.5)*1.34;b.vz=(random()-.5)*1.34;
   if(portion>0){
    const a=bearing+(random()-.5)*1.1, v=lean*(.82+.35*random());
    b.vx=b.vx*.42+Math.cos(a)*v;b.vz=b.vz*.42+Math.sin(a)*v;b.spin=(random()-.5)*13;
   }
  }
  return true;
 }
 function step(dt,pan,impact){
  for(const q of surface)heatIngredient(q,pan[panLanding(q.x,q.z).i]?.tempPlate||ambient,dt,q.batterCoat>.12);
  const d0=clampV(Number.isFinite(dt)?dt:0,0,.10);
  for(let i=0;i<pan.length;i++){
   const p=pan[i];if(p.served||p.batter>.025)continue;
   const [x,z]=position(i);
   for(const q of p.scatter){
    if(q.anchor||q.landed||!ingredients.includes(q.key))continue;
    const mat=materials[q.key], a=slopeAt(pan,x+q.dx,z+q.dz), slick=p.oil?.48:1;
    if(Math.hypot(a.ax,a.az)<mat.friction*(p.oil?2.1:4.7)&&Math.hypot(q.vx||0,q.vz||0)<.04)continue;
    const damp=Math.exp(-d0*(3+8*mat.friction*slick));
    q.vx=((q.vx||0)+a.ax*d0)*damp;q.vz=((q.vz||0)+a.az*d0)*damp;
    q.dx+=q.vx*d0;q.dz+=q.vz*d0;q.rot=(q.rot||0)+(q.vx+q.vz*.4)*d0;
   }
  }
  let rest=d0;
  while(rest>1e-8){
   const s=Math.min(rest,1/120);rest-=s;
   for(let j=surface.length-1;j>=0;j--){
    const q=surface[j];if(q.landed)continue;
    const mat=materials[q.key]||materials.octo, ramp=slopeAt(pan,q.x,q.z,Math.min(.14,.15*(q.size||.5)));
    const moving=Math.hypot(q.vx||0,q.vz||0)>.02;
    if(!moving&&Math.hypot(ramp.ax,ramp.az)<mat.friction*1.15)continue;
    const damp=Math.exp(-s*(2.0+8.5*mat.friction));
    q.vx=((q.vx||0)+ramp.ax*s)*damp;q.vz=((q.vz||0)+ramp.az*s)*damp;
    const nx=q.x+q.vx*s,nz=q.z+q.vz*s;
    q.x=clampV(nx,-PAN_X,PAN_X);q.z=clampV(nz,PAN_FRONT,PAN_BACK);
    if(nx!==q.x)q.vx=0;if(nz!==q.z)q.vz=0;
    q.rot=(q.rot||0)+(q.vx+q.vz*.65)*s;
    const next=slopeAt(pan,q.x,q.z), i=next.hit.i,p=pan[i];
    if(ingredients.includes(q.key)&&next.hit.inside&&!p.served&&q.y>next.h+.046){
     const [cx,cz]=position(i);
     bodies.push({...q,i,cx,cz,free:true,kind:"fill",age:0,hits:0,vy:0,r:.13*q.size});
     surface.splice(j,1);
    }else q.y=Math.max(next.h+.04,approach(q.y??next.h+.04,next.h+.04,s,.07));
   }
   for(const b of bodies){
    if(b.age>.78)continue;
    b.age+=s;b.vy-=8.9*s;
    b.rot+=((b.vx+b.vz*.65)*(b.key==="octo"?1.9:3.4)+(b.spin||0)*Math.exp(-b.age*2.1))*s;
    b.x+=b.vx*s;b.y+=b.vy*s;b.z+=b.vz*s;
    let open=true;
    if(b.free){
     const at=panLanding(b.x,b.z);if(at.i>=0)b.i=at.i;
     const [x,z]=position(b.i);b.cx=x;b.cz=z;
     if(Math.abs(b.x)>PAN_X){b.x=clampV(b.x,-PAN_X,PAN_X);b.vx*=-.44;contactEffects++}
     if(b.z<PAN_FRONT||b.z>PAN_BACK){b.z=clampV(b.z,PAN_FRONT,PAN_BACK);b.vz*=-.44;contactEffects++}
     open=at.inside&&!pan[b.i].served;
    }
    const p=pan[b.i], spec=materials[b.key]||materials.octo;
    const actualR=Math.hypot(b.x-b.cx,b.z-b.cz);
    const bowl=wellFloor(actualR);
    const touch=open&&ingredients.includes(b.key)?foodBatterContact(p,b.x-b.cx,b.z-b.cz):null;
    let floor=open?Math.max(bowl,touch?touch.y+foodSeatOffset(b):-Infinity):WELL.lip+.04+rimSurface(b.x,b.z).h;
    const rad=actualR,wall=(b.free?.88:.68)-b.r*.37;
    if(open&&!b.free&&!touch&&rad>wall&&b.y<.27){
     const dx=(b.x-b.cx)/rad,dz=(b.z-b.cz)/rad,v=b.vx*dx+b.vz*dz;
     if(v>0){onImpact?.(b.key,"iron",clamp(v/5,.12,1));b.vx-=(1+spec.restitution)*v*dx;b.vz-=(1+spec.restitution)*v*dz;b.hits++;contactEffects++;}
     b.x=b.cx+dx*wall;b.z=b.cz+dz*wall;floor+=.14;
    }
    if(b.y<=floor){
     b.y=floor;
     if(b.vy<-.38){onImpact?.(b.key,touch?"batter":"iron",clamp(-b.vy/5,.12,1));if(!b.hits||!b.firstSurface){impact?.(b.x,b.z,floor,open&&p.batter?"batter":open&&p.oil?"oil":null,Math.abs(b.vy)/5);b.firstSurface=true;} const wet=Boolean(touch), slick=open&&p.oil&&!wet; b.vy=-b.vy*spec.restitution*(wet?.25:slick?.73:1);b.hits++;contactEffects++;b.vx+=wet?.02:.08}
     else b.vy=0;
     if(touch&&b.age>.075){b.bound=touch.anchor;b.batterCoat=Math.max(b.batterCoat||0,.74);b.age=.79;}
     if(b.free&&!touch){
      // Keep each dry drop at its first confirmed iron contact. Spatter is cosmetic.
      b.landed=true;b.vx=0;b.vz=0;b.vy=0;b.age=.79;continue;
     }
     if(!touch){
      const q=slopeAt(pan,b.x,b.z,Math.min(.073,b.r*.48)),slick=open&&p.oil?.76:1;
      if(Math.hypot(q.ax,q.az)>spec.friction*1.15*slick||Math.hypot(b.vx,b.vz)>.07){b.vx+=q.ax*s;b.vz+=q.az*s;}
     }
     const drag=touch ? .48:spec.friction*(open&&p.oil?.16:.25);b.vx*=1-drag;b.vz*=1-drag;
    }
   }
   for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++){
    const a=bodies[i],b=bodies[j];if(a.age>.78||b.age>.78||a.i!==b.i)continue;
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,dist=Math.hypot(dx,dy,dz),limit=a.r+b.r;
    if(dist<1e-6||dist>=limit)continue;
    const n=[dx/dist,dy/dist,dz/dist],relative=(b.vx-a.vx)*n[0]+(b.vy-a.vy)*n[1]+(b.vz-a.vz)*n[2];
    for(const [k,axis] of ["x","y","z"].entries()){
     const push=(limit-dist)*.5*n[k];a[axis]-=push;b[axis]+=push;
     if(relative<-.06){const impulse=-relative*.67*n[k];a["v"+axis]-=impulse;b["v"+axis]+=impulse}
    }
    if(relative<-.06){a.hits++;b.hits++;onImpact?.(a.key,"food",clamp(-relative/4,.12,1));}
   }
  }
  for(let i=bodies.length-1;i>=0;i--)if(bodies[i].age>.78){
  const b=bodies[i];
  // A just-settled collision can push a fragment outside the edge on its final substep.
  // Resolve the real destination now instead of assigning it to an old cavity or hiding it under iron.
  if(b.free){b.x=clampV(b.x,-PAN_X+.012,PAN_X-.012);b.z=clampV(b.z,PAN_FRONT+.012,PAN_BACK-.012);}
  const hit=panLanding(b.x,b.z);
  if(b.free&&hit.i>=0&&hit.i!==b.i){
   b.i=hit.i;[b.cx,b.cz]=position(b.i);b.bound=null;
  }
  const p=pan[b.i],onDeck=b.free&&(!hit.inside||p.served);
  if(onDeck||(b.free&&!ingredients.includes(b.key))){
   surface.push({x:b.x,z:b.z,y:Math.max(b.y+.01,WELL.lip+.048+rimSurface(b.x,b.z).h),key:b.key,size:b.size,landed:!!b.landed,pile:b.pile,pileArea:b.pileArea,rot:b.rot,vx:b.vx*.38,vz:b.vz*.38,cooked:b.cooked,batterCoat:b.batterCoat,toast:b.toast});
   if(surface.length>128){
    const newest=surface.at(-1),radius=newest.landed?.085:.19;
    let closest=null,min=radius;
    for(let k=0;k<surface.length-1;k++){
     const s=surface[k];if(s.key!==newest.key||Math.abs(s.y-newest.y)>.19)continue;
     const d=Math.hypot(s.x-newest.x,s.z-newest.z);
     if(d<min){min=d;closest=s;}
    }
    // Only combine adjacent fragments, never pull pieces from across the plate.
    if(closest){surface.pop();growPile(closest,newest);}
   }
  }else if(p&&!p.served){
   if(b.group&&!b.group.credited){const k=b.group.key;p.fill[k]=(p.fill[k]||0)+b.group.portion;b.group.credited=true;}
   const dx=b.x-b.cx,dz=b.z-b.cz,l=Math.hypot(dx,dz),limit=b.free?.932:.57,m=!b.landed&&l>limit?limit/l:1;
   const sample={key:b.key,dx:b.bound?dx:dx*m,dz:b.bound?dz:dz*m,size:b.size,landed:!!b.landed,pile:b.pile,pileArea:b.pileArea,rot:b.rot,cooked:b.cooked,batterCoat:b.batterCoat,toast:b.toast,late:p.turns>0||p.half,side:p.side,anchor:b.bound||null};
   let pile=null,min=sample.landed?.095:.24;
   if(p.scatter.length>=44)for(const q of p.scatter){
    if(q.key!==sample.key||Boolean(q.anchor)!==Boolean(sample.anchor))continue;
    const d=q.anchor?Math.hypot(...q.anchor.map((n,k)=>n-sample.anchor[k])):Math.hypot(q.dx-sample.dx,q.dz-sample.dz);
    if(d<min){min=d;pile=q;}
   }
   if(pile){growPile(pile,sample);}
   else p.scatter.push(sample);
   bindCoveredFood(p);
  }
  bodies.splice(i,1);
 }
 }
 return {bodies,surface,add,sprinkle,sprinkleAt,step,get contacts(){return contactEffects}};
}
// Local stroke: liquid is masked per sample, loose material is removed only by direct contact.
function footLegal(pan,foot){
 if(foot?.planar)return panContains;
 if(!Number.isFinite(foot?.y))return null;
 return (x,z)=>{const h=toolSurface(pan,x,z);return h!=null&&Math.abs(foot.y-h)<(foot.blade?.079:.105);};
}
// The scraper stays planar. Its horizontal footprint can collect loose residue
// over a cavity, without moving the tool or treating intact dough as debris.
function cleanWellDebris(pan,flow,solids,x,z,foot){
 if(!foot?.blade)return false;
 const area=Math.hypot(foot.width,foot.depth)+.012;
 const candidates=new Set(), erased=Array.from(pan,()=>new Set());
 const between=(sampleX,sampleZ)=>footMetric(sampleX,sampleZ,x,z,foot)<=1;
 const shallow=p=>p.batter<=.026||(p.batter<=.10&&p.gel>=.42);
 for(let i=0;i<pan.length;i++){
  const p=pan[i],[cx,cz]=position(i);
  if(p.served||p.turns||p.half||p.lifted||p.overflow>.12||!shallow(p)||Math.hypot(x-cx,z-cz)>WELL.radius+area)continue;
  candidates.add(i);
 }
 if(!candidates.size)return false;
 let changed=false;
 const target=(x,z)=>{const at=panLanding(x,z);return at.inside&&candidates.has(at.i)&&between(x,z)?at.i:-1;};
 function removeLoose(list,isBody){
  for(let k=list.length-1;k>=0;k--){
   const q=list[k],i=target(q.x,q.z);if(i<0||q.anchor||q.bound)continue;
   if(isBody&&!q.landed&&(q.y>wellFloor(panLanding(q.x,q.z).r)+.11||Math.abs(q.vy||0)>.24))continue;
   list.splice(k,1);erased[i].add(q.key);changed=true;
  }
 }
 removeLoose(solids.surface,false);
 removeLoose(solids.bodies,true);
 for(const i of candidates){
  const p=pan[i],[cx,cz]=position(i),removed=erased[i];
  for(let j=p.scatter.length-1;j>=0;j--){
   const q=p.scatter[j],ax=cx+q.dx,az=cz+q.dz;
   if(q.anchor||target(ax,az)!==i)continue;
   p.scatter.splice(j,1);removed.add(q.key);changed=true;
  }
  for(const key of removed){
   if(key&&!p.scatter.some(x=>x.key===key)&&!solids.bodies.some(x=>x.key===key&&x.i===i))delete p.fill[key];
  }
  let absorbed=0;
  for(let j=flow.state.spots.length-1;j>=0;j--){
   const q=flow.state.spots[j];
   if(q.k!=="batter"||target(q.x,q.z)!==i)continue;
   const old=q.mass||0, trim=Math.min(old,Math.max(.008,old*.45));
   const amount=old-trim<=.004?old:trim;
   if(q.raw)absorbed+=amount;
   else if(!q.well)flow.state.surfaceVolume=Math.max(0,(flow.state.surfaceVolume||0)-amount);
   if(q.mass-amount<=.004)flow.state.spots.splice(j,1);
   else{const next=old-amount;q.mass=next;q.size*=Math.sqrt(next/old);}
   changed=true;
  }
  if(p.batter>0){
   const radius=wellFill(p.batter).radius;
   const d=footMetric(cx,cz,x,z,{...foot,width:foot.width+radius*.82,depth:foot.depth+radius*.82});
   if(d<=1||absorbed>0){
    const amount=Math.min(p.batter,Math.max(absorbed,.018*(.55+.45*Math.max(0,1-d))));
    p.batter-=amount;
    if(p.batter<.004){
     p.batter=0;p.gel=0;p.form=0;p.roundness=0;p.wetness=1;
     p.heat=[0,0];p.tempFace=[ambient,ambient];p.localFace=[ambient,ambient];
    }
    p.wellInflow=Math.max(0,Math.min(p.wellInflow||0,p.batter));
    changed=true;
   }
  }
 }
 return changed;
}
function cleanPanAt(pan,flow,solids,x,z,dx=0,dz=0,foot=null){
 const at=panLanding(x,z), contact=footLegal(pan,foot);
 if(!foot&&at.i<0||foot&&(foot.planar?!toolTouchesPan(x,z,foot):contactSupport(pan,x,z,foot)==null))return false;
 // A planar blade reaches only the iron between cavities, never their contents.
 const legal=(x,z)=>{const surface=panLanding(x,z);return surface.i>=0&&!surface.inside&&(!contact||contact(x,z));};
 const len=Math.hypot(dx,dz);
 let changed=cleanWellDebris(pan,flow,solids,x,z,foot);
 changed=flow.eraseAt(x,z,foot,legal)||changed;
 const near=a=>footMetric(a.x,a.z,x,z,foot)<=1&&legal(a.x,a.z);
 const remove=(list,match)=>{for(let j=list.length-1;j>=0;j--)if(match(list[j])){list.splice(j,1);changed=true;}};
 if(len>.0001){
  // Liquid in the blade's path piles up at the front, rather than blinking out.
  const ux=dx/len,uz=dz/len,fx=x+ux*((foot?Math.min(.22,foot.depth+.04):SCRAPER_RADIUS+.085)),fz=z+uz*((foot?Math.min(.22,foot.depth+.04):SCRAPER_RADIUS+.085));
  if(panContains(fx,fz)){
   for(const q of flow.state.spots){
    if(q.k!=="batter"||q.well||q.gel>.42||!near(q))continue;
    const a=q.x-x,b=q.z-z, offset=Math.max(-.19,Math.min(.19,a*(-uz)+b*ux));
    const px=fx-uz*offset,pz=fz+ux*offset;
    if(!legal(px,pz))continue;
    q.x=px;q.z=pz;q.y=WELL.lip+.020+rimSurface(px,pz).h;
    q.vx=(q.vx||0)*.35+ux*.36;q.vz=(q.vz||0)*.35+uz*.36;
    flow.rewet(px,pz,.066);changed=true;
   }

  }
  // A moving blade clears its sweep; a narrow band of debris in front is pushed.
  for(const q of [...solids.surface,...flow.state.spots]){
   const a=q.x-x,b=q.z-z,r=Math.hypot(a,b);
   if(foot||r<=SCRAPER_RADIUS||r>SCRAPER_RADIUS+.135||a*ux+b*uz<.14||q.well||!legal(q.x,q.z))continue;
   const gel=q.gel||0, shove=(.24+.42*clamp(len/.10,0,1))*(1-gel)**2;
   if(!q.landed){q.vx=clamp((q.vx||0)+ux*shove,-1.20,1.20);q.vz=clamp((q.vz||0)+uz*shove,-1.20,1.20);}
  }
 }
 remove(solids.surface,near);
 remove(solids.bodies,a=>a.y<=.36&&near(a));
 // Keep large spots as sources so only the erased part of the film disappears.
 remove(flow.state.spots,a=>!a.well&&!a.raw&&near(a)&&(foot?(a.size??.04)<foot.depth*.7:Math.hypot(a.x-x,a.z-z)+(a.size??.04)*(a.k==="oil"?1.9:1.2)<SCRAPER_RADIUS*.88));
 remove(flow.state.rings,near);
 remove(flow.state.drops,a=>a.y<=.28&&near(a));
 return changed;
}
const core={TRAY,trayPosition,traySlot,discardCarried,FASCIA,fasciaLayout,PAN_X,PAN_Z,PAN_CZ,PAN_FRONT,PAN_BACK,TOOL_EDGE,panWorkArea,OIL_W,OIL_H,IRON_RIM,rimSurface,slopeAt,scorchPower,WELL,wellFloor,wellFill,wellBatterSurface,wellPools,spillProfile,spillProfiles,spillRibbon,spillSheet,joinedBatterSurface,recordSpill,SCRAPER_RADIUS,cleanPanAt,toolSurface,contactSupport,BRUSH_SPREAD,TOOL_PLANE_Y,toolTouchesPan,needleTip,needleImpact,skewerContact,skewerDragContact,skewerTap,CHAR_HEAT,SMOKE_SECONDS,smoking,DEFAULT_HEAT,setpointHeat,dragRoll,dragOrientation,cameraRollFrame,rotateQ,fromSpin,blendOrientation,turnDragged,formedDoughRadius,doughPose,doughSurface,doughFoodOffset,foodBatterContact,foodVisibleOffset,foodBatterSeat,foodSeatOffset,doughRotate,createBodies,ingredients,materials,panLanding,panContains,contactWidth,contactHeight,SURFACE_COOKING,surfaceCooking,newPan,liftForTray,liftFromTray,returnCarriedToWell,cancelTrayLift,placeOnTray,step,apply,dressConflict,score,surfaceToast,panSizzle,turn360,canTurn,deposit,createPour,position,ambient,MAX_HEAT,PREHEAT,targetHeat};
if(typeof module!=="undefined"&&module.exports)module.exports=core;
root.Takoyaki=core;
})(globalThis);
