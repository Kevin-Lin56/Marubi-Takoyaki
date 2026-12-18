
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
 if(!veg.includes(k)||s.prep[k]>=12)return 0;
 if(++s.cuts[k]<3)return 0;
 s.cuts[k]=0;s.prep[k]=Math.min(12,s.prep[k]+4);return 4;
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
const api={recipes,upgrades,veg,shiftDuration,init,start,tick,cut,serve,assess,buy};root.MarubiStall=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(globalThis);

"use strict";
(function(root){
root.createStallUI=function({stored,persist,onReset,getPan,setStatus,sfx,button}){
 const api=root.MarubiStall, $=id=>document.getElementById(id);
 let saved={};try{saved=JSON.parse(stored("counter","{}"))}catch{}
 const state=api.init(saved);let mode="free", selected=0, key="", elapsed=0, seenActive=false;
 const save=()=>persist("counter",JSON.stringify({money:state.money,upgrades:state.upgrades,day:state.day}));
 let paused=false;
 function clock(){
  const playing=mode==="shift", seconds=playing?Math.ceil(state.remaining):api.shiftDuration;
  const stateText=!playing?"自由料理":paused&&state.active?"營業暫停":state.active?"營業中":"本班結束";
  const timeText=playing?(String(Math.floor(seconds/60)).padStart(2,"0")+":"+String(seconds%60).padStart(2,"0")):"不限時";
  $("shiftState").textContent=stateText;$("shiftClock").textContent=timeText;
  const meter=$("shiftMeter");meter.dataset.live=String(playing&&state.active);meter.dataset.urgent=String(playing&&state.active&&state.remaining<=30);
  meter.setAttribute("aria-valuenow",String(seconds));meter.setAttribute("aria-valuetext",stateText+" "+timeText);
  $("shiftFill").style.transform="scaleX("+Math.max(0,playing?(state.active?state.remaining/api.shiftDuration:0):1)+")";
 }
 const labels={octo:"章魚",sauce:"章魚燒醬",mayo:"美乃滋",bonito:"柴魚片",nori:"海苔粉",mustard:"蜂蜜芥末",cheese:"起司",mentaiko:"明太子",sesame:"白芝麻",cabbage:"高麗菜",onion:"洋蔥",scallion:"青蔥"};
 const dish=r=>r.toppings.map(k=>labels[k]).join("・");
 $("menuCards").replaceChildren(...Object.values(api.recipes).map(r=>{const box=document.createElement("div");const strong=document.createElement("strong"),small=document.createElement("small");strong.textContent=r.icon+" "+r.name;small.textContent=dish(r);box.append(strong,small);return box}));
 function note(text){$("stallNotice").textContent=text;}
 const vegButtons=api.veg.map(k=>{const b=button("");b.dataset.prep=k;b.onclick=()=>{const n=api.cut(state,k);if(n){note(labels[k]+"切好了，已備妥 "+n+" 份。");sfx(510)}else if(state.prep[k]<12){note("正在切"+labels[k]+"，再按 "+(3-state.cuts[k])+" 下。");sfx(275)}paint()};$("prepButtons").append(b);return b});
 const upgradeButtons=Object.keys(api.upgrades).map(k=>{const b=button("");b.dataset.upgrade=k;b.onclick=()=>{if(api.buy(state,k)){save();note("已升級："+api.upgrades[k].name);paint()}};$("upgradeButtons").append(b);return b});
 function paint(){
  const playing=mode==="shift";$("stallLive").hidden=!playing;clock();
  $("stage").dataset.guests=playing?state.orders.length:0;$("stage").dataset.lantern=String(state.upgrades.decor);
  $("stallStart").disabled=state.active;$("stallStart").textContent=state.active?"營業中":playing?"開始下一班":"開始營業";
  $("freePlay").disabled=state.active||!playing;
  $("stallStats").textContent="營收 $"+state.money+" · 連擊 "+state.combo+" · 完成 "+state.sold+" ／ 6 · 逾時 "+state.missed+" · 客訴 "+state.complaints;
  if(playing&&seenActive&&!state.active){note((state.ended==="time"?"營業時間到。":"本班訂單已處理完。")+"第 "+state.day+" 班結算 $"+state.delta+"，可升級後開始下一班。");save()}
  seenActive=state.active;
  if(!state.orders.some(o=>o.id===selected))selected=state.orders[0]?.id??0;
  const next=state.orders.map(o=>o.id).join(",");
  if(next!==key){
   key=next;$("orderCards").replaceChildren(...state.orders.map(o=>{const b=button("");const recipe=api.recipes[o.flavor];
    b.className="order-ticket";b.dataset.order=o.id;b.dataset.customer=(o.id-1)%6;
    const customer=document.createElement("small"),title=document.createElement("strong"),parts=document.createElement("span"),meter=document.createElement("progress"), time=document.createElement("small"), bubble=document.createElement("span"), avatar=document.createElement("span");
    customer.textContent=o.customer+" · #"+o.id;avatar.className="guest-avatar";avatar.textContent=o.icon;avatar.setAttribute("aria-hidden","true");
    bubble.className="order-bubble";title.textContent="我想要 "+o.qty+" 顆"+recipe.name+"！";b.setAttribute("aria-label",title.textContent);const dishIcon=document.createElement("i");dishIcon.className="order-food";dishIcon.setAttribute("aria-hidden","true");dishIcon.textContent=recipe.icon+" · "+Array(o.qty).fill("●").join("");
    parts.textContent="章魚＋"+dish(recipe);meter.max=o.max;meter.setAttribute("aria-label",o.customer+"的耐心");time.className="patience";
    bubble.append(dishIcon,title,parts);b.append(bubble,avatar,customer,meter,time);b.onclick=()=>{selected=o.id;note("已選 "+o.customer+"：做 "+o.qty+" 顆 "+recipe.name+"。");paint()};return b}));
  }
  for(const b of $("orderCards").children){const o=state.orders.find(o=>o.id===Number(b.dataset.order));const progress=b.querySelector("progress");progress.value=o.left;
   b.querySelector(".patience").textContent="耐心 "+Math.max(0,Math.ceil(o.left))+" 秒";b.setAttribute("aria-pressed",o.id===selected);b.classList.toggle("urgent",o.left<o.max*.24);}
  $("orderEmpty").hidden=state.orders.length>0;
  $("stage").dataset.sesame=String(state.upgrades.stock);$("sesameOption").hidden=!state.upgrades.stock;$("sesameOption").disabled=!state.upgrades.stock;
  vegButtons.forEach(b=>{const k=b.dataset.prep;b.setAttribute("aria-label","切"+labels[k]+" "+state.cuts[k]+"/3，備料 "+state.prep[k]);if(!b.firstChild){const icon=document.createElement("span"),name=document.createElement("span");icon.textContent=({cabbage:"🥬",onion:"🧅",scallion:"🌱"})[k];name.textContent="切"+labels[k];name.className="side-name";b.append(icon,name);}
 b.dataset.progress=String(state.prep[k]);b.disabled=!state.active||state.prep[k]>=12;});
  upgradeButtons.forEach(b=>{const k=b.dataset.upgrade,u=api.upgrades[k];b.textContent=u.name+(state.upgrades[k]?" ✓":" $"+u.cost);b.setAttribute("aria-label",b.textContent);b.disabled=state.active||state.upgrades[k]||state.money<u.cost;});
 }
 $("stallStart").onclick=()=>{if(getPan().some(p=>p.batter||p.oil)&&mode==="free"&&!window.confirm("開始營業會清空目前這一盤，確定嗎？"))return;if(!api.start(state))return;mode="shift";selected=0;onReset();save();note("客人到囉！點訂單，照份數與口味做。");paint()};
 $("freePlay").onclick=()=>{if(state.active)return;mode="free";onReset();note("自由料理不計時。想接單時再開始營業。");paint()};
 function submit(){
  if(mode!=="shift")return false;
  if(!state.active||!selected){note("目前沒有可出餐的客人。");return true;}
  const o=state.orders.find(o=>o.id===selected);
  const pending=api.assess(o,getPan(),state);
  if(pending&&!window.confirm(pending+" 確定送出？客人會退餐。"))return true;
  const r=api.serve(state,selected,getPan());save();if(r.ok){note("出餐成功！結帳 $"+r.bill+"，小費 $"+r.tip+"。");sfx(740)}
  else{note(r.reason+(r.used?" 客訴扣 $"+r.fine+"，連擊歸零。":""));sfx(210)}
  if(r.used)onReset(true);paint();return true;
 }
 function tick(dt){if(!state.active)return;elapsed+=dt;const ev=api.tick(state,dt);if(ev.length&&state.active){note(ev.map(o=>o.customer).join("、")+"等太久離開了，連擊歸零。");sfx(200)}if(elapsed>.12||ev.length||!state.active){elapsed=0;paint()}}
 function useVeg(p,k){
  if(mode!=="shift"||!api.veg.includes(k)||!p.batter||p.served)return true;
  if(!state.prep[k]){setStatus("備料不足，請先到備料區切"+labels[k]+"。");return false}
  if((p.fill[k]||0)<6)state.prep[k]--;paint();return true;
 }
 paint();
 function useFreeVeg(k){
  if(mode!=="shift"||!api.veg.includes(k))return true;
  if(!state.prep[k]){setStatus("備料不足，請先切"+labels[k]+"。");return false}
  state.prep[k]--;paint();return true;
 }
 return {paint,tick,submit,useVeg,useFreeVeg,setPaused:(v)=>{paused=v;clock();},playing:()=>mode==="shift",canServe:()=>state.active&&selected>0,stableHeat:()=>mode==="shift"&&state.upgrades.stove,state};
};
})(globalThis);
