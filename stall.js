
"use strict";
(function(root){
const recipes=Object.freeze({
 classic:{name:"原味",icon:"🍡",toppings:["sauce","mayo","bonito"],price:35},
 sea:{name:"海苔",icon:"🌿",toppings:["sauce","nori"],price:40},
 hot:{name:"芥末",icon:"🌶️",toppings:["sauce","mustard"],price:45},
 cheese:{name:"起司",icon:"🧀",toppings:["sauce","cheese"],price:48},
 roe:{name:"明太子",icon:"🟠",toppings:["mayo","mentaiko"],price:52}
});
const names=["小葵","阿岳","小夏","佩佩","阿哲","小羽"], icons=["👩🏻","👨🏻","🧑🏻","👩🏽","👨🏽","🧑🏽"];
const upgrades={stove:{name:"穩火爐具",cost:100},stock:{name:"白芝麻備料",cost:75},decor:{name:"暖光燈籠",cost:85}};
const maxOrders=6, shiftDuration=300;const veg=["cabbage","onion","scallion"];
function init(profile={}){
 const money=Number(profile?.money);
 return {money:Number.isFinite(money)?Math.max(0,Math.min(1e9,Math.floor(money))):0, upgrades:Object.fromEntries(Object.keys(upgrades).map(k=>[k,profile?.upgrades?.[k]===true])), day:Math.max(0,Math.min(99999,Math.floor(Number(profile?.day)||0))), orders:[],prep:Object.fromEntries(veg.map(k=>[k,0])), cuts:Object.fromEntries(veg.map(k=>[k,0])),active:false,remaining:shiftDuration,ended:"",seq:0,wait:0,combo:0,sold:0,missed:0,complaints:0,delta:0};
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
 if(plates.some(p=>!p.turns||Math.min(...p.heat)<5.5||Math.max(...p.heat)>=17.5))return "火候不符：需要兩面都熟，且不能燒焦。";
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
const durations=Object.freeze({2:90,4:120,6:150});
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
 const o={id:i+1,avatar:i%names.length,customer:names[i%names.length],icon:icons[i%icons.length],flavor:first,flavors:details,qty,max:durations[qty],left:s.orders.length?null:durations[qty]};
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
function flavorV2(p){
 if(!p||p.delivered||!p.turns||!(p.fill?.octo>=1)||!p.heat?.length||!Array.isArray(p.dress))return null;
 const heat=p.heat;
 if(heat.some(n=>!Number.isFinite(n))||Math.min(...heat)<5.5||Math.max(...heat)>=15.5)return null;
 const dress=new Set(p.dress);
 for(const [id,recipe] of Object.entries(v2Recipes))if(dress.size===recipe.toppings.length&&recipe.toppings.every(k=>dress.has(k)))return id;
 return null;
}
function matchV2(order,tray){
 if(!order||!Number.isFinite(order.left)||order.left<=0||!Array.isArray(order.flavors)||order.flavors.length!==order.qty||!Array.isArray(tray))return null;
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
 const bill=order.flavors.reduce((sum,k)=>sum+v2Recipes[k].price,0),tip=(order.left/order.max>.45?12:5)+Math.min(s.combo,5)*3;
 for(const p of plates)p.delivered=true;
 s.orders.shift();s.sold++;s.combo++;s.money+=bill+tip;s.delta+=bill+tip;
 activateFront(s,rng);
 return {order,plates,bill,tip,ok:true};
}
const v2=Object.freeze({recipes:v2Recipes,durations,spawn:spawnV2,start:startV2,stop:stopV2,tick:tickV2,flavor:flavorV2,match:matchV2,deliver:deliverV2});
const api={recipes,upgrades,veg,shiftDuration,init,start,tick,cut,serve,assess,buy,v2};root.MarubiStall=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(globalThis);

"use strict";
(function(root){
root.createStallUI=function({stored,persist,onReset,getPan,getPlated,onDelivered,setStatus,sfx,button}){
 const api=root.MarubiStall,V=api.v2,$=id=>document.getElementById(id),tray=getPlated||(()=>getPan().filter(p=>p.served));
 let saved={};try{saved=JSON.parse(stored("counter","{}"))}catch{}
 const state=api.init(saved);let mode="rest",selected=0,key="",elapsed=0,paused=false,checking=false;
 const save=()=>persist("counter",JSON.stringify({money:state.money,upgrades:state.upgrades,day:state.day}));
 const note=text=>{$("stallNotice").textContent=text};
 function clock(){
  const playing=mode==="shift",soon=playing?state.orders[0]:null,seconds=soon?Math.ceil(soon.left):0;
  const stateText=playing?(paused?"營業暫停":"營業中"):"休息中";
  const timeText=playing?(String(Math.floor(seconds/60)).padStart(2,"0")+":"+String(seconds%60).padStart(2,"0")):"不限時";
  $("shiftState").textContent=stateText;$("shiftClock").textContent=timeText;
  const meter=$("shiftMeter");meter.dataset.live=String(Boolean(soon));meter.dataset.urgent=String(Boolean(soon&&soon.left<=30));
  meter.setAttribute("aria-label","正在點餐的客人剩餘時間");meter.setAttribute("aria-valuemax",String(soon?.max??150));
  meter.setAttribute("aria-valuenow",String(seconds));meter.setAttribute("aria-valuetext",stateText+" "+timeText);
  $("shiftFill").style.transform="scaleX("+(soon?Math.max(0,soon.left/soon.max):1)+")";
 }
 const labels={octo:"章魚",sauce:"章魚燒醬",mayo:"美乃滋",bonito:"柴魚片",nori:"海苔粉",mustard:"蜂蜜芥末醬",cheese:"起司醬",mentaiko:"明太子醬",sesame:"白芝麻",cabbage:"高麗菜",onion:"洋蔥",scallion:"青蔥"};
 const dish=r=>r.toppings.map(k=>labels[k]).join("・");
 const flavorsText=o=>{
  const counts={};for(const k of o.flavors)counts[k]=(counts[k]||0)+1;
  return Object.entries(counts).map(([k,n])=>V.recipes[k].name+" × "+n).join("、");
 };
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
 const vegButtons=api.veg.map(k=>{const b=button("");b.dataset.prep=k;b.onclick=()=>{const n=api.cut(state,k);if(n){note(labels[k]+"切好了，已備妥 "+n+" 份。");sfx(510)}else{note("正在切"+labels[k]+"，再按 "+(3-state.cuts[k])+" 下。");sfx(275)}paint()};$("prepButtons")?.append(b);return b});
 const upgradeButtons=Object.keys(api.upgrades).map(k=>{const b=button("");b.dataset.upgrade=k;b.onclick=()=>{if(api.buy(state,k)){save();note("已升級："+api.upgrades[k].name);paint()}};$("upgradeButtons")?.append(b);return b});
 function paint(){
  const playing=mode==="shift";$("stallLive").hidden=!playing;clock();
  $("stage").dataset.guests=String(playing?state.orders.length:0);$("stage").dataset.guestQueue=playing?state.orders.map(o=>o.avatar).join(","):"";$("stage").dataset.lantern=String(state.upgrades.decor);
  const toggle=$("stallStart");toggle.disabled=false;toggle.textContent=playing?"休息中":"開始營業";toggle.setAttribute("aria-label",playing?"切換為休息中":"開始營業");toggle.setAttribute("aria-pressed",String(playing));
  if($("freePlay"))$("freePlay").hidden=true;
  if($("stallStats"))$("stallStats").textContent="營收 $"+state.money+" · 連擊 "+state.combo+" · 完成 "+state.sold+" · 逾時 "+state.missed;
  selected=state.orders[0]?.id??0;
  const next=state.orders.map(o=>o.id).join(",");
  if(next!==key){
   key=next;
   $("queueLine")?.replaceChildren(...state.orders.slice(1).map((o,i)=>{
    const guest=document.createElement("span");guest.className="queued-guest";guest.dataset.queuePlace=String(i+1);guest.setAttribute("role","img");guest.setAttribute("aria-label",o.customer+"，排隊第 "+(i+1)+" 位，尚未開始計時");guest.textContent=o.icon;return guest;
   }));
   $("orderCards").replaceChildren(...state.orders.slice(0,1).map(o=>{
    const b=button(""),r=V.recipes[o.flavor],desc=flavorsText(o);
    b.className="order-ticket";b.dataset.order=o.id;b.dataset.customer=o.avatar;
    const customer=document.createElement("small"),title=document.createElement("strong"),parts=document.createElement("span"),meter=document.createElement("progress"),time=document.createElement("small"),bubble=document.createElement("span"),avatar=document.createElement("span");
    customer.textContent=o.customer+" · #"+o.id;avatar.className="guest-avatar";avatar.textContent=o.icon;avatar.setAttribute("aria-hidden","true");
    bubble.className="order-bubble";title.textContent="數量："+o.qty+" 顆";parts.textContent="口味："+desc;
    b.setAttribute("aria-label",o.customer+"，"+title.textContent+"，"+parts.textContent);
    const dishIcon=document.createElement("i");dishIcon.className="order-food";dishIcon.setAttribute("aria-hidden","true");dishIcon.textContent=r.icon;
    meter.max=o.max;meter.setAttribute("aria-label",o.customer+"的剩餘時間");time.className="patience";
    bubble.append(dishIcon,title,parts);b.append(bubble,avatar,customer,meter,time);
    b.onclick=()=>{selected=o.id;note(o.customer+"：做 "+o.qty+" 顆，"+desc+"。配方可查料理手冊。");paint();checkDelivery()};return b
   }));
  }
  for(const b of $("orderCards").children){
   const o=state.orders.find(o=>o.id===Number(b.dataset.order));
   b.querySelector("progress").value=o.left;b.querySelector(".patience").textContent=Math.ceil(o.left)+" 秒";
   b.setAttribute("aria-pressed",o.id===selected);b.classList.toggle("urgent",o.left<o.max*.24);
  }
  if($("orderEmpty"))$("orderEmpty").hidden=!playing||state.orders.length>0;
  // Exact recipes don't accept unlockable sesame as an extra customer topping.
  const sesame=state.upgrades.stock&&!playing;$("stage").dataset.sesame=String(sesame);
  if($("sesameOption")){$("sesameOption").hidden=!sesame;$("sesameOption").disabled=!sesame;}
  vegButtons.forEach(b=>{const k=b.dataset.prep;b.setAttribute("aria-label","切"+labels[k]+" "+state.cuts[k]+"/3，備料 "+state.prep[k]);if(!b.firstChild){const icon=document.createElement("span"),name=document.createElement("span");icon.textContent=({cabbage:"🥬",onion:"🧅",scallion:"🌱"})[k];name.textContent="切"+labels[k];name.className="side-name";b.append(icon,name);}
   b.dataset.progress=String(state.prep[k]);b.disabled=!state.active;});
  upgradeButtons.forEach(b=>{const k=b.dataset.upgrade,u=api.upgrades[k];b.textContent=u.name+(state.upgrades[k]?" ✓":" $"+u.cost);b.setAttribute("aria-label",b.textContent);b.disabled=state.active||state.upgrades[k]||state.money<u.cost;});
 }
 function switchMode(){
  const playing=mode==="shift",target=playing?"休息中":"開始營業";
  if(!window.confirm("確定切換到「"+target+"」？目前鍋盤與裝盤會清空"+(playing?"，未完成訂單會結束。":"，客人將開始限時點餐。")))return false;
  if(playing){V.stop(state);mode="rest"}else{V.start(state);mode="shift";}
  selected=0;key="";$("orderCards").replaceChildren();onReset();save();if(!playing)sfx("order");
  note(playing?"休息中，不計時。裝盤後可交付評分。":"客人依序從左側排隊，只有正中央正在點餐。");paint();return true;
 }
 $("stallStart").onclick=switchMode;
 if($("freePlay"))$("freePlay").onclick=()=>mode==="shift"&&switchMode();
 function checkDelivery(){
  if(mode!=="shift"||paused||checking)return false;
  checking=true;
  try{
   const o=state.orders[0],r=o&&V.deliver(state,o.id,tray());
   if(!r)return false;
   onDelivered?.(r.plates,r);save();
   note(o.customer+"的訂單已交付！結帳 $"+r.bill+"，小費 $"+r.tip+"。");sfx(740);
   paint();return true;
  }finally{checking=false;}
 }
 function tick(dt){
  if(!state.active||paused)return;
  const orders=state.seq;elapsed+=dt;const ev=V.tick(state,dt);
  if(state.seq>orders)sfx("order");
  if(ev.length){note(ev.map(o=>o.customer).join("、")+"逾時離開了。");sfx(200)}
  if(elapsed>.12||ev.length){elapsed=0;checkDelivery();paint()}
 }
 function useFreeVeg(k){
  if(mode!=="shift"||!api.veg.includes(k))return true;
  if(!state.prep[k]){setStatus("備料不足，請先切"+labels[k]+"。");return false}
  state.prep[k]--;paint();return true;
 }
 function useVeg(p,k){return !p.batter||p.served||useFreeVeg(k);}
 paint();
 return {paint,tick,submit:()=>mode==="shift",switchMode,checkDelivery,useVeg,useFreeVeg,setPaused:(v)=>{paused=v;clock();},playing:()=>mode==="shift",canServe:()=>false,stableHeat:()=>mode==="shift"&&state.upgrades.stove,state};
};
})(globalThis);
