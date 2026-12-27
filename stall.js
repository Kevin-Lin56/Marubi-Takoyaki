
"use strict";
(function(root){
const skins=root.MarubiSkins||(typeof module!=="undefined"?require("./skins.js"):null);
const cooking=root.Takoyaki||(typeof module!=="undefined"?require("./model.js"):null);
const recipes=Object.freeze({
 classic:{name:"原味",icon:"🍡",toppings:["sauce","mayo","bonito"],price:35},
 sea:{name:"海苔",icon:"🌿",toppings:["sauce","nori"],price:40},
 hot:{name:"芥末",icon:"🌶️",toppings:["sauce","mustard"],price:45},
 cheese:{name:"起司",icon:"🧀",toppings:["sauce","cheese"],price:48},
 roe:{name:"明太子",icon:"🟠",toppings:["mayo","mentaiko"],price:52}
});
const names=["小葵","阿岳","小夏","佩佩","阿哲","小羽"], icons=["👩🏻","👨🏻","🧑🏻","👩🏽","👨🏽","🧑🏽"];
// The roster is presentation-only. It uses no random draws, so order odds stay unchanged.
const faces=Object.freeze([
 ["微笑",1,1,0,[-.13,-.228,0,-.275,.13,-.228]],
 ["開懷大笑",0,0,0,[.16,.085],true],
 ["驚訝",1.4,1.4,0,[.075,.106]],
 ["眨眼",0,1.06,0,[-.095,-.25,.025,-.279,.15,-.207]],
 ["害羞",.52,.52,-.027,[-.085,-.232,0,-.26,.085,-.232]],
 ["期待",1.26,1.15,.021,[.114,.061],true],
 ["思考",.71,1.05,.046,[-.12,-.24,-.01,-.235,.10,-.248]],
 ["困惑",1,.72,-.038,[-.11,-.26,0,-.223,.09,-.255,.14,-.24]],
 ["得意",.61,.73,.037,[-.14,-.247,0,-.248,.15,-.197]],
 ["瞇眼燦笑",0,0,.024,[-.17,-.214,0,-.287,.17,-.214]]
].map(([name,left,right,tilt,mouth,teeth=false])=>Object.freeze({name,left,right,tilt,mouth:Object.freeze(mouth),teeth})));
const outfits=Object.freeze([
 ["牛仔外套","#3f739b","#f7dbac","#172b44","#ffe1b9","#362b35"],
 ["連帽上衣","#179c94","#91ead9","#143c46","#bd784f","#261f35"],
 ["棒球夾克","#b54d50","#f2d7a7","#582a41","#f9c695","#50302a"],
 ["條紋毛衣","#7c59ac","#f1cced","#3c3662","#8f543f","#272235"],
 ["襯衫領帶","#b3d4e9","#f7f1e6","#405379","#edac8c","#452734"],
 ["工裝吊帶","#8e9d57","#f1ae62","#424b33","#d28e66","#6a3d34"],
 ["學院開襟衫","#4c6093","#e4c79b","#252d52","#ffd5af","#904d36"],
 ["水手領上衣","#e2d5bd","#294772","#263551","#965c47","#2e293b"],
 ["高領針織","#b96586","#f3c78f","#643a52","#eaaa83","#51372d"],
 ["運動外套","#397d66","#d4e19c","#233e42","#ce8861","#302738"]
].map(([name,body,accent,trim,skin,hair],i)=>Object.freeze({name,body,accent,trim,skin,hair,i,face:faces[i]})));
const guestStyle=i=>outfits[((Math.trunc(i)||0)%outfits.length+outfits.length)%outfits.length];
// One seed per guest, stored with the order so queue position never changes accessories.
function guestAccessories(seed){
 const n=(Number(seed)||0)>>>0;
 return {head:n%5,neck:(n>>>5)%4,wrist:(n>>>11)%4,extra:(n>>>17)%4,tone:(n>>>23)%3};
}
const upgrades={stove:{name:"穩火爐具",cost:100},stock:{name:"白芝麻備料",cost:75},decor:{name:"暖光燈籠",cost:85}};
const maxOrders=6, shiftDuration=300;const veg=["cabbage","onion","scallion"];
function init(profile={}){
 const money=Number(profile?.money);
 return {cosmetics:skins.normalize(profile?.cosmetics),money:Number.isFinite(money)?Math.max(0,Math.min(1e9,Math.floor(money))):0, upgrades:Object.fromEntries(Object.keys(upgrades).map(k=>[k,profile?.upgrades?.[k]===true])), day:Math.max(0,Math.min(99999,Math.floor(Number(profile?.day)||0))), orders:[],prep:Object.fromEntries(veg.map(k=>[k,0])), cuts:Object.fromEntries(veg.map(k=>[k,0])),active:false,remaining:shiftDuration,ended:"",seq:0,wait:0,combo:0,sold:0,missed:0,complaints:0,delta:0};
}
function spawn(s){
 const i=s.seq++, ids=Object.keys(recipes), flavor=ids[(i+Math.max(s.day-1,0))%ids.length];
 const max=(i<2?145:125)+(s.upgrades.decor?22:0);
 const o={id:i+1,customer:names[i%6],icon:icons[i%6],flavor,qty:[2,2,3,2,3,4][i%6],left:max,max};s.orders.push(o);return o;
}
function start(s){
 if(s.active)return false;
 s.day++;s.orders=[];s.active=true;s.remaining=shiftDuration;s.ended="";s.seq=0;s.wait=32;s.combo=0;s.sold=0;s.missed=0;s.complaints=0;s.delta=0;for(const k of veg){s.prep[k]=0;s.cuts[k]=0}spawn(s);return true;
}
function tick(s,dt){
 if(!s.active||!Number.isFinite(dt)||dt<=0)return [];
 s.remaining=Math.max(0,s.remaining-dt);
 if(s.remaining===0){
  const pending=s.orders.slice();s.missed+=pending.length;s.orders=[];s.active=false;s.ended="time";s.combo=0;return pending;
 }
 const expired=[];
 for(const o of s.orders){o.left-=dt;if(o.left<=0)expired.push(o)}
 if(expired.length){s.orders=s.orders.filter(o=>o.left>0);s.missed+=expired.length;s.combo=0}
 s.wait-=dt;
 if(s.seq<maxOrders&&s.orders.length<3&&(s.wait<=0||!s.orders.length)){spawn(s);s.wait=32;}
 if(!s.orders.length&&s.seq===maxOrders){s.active=false;s.ended="complete";}
 return expired;
}
function cut(s,k){
 if(!veg.includes(k))return 0;
 if(++s.cuts[k]<3)return 0;
 s.cuts[k]=0;s.prep[k]+=4;return 4;
}
function assess(o,pan,s){
 const plates=pan.filter(p=>p.served&&!p.delivered), r=recipes[o.flavor];
 if(plates.length!==o.qty)return "份數不符：需要 "+o.qty+" 顆，目前 "+plates.length+" 顆。";
 if(plates.some(p=>deliveryCookingState(p)))return "熟度不符：金黃色面積需達 40% 且未達燒焦門檻。";
 if(plates.some(p=>!(p.fill.octo>=1)))return "少了章魚內餡。";
 if(plates.some(p=>r.toppings.some(k=>!p.dress.includes(k))||p.dress.some(k=>!r.toppings.includes(k)&&!(k==="sesame"&&s.upgrades.stock))))return "有少加或加錯的調味料。";
 return "";
}
function serve(s,id,pan){
 const o=s.orders.find(x=>x.id===id);
 if(!s.active||!o||o.left<=0)return {ok:false,reason:"這張訂單已離開。"};
 const plates=pan.filter(p=>p.served&&!p.delivered);
 if(!plates.length)return {ok:false,reason:"先把章魚燒放到木舟上。"};
 const reason=assess(o,pan,s),r=recipes[o.flavor];
 if(reason){s.complaints++;s.combo=0;const fine=Math.min(8,s.money);s.money-=fine;s.delta-=fine;s.orders=s.orders.filter(x=>x!==o);for(const p of plates)p.delivered=true;tick(s,.001);return {ok:false,used:true,fine,reason};}
 const bill=r.price*o.qty,tip=(o.left/o.max>.45?12:5)+Math.min(s.combo,5)*3;
 s.sold++;s.combo++;s.money+=bill+tip;s.delta+=bill+tip;s.orders=s.orders.filter(x=>x!==o);for(const p of plates)p.delivered=true;tick(s,.001);
 return {ok:true,used:true,bill,tip};
}
function buy(s,k){const u=upgrades[k];if(!Object.hasOwn(upgrades,k)||s.active||s.upgrades[k]||s.money<u.cost)return false;s.money-=u.cost;s.upgrades[k]=true;return true;}
// v2 sessions are continuous. Every customer has an independent timer.
const v2Recipes=Object.freeze(Object.fromEntries(Object.entries({
 classic:{...recipes.classic},sea:{...recipes.sea,toppings:["nori","mayo","bonito"]},
 hot:{...recipes.hot,name:"蜂蜜芥末",toppings:["mustard","mayo","bonito"]},
 cheese:{...recipes.cheese,toppings:["cheese","mayo","bonito"]},
 roe:{...recipes.roe,toppings:["mentaiko","mayo","bonito"]}
}).map(([k,r])=>[k,Object.freeze({...r,toppings:Object.freeze([...r.toppings])})])));
const durations=Object.freeze({2:120,4:150,6:180});
const quantities=[2,4,6],flavors=Object.keys(v2Recipes),arrival=32;
const choose=(a,rng)=>a[Math.max(0,Math.min(a.length-1,Math.floor(rng()*a.length)||0))];
function spawnV2(s,rng=Math.random){
 const i=s.seq++,qty=choose(quantities,rng),first=choose(flavors,rng);
 const uniform=rng()<.5, details=[first];
 if(uniform)while(details.length<qty)details.push(first);
 else{
  // Guarantee variety in a mixed order even if RNG chooses the same flavor later.
  details.push(choose(flavors.filter(k=>k!==first),rng));
  while(details.length<qty)details.push(choose(flavors,rng));
 }
 const o={id:i+1,avatar:i%outfits.length,accessory:Math.floor(Math.random()*0x80000000)+1,customer:names[i%names.length],icon:icons[i%icons.length],flavor:first,flavors:details,qty,max:durations[qty],left:s.orders.length?null:durations[qty]};
 s.orders.push(o);return o;
}
function startV2(s,rng=Math.random){
 if(s.active)return false;
 s.day++;s.orders=[];s.active=true;s.ended="";s.seq=0;s.wait=arrival;
 s.combo=0;s.sold=0;s.missed=0;s.complaints=0;s.delta=0;
 for(const k of veg){s.prep[k]=0;s.cuts[k]=0}
 spawnV2(s,rng);s.remaining=s.orders[0].max;return true;
}
function stopV2(s){
 if(!s.active)return false;
 s.active=false;s.orders=[];s.remaining=0;s.ended="rest";return true;
}
function activateFront(s,rng){
 if(!s.orders.length){spawnV2(s,rng);s.wait=arrival;}
 const head=s.orders[0];if(head.left===null)head.left=head.max;
 s.remaining=head.left;
}
function tickV2(s,dt,rng=Math.random){
 if(!s.active||!Number.isFinite(dt)||dt<=0)return [];
 const expired=[],head=s.orders[0];
 if(head){
  head.left=Math.max(0,head.left-dt);
  if(head.left===0){expired.push(s.orders.shift());s.missed++;s.combo=0;}
 }
 s.wait-=dt;
 activateFront(s,rng);
 if(s.orders.length<3&&s.wait<=0){spawnV2(s,rng);s.wait=arrival;}
 return expired;
}
function deliveryCookingState(p){
 const heat=p?.heat;
 if(!p||p.delivered||!Array.isArray(heat)||heat.length<2||heat.some(n=>!Number.isFinite(n)))return "unready";
 const state=cooking?.surfaceCooking(p);
 if(!state)return "unready";
 const raw=!state.cooked,burnt=state.burnt;
 return burnt?"burnt":raw?"raw":""; // The burnt area threshold takes precedence, even if other patches are raw.
}
function flavorV2(p){
 if(deliveryCookingState(p)||!(p.fill?.octo>=1)||!Array.isArray(p.dress))return null;
 const dress=new Set(p.dress);
 for(const [id,recipe] of Object.entries(v2Recipes))if(dress.size===recipe.toppings.length&&recipe.toppings.every(k=>dress.has(k)))return id;
 return null;
}
function matchV2(order,tray){
 if(!order||order.received?.length||!Number.isFinite(order.left)||order.left<=0||!Array.isArray(order.flavors)||order.flavors.length!==order.qty||!Array.isArray(tray))return null;
 const available=new Map(flavors.map(k=>[k,[]]));
 for(const p of new Set(tray)){const key=flavorV2(p);if(key)available.get(key).push(p)}
 const plates=[];
 for(const k of order.flavors){const p=available.get(k)?.shift();if(!p)return null;plates.push(p)}
 return plates;
}
function deliverV2(s,id,tray,rng=Math.random){
 const order=s.orders[0];
 const plates=s.active&&order?.id===id?matchV2(order,tray):null;
 if(!plates)return null;
 for(const p of plates)p.delivered=true;
 return finishV2(s,order,plates,rng);
}
function finishV2(s,order,plates,rng){
 const bill=order.flavors.reduce((sum,k)=>sum+v2Recipes[k].price,0),tip=(order.left/order.max>.45?12:5)+Math.min(s.combo,5)*3;
 s.orders.shift();s.sold++;s.combo++;s.money+=bill+tip;s.delta+=bill+tip;
 activateFront(s,rng);
 return {order,plates,bill,tip,ok:true,done:true,left:0};
}
function remainingV2(order){
 if(!order)return [];
 const left=[...order.flavors];
 for(const k of order.received||[]){const j=left.indexOf(k);if(j>=0)left.splice(j,1);}
 return left;
}
function deliverPieceV2(s,id,p,rng=Math.random){
 const o=s.orders[0];if(!s.active||o?.id!==id||!(o.left>0))return {ok:false,reason:"inactive"};
 const issue=deliveryCookingState(p);
 if(issue)return {ok:false,reason:issue};
 const flavor=flavorV2(p);
 if(!flavor)return {ok:false,reason:"unready"};
 const left=remainingV2(o);
 if(!left.includes(flavor))return {ok:false,reason:"flavor",flavor};
 (o.received??=[]).push(flavor);p.delivered=true;
 const n=left.length-1;
 return n?{ok:true,done:false,order:o,plates:[p],flavor,left:n}:finishV2(s,o,[p],rng);
}
const v2=Object.freeze({recipes:v2Recipes,durations,spawn:spawnV2,start:startV2,stop:stopV2,tick:tickV2,flavor:flavorV2,cookingState:deliveryCookingState,match:matchV2,deliver:deliverV2,remaining:remainingV2,deliverPiece:deliverPieceV2});
function initialGuestGrant(profile){
 const safe=profile&&typeof profile==="object"&&!Array.isArray(profile)?profile:{};
 if(safe.adminCoinGranted===true)return {...safe,adminCoinGranted:true};
 const money=Number(safe.money);
 return {...safe,money:Math.min(1e9,Math.max(0,Math.floor(Number.isFinite(money)?money:0))+5000),adminCoinGranted:true,adminCoinNoticePending:true};
}
const api={initialGuestGrant,guestStyle,guestAccessories,faces,outfits,recipes,upgrades,veg,shiftDuration,init,start,tick,cut,serve,assess,buy,v2};root.MarubiStall=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(globalThis);

"use strict";
(function(root){
root.createStallUI=function({stored,persist,onReset,getPan,getPlated,onDelivered,setStatus,sfx,button}){
 const api=root.MarubiStall,skins=root.MarubiSkins||(typeof module!=="undefined"?require("./skins.js"):null),V=api.v2,$=id=>document.getElementById(id),tray=getPlated||(()=>getPan().filter(p=>p.served));
 let saved={};try{saved=JSON.parse(stored("counter","{}"))}catch{}
 saved=api.initialGuestGrant(saved);
 const state=api.init(saved);let mode="rest",selected=0,key="",elapsed=0,paused=false;const orderFields=new WeakMap(), stage=$("stage");
 let reactionTimer=0, reactedAvatar=null;
 function clearReaction(){
  clearTimeout(reactionTimer);reactionTimer=0;
  reactedAvatar?.querySelector(".guest-feeling")?.remove();
  if(reactedAvatar?.firstElementChild)reactedAvatar.firstElementChild.removeAttribute("hidden");
  reactedAvatar=null;$("guestFarewell")?.remove();
  for(const key of ["guestReaction","guestReactionAt","guestReactionAvatar","guestReactionStyle","guestReactionExit"])delete stage.dataset[key];
 }
 function reactGuest(o,mood,outgoing){
  clearReaction();
  stage.dataset.guestReaction=mood;stage.dataset.guestReactionAt=String(performance.now());
  stage.dataset.guestReactionAvatar=String(o.avatar);stage.dataset.guestReactionStyle=String(o.accessory);
  stage.dataset.guestReactionExit=String(outgoing);
  const art=portrait(o.avatar,o.accessory,mood);art.classList.add("guest-feeling");
  const text=mood==="happy"?"交付成功":"交付失敗";
  if(outgoing){
   const aside=document.createElement("span");aside.id="guestFarewell";aside.className="guest-reaction-pop";
   aside.setAttribute("role","img");aside.setAttribute("aria-label",o.customer+"："+text);aside.append(art);stage.append(aside);
  }else{
   const avatar=$("orderCards").querySelector(".guest-avatar");
   if(avatar){reactedAvatar=avatar;avatar.firstElementChild.setAttribute("hidden","");avatar.append(art);}
  }
  reactionTimer=setTimeout(clearReaction,1450);
 }
 let pendingCoinNotice=saved.adminCoinNoticePending===true;
 const save=()=>persist("counter",JSON.stringify({money:state.money,upgrades:state.upgrades,day:state.day,cosmetics:state.cosmetics,adminCoinGranted:true,adminCoinNoticePending:pendingCoinNotice}));
 save();
 if(pendingCoinNotice){
  root.MarubiGuestCoinNoticePending=true;
  root.MarubiGuestCoinAcknowledged=()=>{pendingCoinNotice=false;root.MarubiGuestCoinNoticePending=false;save();};
 }
 const note=text=>{$("stallNotice").textContent=text};
  let deliveryToastTimer=0;
  function clearDeliveryToast(){
   clearTimeout(deliveryToastTimer);deliveryToastTimer=0;
   $("deliveryIssueToast")?.replaceChildren();
  }
  function showDeliveryToast(reason,title){
   const host=$("deliveryIssueToast");if(!host)return;
   clearDeliveryToast();
   const item=document.createElement("div");item.className="delivery-issue-barrage";
   item.dataset.issue=reason;item.textContent=title;host.append(item);
   deliveryToastTimer=setTimeout(clearDeliveryToast,2900);
  }
 function clock(){
  const playing=mode==="shift",soon=playing?state.orders[0]:null,seconds=soon?Math.ceil(soon.left):0;
  const stateText=playing?(paused?"營業暫停":"營業中"):"休息中";
  const timeText=playing?(String(Math.floor(seconds/60)).padStart(2,"0")+":"+String(seconds%60).padStart(2,"0")):"不限時";
  $("shiftState").textContent=stateText;$("shiftClock").textContent=timeText;
  const meter=$("shiftMeter");meter.dataset.live=String(Boolean(soon));meter.dataset.urgent=String(Boolean(soon&&soon.left<=30));
  meter.setAttribute("aria-label","正在點餐的客人剩餘時間");meter.setAttribute("aria-valuemax",String(soon?.max??180));
  meter.setAttribute("aria-valuenow",String(seconds));meter.setAttribute("aria-valuetext",stateText+" "+timeText);
  $("shiftFill").style.transform="scaleX("+(soon?Math.max(0,soon.left/soon.max):1)+")";
 }
 const labels={octo:"章魚",sauce:"章魚燒醬",mayo:"美乃滋",bonito:"柴魚片",nori:"海苔粉",mustard:"蜂蜜芥末醬",cheese:"起司醬",mentaiko:"明太子醬",sesame:"白芝麻",cabbage:"高麗菜",onion:"洋蔥",scallion:"青蔥"};
 function portrait(i,seed,mood=""){
  const f=api.guestStyle(i),e=mood==="happy"?{...f.face,left:0,right:0,mouth:[.20,.112]}:mood==="angry"?{...f.face,left:.68,right:.68,mouth:[-.18,-.26,0,-.20,.18,-.26]}:f.face,jew=api.guestAccessories(seed),metal=["#f8d28d","#d8e7f3","#eeacaa"][jew.tone];
  const eye=(x,h)=>h?'<ellipse cx="'+x+'" cy="24" rx="2.6" ry="'+(2.8*h)+'" fill="#332234"/><circle cx="'+(x-.7)+'" cy="22.8" r=".65" fill="#fff"/>':'<path d="M'+(x-3)+' 25q3-4 6 0" fill="none" stroke="#332234" stroke-width="1.9" stroke-linecap="round"/>';
  const mouth=e.mouth.length===2?'<ellipse cx="24" cy="31" rx="'+(e.mouth[0]*24)+'" ry="'+(e.mouth[1]*24)+'" fill="#703342"/>' : '<polyline points="'+e.mouth.reduce((a,n,k)=>k%2?[...a,[(24+e.mouth[k-1]*28).toFixed(1),(24-n*28).toFixed(1)].join(",")]:a,[]).join(" ")+'" fill="none" stroke="#793341" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"/>';
  const heads=["",'<path d="M11 16q12-12 26-2" stroke="'+metal+'" stroke-width="2.4" fill="none"/>','<path d="M32 14l8-3m-7 5l8-3" stroke="'+metal+'" stroke-width="1.5"/>','<path d="M33 14l-4-4 1 8 8-3-3-4z" fill="'+metal+'"/>','<path d="M29 12l2-4 3 2 3-1-1 5-4 2z" fill="'+metal+'"/>'];
  const neck=jew.neck?'<path d="M18 37q6 7 12 0" fill="none" stroke="'+metal+'" stroke-width="1.2"/><circle cx="24" cy="41" r="'+(jew.neck===2?2:1.3)+'" fill="'+metal+'"/>':"";
  const wrist=jew.wrist?'<path d="M36 43h4m-26 0h-3" stroke="'+metal+'" stroke-width="'+(jew.wrist===2?2.5:1.2)+'" stroke-linecap="round"/>':"";
  const extra=jew.extra===1?'<path d="M13 22h9v5h-9zm13 0h9v5h-9zm-4 1h4" stroke="'+metal+'" stroke-width="1.1" fill="none"/>':jew.extra===2?'<circle cx="10" cy="28" r="1.3" fill="'+metal+'"/><circle cx="38" cy="28" r="1.3" fill="'+metal+'"/>':jew.extra===3?'<path d="M31 39l1 4 4-2-3-3z" fill="'+metal+'"/>':"";
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("viewBox",mood?"-8 -9 64 60":"0 0 48 49");svg.setAttribute("aria-hidden","true");
  svg.innerHTML='<path d="M4 46q2-12 13-12h14q11 0 13 12z" fill="'+f.body+'"/><path d="'+(i%2?'M11 38h26v4H11z':'M20 37l4 6 4-6 4 9H16z')+'" fill="'+f.accent+'"/><ellipse cx="24" cy="21" rx="15" ry="16" fill="'+f.hair+'"/><circle cx="10" cy="26" r="4" fill="'+f.skin+'"/><circle cx="38" cy="26" r="4" fill="'+f.skin+'"/><ellipse cx="24" cy="24" rx="14" ry="14" fill="'+f.skin+'"/><path d="M10 22C9 5 30 4 37 17c-8 0-11-4-16-4-3 5-8 7-11 9" fill="'+f.hair+'"/><ellipse cx="15" cy="29" rx="2.5" ry="1.5" fill="#f47a87" opacity=".56"/><ellipse cx="33" cy="29" rx="2.5" ry="1.5" fill="#f47a87" opacity=".56"/>'+eye(18,e.left)+eye(30,e.right)+mouth+heads[jew.head]+neck+wrist+extra;
  if(mood){
   svg.dataset.feeling=mood;
   const drawing=mood==="happy"
    ? '<path d="M13 38L6 27 3 11M35 38l7-11 3-16" stroke="'+f.body+'" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="3" cy="10" r="3.5" fill="'+f.skin+'"/><circle cx="45" cy="10" r="3.5" fill="'+f.skin+'"/><path d="M3 1v4m-6-1 2 3M45 1v4m6-1-2 3" stroke="#ffe37d" stroke-width="1.7" stroke-linecap="round"/>'
    : '<path d="M13 36L4 41l11 4m20-9 9 5-11 4" stroke="'+f.body+'" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="15" cy="45" r="2.8" fill="'+f.skin+'"/><circle cx="33" cy="45" r="2.8" fill="'+f.skin+'"/><path d="m14 19 7 3m6 0 7-3M39 8l4 4m0-4-4 4" stroke="#963343" stroke-width="1.9" stroke-linecap="round"/>';
   svg.insertAdjacentHTML("beforeend",'<g class="guest-motion">'+drawing+'</g>');
  }
  return svg;
 }
 const dish=r=>r.toppings.map(k=>labels[k]).join("・");
 const flavorCounts=o=>{
  const counts={};for(const k of V.remaining(o))counts[k]=(counts[k]||0)+1;
  return Object.entries(counts);
 };
 const flavorLines=o=>flavorCounts(o).map(([k,n])=>V.recipes[k].name+" × "+n);
 function orderFlavorRows(target,o){
  const entries=flavorCounts(o),signature=JSON.stringify(entries);
  if(target.dataset.signature===signature)return;
  target.dataset.signature=signature;
  target.replaceChildren(...entries.map(([k,n])=>{
   const row=document.createElement("span"),text=document.createElement("span");
   row.className="order-flavor-row";text.textContent=V.recipes[k].name+" × "+n;
   row.append(recipeIcon(k,V.recipes[k]),text);return row;
  }));
 }
 function platedFlavorInfo(p){
  const dress=p.dress||[], matches=Object.entries(V.recipes).filter(([id,r])=>dress.includes(r.toppings[0]));
  const selected=matches.length===1?matches[0]:null;
  const data={name:selected?selected[1].name:matches.length>1?"混合口味":"尚未選擇口味",icon:selected?recipeIcon(...selected):null,
    added:dress.map(k=>labels[k]||k).join("、")||"無",missing:selected?selected[1].toppings.filter(k=>!dress.includes(k)).map(k=>labels[k]).join("、"):""};
  return data;
 }
 const flavorsText=o=>flavorLines(o).join("、");
 // Original small vector icons based on the pictured seaweed sheets and creamy mustard.
 const recipeIcons={
  sea:'<path d="M3 9l14-5 5 12-14 5z" fill="#193f2c" stroke="#6d9a51"/><path d="M2 6l15-4 5 12-15 5z" fill="#365e2f" stroke="#a1bf6e"/><path d="m5 8 3 1 2-2 3 1 3-2m-9 7 4-3 2 1 4-3 2 2m-9 5 3-2 3 1 2-2" fill="none" stroke="#91b462" stroke-width=".8"/>',
  hot:'<path d="M4 11h16l-1.8 8.2A3 3 0 0 1 15.3 22H8.7a3 3 0 0 1-2.9-2.8z" fill="#c38c2e" stroke="#f0c66d"/><ellipse cx="12" cy="11" rx="8" ry="3.6" fill="#fff095" stroke="#eabb50"/><path d="M12 9.7c-.8-1.2 1-3 2.5-3.8L21 1.9l1.1 1.5-5.8 5.2c-1.4 1.6-3.4 2.2-4.3 1.1z" fill="#ededdf"/><path d="M12.5 9.5c-.5-1 .9-2.8 2.3-3.2 1.7-.5 3 .6 2.3 1.6-1.1 1.7-3.7 2.6-4.6 1.6z" fill="#ffe078"/>'
 };
 function recipeIcon(id,r){
  const el=document.createElement("i");el.className="recipe-icon";el.setAttribute("aria-hidden","true");
  if(recipeIcons[id])el.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+recipeIcons[id]+'</svg>';
  else el.textContent=r.icon;
  return el;
 }
 $("menuCards").replaceChildren(...Object.entries(V.recipes).map(([id,r])=>{
  const row=document.createElement("div"),name=document.createElement("strong"),description=document.createElement("small");
  row.dataset.recipe=id;name.textContent=r.name;description.textContent=dish(r);row.append(recipeIcon(id,r),name,description);return row;
 }));
 const shop=$("skinShop"),shopOpen=$("skinShopOpen"),category=$("skinCategory"),tier=$("skinTier"),cards=$("skinCards"),shopStatus=$("skinShopStatus");
 let previewing=false,ownedOnly=false,skinBusy=false;
 const ownedFilter=$("skinOwnedFilter");
 const resultBox=document.createElement("dialog"), resultTitle=document.createElement("strong"), resultBody=document.createElement("p"), resultClose=button("確定");
 resultBox.className="shop-result";resultTitle.id="shopResultTitle";resultBody.id="shopResultBody";
 resultBox.setAttribute("aria-labelledby",resultTitle.id);resultBox.setAttribute("aria-describedby",resultBody.id);
 resultClose.type="button";resultClose.onclick=()=>resultBox.close();resultBox.append(resultTitle,resultBody,resultClose);shop.after(resultBox);
 function shopResult(kind,title,message){
  shopStatus.textContent=message;
  if(!shop.open)return;
  resultBox.dataset.kind=kind;resultTitle.textContent=title;resultBody.textContent=message;
  if(!resultBox.open)resultBox.showModal();
 }

 const fmt=new Intl.NumberFormat("zh-TW"),coins=n=>"$"+fmt.format(n);
 // A purchase requires affirmative confirmation. Existing owned skins still apply directly.
 const buyDialog=document.createElement("dialog"),buyTitle=document.createElement("h2"),buyText=document.createElement("p"),buyActions=document.createElement("div"),buyConfirm=button("\u78ba\u8a8d"),buyCancel=button("\u53d6\u6d88");
 buyDialog.id="skinBuyConfirm";buyDialog.className="game-metal-dialog shop-buy-confirm";
 buyTitle.id="skinBuyTitle";buyTitle.textContent="\u78ba\u8a8d\u8cfc\u8cb7";buyText.id="skinBuyText";buyActions.className="modal-actions";
 buyConfirm.id="skinBuyAccept";buyCancel.id="skinBuyCancel";buyConfirm.type=buyCancel.type="button";buyCancel.autofocus=true;
 buyDialog.setAttribute("aria-labelledby",buyTitle.id);buyDialog.setAttribute("aria-describedby",buyText.id);
 buyActions.append(buyConfirm,buyCancel);buyDialog.append(buyTitle,buyText,buyActions);resultBox.after(buyDialog);
 let pendingBuy=null;
 function cancelBuy(){pendingBuy=null;if(buyDialog.open)buyDialog.close();}
 buyCancel.onclick=cancelBuy;
 buyDialog.addEventListener("close",()=>{if(!buyDialog.open)pendingBuy=null});
 buyDialog.addEventListener("cancel",()=>{pendingBuy=null});
 shop.addEventListener("close",()=>{if(!shop.open)cancelBuy()});
 buyConfirm.onclick=()=>{
  const pending=pendingBuy;if(!pending||!shop.open){cancelBuy();return;}pendingBuy=null;buyDialog.close();
  void pending.execute();
 };
 function askBuy(item,execute){
  if(!shop.open||buyDialog.open||skinBusy)return;
  pendingBuy={execute};
  buyText.textContent="\u8cfc\u8cb7\u300c"+item.name+"\u300d\u9700\u6263\u9664 "+coins(item.price)+"\u3002\u78ba\u8a8d\u5f8c\u6703\u81ea\u52d5\u5957\u7528\u3002";
  buyDialog.showModal();
 }

 const setDisplay=(id,value)=>{const n=$(id);if(n&&n.textContent!==value)n.textContent=value;};
 const wallet=()=>{
  setDisplay("shiftRevenue",coins(state.delta));setDisplay("totalAssets",coins(state.money));setDisplay("shopAssets",coins(state.money));
 };
 function sizeShop(){
  // Fit one uniformly scaled copy of the game frame into the viewport.
  const cabinet=stage.closest(".shop-cabinet"),r=window.MarubiView.rect(cabinet);
  if(!r?.width||!r.height)return;
  const viewport=window.visualViewport;
  const w=window.MarubiView.w(),h=window.MarubiView.h();
  const narrow=w<=680&&h>w, offset=narrow?0:Math.min(h*.025,20), inset=narrow?12:20;
  const scale=Math.min(narrow?.95:.82,(w-inset)/r.width,(h-inset-2*offset)/r.height);
  shop.style.setProperty("--shop-frame-w",Math.floor(r.width*scale)+"px");
  shop.style.setProperty("--shop-frame-h",Math.floor(r.height*scale)+"px");
  shop.style.setProperty("--shop-frame-offset",offset+"px");
 }
 function openShop(){
  sizeShop();shop.showModal();$("skinShopTitle").focus({preventScroll:true});
 }
 function renderShop(focusId=null){
  wallet();
  const key=category.value,group=skins.catalog[key],active=state.cosmetics.equipped[key],owned=state.cosmetics.owned[key];
  const filter=tier?.value??"all";
  const items=(filter==="legendary"?[]:[{id:0,name:"原始外觀",price:0,hex:"#344044",trim:"#b1c1bd",material:key==="screen"?3:0}]).concat(group.items.filter(x=>filter==="all"||filter===x.rarity)).filter(x=>!ownedOnly||x.id===0||owned.includes(x.id));
   if(!items.length){const empty=document.createElement("p");empty.className="skin-empty";empty.textContent="此分類目前沒有已擁有商品";cards.replaceChildren(empty);return;}
  cards.replaceChildren(...items.map(item=>{
   const card=document.createElement("article"),swatch=document.createElement("span"),name=document.createElement("strong"),meta=document.createElement("small"),act=button("");
   const isActive=active===item.id, has=item.id===0||owned.includes(item.id);
   card.className="skin-card";card.dataset.skinId=String(item.id);card.dataset.equipped=String(isActive);card.dataset.owned=String(has);card.dataset.rarity=item.rarity||"default";
   swatch.className="skin-swatch";swatch.dataset.material=String(item.material);swatch.dataset.sample=key;swatch.setAttribute("aria-hidden","true");
   swatch.style.setProperty("--sw-base",item.hex);swatch.style.setProperty("--sw-accent",item.trim);if(item.finish)swatch.style.background=skins.pattern(item);
   const glyph=document.createElement("i");glyph.textContent=group.icon;swatch.append(glyph);
   const title=document.createElement("span");title.className="skin-item-name";title.textContent=item.name;name.append(title);
   const quality=item.rarity==="legendary"?"傳說級":({solid:"素色",gradient:"漸層",marble:"大理石"}[item.finish]||"");
   if(quality){const tag=document.createElement("span");tag.className="skin-rarity";tag.textContent=quality;name.append(tag);}
   const price=document.createElement("small");
    if(has){meta.textContent=isActive?"使用中":"已擁有";meta.dataset.shopState="owned";name.append(meta);price.setAttribute("aria-hidden","true");}
    else{price.textContent="售價："+coins(item.price);price.dataset.shopState="price";}
   act.type="button";act.dataset.skinAction=String(item.id);act.textContent=isActive?"使用中":has?"套用":"購買";act.dataset.shopAction=isActive?"owned":has?"apply":"buy";
   act.disabled=isActive||skinBusy;act.setAttribute("aria-label",item.name+"，"+(has?act.textContent:act.textContent+" "+coins(item.price)));
   const execute=()=>{
    const result=skins.transact(state,key,item.id);
    if(!result.ok){shopResult("error","購買失敗","總資產不足，還差 "+coins(item.price-state.money)+"。沒有扣款。");return;}
    skins.apply(stage,state.cosmetics);save();
    if(result.paid)shopResult("success","購買成功","已花費 "+coins(result.paid)+" 購買「"+item.name+"」，並已套用。");else shopStatus.textContent="已套用「"+item.name+"」。";
    renderShop(item.id);
   };
   act.onclick=()=>{if(skinBusy)return;
    const run=async()=>{if(skinBusy)return;skinBusy=true;
      for(const b of cards.querySelectorAll("[data-skin-action]"))b.disabled=true;
      try{await execute();}finally{skinBusy=false;renderShop();}
    };
    if(has)void run();else askBuy(item,run);
   };
   const demo=button("試看");demo.type="button";demo.dataset.skinPreview=String(item.id);demo.dataset.shopAction="preview";demo.disabled=isActive;
   demo.setAttribute("aria-label","試看"+item.name);
   demo.onclick=()=>showPreview(key,item);
   const actions=document.createElement("div");actions.className="skin-card-actions";actions.append(demo,act);
   card.append(swatch,name,price,actions);return card;
  }));
  if(focusId!==null)(document.getElementById('skinCategoryChoice')||category).focus({preventScroll:true});
 }
 function showPreview(key,item){
  if(previewing)return;
  previewing=true;
  const bar=$("skinPreviewBar");$("skinPreviewName").textContent="試看："+item.name+"（未扣款）";
  skins.apply(stage,{equipped:{...state.cosmetics.equipped,[key]:item.id}});
  bar.hidden=false;shop.close();stage.closest(".shop-cabinet").inert=true;$("skinPreviewEnd").focus({preventScroll:true});
 }
 function endPreview(){
  if(!previewing)return;
  previewing=false;skins.apply(stage,state.cosmetics);
  stage.closest(".shop-cabinet").inert=false;$("skinPreviewBar").hidden=true;
  renderShop();openShop();
 }
 // Existing upgrade entitlements remain recognized, but the retired upgrade panel can no longer sell them.
 if(shop?.showModal&&shopOpen&&category&&cards){
  for(const k of skins.keys){const option=document.createElement("option");option.value=k;option.textContent=skins.catalog[k].name;category.append(option);}
  category.value=skins.keys[0];
  skins.apply(stage,state.cosmetics);
  category.onchange=()=>{shopStatus.textContent="";renderShop();$("skinScroll").scrollTop=0;};
  if(tier)tier.onchange=category.onchange;
   ownedFilter.onclick=()=>{ownedOnly=!ownedOnly;ownedFilter.setAttribute("aria-pressed",String(ownedOnly));renderShop();$("skinScroll").scrollTop=0;};
  shopOpen.onclick=()=>{shopStatus.textContent="";$("shopModeNotice").hidden=mode!=="shift"||paused;renderShop();$("skinScroll").scrollTop=0;openShop();};
  $("skinShopClose").onclick=()=>shop.close();
  const resizeShop=()=>{if(shop.open)sizeShop();};
  window.addEventListener("marubi:framefit",resizeShop);
  const cabinet=stage.closest(".shop-cabinet");if(cabinet&&typeof ResizeObserver!=="undefined")new ResizeObserver(resizeShop).observe(cabinet);
  $("skinPreviewEnd").onclick=endPreview;
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&previewing){e.preventDefault();e.stopImmediatePropagation();endPreview();}},true);
 }
 let fireTimer=0;
 function clearFireworks(){
  clearTimeout(fireTimer);fireTimer=0;
  const fx=$("comboFireworks");if(!fx)return;
  fx.hidden=true;fx.replaceChildren();delete fx.dataset.combo;
 }
 function celebrate(n){
  const fx=$("comboFireworks");
  if(n<2||!fx||typeof window.matchMedia!=="function"||document.hidden)return;
  clearFireworks();
  fx.dataset.combo=String(n);fx.hidden=false;
  const title=document.createElement("strong");title.textContent=n+" 連擊！";fx.append(title);
  const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(!reduce){
   const colors=["#ffda6e","#ff83b8","#75eae6","#c9a6ff","#ff966a"];
   for(let j=0;j<3;j++){
    const burst=document.createElement("span");burst.className="combo-burst";burst.style.setProperty("--burst",j);
    for(let k=0;k<12;k++){
     const spark=document.createElement("i");const a=k*Math.PI/6+j*.32+n*.18,rad=47+(k%4)*9;
     spark.style.setProperty("--sx",(Math.cos(a)*rad).toFixed(2)+"px");
     spark.style.setProperty("--sy",(Math.sin(a)*rad).toFixed(2)+"px");
     spark.style.setProperty("--spark",colors[(k+j+n)%colors.length]);burst.append(spark);
    }
    fx.append(burst);
   }
  }
  fireTimer=setTimeout(clearFireworks,reduce?1150:1550);
 }
 function paint(){
  const playing=mode==="shift";$("stallLive").hidden=!playing;clock();wallet();setDisplay("comboCount",String(state.combo));setDisplay("completeCount",String(state.sold));setDisplay("failedCount",String(state.missed));
  $("stage").dataset.guests=String(playing?state.orders.length:0);$("stage").dataset.guestQueue=playing?state.orders.map(o=>o.avatar).join(","):"";$("stage").dataset.guestAcc=playing?state.orders.map(o=>o.accessory).join(","):"";$("stage").dataset.lantern=String(state.upgrades.decor);
  const toggle=$("stallStart");toggle.disabled=false;toggle.querySelector(".stall-label").textContent=playing?"營業中":"開始營業";toggle.setAttribute("aria-label",playing?"切換為休息中":"開始營業");toggle.setAttribute("aria-pressed",String(playing));
  if($("freePlay"))$("freePlay").hidden=true;
  selected=state.orders[0]?.id??0;
  const next=state.orders.map(o=>o.id).join(",");
  if(next!==key){
   key=next;
   $("queueLine")?.replaceChildren(...state.orders.slice(1).map((o,i)=>{
    const guest=document.createElement("span");guest.className="queued-guest";guest.dataset.queuePlace=String(i+1);guest.setAttribute("role","img");guest.setAttribute("aria-label",o.customer+"，排隊第 "+(i+1)+" 位，尚未開始計時");guest.dataset.avatar=String(o.avatar);guest.append(portrait(o.avatar,o.accessory));return guest;
   }));
   $("orderCards").replaceChildren(...state.orders.slice(0,1).map(o=>{
    const b=button(""),r=V.recipes[o.flavor],desc=flavorsText(o);
    b.className="order-ticket";b.dataset.order=o.id;b.dataset.customer=o.avatar;
    const customer=document.createElement("small"),title=document.createElement("strong"),parts=document.createElement("span"),meter=document.createElement("progress"),time=document.createElement("small"),bubble=document.createElement("span"),avatar=document.createElement("span");
    customer.textContent=o.customer+" · #"+o.id;avatar.className="guest-avatar";avatar.dataset.avatar=String(o.avatar);avatar.append(portrait(o.avatar,o.accessory));avatar.setAttribute("aria-hidden","true");
    bubble.className="order-bubble";title.textContent="剩餘數量："+V.remaining(o).length+" 顆";parts.className="order-flavors";orderFlavorRows(parts,o);orderFields.set(b,[title,parts]);
    b.setAttribute("aria-label",o.customer+"，"+title.textContent+"，"+desc);
    const dishIcon=document.createElement("i");dishIcon.className="order-food";dishIcon.setAttribute("aria-hidden","true");dishIcon.textContent=r.icon;
    meter.max=o.max;meter.setAttribute("aria-label",o.customer+"的剩餘時間");time.className="patience";
    bubble.append(dishIcon,title,parts);b.append(bubble,avatar,customer,meter,time);
    b.onclick=()=>{if(!o.left)return;selected=o.id;note(o.customer+"還要 "+V.remaining(o).length+" 顆，"+flavorsText(o)+"。把木盤上的章魚燒拖給客人。");paint()};return b
   }));
  }
  for(const b of $("orderCards").children){
   const o=state.orders.find(o=>o.id===Number(b.dataset.order));
   const [title,parts]=orderFields.get(b),remaining=V.remaining(o),count="剩餘數量："+remaining.length+" 顆",lines=flavorLines(o),desc=lines.join("\n");
   if(title.textContent!==count||parts.dataset.signature!==JSON.stringify(flavorCounts(o))){title.textContent=count;orderFlavorRows(parts,o);b.setAttribute("aria-label",o.customer+"，"+count+"，"+lines.join("、"));}
   b.dataset.remaining=String(remaining.length);
   b.querySelector("progress").value=o.left;b.querySelector(".patience").textContent=Math.ceil(o.left)+" 秒";
   b.setAttribute("aria-pressed",o.id===selected);b.classList.toggle("urgent",o.left<o.max*.24);
  }
  if($("orderEmpty"))$("orderEmpty").hidden=!playing||state.orders.length>0;
  // Keep the retired sesame dock hidden in both renderers.
  $("stage").dataset.sesame="false";
 }
 function switchMode(confirmed=false){
  const playing=mode==="shift",target=playing?"休息中":"開始營業";
  if(confirmed!==true){$("modePrompt").textContent="確定切換到「"+target+"」？目前鍋盤與裝盤會清空"+(playing?"，未完成訂單會結束。":"，客人將開始限時點餐。");if(!$("modeDialog").open)$("modeDialog").showModal();return false;}
  if(playing){V.stop(state);mode="rest"}else{V.start(state);mode="shift";}
  clearReaction();clearFireworks();clearDeliveryToast();selected=0;key="";$("orderCards").replaceChildren();onReset();save();if(!playing)sfx("order");
  note(playing?"休息中，不計時。裝盤後可交付評分。":"客人依序從左側排隊，只有正中央正在點餐。");paint();return true;
 }
 $("stallStart").onclick=()=>switchMode();
 $("modeConfirm").onclick=()=>{$("modeDialog").close();switchMode(true);};
 $("modeCancel").onclick=()=>$("modeDialog").close();
 if($("freePlay"))$("freePlay").onclick=()=>mode==="shift"&&switchMode();
 function deliverPiece(id,food){
  if(mode!=="shift"||paused||!food||!tray().includes(food))return false;
  const current=state.orders[0],r=V.deliverPiece(state,id,food);
  if(!r.ok){
   note(r.reason==="flavor"?"這個口味不在此客人的剩餘訂單中，章魚燒已放回裝盤處。":r.reason==="unready"?"這顆尚未煎熟、燒焦，或章魚與調味不符合配方，已放回裝盤處。":"這位客人已離開，章魚燒已放回裝盤處。");
   const notices={
    raw:["未熟 需回鍋續煎","金黃色澤的總表面積未達 40%，此顆無法交付，已回到裝盤處。"],
    burnt:["燒焦 無法交付","深褐色面積達 80% 或更黑色澤達 50%，此顆無法交付，已回到裝盤處。"],
    uneven:["章魚燒受熱不均","同時有未熟與燒焦區域，此顆無法交付，已回到裝盤處。"]
   };
   if(notices[r.reason]){
    const [title,message]=notices[r.reason];
     note(message);showDeliveryToast(r.reason,title);
   }
   if(r.reason!=="inactive"&&current?.id===id)reactGuest(current,"angry",false);
   sfx(210);return false;
  }
  reactGuest(r.order,"happy",r.done);
  onDelivered?.(r.plates,r);
  if(r.done){save();celebrate(state.combo);note(r.order.customer+"的訂單全數交付！結帳 $"+r.bill+"，小費 $"+r.tip+"。");sfx(740);}
  else{note("已交付 "+V.recipes[r.flavor].name+" 1 顆；"+r.order.customer+"還要 "+r.left+" 顆。");sfx(540);}
  paint();return true;
 }
 function tick(dt){
  if(!state.active||paused)return;
  const orders=state.seq;elapsed+=dt;const ev=V.tick(state,dt);
  if(state.seq>orders)sfx("order");
  if(ev.length){if(stage.dataset.guestReactionExit==="false")clearReaction();note(ev.map(o=>o.customer).join("、")+"逾時離開了。");sfx(200)}
  if(elapsed>.12||ev.length){elapsed=0;paint()}
 }
 paint();
 return {paint,tick,platedFlavorInfo,submit:()=>mode==="shift",switchMode,deliverPiece,setPaused:(v)=>{paused=v;clock();},playing:()=>mode==="shift",canServe:()=>false,stableHeat:()=>mode==="shift"&&state.upgrades.stove,state};
};
})(globalThis);
