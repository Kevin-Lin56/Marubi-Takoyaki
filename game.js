"use strict";
(()=>{
const $=id=>document.getElementById(id);
 // Touch seasoning taps are resolved before the drag and plated-food routers.
 document.addEventListener("pointerdown",seasonTouchDown,{capture:true,passive:false});
 document.addEventListener("pointermove",seasonTouchMove,{capture:true,passive:false});
 for(const event of ["pointerup","pointercancel","lostpointercapture"])document.addEventListener(event,seasonTouchEnd,{capture:true,passive:false});
 document.addEventListener("pointerdown",touchToolDown,{capture:true,passive:false});
document.addEventListener("pointerdown",platedTouchDown,{capture:true,passive:false});
document.addEventListener("pointermove",touchToolMove,{capture:true,passive:false});
for(const type of ["pointerup","pointercancel","lostpointercapture"])document.addEventListener(type,touchToolEnd,{capture:true,passive:false});
document.addEventListener("click",blockTouchClick,true);
window.addEventListener("blur",cancelTouchDrags);
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&touchDrags.size)cancelTouchDrags();},true);
const gameSurface=target=>target instanceof Element&&target.closest(".app,dialog,#objectGhost");
for(const evt of ["contextmenu","selectstart","dragstart"])document.addEventListener(evt,e=>{if(gameSurface(e.target))e.preventDefault();},true);
document.addEventListener("pointerdown",e=>{
 if(e.pointerType!=="touch"||!gameSurface(e.target))return;
 const s=window.getSelection();
 if(!s?.isCollapsed&&gameSurface(s.anchorNode?.parentElement))s.removeAllRanges();
},true);
const {newPan,step,apply,score,canTurn,turn360,turnDragged,cameraRollFrame,blendOrientation,fromSpin,rotateQ,foodVisibleOffset,panSizzle,skewerContact,skewerDragContact,skewerTap,createPour,createBodies,setpointHeat,MAX_HEAT,PREHEAT,CHAR_HEAT,smoking,DEFAULT_HEAT,panLanding,SCRAPER_RADIUS,cleanPanAt,materials}=window.Takoyaki;
const tools=[["oil","▧","刷油"],["batter","◒","倒麵糊"],["fill","◆","加料"],["half","◐","半翻"],["turn","⟳","燒叉"],["transfer","↘","裝盤叉"],["dress","✦","淋醬"],["clean","▰","橡皮刮刀"]];
const opt={octo:"章魚",cabbage:"高麗菜",onion:"洋蔥",scallion:"青蔥",sauce:"章魚燒醬",mayo:"美乃滋",nori:"海苔粉",bonito:"柴魚片"};
function persist(k,v){try{localStorage.setItem("marubi."+k,v)}catch{}}
function stored(k,def){try{return localStorage.getItem("marubi."+k)||def}catch{return def}}
const mobilePacing=matchMedia("(pointer: coarse)");let frameDeadline=0,diagnosticsAt=0;
 let needleFacing=1,pan=newPan(),active="none",heat=DEFAULT_HEAT,paused=false,finished=false,angle=0,zoom=false,down=null,last=performance.now(),paintAt=0;
const initTray=()=>{const t=newPan();t.plated=Array(8).fill(null);return t;};
pan=initTray();
const plate=$("plate"), wells=$("wells"), status=$("status"), getCount=()=>pan.plated.filter(Boolean).length;
let flow=createPour(Math.random,impactSound), solids=createBodies(Math.random,impactSound), inspected=-1;
const button=(t)=>{let b=document.createElement("button");b.type="button";b.textContent=t;return b};
const wrapNotice=t=>String(t??"").split("\n").map(line=>{
 const chars=Array.from(line),rows=[];for(let i=0;i<chars.length;i+=10)rows.push(chars.slice(i,i+10).join(""));return rows.join("\n");
 }).join("\n");
 const setStatus=t=>{const next=wrapNotice(t);if(status.textContent!==next)status.textContent=next;};
const views=pan.map((p,i)=>{
 const b=button("");b.className="well";b.dataset.i=i;b.innerHTML='<span class="ball" hidden></span><span class="steam"></span><span class="char-smoke" aria-hidden="true"><i></i><i></i><i></i></span>';wells.append(b);
 const d=button("");d.className="serving";d.dataset.i=i;d.addEventListener("click",()=>{if(active==="dress")seasonSlot(i);else if(active==="none")showPlatedInfo(i)});d.innerHTML='<span class="ball" hidden></span>';plate.append(d);return {b,ball:b.firstChild,plate:d,servedBall:d.firstChild};
});
const stage=$("stage"), kitchen=window.Kitchen3D?.initialize(stage,wells,plate);
let yaw=0, stall, effect=null, drag=null, suppress=null, freeStroke=null;
const foodGlyph={octo:"🐙",cabbage:"🥬",onion:"🧅",scallion:"🌱"};
const octoCurve="M19 47c-10-8 0-23 13-17 8 4 9 12 20 14 11 1 18-10 17-24";
const octoSuckers=[[19,47,2],[16,39,2],[21,33,2.5],[28,32,2.8],[34,36,3],[40,43,3],[47,48,3.4],[55,49,3.7],[63,44,3.6],[68,37,3.1],[71,28,3]];
const onionBits=[[22,35,-16],[37,27,13],[51,32,-9],[62,40,17],[41,43,19],[28,49,-7],[54,52,-19],[32,39,26],[46,34,5],[58,27,20]];
const greens=[[23,38,45],[32,29,-35],[41,40,55],[53,33,-18],[65,40,24],[30,49,12],[47,51,43],[56,46,-42],[41,28,-25],[60,29,40],[19,46,-55],[52,23,25],[37,52,5]];
const ingredientArt={
 octo:'<path d="'+octoCurve+'" fill="none" stroke="#542436" stroke-width="15" stroke-linecap="round" transform="translate(0 2)"/><path d="'+octoCurve+'" fill="none" stroke="#9d3a4a" stroke-width="13" stroke-linecap="round"/><path d="'+octoCurve+'" fill="none" stroke="#ed947a" stroke-width="6" stroke-linecap="round" transform="translate(0 -2)"/><ellipse cx="69" cy="20" rx="6" ry="4" fill="#ffe5ce" transform="rotate(12 69 20)"/>'+octoSuckers.map(([x,y,r])=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="#ffe0bc" stroke="#b34c4c"/><circle cx="'+x+'" cy="'+y+'" r="'+(r*.36)+'" fill="#95334c"/>').join(""),
 cabbage:['M14 43l6-12 11 2 4 11-8 9z','M24 33l3-11 15 3 7 10-14 7z','M37 47l5-11 10-2 8 10-7 11z','M50 38l-1-13 13-2 9 11-10 9z','M53 54l8-13 13 2-2 9-10 5z','M25 53l8-13 12 5-4 11z'].map((d,i)=>'<path d="'+d+'" fill="'+["#72aa56","#b9d984","#9ec365","#d6eaa1","#83b96a","#c3dd8d"][i]+'" stroke="#4b763b" stroke-width="1.2" stroke-linejoin="round"/>').join("")+'<path d="M20 39l9 6m4-18 9 7m2 9 8 5m4-19 9 6m-31 12 6 5m22-5 6-2" fill="none" stroke="#edf6bc" stroke-width="1.5" stroke-linecap="round"/>',
 onion:onionBits.map(([x,y,a],i)=>'<g transform="translate('+x+' '+y+') rotate('+a+')"><path d="m-6-4 7-2 6 4-1 6-8 2-5-4z" fill="'+(i%3?'#e9dcc3':'#d6c7ad')+'" stroke="#ac997e" stroke-width="1"/><path d="m-6-4 7-2 6 4-8 3z" fill="#fff8e8"/><path d="m-5-2 4 2 5-1" fill="none" stroke="#f4eacf" stroke-width="1"/></g>').join(""),
 scallion:greens.map(([x,y,a],i)=>'<g transform="translate('+x+' '+y+') rotate('+a+')"><ellipse cy="2" rx="6.4" ry="4.6" fill="#276538"/><ellipse rx="6.4" ry="4.4" fill="'+["#7bc354","#b4dd79","#4ca754"][i%3]+'" stroke="#c6ef8c"/><ellipse rx="2.8" ry="1.8" fill="#2b6f40"/></g>').join("")
};
function stockArt(key){const span=document.createElement("span");span.className="stock-art";span.setAttribute("aria-hidden","true");span.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 86 68" focusable="false"><ellipse cx="43" cy="55" rx="34" ry="10" fill="#221421" opacity=".35"/>'+ingredientArt[key]+'</svg>';return span;}
const propGlyph={oil:"🫗",batter:"🥛",sauce:"🍶",mayo:"🥚",nori:"🌿",bonito:"🐟",mustard:"🌕",cheese:"🧀",mentaiko:"🟠",sesame:"◌"};
function oilArt(){
 const a=document.createElement("span");a.className="oil-art";a.setAttribute("aria-hidden","true");
 a.innerHTML='<svg viewBox="0 0 48 60" aria-hidden="true"><path d="M14 4h20q4 0 4 4v26H10V8q0-4 4-4" fill="var(--skin-brush,#261e1c)" stroke="var(--skin-brush-trim,#513d34)" stroke-width="2"/><path d="M14 7v23M17 7v10" stroke="var(--skin-brush-trim,#846c5a)" stroke-width="2" stroke-linecap="round"/><rect x="8" y="31" width="32" height="8" rx="3" fill="#362a24"/><circle cx="28" cy="24" r="2.2" fill="#d9dbd7"/><path d="M11 39h26l10.4 16q-23.4 4-46.8 0Z" fill="#f0dfb8" stroke="#b99d78"/>'+Array.from({length:21},(_,i)=>'<path d="M'+(11+i*1.30)+' 39 Q'+(6+i*1.80)+' 48 '+(.6+i*2.34)+' '+(55+Math.sin(i*2)*1.4)+'" stroke="'+(i%3===0?"#9d754b":"#b69a6b")+'" stroke-width=".58" stroke-linecap="round" fill="none"/>').join("")+'</svg>';return a;
}
function needleIcon(double=false){
 const span=document.createElement("span");span.className="needle-icon";span.setAttribute("aria-hidden","true");
 span.innerHTML='<svg viewBox="-13 -41 80 56" xmlns="http://www.w3.org/2000/svg" focusable="false"><path d="M-11 6L26-14" stroke="#2b1309" stroke-width="13" stroke-linecap="round"/><path d="M-11 5L24-14" stroke="var(--skin-fork-handle,#62351f)" stroke-width="10" stroke-linecap="round"/><path d="M-10 2L22-15" stroke="var(--skin-fork-trim,#a56b3d)" stroke-width="2" stroke-linecap="round"/><path d="M23-14L29-17" stroke="#8a9aa8" stroke-width="7"/><path d="M27-19L60-32L29-14Z" fill="#8a9fae"/><path d="M28-18L60-32L29-16Z" fill="#f2fbff"/><circle class="needle-touch" cx="60" cy="-32" r="4"/></svg>';
 if(double)span.querySelector("svg").insertAdjacentHTML("beforeend",'<path d="M25-12L58-23L30-9Z" fill="#a8bfcc"/><path d="M29-13L58-23L33-12Z" fill="#f2fbff"/>');return span;
}
const controls=tools.filter(([id])=>id!=="half").flatMap(([id,ico,name])=>id==="turn"?[1,-1].map(face=>[id,ico,name,face]):[[id,ico,name,0]]).map(([id,ico,name,face])=>{
 const b=button("");b.dataset.tool=id;b.setAttribute("aria-label",face?name+"，針尖朝"+(face<0?"左":"右"):name);if(face)b.dataset.facing=String(face);b.innerHTML='<span class="toolicon" aria-hidden="true">'+ico+'</span><span class="toolname">'+name+'</span>';if(id==="turn"||id==="half"||id==="transfer")b.querySelector(".toolicon").replaceChildren(needleIcon(id==="transfer"));if(id==="oil")b.querySelector(".toolicon").replaceChildren(oilArt());if(id==="clean")b.querySelector(".toolicon").innerHTML= '<svg viewBox="0 0 74 38" width="48" aria-hidden="true" focusable="false"><path d="M25 13h40a7 7 0 0 1 0 14H25Z M63 17a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" fill="var(--skin-scraper,#77bccb)" stroke="var(--skin-scraper-trim,#3d8295)" fill-rule="evenodd" stroke-width="1.4"/><path d="M4 6h22a5 5 0 0 1 5 5v15a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6V8q0-2 2-2" fill="#f8f6ec" stroke="#b9bdba" stroke-width="1.3"/><path d="M6 9h19M6 11v13m27-9h27" fill="none" stroke="#fff" stroke-width="1.5"/></svg>';(id==="transfer"?$("rightTools"):$("tools")).append(b);return b;
});
const ingredientTiles=$("ingredientTiles");const filling=$("filling");const colorsByIngredient={octo:"#d17a86",cabbage:"#bbcf67",onion:"#e4cbaa",scallion:"#62a269"};
const ingredientButtons=Array.from(filling.options,option=>{const b=button(option.textContent);b.dataset.ingredient=option.value;b.style.setProperty("--ingredient",colorsByIngredient[option.value]);
 b.onclick=()=>{filling.value=option.value;syncIngredient();setTool("fill");setStatus("已選 "+option.textContent+"，點擊或拖到鍋面加入。");};ingredientTiles.append(b);return b;});
function syncIngredient(){ingredientButtons.forEach(b=>b.setAttribute("aria-pressed",b.dataset.ingredient===filling.value));syncStock();}
filling.addEventListener("change",syncIngredient);syncIngredient();ingredientTiles.classList.add("ready");filling.closest(".selector-state").hidden=true;
const condiment=$("garnish"), keys=Array.from(condiment.options,o=>o.value);
const labelFor=Object.fromEntries(Array.from(condiment.options,o=>[o.value,o.textContent]));
const shellColors={oil:"#e8ba48",batter:"#e5d0a0",sauce:"#995238",mayo:"#ecd88a",nori:"#508654",bonito:"#e49c73",mustard:"#eca539",cheese:"#f3b850",mentaiko:"#e97772",sesame:"#d8c3a4"};
const propViews=[];
function propArt(k){
 const a=document.createElement("span");a.className="prop-art";a.setAttribute("aria-hidden","true");
 const color=shellColors[k]||"#dbb66f", cap={batter:"#ac473d",sauce:"#983d30",mayo:"#a72e31",mustard:"#537849",nori:"#3f7653",bonito:"#b97a4d",sesame:"#9a825d"}[k]||color;
 let icon;
 if(k==="bonito")icon='<ellipse cx="24" cy="40" rx="22" ry="12" fill="#75918c"/><ellipse cx="24" cy="37" rx="22" ry="8" fill="#e7d4bc"/>'+Array.from({length:12},(_,i)=>'<path d="M'+(8+i*2)+' '+(36-i%4*2)+'q-2-10 6-9t1 6" fill="none" stroke="'+["#9e5c41","#f6ba94","#ca8764"][i%3]+'" stroke-width="2.8"/>').join("");
 else if(k==="cheese")icon='<path d="M11 5h26l-3 40H14z" fill="#f4bf18" stroke="#986a20"/><path d="M11 6h26M15 12h18" stroke="#ffda5b" stroke-width="2"/><path d="M16 25l14-6 4 13H16z" fill="#fff09a"/><rect x="15" y="43" width="18" height="10" rx="2" fill="#c52e3f"/>';
 else if(k==="mayo"||k==="sauce"){const mayo=k==="mayo";icon='<rect x="16" y="4" width="16" height="11" rx="2" fill="'+(mayo?"#164e9c":"#c7312c")+'"/><path d="M16 14h16q9 4 9 14l-'+(mayo?0:3)+' 22q0 5-5 5H13q-5 0-5-5V28q0-10 8-14z" fill="'+(mayo?"#f7e2a9":"#34201d")+'"/><path d="M10 29q14-8 29 0v15q-14 7-29 0z" fill="'+(mayo?"#174c8a":"#a82726")+'"/><rect x="15" y="32" width="18" height="7" rx="2" fill="'+(mayo?"#eebf4c":"#d8a772")+'"/><path d="M13 20v27" stroke="#fff7db" opacity=".42" stroke-width="2"/>'}
 else if(["mentaiko"].includes(k))icon='<path d="M5 34h38l-4 14q-2 5-7 5H16q-5 0-7-5z" fill="'+cap+'"/><ellipse cx="24" cy="34" rx="19" ry="8" fill="'+color+'" stroke="#f1d6b5"/><path d="m24 33 15-20" stroke="#c69b6e" stroke-width="3"/>';
 else if(["nori","bonito","sesame"].includes(k))icon='<rect x="10" y="15" width="28" height="36" rx="7" fill="'+color+'"/><rect x="9" y="12" width="30" height="12" rx="5" fill="'+cap+'"/><path d="M15 31v11" stroke="#fff4d3" opacity=".55" stroke-width="2"/>';
 else icon='<path d="M16 14h16l-4-7V3h-8v4Z" fill="'+cap+'"/><path fill="'+color+'" stroke="#735135" stroke-width="1.3" d="M15 18q3-8 9-8t9 8l7 8 1 28q0 4-6 4H13q-6 0-6-4l1-28z"/><path d="M12 35h26v14H12z" fill="#f6ecd1" opacity=".88"/><path d="M14 28v23" stroke="#fffae6" stroke-width="2" opacity=".62"/>';
 a.innerHTML='<svg viewBox="0 0 48 60" aria-hidden="true">'+icon+'</svg>';return a;
}
function propButton(k,name,parent,overlay=false){
 const b=button(propGlyph[k]||"▣");b.setAttribute("aria-label",name);b.className="shelf-prop";b.dataset.prop=k;b.replaceChildren(k==="oil"?oilArt():propArt(k));const cap=document.createElement("span");cap.className="side-name";cap.textContent=name;b.append(cap);b.style.setProperty("--prop-color",shellColors[k]);
 b.dataset.shape=(["nori","bonito","sesame"].includes(k)?"jar":["cheese","mentaiko"].includes(k)?"cup":"bottle");
 if(overlay)b.classList.add("floating-prop");
 b.onclick=()=>{if(k==="oil"||k==="batter")return;
  clearPickup();condiment.value=k;setTool("dress");setStatus("已選 "+name+"，點裝盤處的章魚燒加入。");};
 parent.append(b);propViews.push(b);
}
for(const [key,label] of [["oil","抹油刷"],["batter","麵糊"]]){
 propButton(key,label,$("propButtons"),true);
}
for(const k of keys)propButton(k,labelFor[k],$("seasoningButtons"));
const seasoningGlow=document.createElementNS("http://www.w3.org/2000/svg","svg");
seasoningGlow.id="seasoningGlow";
seasoningGlow.setAttribute("aria-hidden","true");
seasoningGlow.setAttribute("preserveAspectRatio","none");
seasoningGlow.hidden=true;seasoningGlow.style.display="none";stage.append(seasoningGlow);
let glowKey="",fallbackGlows=[];
function updateSeasoningGlow(){
 const near=$("nearbyStock"),chosen=new Set(),fallback=new Set();
 function add(source){
  if(!source)return;
  const d=source.dataset;
  const selector=d.stock||d.ingredient?'[data-stock="'+(d.stock||d.ingredient)+'"]':d.prop?'[data-prop="'+d.prop+'"]':d.facing?'[data-facing="'+d.facing+'"]':d.tool==="clean"?'[data-scene-clean]':d.tool?'[data-tool="'+d.tool+'"]':null;
  const match=selector&&near.querySelector(selector);
  if(match&&!match.disabled&&!match.classList.contains("hand-away"))chosen.add(match);
  if(!source.classList.contains("hand-away"))fallback.add(source);
 }
 if(active==="fill")add(near.querySelector('[data-stock="'+filling.value+'"]'));
 else if(active==="dress")add(near.querySelector('[data-prop="'+condiment.value+'"]'));
 else if(active==="turn")add(near.querySelector('[data-facing="'+needleFacing+'"]'));
 else if(active==="clean")add(near.querySelector("[data-scene-clean]"));
 else if(active==="transfer")add(near.querySelector('[data-tool="transfer"]'));
 else if(active==="oil"||active==="batter")add(near.querySelector('[data-prop="'+active+'"]'));
 if(drag&&!drag.moved)add(drag.source);
 if(guidePinned)add(guidePinned.anchor);
 for(const d of touchDrags.values())if(!d.moved)add(d.source);
 if(stage.dataset.renderer!=="webgl"){
  for(const b of fallbackGlows)if(!fallback.has(b))delete b.dataset.selectionGlow;
  fallbackGlows=[...fallback];for(const b of fallbackGlows)b.dataset.selectionGlow="true";
 }else{for(const b of fallbackGlows)delete b.dataset.selectionGlow;fallbackGlows=[];}
 const outlines=stage.dataset.renderer==="webgl"?[...chosen].filter(b=>b.dataset.glowPoints).map(b=>({points:b.dataset.glowPoints,kind:b.dataset.stock?"stock":"tool"})):[];
 const width=stage.dataset.outlineWidth||"0",height=stage.dataset.outlineHeight||"0",token=outlines.length?JSON.stringify([width,height,outlines]):"";
 if(token===glowKey)return;glowKey=token;
 if(!token){seasoningGlow.hidden=true;seasoningGlow.style.display="none";seasoningGlow.replaceChildren();return;}
 seasoningGlow.setAttribute("viewBox","0 0 "+width+" "+height);
 const children=outlines.map(o=>{const polygon=document.createElementNS(seasoningGlow.namespaceURI,"polygon");polygon.setAttribute("points",o.points);polygon.dataset.kind=o.kind;return polygon;});
 seasoningGlow.replaceChildren(...children);seasoningGlow.style.display="block";seasoningGlow.hidden=false;
}
function updateProps(){
 const seasoning=active==="dress"?condiment.value:"";
 if((stage.dataset.seasonPicked||"")!==seasoning){stage.dataset.seasonPicked=seasoning;stage.dataset.seasonPickedAt=String(performance.now());}
 for(const b of propViews){const k=b.dataset.prop, dress=keys.includes(k);
  const pressed=(dress?active==="dress"&&condiment.value===k:active===k);
  if(b.getAttribute("aria-pressed")!==String(pressed))b.setAttribute("aria-pressed",pressed);
 }
 updateSeasoningGlow();
}
condiment.addEventListener("change",()=>setTool("dress"));
const dials=[$("heatDial"),$("grillDial")];
function angleFrom(e,control){
 const r=window.MarubiView.rect(control),x=window.MarubiView.x(e)-(r.left+r.width/2),y=window.MarubiView.y(e)-(r.top+r.height/2);
 return x*x+y*y<Math.max(12,r.width*r.width*.023)?null:Math.atan2(x,-y)*180/Math.PI;
}
const heatOutputs=() => [$("grillHeatReading"),$("heatReading"),$("heatIndicator")];
function dialPreview(value,preview){
 for(const control of dials){
  control.style.setProperty("--angle",(value/MAX_HEAT*180-90)+"deg");
  control.dataset.preview=String(preview);
 }
 for(const output of heatOutputs()){output.textContent=value+"°C";output.dataset.preview=String(preview);}
}
for(const control of dials){
 let grip=null;
 const finish=(commit)=>{
  if(!grip)return;
  const value=commit&&grip.moved?grip.value:heat;grip=null;setHeat(value);
 };
 control.addEventListener("pointerdown",e=>{
  if(e.button!==0||!e.isPrimary||grip)return;
  e.preventDefault();e.stopPropagation();clearPickup();stopNeedle();
  const angle=angleFrom(e,control),width=window.MarubiView.rect(control).width;
  grip={id:e.pointerId,last:angle,x:window.MarubiView.x(e),y:window.MarubiView.y(e),start:heat,value:heat,width,delta:0,linear:angle===null,moved:false};
  control.setPointerCapture(e.pointerId);control.focus({preventScroll:true});
 });
 control.addEventListener("pointermove",e=>{
  if(grip?.id!==e.pointerId)return;
  const g=grip,dx=window.MarubiView.x(e)-g.x,dy=window.MarubiView.y(e)-g.y;
  if(!g.moved&&Math.hypot(dx,dy)<3)return;
  g.moved=true;
  if(g.linear)g.delta=(dx-dy)*108/Math.max(32,g.width);
  else{
   const a=angleFrom(e,control);
   if(a!==null&&g.last!==null)g.delta+=(a-g.last+540)%360-180;
   g.last=a;
  }
  g.value=Math.round(setpointHeat(g.start+g.delta*MAX_HEAT/180));
  dialPreview(g.value,true);
 });
 control.addEventListener("pointerup",e=>{if(grip?.id===e.pointerId)finish(true);});
 for(const evt of ["pointercancel","lostpointercapture"])control.addEventListener(evt,e=>{if(grip?.id===e.pointerId)finish(false);});
 window.addEventListener("blur",()=>finish(false));
 control.addEventListener("keydown",e=>{
  const delta=e.shiftKey?10:1,dir={ArrowRight:delta,ArrowUp:delta,ArrowLeft:-delta,ArrowDown:-delta,PageUp:15,PageDown:-15};
  if(e.key==="Escape"&&grip){e.preventDefault();finish(false);}
  else if(e.key==="Home"||e.key==="End"){e.preventDefault();finish(false);setHeat(e.key==="Home"?0:MAX_HEAT);}
  else if(Object.hasOwn(dir,e.key)){e.preventDefault();finish(false);setHeat(heat+dir[e.key]);}
 });
}
$("heatOff").onclick=()=>setHeat(0);$("heatPreheat").onclick=()=>setHeat(PREHEAT);$("heatMax").onclick=()=>setHeat(MAX_HEAT);
for(const option of filling.options){const hotspot=button("");hotspot.append(stockArt(option.value));hotspot.setAttribute("aria-label",option.textContent);const title=document.createElement("span");title.className="side-name";title.textContent=option.textContent;hotspot.append(title);hotspot.dataset.stock=option.value;hotspot.onclick=()=>ingredientButtons.find(x=>x.dataset.ingredient===option.value).click();$("stockHotspots").append(hotspot);const near=hotspot.cloneNode(true);near.classList.add("scene-bin");near.querySelector(".side-name").remove();near.onclick=hotspot.onclick;$("nearbyStock").append(near);

}
for(const [key,label] of [["oil","抹油刷"],["batter","麵糊"],...keys.map(k=>[k,labelFor[k]])]){
 propButton(key,label,$("nearbyStock"));const b=propViews.at(-1);b.classList.add("scene-prop");b.removeAttribute("style");
}
for(const facing of [1,-1]){
 const b=button("");b.dataset.tool="turn";b.dataset.facing=String(facing);b.className="scene-fork";
 b.setAttribute("aria-label","燒叉，"+(facing>0?"左側":"右側"));b.append(needleIcon());$("nearbyStock").append(b);
}


const binTarget=button("");
binTarget.dataset.trash="";binTarget.setAttribute("aria-label","垃圾桶");binTarget.tabIndex=-1;
binTarget.innerHTML='<svg viewBox="0 0 48 55" aria-hidden="true"><path d="M6 12l4 33c1 10 28 10 29 0l3-33z" fill="var(--skin-bin,#356355)" stroke="#172c27" stroke-width="2"/><path d="m15 25 1 18m8-17v18m9-19-1 18" stroke="#6b9c87" stroke-width="2" stroke-linecap="round"/><ellipse cx="24" cy="13" rx="20" ry="9" fill="#182e27" stroke="var(--skin-bin-trim,#80aa9b)" stroke-width="3"/></svg>';
$("nearbyStock").append(binTarget);
const tableTransfer=button("");
tableTransfer.dataset.tool="transfer";tableTransfer.className="scene-fork scene-transfer";tableTransfer.setAttribute("aria-label","裝盤叉");$("nearbyStock").append(tableTransfer);
const tableScraper=button("");
tableScraper.dataset.sceneClean="";tableScraper.dataset.tool="clean";
tableScraper.setAttribute("aria-label","橡皮刮刀");
$("nearbyStock").append(tableScraper);
function syncStock(){document.querySelectorAll("[data-stock]").forEach(b=>b.setAttribute("aria-pressed",active==="fill"&&b.dataset.stock===filling.value));const selection=active==="fill"?filling.value:"";
 if((stage.dataset.selectedStock||"")!==selection){
  stage.dataset.stockPickedAt=String(performance.now());
 }
 stage.dataset.selectedStock=selection;}
function setTool(t,face=0){if(active!==t){down=null;freeStroke=null;}if(active==="clean"&&t!==active)endScrub();if(isNeedle(active)&&(active!==t||(face&&face!==needleFacing)))stopNeedle();if(active!==t&&handBottle&&(active==="clean"||isNeedle(active))){handBottle=null;setHandMarker();}if(face)needleFacing=face;if(t!==active&&t!=="none")sfx("pick:"+t);active=t;updateProps();syncStock();[...controls,...document.querySelectorAll(".scene-fork,[data-scene-clean]")].forEach(b=>b.setAttribute("aria-pressed",b.dataset.tool===t&&(!b.dataset.facing||Number(b.dataset.facing)===needleFacing)));setStatus({none:"未選取道具。請先拿起工具或食材。",oil:"刷油：按住或拖過任何鍋面，薄油會留在落點。",batter:"倒麵糊：按住可持續倒，麵糊不會用完；翻煎中也能補漿。",fill:"加料：選料後拖入鍋盤，翻煎中也能繼續加。",half:"半翻：麵糊定型後用籤翻到側面，即可補漿，再完整翻面。",turn:"拖動燒叉，用尖端翻動已定型的麵糊。",transfer:"拖動裝盤叉，叉尖碰到成形的章魚燒後移到裝盤處空格。",clean:"橡皮刮刀：按住拖過要清理的鍋面，未擦到的食材會保留。",dress:"選擇調味料後，只能點裝盤處的章魚燒加入。"}[t])}
function setHeat(i){
 const prev=heat,c=heat=Math.round(setpointHeat(i)), fraction=c/MAX_HEAT;if(c!==prev)sfx("heat");
 const name=c===0?"熄火":c<=24?"未達室溫":c<160?"小火":c<=200?"中火":c<230?"預熱／大火":"強火";
 for(const control of dials){
  control.style.setProperty("--amount",(fraction*100)+"%");
  control.setAttribute("aria-valuenow",c);control.setAttribute("aria-valuetext","設定 "+c+" 攝氏度，"+name);
 }
 dialPreview(c,false);$("heatText").textContent=name;
 $("hotbar").dataset.lit=String(c>0);stage.style.setProperty("--fire",fraction);
}
document.addEventListener("keydown",e=>{if(e.shiftKey&&e.code==="KeyF"&&!/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)){e.preventDefault();setPause(!paused);}});
$("left").onclick=()=>{angle=Math.max(-42,angle-12);$("assembly").style.setProperty("--yaw",angle+"deg")};
$("right").onclick=()=>{angle=Math.min(42,angle+12);$("assembly").style.setProperty("--yaw",angle+"deg")};
$("zoom").onclick=()=>{zoom=!zoom;$("zoom").setAttribute("aria-pressed",zoom);$("assembly").style.setProperty("--zoom",zoom?"1.1":"1")};
const audioState={sound:stored("sound","off")==="on",music:stored("music","off")==="on"};
let audio,musicTimer,musicBus,sfxBus,sizzleBus,nextBeat=0,beatIndex=0,nextHiss=0,hissMeasure=0,hissStrength=0,hissCount=0;
const lastSound=new Map();
const progressions=[[57,60,64,67],[53,57,60,64],[50,53,57,60],[52,55,59,62]];
const melody=[2,-1,3,2,1,-1,0,-1,1,-1,2,3,2,-1,1,-1,2,-1,1,0,3,-1,2,-1,1,-1,2,1,0,-1,2,-1];
const recordedFX=new Map();let readingFX=false;
function decodeRecordedFX(){
 if(readingFX||!window.KitchenAudio||!audio)return;
 readingFX=true;
 for(const [key,encoded] of Object.entries(window.KitchenAudio)){
  try{
   const buffer=Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0)).buffer;
   audio.decodeAudioData(buffer,b=>{recordedFX.set(key,b);stage.dataset.recordedFx=String(recordedFX.size);},()=>{});
  }catch{}
 }
}
function sampleSound(key,t,span,volume,bus=sfxBus,rate=1){
 const buffer=recordedFX.get(key);if(!buffer||!bus)return false;
 const n=audio.createBufferSource(),g=audio.createGain();
 n.buffer=buffer;n.playbackRate.value=rate;
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(volume,t+Math.min(.024,span*.22));
 g.gain.setValueAtTime(volume,t+span*.59);g.gain.linearRampToValueAtTime(.0001,t+span);
 n.connect(g);g.connect(bus);n.onended=()=>{n.disconnect();g.disconnect();};
 const at=key==="chop"?0:Math.random()*Math.max(0,buffer.duration-span*rate-.07);
 n.start(t,at);n.stop(t+span+.004);return true;
}
function openAudio(){
 if(!audioState.music&&!audioState.sound)return;
 try{
  if(!audio){
   audio=new (window.AudioContext||window.webkitAudioContext)();
   musicBus=audio.createGain();musicBus.gain.value=audioState.music?.58:0;musicBus.connect(audio.destination);
   sfxBus=audio.createGain();sfxBus.gain.value=audioState.sound?.77:0;sfxBus.connect(audio.destination);
   sizzleBus=audio.createGain();sizzleBus.gain.value=0;sizzleBus.connect(sfxBus);
  }
  if(audioState.sound)decodeRecordedFX();
  if(audio.state!=="running")audio.resume().then(scheduleMusic).catch(()=>{});
  return audio;
 }catch{}
}
function tone(freq,end,at,span,volume,bus,type="sine"){
 if(!bus)return;
 const o=audio.createOscillator(),g=audio.createGain();
 o.type=type;o.frequency.setValueAtTime(freq,at);o.frequency.exponentialRampToValueAtTime(end,at+span);
 g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(volume,at+.012);
 g.gain.exponentialRampToValueAtTime(.0001,at+span);
 o.connect(g);g.connect(bus);o.onended=()=>{o.disconnect();g.disconnect();};
 o.start(at);o.stop(at+span+.02);
}
function noteHz(n){return 440*2**((n-69)/12);}
function scheduleMusic(){
 if(!audio||audio.state!=="running"||!audioState.music||paused||document.hidden||musicTimer)return;
 nextBeat=audio.currentTime+.04;
 const tick=()=>{
  if(!audioState.music||paused||document.hidden||audio.state!=="running"){musicTimer=null;return;}
  if(nextBeat<audio.currentTime)nextBeat=audio.currentTime+.025;
  while(nextBeat<audio.currentTime+.14){
   const beat=beatIndex++%32, c=progressions[beat>>3], accent=beat%8;
   if(accent===0||accent===4)tone(noteHz(c[0]-12),noteHz(c[0]-12),nextBeat,.52,.052,musicBus,"triangle");
   if(accent%2===0)tone(noteHz(c[accent/2]),noteHz(c[accent/2]),nextBeat,.32,.035,musicBus);
   const m=melody[beat];if(m>=0){const f=noteHz(c[m]+12);tone(f,f,nextBeat,.30,.041,musicBus,"triangle");tone(f*2,f*2,nextBeat,.16,.009,musicBus);}
   nextBeat+=.315+(beat%2===0?.026:-.026);
  }
  musicTimer=setTimeout(tick,55);
 };
 tick();
}
function syncAudio(){
 if(audio){
  const t=audio.currentTime;
  musicBus.gain.setTargetAtTime(audioState.music&&!paused&&!document.hidden?.58:0,t,.025);
  if(!audioState.sound||paused||finished||document.hidden)sizzleBus?.gain.setTargetAtTime(0,t,.022);
  sfxBus.gain.setTargetAtTime(audioState.sound&&!document.hidden?.77:0,t,.012);
 }
 if((paused||document.hidden||!audioState.music)&&musicTimer){clearTimeout(musicTimer);musicTimer=null;}
 else scheduleMusic();
}
function noise(at,span,volume,low,high,bus=sfxBus){
 const len=Math.ceil(audio.sampleRate*span),b=audio.createBuffer(1,len,audio.sampleRate),data=b.getChannelData(0);
 for(let i=0;i<len;i++)data[i]=Math.random()*2-1;
 const n=audio.createBufferSource(),hp=audio.createBiquadFilter(),lp=audio.createBiquadFilter(),g=audio.createGain();
 n.buffer=b;hp.type="highpass";hp.frequency.value=low;lp.type="lowpass";lp.frequency.value=high;
 g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(volume,at+.012);g.gain.exponentialRampToValueAtTime(.0001,at+span);
 n.connect(hp);hp.connect(lp);lp.connect(g);g.connect(bus);
 n.onended=()=>[n,hp,lp,g].forEach(x=>x.disconnect());n.start(at);
}
const fxMaterials={
 octo:[235,.92,390,1900],cabbage:[405,.61,1080,4500],onion:[480,.74,1200,5200],scallion:[620,.47,1500,5900],
 batter:[136,.84,100,1070],oil:[215,.53,280,1550],sauce:[156,.79,150,1020],mayo:[178,.74,210,1280],
 cheese:[321,.52,920,2750],nori:[530,.42,1600,4700],bonito:[448,.39,1370,3700],mustard:[228,.61,280,1390],
 mentaiko:[287,.67,790,3300],sesame:[760,.48,2100,6600]
};
const sfxAliases={540:"plate",740:"served",275:"chop",510:"prep-ready",210:"order-error",200:"order-late",440:"enable"};
let fxWindow=0,fxCount=0;
function impactSound(material,surface,strength){
 sfx("impact:"+surface+":"+material,strength);
}
function sfx(event,strength=.7){
 if(!audioState.sound||!audio||audio.state!=="running"||document.hidden)return;
 const t=audio.currentTime, id=sfxAliases[event]||event,[kind, detail, material]=String(id).split(":");
 const cooldown={pour:.24,brush:.14,clean:.125,impact:.072,heat:.10}[kind]??.075;
 if(t-(lastSound.get(id)??-1)<cooldown)return;
 if(t-fxWindow>.12){fxWindow=t;fxCount=0;}
 if(fxCount>=5)return;
 fxCount++;lastSound.set(id,t);
 const amount=.36+Math.max(0,Math.min(1,Number(strength)||0))*.64;
 const pitch=1+(Math.random()-.50)*.105;
 const tap=(f,end,offset,length,volume,type="sine")=>tone(f*pitch,end*pitch,t+offset,length,volume*amount,sfxBus,type);
 const grit=(delay,length,gain,lo,hi)=>noise(t+delay,length,gain*amount,lo,hi);
 if(kind==="impact"){
  const [hz,gain,lo,hi]=fxMaterials[material]||[430,.50,800,3500], liquid=materials[material]?.phase==="liquid"||material==="batter"||material==="oil";
  if(detail==="batter"||detail==="oil"||liquid){tap(hz*.79,hz*.38,0,.10,.081*gain);grit(.004,.10,.058*gain,lo*.70,hi*.68);}
  else if(detail==="iron"){tap(hz,hz*.72,0,.075,.045*gain,"triangle");tap(1550,1350,.006,.07,.043*gain);grit(0,.052,.045*gain,lo,hi);}
  else {tap(hz*.92,hz*.61,0,.055,.037*gain);grit(0,.06,.062*gain,lo,hi);}
 }else if(kind==="pour"){if(sampleSound("pour",t,.25,.26*amount,sfxBus,pitch))return;grit(0,.21,.077,115,990);tap(183,87,.002,.13,.044);tap(226,142,.057,.079,.034);tap(156,73,.122,.093,.035);}
 else if(kind==="brush"){grit(0,.10,.057,760,3180);grit(.035,.085,.032,420,1720);}
 else if(kind==="clean"){grit(0,.13,.080,270,1630);tap(241,111,.002,.08,.025,"triangle");grit(.051,.088,.043,650,2500);}
 else if(kind==="pick"||kind==="put"){
  const metal=detail==="turn"||detail==="half",soft=detail==="oil"||detail==="clean";
  tap(metal?1340:soft?316:505,metal?1090:soft?228:318,0,.070,kind==="put"?.059:.044,metal?"sine":"triangle");
  grit(.007,.050,.034,metal?1770:540,metal?4700:1900);
 }else if(kind==="ingredient"||kind==="season"){
  const [hz,gain,lo,hi]=fxMaterials[detail]||fxMaterials.sauce;
  grit(0,.097,.073*gain,lo,hi);tap(hz,hz*.73,.024,.068,.031*gain);
 }else if(kind==="heat"){tap(590,400,0,.033,.045,"triangle");grit(.004,.034,.033,1760,5100);}
 else if(kind==="plate"){tap(248,129,0,.13,.084,"triangle");tap(560,401,.019,.092,.031);grit(0,.055,.039,360,2180);}
 else if(kind==="chop"||kind==="prep-ready"){if(!sampleSound("chop",t,.30,.34*amount,sfxBus,pitch)){tap(235,108,0,.064,.070,"triangle");grit(.001,.056,.060,1080,4610);}if(kind==="prep-ready")tap(880,780,.061,.12,.046);}
 else if(kind==="served"||kind==="order"){(kind==="served"?[72,76,79,84]:[76,81]).forEach((n,i)=>tap(noteHz(n),noteHz(n)*.996,i*.053,.20,.051,"triangle"));}
 else if(kind==="discard"){tap(148,63,0,.112,.10,"triangle");grit(.025,.071,.055,240,1950);tap(360,182,.046,.065,.025);}
 else if(kind==="order-error"||kind==="order-late"){tap(360,241,0,.10,.062,"triangle");tap(262,190,.084,.155,.057,"triangle");}
 else if(kind==="reset"||kind==="pause"){tap(411,286,0,.125,.038);}
 else if(kind==="enable"){tap(660,635,0,.105,.047);tap(880,852,.053,.12,.047);}
}
function updateSizzle(now){
 if(now>=hissMeasure){
  hissMeasure=now+120;
  hissStrength=panSizzle(pan,flow.state,solids.surface);
  stage.dataset.sizzleStrength=hissStrength.toFixed(3);
 }
 if(!audioState.sound||!audio||audio.state!=="running"||!sizzleBus||!hissStrength||paused||finished||document.hidden){
  if(sizzleBus&&audio?.state==="running")sizzleBus.gain.setTargetAtTime(0,audio.currentTime,.045);
  nextHiss=0;return;
 }
 const si=hissStrength,t=audio.currentTime;
 if(t<nextHiss)return;
 const breath=.41-.135*si+(Math.random()-.5)*.054;
 nextHiss=t+.90-.42*si+Math.random()*.13;
 sizzleBus.gain.setTargetAtTime(.26+.64*si,t,.04);
 if(!sampleSound("sizzle",t,breath,.22+.25*si,sizzleBus,.88+.18*si)){
 noise(t,breath,.051+.082*si,1180+920*si,4450+2650*si,sizzleBus);
 noise(t+breath*.27,breath*.53,.019+.049*si,2800,7400,sizzleBus);
 if(si>.22)noise(t+breath*.53,.064,.032+.029*si,3200,8000,sizzleBus);
 }
 stage.dataset.sizzleBursts=String(++hissCount);
}
for(const [key,name] of [["sound","音效"],["music","音樂"]]){
 const b=$(key),update=()=>{
  b.textContent=name+(audioState[key]?" ✓":"");b.title=name+(audioState[key]?"開啟中":"已關閉");
  b.setAttribute("aria-label",name);b.setAttribute("aria-pressed",audioState[key]);
 };
 update();b.onclick=()=>{
  audioState[key]=!audioState[key];persist(key,audioState[key]?"on":"off");update();
  const a=openAudio();syncAudio();
  if(key==="sound"&&audioState.sound&&a)a.resume().then(()=>sfx(440)).catch(()=>{});
 };
}
for(const evt of ["pointerdown","keydown"])document.addEventListener(evt,()=>{openAudio();scheduleMusic();},{capture:true,passive:true});
document.addEventListener("visibilitychange",syncAudio);
function colors(ball,heat,raw,char=0){const q=Math.max(0,Math.min(23,heat));const hue=42-q*.83;ball.style.setProperty("--top","hsl("+hue+" 84% "+(91-q*1.45)+"%)");ball.style.setProperty("--mid","hsl("+hue+" "+(82-q*1.85)+"% "+(78-q*2.05)+"%)");ball.style.setProperty("--bottom","hsl("+hue+" 62% "+Math.max(11,55-q*1.9)+"%)");ball.classList.toggle("charred",heat>=CHAR_HEAT&&char>=8);ball.classList.toggle("raw",raw)}
function contactCSS(ball,p){
 // CSS fallback samples the center of the surface now facing the viewer.
 const bands=p.contactMap, W=40, H=22;
 const q=rotateQ([0,.82,.57],p.visualOrientation||p.orientation||fromSpin(p.spin),true);
 const i=Math.max(0,Math.min(H-1,Math.floor(Math.acos(Math.max(-1,Math.min(1,q[1])))/Math.PI*H)));
 const j=(Math.floor((Math.atan2(q[2],q[0])/(2*Math.PI)+.5)*W)+W)%W;
 const value=bands?.[i*W+j]||0, toasted=window.Takoyaki.surfaceToast(p);
 const brow=Math.max(value*toasted,value>.82?(value-.82)/.18:0);
 ball.style.setProperty("--zone-core","hsl("+(46-23*brow)+" "+(82-54*brow)+"% "+(90-75*brow)+"%)");
 ball.style.setProperty("--zone-shoulder","hsl("+(42-19*brow)+" "+(78-51*brow)+"% "+(83-73*brow)+"%)");
 ball.style.setProperty("--zone-rim","hsl("+(37-14*brow)+" "+(73-50*brow)+"% "+(70-62*brow)+"%)");
 ball.classList.toggle("charred",brow>.92);
}
const tintCanvas=document.createElement("canvas");
 tintCanvas.className="iron-tint";tintCanvas.setAttribute("aria-hidden","true");
 tintCanvas.width=window.Takoyaki.OIL_W;tintCanvas.height=window.Takoyaki.OIL_H;
 $("wells").append(tintCanvas);
 const tint2d=tintCanvas.getContext("2d");let tintState=null,tintRevision="";
 function paintTint(){
  if(!tint2d||stage.dataset.renderer==="webgl")return;
  const stamp=flow.state.oilRevision+":"+flow.state.wipeRevision+":"+pan.map(p=>Math.round(p.overflow*130)+"/"+Math.round((p.spillReach||0)*95)+"/"+Number(Boolean(p.half||p.turns||p.lifted))).join(",")+":"+flow.state.spots.filter(v=>v.k==="batter"&&!v.well).map(v=>[v.id,Math.round(v.x*30),Math.round(v.z*30),Math.round(v.v*16)]).join(";");
  if(tintState===flow.state&&tintRevision===stamp)return;
  tintState=flow.state;tintRevision=stamp;
  const im=tint2d.createImageData(tintCanvas.width,tintCanvas.height);
  for(let i=0;i<tintState.oilMask.length;i++){
   const k=i*4,x=i%tintCanvas.width,y=Math.floor(i/tintCanvas.width);
   const r=((x*.59-y*.83+19)%37+37)%37,shine=Math.exp(-((r-17)**2)*.38),wet=tintState.oilMask[i];
   im.data[k]=240+15*shine;im.data[k+1]=185+58*shine;im.data[k+2]=52+135*shine;im.data[k+3]=Math.round(wet*(.57+.24*shine));
  }
  tint2d.putImageData(im,0,0);
  const {PAN_X,PAN_Z,PAN_FRONT,spillRibbon,spillSheet,position,WELL,joinedBatterSurface}=window.Takoyaki;
  const ux=tintCanvas.width/(2*PAN_X),uz=tintCanvas.height/(2*PAN_Z);
  tint2d.save();tint2d.setTransform(ux,0,0,uz,ux*PAN_X,-uz*PAN_FRONT);
  tint2d.fillStyle="#f4dfa9";
  for(const v of flow.state.spots){
   if(v.k!=="batter"||v.well||flow.wiped(v.x,v.z))continue;
   const wet=v.v||0, r=Math.max(.085,v.size*(.61+wet*.787))*(1+.42*wet*(1-(v.gel||0)));
   tint2d.beginPath();tint2d.ellipse(v.x,v.z,r,r*.88,Math.atan2(v.vz||0,v.vx||0),0,Math.PI*2);tint2d.fill();
  }
  tint2d.save();
   // Clip the fallback liquid layer to the iron deck, so unfilled holes stay open.
   tint2d.beginPath();tint2d.rect(-PAN_X,PAN_FRONT,2*PAN_X,2*PAN_Z);
   for(let i=0;i<pan.length;i++){if(joinedBatterSurface(pan[i],i))continue;const [cx,cz]=position(i);tint2d.moveTo(cx+WELL.radius,cz);tint2d.arc(cx,cz,WELL.radius,0,2*Math.PI);}
   tint2d.clip("evenodd");
   for(let i=0;i<pan.length;i++){
    const p=pan[i],sheet=spillSheet(p,i)||(p.batter&&!p.served&&(p.lifted||p.half||p.turns)?spillSheet({...p,half:false,turns:0},i):null);
    if(sheet){tint2d.beginPath();tint2d.ellipse(sheet.x,sheet.z,sheet.visibleA,sheet.visibleB,sheet.angle,0,Math.PI*2);tint2d.fill();}
    if(!sheet||pan[i].overflow<.30)for(const f of spillRibbon(pan[i],i)){
     if(flow.wiped(f.x,f.z))continue;
     tint2d.beginPath();tint2d.ellipse(f.x,f.z,Math.max(.032,f.a*.76),Math.max(.030,f.b*.76),f.angle,0,Math.PI*2);tint2d.fill();
    }
   }
   tint2d.restore();
  tint2d.restore();
  if(flow.state.wipeRevision){
   const pixels=tint2d.getImageData(0,0,tintCanvas.width,tintCanvas.height);
   for(let j=0;j<tintCanvas.height;j++)for(let i=0;i<tintCanvas.width;i++){
    const k=(j*tintCanvas.width+i)*4+3,x=(i+.5)/ux-PAN_X,z=(j+.5)/uz+PAN_FRONT;
    const cover=flow.wipeCoverage(x,z);
    if(cover<=0)continue;
    const hit=window.Takoyaki.panLanding(x,z);
    if(hit.inside&&joinedBatterSurface(pan[hit.i],hit.i))continue;
    pixels.data[k]=Math.round(pixels.data[k]*(1-cover));
   }
   tint2d.putImageData(pixels,0,0);
  }
 }
 function fallbackFascia(){
  if(stage.dataset.renderer==="webgl")return;
  const p=window.MarubiView.rect($("wells")),r=window.MarubiView.rect(stage);
  if(p.width<10)return;
  const left=p.left-r.left,right=p.right-r.left,span=right-left;
  const L=window.Takoyaki.fasciaLayout(left,right,left+span*.76,span*.075);
  const fire=window.MarubiView.rect($("hotbar")), y=fire.top+fire.height/2-r.top;
  const tray=window.MarubiView.rect(plate),count=$("count");
  count.style.left=(tray.left-r.left+tray.width/2)+"px";count.style.top=(tray.bottom-r.top+7)+"px";
  const fasciaY=window.MarubiView.rect(stage.querySelector(".pan")).bottom-r.top+3;
  const dial=$("stageHeat");
  dial.style.left=L.dial+"px";dial.style.top=y+"px";dial.dataset.fireLineY=y.toFixed(3);
  dial.style.setProperty("--grill-size",L.size+"px");
  for(const [el,x,space,limit] of [[$("heatAdvice"),L.start,L.adviceWidth,142],[$("thermalReading"),L.end,L.thermalWidth,77]]){
   el.style.left=x+"px";el.style.top=fasciaY+"px";el.style.setProperty("--fascia-slot",space+"px");
   el.dataset.compact=String(space<limit);
  }
 }
 const overlapsBox=(a,b,gap=4)=>a.left<b.right+gap&&a.right>b.left-gap&&a.top<b.bottom+gap&&a.bottom>b.top-gap;
 function alignOrderCard(){
  const card=stage.querySelector("#orderCards>.order-ticket"),timer=stage.querySelector(".service-hud");
  if(!card||!timer)return;
  const area=window.MarubiView.rect(stage),bar=window.MarubiView.rect(timer);
  const floor=Math.ceil(bar.bottom-area.top-stage.clientTop+12);
  const fixed=(stage.dataset.renderer==="webgl");
  if(fixed){
   // Anchor the top edge, not the projected bottom: wrapping can no longer push text up.
   const height=Math.ceil(window.MarubiView.rect(card).height);
   const bottomLimit=Math.max(floor,stage.clientHeight-height-8);
   for(const [key,value] of [["--order-floor",floor],["--order-limit",bottomLimit],["--order-height",height]]){
    if(card.style.getPropertyValue(key)!==value+"px")card.style.setProperty(key,value+"px");
   }
  }else{
   const prev=parseFloat(card.style.getPropertyValue("--order-fallback-offset"))||0;
   const offset=Math.max(0,Math.ceil(bar.bottom+12-window.MarubiView.rect(card).top+prev));
   if(card.style.getPropertyValue("--order-fallback-offset")!==offset+"px")card.style.setProperty("--order-fallback-offset",offset+"px");
  }
 }

 function updateSelectionNotice(){
 const title=$("selectedToolNotice");if(!title)return;
 const names={oil:"油刷",batter:"麵糊",turn:"燒叉",half:"半翻",transfer:"裝盤叉",clean:"清潔刮刀"};
 function name(spec){
  if(!spec||spec.kind==="none")return "";
  if(spec.kind==="fill")return opt[spec.value||filling.value]||"食材";
  if(spec.kind==="dress")return labelFor[spec.value||condiment.value]||"調味料";
  return names[spec.kind]||"";
 }
 const parallel=Array.from(touchDrags.values(),d=>name(d.spec)).filter(Boolean);
 const selected=parallel.length?parallel:[name(drag?.spec||held||{kind:active})].filter(Boolean);
 const next=[...new Set(selected)].join("、")||"未選取物件";if(title.textContent!==wrapNotice(next))title.textContent=wrapNotice(next);
 }
 function paint(){
 updateProps();paintTint();updateSelectionNotice();
 pan.forEach((p,i)=>{const v=views[i],b=v.b;
 b.disabled=p.served||finished;b.dataset.rotation=p.spin.map(x=>Math.round(x*180/Math.PI)).join(",");b.dataset.roll=(p.visualOrientation||p.orientation||[0,0,0,1]).map(x=>x.toFixed(5)).join(",");b.dataset.gel=(p.gel||0).toFixed(3);
 b.dataset.smoke=String(!paused&&smoking(p));b.dataset.oil=p.oil&&!p.brushedOil;b.style.setProperty("--oil-coverage",p.oilFilm||0);
 b.dataset.lifted=String(Boolean(p.lifted));b.dataset.cooking=Boolean(p.batter&&!p.served&&!paused&&heat&&!document.hidden);
 b.setAttribute("aria-label","鍋孔 "+(i+1));
 b.dataset.form=(p.form||0).toFixed(3);b.dataset.refilled=(p.refilled||0).toFixed(3);b.dataset.ingredients=Object.values(p.fill).reduce((t,k)=>t+k,0);
 const attached=p.scatter.filter(item=>item.anchor);b.dataset.bound=attached.length;const xyz=attached.length?foodVisibleOffset(p,attached[0]):null;b.dataset.foodPose=xyz?xyz.map(v=>v.toFixed(4)).join(","):"";
 v.ball.hidden=!p.batter||p.served;
 const mold=window.Takoyaki.wellBatterSurface(p);
 b.dataset.moldFull=String(Boolean(mold?.full));
 if(mold)b.style.setProperty("--mold-fill",Math.min(1,mold.radius/window.Takoyaki.WELL.radius).toFixed(4));
 if(p.batter){const visible=10*window.Takoyaki.surfaceToast(p);colors(v.ball,visible,!p.turns&&!p.lifted,p.sustainedChar?.[p.turns?1-p.side:p.side]||0);contactCSS(v.ball,p);v.ball.classList.toggle("filled",Boolean(p.fill.octo&&!p.turns));v.ball.style.setProperty("--amount",((mold?mold.radius:window.Takoyaki.formedDoughRadius(p.batter))/window.Takoyaki.WELL.radius)*(.98/.86));v.ball.style.setProperty("--up",p.turns||p.lifted?"-7%":"1%");v.ball.style.setProperty("--roundness",(39+11*(p.roundness||0))+"%");b.dataset.roundness=(p.roundness||0).toFixed(3);}
 const food=pan.plated[i];
 v.servedBall.hidden=!food;
 v.plate.disabled=finished;
 const description=food?"裝盤處第 "+(i+1)+" 格，"+(food.dress.map(k=>labelFor[k]).join("、")||"未調味"):"裝盤處第 "+(i+1)+" 格，空位";
 if(v.plate.getAttribute("aria-label")!==description)v.plate.setAttribute("aria-label",description);
 v.plate.dataset.occupied=String(Boolean(food));
 if(food){colors(v.servedBall,Math.max(...food.heat)*.78+Math.min(...food.heat)*.22,false,Math.max(0,...(food.sustainedChar||[])));contactCSS(v.servedBall,food);}
 const recipe=food?.dress.join(",")??"";
 if(v.plate.dataset.dress!==recipe){v.plate.dataset.dress=recipe;v.plate.querySelectorAll(".dress").forEach(x=>x.remove());for(const d of food?.dress||[]){const mark=document.createElement("span");mark.className="dress "+d;v.servedBall.append(mark);}}
 });
 const board=Math.round(pan.reduce((v,p)=>v+p.tempPlate,0)/pan.length);$("panIndicator").textContent=board+"°C";$("heatPreheat").dataset.ready=String(board>=PREHEAT-5);$("thermalValue").textContent=board+"°C";fallbackFascia();
 alignOrderCard();
 $("finish").disabled=!getCount()||finished||!!stall?.playing()||!!seasonPending;$("count").textContent="裝盤 "+getCount()+" / 8";
}
const keyForFill=(t)=>t==="fill"?filling.value:"";
let scrub=null;
 function showScraper(x,y,point,working=false){
  ghost.hidden=handModel("clean",x,y,Boolean(point));ghost.dataset.shape="scraper";ghost.dataset.action=handBottle?.inside?"work":"hold";ghost.dataset.valid=String(!!point);
  ghost.style.left=x+"px";ghost.style.top=y+"px";
  let art=ghost.querySelector(".scraper-ghost");
  if(!art){art=document.createElement("span");art.className="scraper-ghost";art.innerHTML=document.querySelector('#tools [data-tool="clean"] .toolicon').innerHTML;ghost.append(art);}
  // The scraper art marks the contact point without an overlay or outline.
  $("scrapeArea").hidden=true;
 }
 function scraperPoint(x,y){
  if(stage.dataset.renderer==="webgl"){
   const pose=kitchen?.freeHandPose?.("clean",x,y,1,true,pan);
   const node=window.MarubiView.at(...(pose?.screen||[x,y]));
   return pose?.contact&&node?.closest("#stage")&&!node.closest(".stage-heat,.order-ticket,.nearby-stock button,.scene-action-stack,.guide-stack")?{...pose.tip,foot:pose.foot}:null;
  }
  return fallbackHead("clean",x,y);
 }
 function scrubAt(point,stroke=scrub){
  if(!point){if(stroke)stroke.last=null;return;}
  const last=stroke?.last, a=last&&Math.hypot(last.x-point.x,last.z-point.z)<1.8?last:point, n=Math.max(1,Math.ceil(Math.hypot(point.x-a.x,point.z-a.z)/.10));
  let cleaned=false;
  for(let j=1;j<=n;j++)cleaned=cleanPanAt(pan,flow,solids,a.x+(point.x-a.x)*j/n,a.z+(point.z-a.z)*j/n,(point.x-a.x)/n,(point.z-a.z)/n,interpolateFoot(a,point,j/n))||cleaned;
  if(stroke)stroke.last=point;
  if(cleaned){sfx("clean");setStatus("已清理刮過的殘渣；成型的章魚燒保留。");paint();}
 }
 const endScrub=()=>{scrub=null;$("scrapeArea").hidden=true;if(active==="clean"){ghost.hidden=true;if(handBottle?.kind==="clean")handBottle={...handBottle,inside:false,visible:false};}};
function perform(i,t=active){
 if(finished||paused||t!=="fill"||active!=="fill")return;
 const p=pan[i],key=filling.value;if(!p||p.served)return;
 const before=p.fill[key]||0,msg=apply(p,"fill",key);
 if((p.fill[key]||0)>before){solids.sprinkle(i,key);sfx("ingredient:"+key);}
 setStatus(msg);paint();
}
const dragOnly=t=>["oil","batter","turn","clean","transfer"].includes(t);
const sources=".shelf-prop[data-prop],button[data-stock],button[data-ingredient],#tools button[data-tool],#rightTools button[data-tool],#nearbyStock button[data-tool]";
let ghost=$("objectGhost");
const tableName=$("tableName");
const objectNameTarget="#nearbyStock button,#propButtons button,#stockHotspots button,#seasoningButtons button,#tools button[data-facing],#tools button[data-tool=clean],#rightTools button[data-tool=transfer]";
let tablePress=null,nameTimeout=0, tabletopClicks=0, tabletopScrub=null;
function hideTableName(){clearTimeout(nameTimeout);tableName.hidden=true;}
function showTableName(b){
 hideTableName();const r=window.MarubiView.rect(b), W=window.MarubiView.w();
 tableName.textContent=b.getAttribute("aria-label")||"";tableName.hidden=false;
 const half=tableName.offsetWidth*.5+5;
 tableName.style.left=Math.max(half,Math.min(W-half,r.left+r.width/2))+"px";
 tableName.style.top=Math.max(tableName.offsetHeight+8,r.top-7)+"px";
}
function clearTablePress(dragged=false){
 if(tablePress){clearTimeout(tablePress.timer);tablePress=null;if(dragged||!guidePinned)hideDragGuide();}
}
window.addEventListener("blur",()=>{clearTablePress();hideTableName();});
stage.addEventListener("contextmenu",e=>{if(e.target.closest(objectNameTarget))e.preventDefault();});
document.addEventListener("pointerdown",e=>{
 const b=e.target.closest(objectNameTarget);
 if(b?.dataset.tool==="transfer")return; // start the fork drag from the native pointerdown
 if(!b||b.disabled||touchDrags.size||e.button!==0||!e.isPrimary||tablePress||tabletopScrub||e.__startTableDrag)return;
 hideTableName();tabletopClicks=0;
 const t={b,id:e.pointerId,x:window.MarubiView.x(e),y:window.MarubiView.y(e),rawX:e.clientX,rawY:e.clientY,stock:describe(b)?.kind==="fill",stockCancelled:false,type:e.pointerType,named:false,start:performance.now()};
 tablePress=t;
 const spec=describe(b);
 if(t.type!=="touch"&&!paused&&!finished&&spec&&dragOnly(spec.kind)&&!guidePinned)showDragGuide(e,spec);
 if(t.type!=="touch")t.timer=setTimeout(()=>{if(tablePress===t){t.named=true;if(!guidePinned)hideDragGuide();showTableName(t.b);}},1000);
 try{b.setPointerCapture(e.pointerId);}catch{}
 e.preventDefault();e.stopImmediatePropagation();
},true);
document.addEventListener("pointermove",e=>{
 const t=tablePress;
 if(!t||t.id!==e.pointerId)return;
 if(t.stock){
  if(Math.hypot(e.clientX-t.rawX,e.clientY-t.rawY)>9){t.stockCancelled=true;clearTimeout(t.timer);hideTableName();}
  e.preventDefault();e.stopImmediatePropagation();return;
 }
 if(t.named||Math.hypot(t.x-window.MarubiView.x(e),t.y-window.MarubiView.y(e))<7){e.stopImmediatePropagation();return;}
 clearTablePress(true);hideTableName();
 
 const initial=new PointerEvent("pointerdown",{bubbles:true,cancelable:true,composed:true,pointerId:t.id,isPrimary:true,pointerType:t.type,button:0,buttons:1,clientX:window.MarubiView.rawX(t.x,t.y),clientY:window.MarubiView.rawY(t.x,t.y)});
 Object.defineProperty(initial,"__startTableDrag",{value:true});t.b.dispatchEvent(initial);
},true);
document.addEventListener("pointerup",e=>{
 if(tabletopScrub?.pid===e.pointerId){tabletopScrub=null;endScrub();if(active==="clean")showScraper(window.MarubiView.x(e),window.MarubiView.y(e),null);tabletopClicks=performance.now()+500;e.preventDefault();e.stopImmediatePropagation();return;}
 const t=tablePress;
 if(!t||t.id!==e.pointerId)return;
 clearTablePress();tabletopClicks=performance.now()+500;
 if(t.stockCancelled){/* A swipe from a stock tray is not a selection. */}
 else if(t.named){nameTimeout=setTimeout(hideTableName,1600);}
 else if(t.stock||t.type!=="touch"||performance.now()-t.start<600){
  lastPointer={x:window.MarubiView.x(e),y:window.MarubiView.y(e)};t.b.click();
  const spec=describe(t.b);if(!paused&&!finished&&spec&&dragOnly(spec.kind))showDragGuide(e,spec,t.b);
 }
 e.preventDefault();e.stopImmediatePropagation();
},true);
document.addEventListener("click",e=>{
 if(e.isTrusted&&tabletopClicks>performance.now()&&e.target.closest(objectNameTarget)){
  e.preventDefault();e.stopImmediatePropagation();tabletopClicks=0;
 }
},true);
for(const evt of ["pointercancel","lostpointercapture"])document.addEventListener(evt,e=>{
 if(tablePress?.id===e.pointerId&&!(evt==="lostpointercapture"&&(e.buttons&1)&&describe(tablePress.b)?.kind==="batter")){clearTablePress();hideTableName();}
 if(tabletopScrub?.pid===e.pointerId){tabletopScrub=null;endScrub();}
},true);

let held=null, handBottle=null, carriedPour=false, carryPt=null, lastPointer=null, mouseMaterial=null;
function setHandMarker(id="",force=false){
 if(touchArt||!force&&stage.dataset.pickedObject===id)return;
 stage.dataset.pickedObject=id;
 for(const b of document.querySelectorAll("#nearbyStock button,#stockHotspots button,#propButtons button,#tools button,#rightTools button,#seasoningButtons button")){
  const key=(b.dataset.tool==="transfer"?"transfer":b.dataset.facing?"fork:"+b.dataset.facing:b.dataset.sceneClean!=null?"clean":b.dataset.prop||b.dataset.stock||b.dataset.tool);
  b.classList.toggle("hand-away",Boolean((id&&key===id||touchDockedAway(key))&&!b.dataset.stock));
 }
}
function nearIron(x,y){
 if(stage.dataset.renderer==="webgl")return Boolean(kitchen?.panNear(x,y));
 const r=window.MarubiView.rect($("wells")),K=window.Takoyaki;
 return !!r.width&&!!r.height&&K.panWorkArea((x-r.left)/r.width*2*K.PAN_X-K.PAN_X,(y-r.top)/r.height*2*K.PAN_Z+K.PAN_FRONT);
}
function handModel(kind,x,y,inside,facing=0){
 const r=window.MarubiView.rect(stage);
 const inView=x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
 const visible=stage.dataset.renderer==="webgl"&&inView;
 handBottle={kind,x,y,inside:Boolean(kind==="clean"||kind==="oil"?inside:inside||nearIron(x,y)),visible,facing};
 setHandMarker(kind==="fork"?"fork:"+facing:kind);
 return visible;
}
function clearPickup(){
 stopBatterReturn();stopUtensilReturn();
 held=null;handBottle=null;setHandMarker();carryPt=null;mouseMaterial=null;if(!touchPouring()&&(carriedPour||flow.state.outlet&&flow.state.queue))flow.stop();
 carriedPour=false;ghost.hidden=true;ghost.classList.remove("carrying");
}
let batterReturn=null;
function stopBatterReturn(){
 if(!batterReturn)return;
 batterReturn=null;delete stage.dataset.batterReturn;
 ghost.querySelector(".held-bottle")?.style.removeProperty("transform");
}
function startBatterReturn(from,source){
 if(!from||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
 const in3D=stage.dataset.renderer==="webgl";
 const target=source.querySelector(".prop-art")||source, b=window.MarubiView.rect(target);
 if(!in3D&&(!b.width||!b.height))return;
 const distance=Math.hypot(from.x-b.left-b.width/2,from.y-b.top-b.height/2);
 batterReturn={from,source,last:performance.now(),elapsed:0,ms:Math.min(420,Math.max(240,220+distance*.37))};
 setHandMarker("batter");stage.dataset.batterReturn="true";
 if(!in3D){ghost.hidden=false;ghost.style.left=from.x+"px";ghost.style.top=from.y+"px";}
}
function animateBatterReturn(now){
 const r=batterReturn;if(!r)return null;
 // Limit a late frame so the bottle stays visibly in motion instead of snapping.
 r.elapsed+=Math.min(48,Math.max(0,now-r.last));r.last=Math.max(now,r.last);
 const t=Math.min(1,r.elapsed/r.ms);
 if(t===1||document.hidden){stopBatterReturn();setHandMarker();ghost.hidden=true;return null;}
 const q=1-Math.pow(1-t,3),straighten=1-Math.pow(1-Math.min(1,t*1.38),3);
 if(stage.dataset.renderer==="webgl")return {...r.from,returning:{q,straighten},visible:true};
 const b=window.MarubiView.rect((r.source.querySelector(".prop-art")||r.source));
 const x=r.from.x+(b.left+b.width*.5-r.from.x)*q;
 const y=r.from.y+(b.top+b.height*.90-r.from.y)*q-Math.sin(q*Math.PI)*13;
 ghost.hidden=false;ghost.style.left=x+"px";ghost.style.top=y+"px";
 ghost.querySelector(".held-bottle")?.style.setProperty("transform","rotate("+(r.from.inside?-83*(1-straighten):0)+"deg) scale("+(1+(b.height/53-1)*q)+")");
 return null;
}
let utensilReturn=null;
const returnArt={oil:".held-bottle",fork:".needle-icon:not(.transfer-needle)",transfer:".transfer-needle",clean:".scraper-ghost"};
const dockArt={oil:".oil-art",fork:".needle-icon",transfer:".needle-icon",clean:".toolicon"};
const dockAnchor={oil:[.5,.067],fork:[0,.82],transfer:[0,.82],clean:[.93,.53]};
function stopUtensilReturn(){
 if(!utensilReturn)return;
 utensilReturn.art?.style.removeProperty("transform");utensilReturn=null;delete stage.dataset.utensilReturn;
}
function startUtensilReturn(from,source){
 if(!from||!returnArt[from.kind]||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
 const webgl=stage.dataset.renderer==="webgl", target=source.querySelector(dockArt[from.kind])||source;
 const b=window.MarubiView.rect(target),art=webgl?null:ghost.querySelector(returnArt[from.kind]);
 if(!webgl&&(!art||!b.width||!b.height))return;
 const distance=Math.hypot(from.x-b.left-b.width/2,from.y-b.top-b.height/2);
 const transform=art&&getComputedStyle(art).transform;
 utensilReturn={from,target,art,matrix:transform&&transform!=="none"?transform:"",last:performance.now(),elapsed:0,ms:Math.min(420,Math.max(240,220+distance*.37))};
 setHandMarker(from.kind==="fork"?"fork:"+from.facing:from.kind);stage.dataset.utensilReturn=from.kind;
 if(!webgl){ghost.hidden=false;ghost.style.left=from.x+"px";ghost.style.top=from.y+"px";}
}
function animateUtensilReturn(now){
 const r=utensilReturn;if(!r)return null;
 r.elapsed+=Math.min(48,Math.max(0,now-r.last));r.last=Math.max(now,r.last);
 const t=Math.min(1,r.elapsed/r.ms);
 if(t===1||document.hidden){stopUtensilReturn();setHandMarker();ghost.hidden=true;return null;}
 const q=1-(1-t)**3,straighten=1-(1-Math.min(1,t*1.38))**3;
 if(stage.dataset.renderer==="webgl")return {...r.from,returningTool:{q,straighten},visible:true};
 const b=window.MarubiView.rect(r.target),[u,v]=dockAnchor[r.from.kind];
 const x=r.from.x+(b.left+b.width*u-r.from.x)*q,y=r.from.y+(b.top+b.height*v-r.from.y)*q-Math.sin(q*Math.PI)*13;
 if(r.art){
  const scale=1+(b.width/(r.art.offsetWidth||b.width)-1)*q;
  r.art.style.transform=(r.matrix?r.matrix+" ":"")+"scale("+scale+")";
 }
 ghost.hidden=false;ghost.style.left=x+"px";ghost.style.top=y+"px";
 return null;
}
const containerTool=t=>t==="oil"||t==="batter"||t==="dress";
function heldKind(spec){return spec.kind==="dress"?spec.value||condiment.value:spec.kind;}
function showPickup(spec,x,y,work){
 if(containerTool(spec.kind)){
  const kind=heldKind(spec), visible=handModel(kind,x,y,work);
  ghost.hidden=visible;ghost.dataset.toolKind=kind;ghost.dataset.shape="held-bottle";ghost.dataset.action=kind==="oil"?"hold":(handBottle?.inside?"pour":"hold");
  ghost.style.left=x+"px";ghost.style.top=y+"px";
  let art=ghost.querySelector(".held-bottle");
  if(!art){art=document.createElement("span");art.className="held-bottle";ghost.append(art);}
  if(art.dataset.kind!==kind){
   art.dataset.kind=kind;
   if(kind==="oil")art.replaceChildren(oilArt());
   else art.replaceChildren(propArt(kind));
  }
  return;
 }
 if(spec.kind==="fill")ghost.hidden=handModel(spec.value,x,y,work);else{handBottle=null;setHandMarker();ghost.hidden=false;}ghost.dataset.valid=String(work);ghost.dataset.action=handBottle?.inside||work?(panTool(spec.kind)?"pour":"ready"):"hold";
 ghost.style.left=x+"px";ghost.style.top=y+"px";
 const item=spec.kind==="fill"||spec.kind==="dress"||spec.kind==="oil"||spec.kind==="batter";
 ghost.dataset.shape=item?"ingredient":spec.shape??"tool";ghost.style.setProperty("--ghost-color",spec.color??"#ddb07c");
 let art=ghost.querySelector(".ghost-art");
 if(item&&(!art||art.dataset.key!==spec.value)){
  art?.remove();art=document.createElement("span");art.className="ghost-art";art.dataset.key=spec.value;
  if(spec.kind==="fill")art.append(stockArt(spec.value));
  else if(spec.kind==="oil")art.append(oilArt());
  else art.textContent=propGlyph[spec.value]||spec.icon;
  ghost.append(art);
 }
}
function pick(spec,x,y){clearPickup();held=spec;showPickup(spec,x,y,false);}
function carryAt(spec,point){
 if(paused||finished)return;
 if(!point||!panTool(spec.kind)){if(!touchPouring()&&(carriedPour||flow.state.outlet&&flow.state.queue))flow.stop();carriedPour=false;carryPt=null;return;}
 if(spec.kind==="oil"){
  brushBetween(carryPt,point);carryPt=point;return;
 }
 if(liquidTool(spec.kind)){
  const start=!carriedPour;sfx("pour");flow.aimAt(point.x,point.z,start,spec.kind==="oil"?.055:.10,spec.kind,point.outlet);carriedPour=true;
 }else if(!carryPt||Math.hypot(point.x-carryPt.x,point.z-carryPt.z)>.64){
  freeApplication(spec,point);carryPt=point;
 }
}
// Only a stationary click/tap on empty space releases the equipped tool.
const interactiveSurface="button,[role=button],[role=slider],a,input,select,textarea,summary,dialog, .order-ticket, .stage-heat, .scene-rail, .stall-actions";
let emptyPress=null;
function fallbackTableAt(x,y){
 const r=window.MarubiView.rect(stage);return x>=r.left&&x<=r.right&&y>=r.top+r.height*.22&&y<=r.bottom;
}
function availableSurface(x,y,target){
 if(!target?.closest(".app")||target.closest(interactiveSurface))return false;
 if(!target.closest("#stage"))return true;
 if(target.closest(".well,.serving")||panPoint(x,y,target))return false;
 if(active==="clean"&&scraperPoint(x,y))return false;
 const rect=window.MarubiView.rect($("plate"));
 if(stage.dataset.renderer==="webgl"){
  if(kitchen?.plateAt?.(x,y))return false;
 }else if(x>=rect.left&&x<=rect.right&&y>=rect.top&&y<=rect.bottom)return false;
 // Like a skewer, the held object's tip can still contact the pan with its grip outside.
 if(held&&containerTool(held.kind)){
  const {point,el}=dropTarget(x,y,held);if(point||el)return false;
 }
 if(isNeedle(active)&&needleHit(...needlePoint(x,y)))return false;
 return true;
}
function deselect(){
 if(active!=="none")sfx("put:"+active);clearPickup();endScrub();stopNeedle();hideTableName();if(!touchPouring())flow.stop();
 setTool("none");ghost.hidden=true;
}
document.addEventListener("pointerdown",e=>{
 if(e.button!==0||!e.isPrimary||emptyPress||drag||down||freeStroke||scrub||needleGrip||paused||finished||(active==="none"&&!guidePinned))return;

 if(active==="dress"||!availableSurface(window.MarubiView.x(e),window.MarubiView.y(e),e.target))return;
 emptyPress={id:e.pointerId,x:window.MarubiView.x(e),y:window.MarubiView.y(e),moved:false};
 e.preventDefault();e.stopImmediatePropagation();
},true);
document.addEventListener("pointermove",e=>{
 if(emptyPress?.id!==e.pointerId)return;
 if(Math.hypot(window.MarubiView.x(e)-emptyPress.x,window.MarubiView.y(e)-emptyPress.y)>7)emptyPress.moved=true;
 e.stopImmediatePropagation();
},true);
document.addEventListener("pointerup",e=>{
 if(emptyPress?.id!==e.pointerId)return;
 const click=emptyPress;emptyPress=null;
 const target=window.MarubiView.at(window.MarubiView.x(e),window.MarubiView.y(e));
 if(!click.moved&&Math.hypot(window.MarubiView.x(e)-click.x,window.MarubiView.y(e)-click.y)<=7&&availableSurface(window.MarubiView.x(e),window.MarubiView.y(e),target)){hideDragGuide();deselect();}
 e.preventDefault();e.stopImmediatePropagation();
},true);
document.addEventListener("pointercancel",e=>{if(emptyPress?.id===e.pointerId)emptyPress=null;},true);
window.addEventListener("blur",()=>{emptyPress=null;});
function keepSeasoningOnClick(target){
 const item=target?.closest?.("[data-prop]");
 if(item&&keys.includes(item.dataset.prop))return true;
 const serving=target?.closest?.(".serving[data-i]");
 return !!(serving&&plate.contains(serving)&&pan.plated[Number(serving.dataset.i)]);
}
document.addEventListener("click",e=>{
 if(active==="dress"){
  if(!keepSeasoningOnClick(e.target)){hideDragGuide();deselect();}
  return;
 }
 if(!e.isTrusted||(!guidePinned&&active==="none")||drag||down||freeStroke||scrub||needleGrip||paused||finished)return;
 const t=e.target;
 if(t instanceof Element&&t.closest(".app")&&t.closest(interactiveSurface)&&!t.closest(sources+",.well,.serving")){
  hideDragGuide();deselect();
 }
},true);

document.addEventListener("pointerdown",e=>{
 lastPointer={x:window.MarubiView.x(e),y:window.MarubiView.y(e)};
 if(held&&!e.target.closest(sources)&&!paused&&!finished){
  const {el,point}=dropTarget(window.MarubiView.x(e),window.MarubiView.y(e),held);
  const operate=e.target.closest("#stage")&&!e.target.closest(".stage-heat,.order-ticket,.nearby-stock button,.scene-action-stack,.guide-stack");
  if(panTool(held.kind)&&operate&&(containerTool(held.kind)||e.pointerType==="mouse")){
   if(e.button!==0||!e.isPrimary)return;
   if(e.pointerType==="mouse")mouseMaterial=e.pointerId;
   carryPt=null;
   showPickup(held,window.MarubiView.x(e),window.MarubiView.y(e),Boolean(point||el&&held.kind==="dress"));
   if(held.kind==="dress"&&el)perform(Number(el.dataset.i),"dress",.51,true);
   else carryAt(held,point);
   e.preventDefault();e.stopImmediatePropagation();
  }else if(e.pointerType!=="mouse"){
   showPickup(held,window.MarubiView.x(e),window.MarubiView.y(e),!!point||(!liquidTool(held.kind)&&canDrop({spec:held},el)));
   if(carriedPour){carriedPour=false;if(!point)flow.stop();}
  }
 }
},true);
document.addEventListener("click",e=>{
 const b=e.target.closest(sources);
 if(!b||b.disabled||paused||finished)return;
 const spec=describe(b);if(!spec||dragOnly(spec.kind)||spec.kind==="dress")return;
 const r=window.MarubiView.rect(b);
 pick(spec,e.detail&&lastPointer?lastPointer.x:r.left+r.width/2,e.detail&&lastPointer?lastPointer.y:r.top+r.height/2);
});
document.addEventListener("pointermove",e=>{
 lastPointer={x:window.MarubiView.x(e),y:window.MarubiView.y(e)};
 if(!held||drag||paused||finished||!e.isPrimary)return;
 if(held.kind==="fill"&&(active!=="fill"||held.value!==filling.value||e.pointerType==="touch"&&!down&&!freeStroke))return;
 if(e.pointerType==="mouse"&&(mouseMaterial!==e.pointerId||!(e.buttons&1))){
  mouseMaterial=null;
  if(!touchPouring()&&(carriedPour||flow.state.outlet&&flow.state.queue))flow.stop();
  carriedPour=false;carryPt=null;
  showPickup(held,window.MarubiView.x(e),window.MarubiView.y(e),false);
  return;
 }
 const {el,point}=dropTarget(window.MarubiView.x(e),window.MarubiView.y(e),held);
 showPickup(held,window.MarubiView.x(e),window.MarubiView.y(e),!!point||(!liquidTool(held.kind)&&canDrop({spec:held},el)));
 if(!point)carryAt(held,null);
 if(!down&&!freeStroke)carryAt(held,point);
},{passive:true});
document.documentElement.addEventListener("pointerleave",()=>{if(!drag&&!touchDrags.size&&!down&&!freeStroke){carryAt(held||{},null);if(handBottle)handBottle={...handBottle,inside:false,visible:false};ghost.hidden=true;}});
window.addEventListener("blur",()=>{endDrag(true);clearPickup();});
for(const kind of ["pointerup","pointercancel"])document.addEventListener(kind,e=>{
 if(drag||!e.isPrimary||e.pointerType!=="touch"&&mouseMaterial!==e.pointerId)return;
 if(e.pointerType==="mouse")mouseMaterial=null;
 if(carriedPour){if(e.type==="pointercancel"||!flow.state.outlet)flow.stop();carriedPour=false;}
 carryPt=null;
 if(held&&!paused)showPickup(held,window.MarubiView.x(e),window.MarubiView.y(e),Boolean(flow.state.outlet&&flow.state.queue&&handBottle?.inside));
},true);
function describe(b){
 const k=b.dataset.prop;
 if(k)return {kind:k==="oil"||k==="batter"?k:"dress",value:k,label:b.getAttribute("aria-label"),icon:propGlyph[k],color:shellColors[k],shape:b.dataset.shape};
 const ing=b.dataset.ingredient??b.dataset.stock;
 if(ing)return {kind:"fill",value:ing,label:opt[ing]||b.textContent.trim(),icon:foodGlyph[ing],color:colorsByIngredient[ing],shape:"food"};
 const tool=b.dataset.tool;
 if(tool)return {kind:tool,value:null,label:b.querySelector(".toolname")?.textContent??b.textContent.trim(),color:"#e4ac75",shape:"tool",icon:b.querySelector(".toolicon")?.textContent||"◆"};
 return null;
}
function panPoint(x,y,source){
 if(source?.closest(".scene-rail,.stock-hotspots,.dial-panel,.guest-layer,.stage-heat,.scene-ui"))return null;
 if(!source?.closest("#stage"))return null;
 if(kitchen&&stage.dataset.renderer==="webgl")return kitchen.panAt(x,y);
 const b=window.MarubiView.rect($("wells"));if(x<b.left||x>b.right||y<b.top||y>b.bottom)return null;
 const {PAN_X,PAN_Z,PAN_FRONT}=window.Takoyaki;
 return {x:(x-b.left)/b.width*2*PAN_X-PAN_X,z:(y-b.top)/b.height*2*PAN_Z+PAN_FRONT};
}
function fallbackHead(kind,x,y){
 const blade=kind==="clean",[bx,by]=blade?[x-56.4,y+7.2]:[x-5,y+45];
 const p=panPoint(bx,by,window.MarubiView.at(bx,by));if(!p)return null;
 if(blade)return {...p,foot:{dx:1,dz:0,width:.324,depth:.12,blade:true}};
 const b=window.MarubiView.rect($("wells")),{PAN_X,PAN_Z}=window.Takoyaki;
 // Map the visible bristle tip width (38 px) to the CSS fallback pan.
 return {...p,foot:{dx:0,dz:1,width:21*2*PAN_X/b.width,depth:4.5*2*PAN_Z/b.height}};
}
function interpolateFoot(a,b,t){
 if(!b.foot||!a.foot||!Number.isFinite(a.foot.y)||!Number.isFinite(b.foot.y))return b.foot;
 return {...b.foot,y:a.foot.y+(b.foot.y-a.foot.y)*t};
}
const panTool=t=>["oil","batter","fill"].includes(t);
function dropTarget(x,y,spec){
 const kind=spec.kind;
 if(kind==="oil"){
  const pose=stage.dataset.renderer==="webgl"?kitchen?.toolPose?.("oil",x,y,true,pan):null;
  if(stage.dataset.renderer==="webgl"){
   if(!pose?.contact)return {el:null,point:null};
   const at=window.MarubiView.at(...pose.screen),blocked=!at?.closest("#stage")||at.closest(".stage-heat,.order-ticket,.nearby-stock button,.scene-action-stack,.guide-stack");
   const tip=pose.tip;
   return {el:null,point:!blocked?{...tip,foot:pose.foot}:null};
  }
  return {el:null,point:fallbackHead("oil",x,y)};
 }
 if(containerTool(kind)){
  const rect=window.MarubiView.rect(stage);
  if(x<rect.left||x>rect.right||y<rect.top||y>rect.bottom)return {el:null,point:null};
  const pose=stage.dataset.renderer==="webgl"?kitchen?.toolPose?.(heldKind(spec),x,y,true):null;
  if(pose){
   const [u,v]=pose.screen, surface=window.MarubiView.at(u,v);
   if(surface?.closest(".stage-heat,.order-ticket,.nearby-stock button,.scene-action-stack,.guide-stack"))return {el:null,point:null};
   const {x,z}=pose.tip;
   const i=panLanding(x,z).i;
   if(i>=0)return {el:null,point:{x,z,outlet:pose.tip}};
   const plateHit=kind==="dress"?surface?.closest(".serving[data-i]:not(:disabled)"):null;
   return {el:plateHit||null,point:null};
  }
  [x,y]=kind==="batter"?[x-47,y-6]:window.Takoyaki.needleTip(x,y,needleScale()*.65,-1);
 }
 const source=window.MarubiView.at(x,y), serving=source?.closest(".serving[data-i]:not(:disabled)");
 if(kind==="dress"&&serving)return {el:serving,point:null};
 const el=source?.closest(".well[data-i]:not(:disabled)")||null;
 return {el,point:panTool(kind)?panPoint(x,y,source):null};
}
function brushBetween(prev,point,owned=false){
 if(!point||(!owned&&active!=="oil"&&held?.kind!=="oil"&&drag?.spec.kind!=="oil"))return false;
 const a=prev||point,d=Math.hypot(point.x-a.x,point.z-a.z);
 if(a!==point&&d<.045)return false;
 const steps=Math.min(160,Math.max(1,Math.ceil(d/.055)));
 let applied=false;
 for(let i=1;i<=steps;i++)applied=flow.brushAt(pan,a.x+(point.x-a.x)*i/steps,a.z+(point.z-a.z)*i/steps,d>.001?point.x-a.x:0,d>.001?point.z-a.z:1,interpolateFoot(a,point,i/steps))||applied;
 if(applied){sfx("brush");setStatus("抹油刷接觸的位置留下薄油。");}
 return applied;
}
function freeApplication(spec,point){
 const {kind,value}=spec,{x,z}=point,{i,inside}=panLanding(x,z);if(i<0)return false;
 if(kind==="batter"){flow.aimAt(x,z);setStatus("麵糊落在你指定的鍋面位置。");return true;}
 if(kind==="oil")return brushBetween(null,point);
 if(kind==="fill"){
  const key=value||filling.value;
  if(active!=="fill"||key!==filling.value)return false;
  solids.sprinkleAt(x,z,key,1);sfx("ingredient:"+key);setStatus("已加料，碎片會停在落下的位置。");return true;
 }
 if(kind==="dress"){
  const key=value||condiment.value;
  if(materials[key]?.phase==="liquid")flow.liquidAt(key,x,z,pan);
  else solids.sprinkleAt(x,z,key,0);
  sfx("season:"+key);setStatus("調味料已落到鍋面；木舟上的出餐份量仍可另外調味。");return true;
 }
 return false;
}
function canDrop(d,el){
 const p=el&&pan[Number(el.dataset.i)];
 if(!p||paused||finished)return false;
 if(d.spec.kind==="dress")return p.served;
 if(p.served)return false;
 if(d.spec.kind==="oil")return !p.batter;
 if(d.spec.kind==="batter")return true;
 if(d.spec.kind==="fill")return true;
 if(d.spec.kind==="half")return !!p.batter&&!p.half&&canTurn(p);
 if(d.spec.kind==="turn")return canTurn(p);
 if(d.spec.kind==="plate")return !!p.batter;
 return false;
}
let platedInfo=null,platedInfoTimer=0;
function hidePlatedInfo(){clearTimeout(platedInfoTimer);platedInfo?.remove();platedInfo=null;}
function showPlatedInfo(slot,warning=""){
 const p=pan.plated[slot],info=p&&stall?.platedFlavorInfo(p);if(!info)return;
 hidePlatedInfo();
 const tip=document.createElement("div"),title=document.createElement("strong"),body=document.createElement("span"),missing=document.createElement("span");
 tip.className="plated-info";tip.setAttribute("role","status");tip.dataset.warning=String(!!warning);
 if(info.icon)title.append(info.icon);else{const icon=document.createElement("i");icon.textContent="●";icon.className="recipe-icon";icon.setAttribute("aria-hidden","true");title.append(icon);}
 title.append(document.createTextNode(info.name));body.textContent="已加入："+info.added;missing.textContent=warning||(info.missing?"尚缺："+info.missing:"");
 tip.append(title,body);if(missing.textContent)tip.append(missing);stage.append(tip);platedInfo=tip;
 const a=window.MarubiView.rect(views[slot].plate),b=window.MarubiView.rect(stage),tw=tip.offsetWidth,th=tip.offsetHeight;
 tip.style.left=Math.max(4,Math.min(b.width-tw-4,a.left-b.left+a.width/2-tw/2))+"px";
 tip.style.top=Math.max(4,Math.min(b.height-th-4,a.top-b.top-th-5))+"px";
 platedInfoTimer=setTimeout(hidePlatedInfo,3500);
}
document.addEventListener("pointerdown",()=>hidePlatedInfo(),true);
let seasonPending=null;
function cancelSeason(){if(seasonPending){clearTimeout(seasonPending.timer);seasonPending.node?.remove();seasonPending=null;}}
function seasonSlot(slot){
 if(paused||finished||active!=="dress"||drag||seasonPending)return;
 const p=pan.plated[slot],key=condiment.value;
 if(!p||!keys.includes(key))return;
 if(window.Takoyaki.dressConflict(p,key)){const warning="每顆只能加一種主口味。";setStatus(warning);showPlatedInfo(slot,warning);return;}
 effect={kind:"serve-spice",start:performance.now(),key,slot};
 let node;
 if(stage.dataset.renderer!=="webgl"){
  node=document.createElement("span");node.className="season-shake";
  const a=window.MarubiView.rect(views[slot].plate),b=window.MarubiView.rect(stage);
  node.style.left=a.left-b.left+a.width*.5+"px";node.style.top=a.top-b.top+a.height*.15+"px";
  const stream=document.createElement("i");stream.style.backgroundColor=shellColors[key];stream.className=materials[key]?.phase==="liquid"||key==="cheese"||key==="mentaiko"?"season-stream liquid":"season-stream grain";
  node.append(propArt(key),stream);stage.append(node);
 }
 sfx("season:"+key);
 seasonPending={node,timer:setTimeout(()=>{
  node?.remove();seasonPending=null;
  if(pan.plated[slot]!==p||finished){paint();return;}
  setStatus(apply(p,"dress",key));paint();showPlatedInfo(slot);
 },580)};
 paint();
}
let deliveryDrag=null, deliveryClick=null;
function plateTrashTarget(e){
 const target=window.MarubiView.at(window.MarubiView.x(e),window.MarubiView.y(e));
 return !!target&&binTarget.contains(target);
}
function deliveryTarget(e,id){
 const target=window.MarubiView.at(window.MarubiView.x(e),window.MarubiView.y(e));
 if(!target||!stage.contains(target)||target.closest(".service-hud,.scene-action-stack,.guide-stack,.scene-profile"))return false;
 const card=stage.querySelector("#orderCards>.order-ticket");
 if(Number(card?.dataset.order)!==id)return false;
 return card.contains(target)||stage.dataset.renderer==="webgl"&&kitchen?.guestAt?.(window.MarubiView.x(e),window.MarubiView.y(e));
}
function trayDropSlot(target){
 const b=target?.closest(".serving[data-i]");
 return b&&plate.contains(b)?Number(b.dataset.i):-1;
}
function reheatDropSlot(x,y,target){
 if(stage.dataset.renderer==="webgl"){
  const pt=panPoint(x,y,target),at=pt&&panLanding(pt.x,pt.z);
  return at?.inside?at.i:-1;
 }
 const b=target?.closest(".well[data-i]:not(:disabled)");
 return b&&$("wells").contains(b)?Number(b.dataset.i):-1;
}
function dropDelivery(){
 const d=deliveryDrag;if(!d)return;deliveryDrag=null;
 d.mark?.remove();d.source.classList.remove("serving-picked");stage.removeAttribute("data-delivery-target");stage.removeAttribute("data-delivery-slot");stage.removeAttribute("data-delivery-trash");stage.removeAttribute("data-delivery-x");stage.removeAttribute("data-delivery-y");
 if(d.source.hasPointerCapture(d.pid))d.source.releasePointerCapture(d.pid);
 if(d.moved||d.fromTouch)deliveryClick={source:d.source,expires:performance.now()+450};
}
function touchTraySlot(x,y){
 // Pick the nearest physical slot (including empty slots) so adjacent occupied balls do not steal a tap.
 let best=-1,bestDistance=Infinity;
 for(let i=0;i<views.length;i++){
  const button=views[i].plate,r=window.MarubiView.rect(button);
  if(!r?.width||!r?.height)continue;
  const pad=Math.min(13,Math.max(6,Math.min(r.width,r.height)*.25));
  const rx=Math.max(20,r.width/2+pad),ry=Math.max(20,r.height/2+pad);
  const dx=x-r.left-r.width/2,dy=y-r.top-r.height/2,dist=(dx/rx)**2+(dy/ry)**2;
  if(dist<=1&&dist<bestDistance){best=i;bestDistance=dist;}
 }
 return best;
}
function beginPlatedDrag(e,b,fromTouch=false){
 const i=Number(b?.dataset.i),food=pan.plated[i],id=stall?.playing()?stall.state.orders[0]?.id:null;
 if(!b||!food||e.button!==0||(!fromTouch&&!e.isPrimary)||active!=="none"||drag||deliveryDrag||touchDrags.size||seasonPending||paused||finished)return false;
 deliveryDrag={pid:e.pointerId,source:b,i,food,id,x:window.MarubiView.x(e),y:window.MarubiView.y(e),moved:false,mark:null,fromTouch};
 try{b.setPointerCapture(e.pointerId);}catch{}
 if(fromTouch){e.preventDefault();e.stopImmediatePropagation();}
 return true;
}
function platedTouchDown(e){
 if(e.pointerType!=="touch"||e.button!==0||active!=="none"||drag||deliveryDrag||touchDrags.size||seasonPending||paused||finished)return;
 const target=e.target;if(!target.closest?.("#stage")||target.closest(".well,.nearby-stock button,.scene-ui,.stage-heat,.scene-rail,.order-ticket"))return;
 const actual=target.closest(".serving[data-i]"),direct=actual&&plate.contains(actual)&&pan.plated[Number(actual.dataset.i)];
 const i=direct?Number(actual.dataset.i):touchTraySlot(window.MarubiView.x(e),window.MarubiView.y(e));
 if(i>=0&&pan.plated[i])beginPlatedDrag(e,views[i].plate,true);
}
plate.addEventListener("pointerdown",e=>{if(e.pointerType!=="touch")beginPlatedDrag(e,e.target.closest(".serving"));});
document.addEventListener("pointermove",e=>{
 const d=deliveryDrag;if(!d||e.pointerId!==d.pid)return;
 if(!d.moved&&Math.hypot(d.x-window.MarubiView.x(e),d.y-window.MarubiView.y(e))<(d.fromTouch?4.5:7))return;
 if(!d.moved){
  hideDragGuide();hidePlatedInfo();d.moved=true;d.source.classList.add("serving-picked");stage.dataset.deliverySlot=String(d.i);
  const mark=document.createElement("span");mark.className="delivery-ghost";mark.setAttribute("aria-hidden","true");
  const source=window.MarubiView.rect(d.source),art=document.createElement("span");
  art.className="delivery-art serving";art.append(...Array.from(d.source.children,c=>c.cloneNode(true)));
  mark.style.width=source.width+"px";mark.style.height=source.height+"px";mark.append(art);
  document.body.append(mark);d.mark=mark;
 }
 const trash=plateTrashTarget(e),hit=!trash&&d.id!=null&&deliveryTarget(e,d.id);d.mark.style.left=window.MarubiView.x(e)+"px";d.mark.style.top=window.MarubiView.y(e)+"px";
 stage.dataset.deliveryX=String(window.MarubiView.x(e));stage.dataset.deliveryY=String(window.MarubiView.y(e));
 stage.dataset.deliveryTarget=String(hit);stage.dataset.deliveryTrash=String(trash);e.preventDefault();
},{passive:false});
document.addEventListener("pointerup",e=>{
 const d=deliveryDrag;if(!d||e.pointerId!==d.pid)return;
 if(!d.moved){dropDelivery();if(d.fromTouch){e.preventDefault();showPlatedInfo(d.i);}if(active!=="dress")showDragGuide(e,{kind:"delivery"});return;}
 e.preventDefault();
 const trash=plateTrashTarget(e),hit=!trash&&d.id!=null&&deliveryTarget(e,d.id);dropDelivery();
 if(paused||finished||pan.plated[d.i]!==d.food)return;
 if(trash){
  pan.plated[d.i]=null;showDiscardFX([window.MarubiView.x(e),window.MarubiView.y(e)]);sfx("discard");
  setStatus("已從裝盤處丟棄 1 顆章魚燒。");paint();return;
 }
 if(hit){if(stall.deliverPiece(d.id,d.food))setStatus("已交付 1 顆章魚燒。");return;}
 const target=window.MarubiView.at(window.MarubiView.x(e),window.MarubiView.y(e)), exactSlot=trayDropSlot(target),slot=exactSlot>=0?exactSlot:d.fromTouch&&!target?.closest(".well,.nearby-stock button,.scene-ui,.stage-heat,.order-ticket")?touchTraySlot(window.MarubiView.x(e),window.MarubiView.y(e)):-1;
 if(slot>=0){
  if(slot!==d.i){
   [pan.plated[d.i],pan.plated[slot]]=[pan.plated[slot],d.food];
   setStatus("已調整章魚燒的裝盤位置。");paint();
  }
  return;
 }
 const i=reheatDropSlot(window.MarubiView.x(e),window.MarubiView.y(e),target),K=window.Takoyaki;
 if(i>=0&&K.liftFromTray(pan,d.i)){
  const hasIngredients=Boolean(pan[i]?.scatter?.length||Object.keys(pan[i]?.fill||{}).length);
  if(K.returnCarriedToWell(pan,i)){
   setStatus(hasIngredients?"已回鍋補煎，與鍋槽食材結合並清除調味料，重新裝盤後可再調味。":"已放回鍋槽補煎，全部調味料已清除。");sfx(540);paint();return;
  }
  K.cancelTrayLift(pan);setStatus("此鍋槽已有麵糊或章魚燒，未移動。");paint();return;
 }
 setStatus("未拖到裝盤格、鍋槽、客人或垃圾桶，章魚燒仍留在原位。");
});
for(const type of ["pointercancel","lostpointercapture"])document.addEventListener(type,e=>{if(deliveryDrag?.pid===e.pointerId&&(type==="pointercancel"||!(e.buttons&1)))dropDelivery();});
window.addEventListener("blur",()=>{dropDelivery();if(!guidePinned)hideDragGuide();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){dropDelivery();if(!guidePinned)hideDragGuide();}});
plate.addEventListener("click",e=>{if(deliveryClick?.expires>performance.now()&&deliveryClick.source.contains(e.target)){deliveryClick=null;e.stopImmediatePropagation();e.preventDefault();}},true);
function utensilPoint(kind,x,y){
 if(stage.dataset.renderer==="webgl")return kitchen?.freeHandPose?.(kind,x,y,-1,true,pan)?.screen||[x,y];
 return dockedNeedlePoint(x,y,1);
}
function tipSlot(x,y){
 if(stage.dataset.renderer==="webgl"){
  const slot=kitchen?.plateSlotAt?.(x,y);return Number.isInteger(slot)?slot:-1;
 }
 const pt=utensilPoint("transfer",x,y),e=window.MarubiView.at(...pt)?.closest(".serving");
 return e?Number(e.dataset.i):-1;
}
let activeDiscardFX=null;
function showDiscardFX(from){
 activeDiscardFX?.remove();
 const bin=window.MarubiView.rect(binTarget);
 if(!bin.width||!bin.height)return;
 const x=bin.left+bin.width*.5,y=bin.top+bin.height*.30;
 const fx=document.createElement("span");fx.className="discard-fx";fx.setAttribute("aria-hidden","true");
 fx.style.setProperty("--fx-x",x+"px");fx.style.setProperty("--fx-y",y+"px");
 fx.style.setProperty("--launch-x",Math.max(-30,Math.min(30,from[0]-x))+"px");
 fx.style.setProperty("--launch-y",Math.min(-11,Math.max(-42,from[1]-y))+"px");
 fx.innerHTML='<i class="discard-ball"></i><i class="discard-ripple"></i>'+Array.from({length:6},(_,i)=>'<i class="discard-flake" style="--dir:'+(i*61+8)+'deg;--reach:'+(15+i%3*5)+'px"></i>').join("");
 activeDiscardFX=fx;document.body.append(fx);
 setTimeout(()=>{fx.remove();if(activeDiscardFX===fx)activeDiscardFX=null;},560);
}
function handleUtensil(d,e,ending=false){
 const {kind}=d.spec,x=window.MarubiView.x(e),y=window.MarubiView.y(e);
 if(!dragOnly(kind))return false;
 if(kind==="turn"){needleStroke(e,ending);return true;}
 if(kind==="clean"){const pt=scraperPoint(x,y);showScraper(x,y,pt,!!pt);scrubAt(pt);return true;}
 if(kind==="oil"||kind==="batter"){
  const {point}=dropTarget(x,y,d.spec);
  showPickup(d.spec,x,y,!!point);if(!ending||point&&kind==="oil")carryAt(d.spec,point);return true;
 }
 const held3d=handModel("transfer",x,y,true,-1);
 ghost.hidden=held3d;ghost.dataset.shape="transfer";ghost.style.left=x+"px";ghost.style.top=y+"px";
 ghost.style.setProperty("--needle-scale",needleScale());ghost.style.setProperty("--needle-scale-x",needleScale());
 let icon=ghost.querySelector(".transfer-needle");
 if(!icon){icon=needleIcon(true);icon.classList.add("transfer-needle");ghost.append(icon);}
 ghost.classList.toggle("carrying",Boolean(pan.carried));
 const K=window.Takoyaki, slot=tipSlot(x,y), point=utensilPoint("transfer",x,y);
 if(pan.carried){
  const isTrash=stage.dataset.renderer==="webgl"?kitchen?.trashAt(x,y):binTarget.contains(window.MarubiView.at(...point));
  const old=isTrash?K.discardCarried(pan):K.placeOnTray(pan,slot);
  if(old>=0){
   flow.clearWellOil(old);
   setStatus(isTrash?"已丟棄章魚燒。該鍋孔請重新抹油。":"已裝盤。可空手拖曳木盤上的章魚燒。");
   if(isTrash)showDiscardFX(point);
   sfx(isTrash?"discard":540);paint();
  }
 }else if(!ending){
  const hit=stage.dataset.renderer==="webgl"?kitchen?.transferWellAt?.(x,y,pan):needleHit(...point)?.i;
  const i=Number.isInteger(hit)?hit:hit?.i;
  if(Number.isInteger(i)&&K.liftForTray(pan,i)){setStatus("已挑起成品，移到裝盤處空位或丟入垃圾桶。");paint();}
 }
 ghost.classList.toggle("carrying",Boolean(pan.carried));
 return true;
}
function hoverDrag(d,x,y){
 const {el,point}=dropTarget(x,y,d.spec), good=Boolean(point)||canDrop(d,el);
 if(d.target!==el){d.target?.classList.remove("object-drop-ok","object-drop-no");d.target=el;}
 if(el){el.classList.toggle("object-drop-ok",good);el.classList.toggle("object-drop-no",!good);}
 showPickup(d.spec,x,y,liquidTool(d.spec.kind)?!!point:good);
 if(panTool(d.spec.kind))carryAt(d.spec,point);
 return {el,point,good};
}
// Guidance is visual only: it never captures input or applies tools.
const dragGuide=document.createElement("div");
dragGuide.className="drag-lesson";dragGuide.hidden=true;dragGuide.setAttribute("aria-hidden","true");
dragGuide.innerHTML='<svg aria-hidden="true"><path class="drag-track"/><path class="drag-arrow"/><g class="drag-gesture"><g class="drag-gesture-icon"><circle r="16" fill="currentColor" opacity=".20"/><path d="M-4 7V-5a2 2 0 0 1 4 0v5a2 2 0 0 1 4 0v2a2 2 0 0 1 4 0v4c0 4-2 7-7 7h-2c-2 0-4-2-6-5l-2-4a2 2 0 0 1 3-2z" fill="currentColor"/></g></g></svg><span></span><span class="drag-trash-label" hidden>垃圾桶</span><span class="drag-reheat-label" hidden>放回鍋內</span>';
document.body.append(dragGuide);
let guideMotion=null,guideTimer=0,guidePinned=null;
function hideDragGuide(){
 clearTimeout(guideTimer);guideMotion?.cancel();guideMotion=null;guidePinned=null;dragGuide.hidden=true;delete dragGuide.dataset.persistent;
}
function showDragGuide(e,spec,anchor=null){
 hideDragGuide();
 if(anchor){guidePinned={spec,anchor};dragGuide.dataset.persistent="true";}
 const panBox=window.MarubiView.rect(stage.querySelector(".pan")),stageBox=window.MarubiView.rect(stage),uiScale=(Number(document.body.dataset.hudScale)||100)/100;
 const a=[window.MarubiView.x(e),window.MarubiView.y(e)], raw=kitchen?.projectPanPoint(0,0);
 const end=raw||[panBox.left+panBox.width/2,panBox.top+panBox.height*.46];
 const center=el=>{const q=window.MarubiView.rect(el);return [q.left+q.width/2,q.top+q.height/2];};
 const trash=center(binTarget),card=stage.querySelector("#orderCards>.order-ticket .order-bubble");
 const delivery=spec.kind==="delivery", transfer=spec.kind==="transfer";
 const availableWells=delivery?pan.map((p,i)=>({p,i})).filter(({p})=>!p.served&&p.batter<=0&&p.overflow<=0):[];
 const reheatTargets=availableWells.map(({i})=>center(views[i].b)).filter(q=>q.every(Number.isFinite));
 reheatTargets.sort((l,r)=>Math.hypot(l[0]-a[0],l[1]-a[1])-Math.hypot(r[0]-a[0],r[1]-a[1]));
 const reheat=reheatTargets[0]||end;
 const main=delivery?(card?center(card):[stageBox.left+stageBox.width*.5,stageBox.top+stageBox.height*.29]):end;
 const bEnd=Math.hypot(main[0]-a[0],main[1]-a[1])>=42?main:[a[0]+(a[0]<stageBox.left+stageBox.width/2?42:-42),a[1]-22];
 function geometry(from,to){
  const [tx,ty]=to, dx=tx-from[0],dy=ty-from[1],len=Math.hypot(dx,dy)||1;
  const bend=Math.min(60,Math.max(15,len*.21)), side=dx<0?-1:1;
  const cx=from[0]+dx*.51+dy/len*bend*side,cy=from[1]+dy*.51-dx/len*bend*side;
  const tangent=Math.hypot(tx-cx,ty-cy)||1,ux=(tx-cx)/tangent,uy=(ty-cy)/tangent,wing=10*uiScale,inner=4*uiScale,sideWing=3*uiScale;
  const point=t=>{const q=1-t;return [q*q*from[0]+2*q*t*cx+t*t*tx,q*q*from[1]+2*q*t*cy+t*t*ty];};
  return {point,line:`M ${from.join(" ")} Q ${cx} ${cy} ${tx} ${ty}`,arrow:`M ${tx-ux*wing+uy*wing*.68} ${ty-uy*wing-ux*wing*.68} Q ${tx-ux*inner+uy*sideWing} ${ty-uy*inner-ux*sideWing} ${tx} ${ty} Q ${tx-ux*inner-uy*sideWing} ${ty-uy*inner+ux*sideWing} ${tx-ux*wing-uy*wing*.68} ${ty-uy*wing+ux*wing*.68}`};
 }
 const branches=[[a,bEnd],...(delivery?[[a,trash],[a,reheat]]:transfer?[[bEnd,trash]]:[])];
 const paths=branches.map(([from,to])=>geometry(from,to));
 dragGuide.querySelector(".drag-track").setAttribute("d",paths.map(p=>p.line).join(" "));
 dragGuide.querySelector(".drag-arrow").setAttribute("d",paths.map(p=>p.arrow).join(" "));
 dragGuide.dataset.lesson=spec.kind;
 const label=dragGuide.querySelector("span");
 const hint={oil:"拖曳刷頭抹油",batter:"拖曳倒入麵糊",turn:"拖曳叉尖翻面",transfer:"裝盤叉：先挑起，再裝盤或丟棄",clean:"拖曳刀頭清理鍋面"};
 label.textContent=delivery?(card?"交付客人":"營業時可交付客人"):hint[spec.kind]||"按住並拖移";dragGuide.hidden=false;
 function position(el,x,y){const half=el.offsetWidth/2;el.style.left=Math.min(window.MarubiView.w()-half-8,Math.max(half+8,x))+"px";el.style.top=Math.min(window.MarubiView.h()-el.offsetHeight-8,Math.max(8,y))+"px";}
 position(label,delivery?bEnd[0]:(a[0]+bEnd[0])*.5,delivery?bEnd[1]+22:(a[1]+bEnd[1])*.5+18);
 const binLabel=dragGuide.querySelector(".drag-trash-label");
 binLabel.hidden=branches.length<2;if(!binLabel.hidden)position(binLabel,trash[0],trash[1]+18);
 const reheatLabel=dragGuide.querySelector(".drag-reheat-label");
 reheatLabel.hidden=!delivery;
 if(delivery){reheatLabel.textContent=reheatTargets.length?"放回鍋內（清除調味）":"放回鍋內（需空鍋槽）";position(reheatLabel,reheat[0],reheat[1]-28);}
 const g=dragGuide.querySelector(".drag-gesture"),move=([x,y],opacity,offset)=>({transform:`translate(${x}px,${y}px)`,opacity,offset});
 g.style.transform=`translate(${a[0]}px,${a[1]}px)`;
 if(!matchMedia("(prefers-reduced-motion: reduce)").matches){
  const along=(path,start,finish)=>Array.from({length:17},(_,i)=>move(path.point(i/16),.94,start+(finish-start)*i/16));
  let keys=[];
  if(delivery){
   paths.forEach((path,i)=>{const start=i/3,finish=(i+1)/3-.045;if(i)keys.push(move(a,0,start));keys.push(...along(path,start+.012,finish),move(branches[i][1],0,finish+.025));});
   keys.push(move(reheat,0,1));
  }else{
   keys=along(paths[0],0,paths.length===1?.82:.45);
   if(transfer)keys.push(...along(paths[1],.49,.90));
   keys.push(move(branches.length>1?trash:bEnd,0,1));
  }
  guideMotion=g.animate(keys,{duration:delivery?2900:branches.length===1?1050:1900,iterations:anchor?Infinity:2,easing:"ease-in-out"});
 }
 if(!anchor)guideTimer=setTimeout(hideDragGuide,delivery?5900:branches.length===1?2150:3900);
}
window.addEventListener("resize",()=>{
 if(!guidePinned)return;
 const {spec,anchor}=guidePinned, r=window.MarubiView.rect(anchor);
 if(r.width&&r.height)showDragGuide({clientX:window.MarubiView.rawX(r.left+r.width/2,r.top+r.height/2),clientY:window.MarubiView.rawY(r.left+r.width/2,r.top+r.height/2)},spec,anchor);
});

const touchDrags=new Map(), touchReturns=new Map(), touchClicks=new Map();
const parallelTool=kind=>kind==="clean"||kind==="oil"||kind==="batter"||kind==="transfer"||kind==="turn";
let touchArt=false;
function touchToolKey(d){return d.spec.kind==="turn"?"fork:"+(d.facing||1):d.spec.kind}
function touchDockedAway(kind){
 return touchReturns.has(kind)||Array.from(touchDrags.values()).some(d=>d.moved&&touchToolKey(d)===kind);
}
function touchPouring(){return Array.from(touchDrags.values()).some(d=>d.pouring);}
function refreshTouchDock(){setHandMarker(stage.dataset.pickedObject||"",true); }
function withTouchArt(d,run){
 const baseGhost=ghost, baseHand=handBottle;
 ghost=d.ghost;handBottle=d.hand;touchArt=true;
 try{run();}finally{d.hand=handBottle;handBottle=baseHand;ghost=baseGhost;touchArt=false;}
}
function stopTouchReturn(kind){
 const r=touchReturns.get(kind);if(!r)return;
 r.ghost.remove();touchReturns.delete(kind);refreshTouchDock();
}
function touchHandModels(now){
 const hands=Array.from(touchDrags.values(),d=>d.hand).filter(Boolean);
 for(const [key,r] of touchReturns){
  const {hand,target,ghost}=r,kind=hand.kind,t=Math.min(1,(now-r.start)/r.ms);
  if(t>=1||document.hidden){stopTouchReturn(key);continue;}
  const q=1-(1-t)**3,straighten=1-(1-Math.min(1,t*1.38))**3;
  if(stage.dataset.renderer==="webgl"){
   hands.push({...hand,[kind==="batter"?"returning":"returningTool"]:{q,straighten},visible:true});continue;
  }
  const b=window.MarubiView.rect(target),[u,v]=(kind==="fork"&&hand.facing<0?[1,.82]:dockAnchor[kind])||[.5,.9];
  ghost.hidden=false;ghost.style.left=(hand.x+(b.left+b.width*u-hand.x)*q)+"px";
  ghost.style.top=(hand.y+(b.top+b.height*v-hand.y)*q-Math.sin(q*Math.PI)*13)+"px";
  if(r.art){
   if(kind==="batter")r.art.style.transform="rotate("+(hand.inside?-83*(1-straighten):0)+"deg) scale("+(1+(b.height/53-1)*q)+")";
   else r.art.style.transform=r.transform+" scale("+(1+(b.width/(r.art.offsetWidth||b.width||1)-1)*q)+")";
  }
 }
 return hands;
}
function applyTouchDrag(d,e,ending=false){
 const {kind}=d.spec,x=window.MarubiView.x(e),y=window.MarubiView.y(e);
 if(kind==="transfer"){withTouchArt(d,()=>handleUtensil(d,e,ending));return;}
 if(kind==="turn"){
  if(!d.needleGrip)d.needleGrip={id:d.pid,prev:needlePoint(d.x,d.y,d.facing),start:null,travel:0,x:d.x,y:d.y};
  withTouchArt(d,()=>needleStrokeFor(d.needleGrip,e,ending,d.facing,false));return;
 }
 if(kind==="clean"){
  const point=scraperPoint(x,y);
  withTouchArt(d,()=>showScraper(x,y,point,!!point));
  if(!ending||x!==d.lastX||y!==d.lastY)scrubAt(point,d);
 }else{
  const {point}=dropTarget(x,y,d.spec);
  withTouchArt(d,()=>showPickup(d.spec,x,y,!!point));
  if(kind==="oil"){
   if(!ending||x!==d.lastX||y!==d.lastY)brushBetween(d.last,point,true);
   d.last=point;
  }else if(!ending&&point){
   if(!d.pouring)sfx("pour");
   flow.aimAt(point.x,point.z,!d.pouring,.10,kind,point.outlet);d.pouring=true;
  }else if(d.pouring){d.pouring=false;flow.stop();}
 }
 d.lastX=x;d.lastY=y;
}
function finishTouchDrag(d,e=null,cancel=false){
 if(!touchDrags.has(d.pid))return;
 if(d.moved&&!cancel&&e)applyTouchDrag(d,e,true);
 touchDrags.delete(d.pid);
 if(d.spec.kind==="turn"&&!Array.from(touchDrags.values()).some(p=>p.spec.kind==="turn"))stage.dataset.needleContact="";
 if(d.pouring){d.pouring=false;flow.stop();}
 if(d.moved&&d.spec.kind==="transfer")window.Takoyaki.cancelTrayLift(pan);
 d.source.classList.remove("object-source-grabbed");
 if(d.source.hasPointerCapture(d.pid))d.source.releasePointerCapture(d.pid);
 if(d.moved&&d.hand&&!cancel&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
  const kind=d.hand.kind,key=touchToolKey(d),target=d.source.querySelector(dockArt[kind]||".prop-art")||d.source;
  const b=window.MarubiView.rect(target),distance=Math.hypot(d.hand.x-b.left-b.width/2,d.hand.y-b.top-b.height/2);
  const art=d.ghost.querySelector(returnArt[kind]||".held-bottle"), matrix=art&&getComputedStyle(art).transform;
  touchReturns.set(key,{hand:d.hand,target,ghost:d.ghost,art,transform:matrix&&matrix!=="none"?matrix:"",ms:Math.min(420,Math.max(240,220+distance*.37)),start:performance.now()});
 }else d.ghost?.remove();
 refreshTouchDock();
 if(!drag&&!Array.from(touchDrags.values()).some(p=>p.moved))document.body.classList.remove("object-dragging");
 if(d.moved)paint();
 if(!cancel&&e&&!d.moved){if(d.named)nameTimeout=setTimeout(hideTableName,1600);else if(!Array.from(touchDrags.values()).some(p=>p.moved))showDragGuide(e,d.spec,d.source);}
 clearTimeout(d.nameTimer);
 if(cancel&&d.named)hideTableName();
}
function cancelTouchDrags(){
 for(const d of touchDrags.values())finishTouchDrag(d,null,true);
 for(const kind of touchReturns.keys())stopTouchReturn(kind);
 touchClicks.clear();
}
function blockTouchClick(e){
 if(!e.isTrusted)return;
 const now=performance.now();
 for(const [id,entry] of touchClicks){
  if(now>entry.until){touchClicks.delete(id);continue;}
  if(e.pointerId===id||e.pointerType==="touch"&&entry.source.contains(e.target)){
   touchClicks.delete(id);e.preventDefault();e.stopImmediatePropagation();return;
  }
 }
}
 // Preserve the exact native hit first; only expand into otherwise empty space.
 // Measure distance to the real projected silhouette, rather than large overlapping rectangles.
 function seasoningTouchTarget(e){
  const target=window.MarubiView.at(window.MarubiView.x(e),window.MarubiView.y(e))||e.target;
  const direct=target.closest?.("button[data-prop]");
  const valid=b=>b&&!b.disabled&&!b.hidden&&!b.classList.contains("hand-away")&&keys.includes(b.dataset.prop)&&b.getClientRects().length>0;
  if(valid(direct))return direct;
  if(!target.closest?.("#stage")||target.closest("button,[role=button],[role=slider],a,input,select,dialog,.order-ticket,.stage-heat,.scene-ui,.scene-rail,.well,.serving"))return null;
  const v=window.MarubiView,r=v.rect(stage),x=v.x(e)-r.left,y=v.y(e)-r.top;
  const pad=Math.min(25,Math.max(8,8/Math.max(.1,v.scale())));
  let chosen=null,best=pad+.001;
  for(const b of $("nearbyStock").querySelectorAll("button[data-prop]")){
   if(!valid(b))continue;
   const rect=v.rect(b);
   if(!rect.width||!rect.height||x<rect.left-r.left-pad||x>rect.right-r.left+pad||y<rect.top-r.top-pad||y>rect.bottom-r.top+pad)continue;
   const hull=(b.dataset.glowPoints||"").split(" ").map(p=>p.split(",").map(Number)).filter(p=>p.length===2&&p.every(Number.isFinite));
   const poly=hull.length>=3?hull:[[rect.left-r.left,rect.top-r.top],[rect.right-r.left,rect.top-r.top],[rect.right-r.left,rect.bottom-r.top],[rect.left-r.left,rect.bottom-r.top]];
   let min=Infinity,inside=false;
   for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [ax,ay]=poly[j],[bx,by]=poly[i],dx=bx-ax,dy=by-ay;
    if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
    const u=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));
    min=Math.min(min,Math.hypot(x-ax-u*dx,y-ay-u*dy));
   }
   const distance=inside?0:min;
   if(distance<best){best=distance;chosen=b;}
  }
  return chosen;
 }
 let seasonTouch=null;
 function cancelSeasonTouch(){
  if(!seasonTouch)return;
  clearTimeout(seasonTouch.timer);seasonTouch=null;
 }
 window.addEventListener("blur",cancelSeasonTouch);
 document.addEventListener("visibilitychange",cancelSeasonTouch);
 function seasonTouchDown(e){
  if(e.pointerType!=="touch"||e.button!==0||!e.isPrimary||seasonTouch||touchDrags.size||drag||deliveryDrag||paused||finished)return;
  const b=seasoningTouchTarget(e);if(!b)return;
  const d={b,id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,named:false};
  seasonTouch=d;hideTableName();
  d.timer=setTimeout(()=>{if(seasonTouch===d&&!d.moved){d.named=true;showTableName(b);}},1000);
  try{b.setPointerCapture(e.pointerId)}catch{}
  e.preventDefault();e.stopImmediatePropagation();
 }
 function seasonTouchMove(e){
  const d=seasonTouch;if(!d||d.id!==e.pointerId)return;
  if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>9){d.moved=true;clearTimeout(d.timer);hideTableName();}
  e.preventDefault();e.stopImmediatePropagation();
 }
 function seasonTouchEnd(e){
  const d=seasonTouch;if(!d||d.id!==e.pointerId||e.type==="lostpointercapture"&&e.target!==d.b)return;
  cancelSeasonTouch();
  if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();
  touchClicks.set(d.id,{source:d.b,until:performance.now()+650});
  if(e.type==="pointerup"&&!d.moved&&!paused&&!finished&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<=9){
   lastPointer={x:window.MarubiView.x(e),y:window.MarubiView.y(e)};d.b.click();
  }
  if(d.named)nameTimeout=setTimeout(hideTableName,1600);
 }
 function touchToolDown(e){
 if(e.pointerType!=="touch"||e.button!==0)return;
 const now=performance.now();
 for(const [id,entry] of touchClicks)if(now>entry.until)touchClicks.delete(id);
 touchClicks.delete(e.pointerId);
 const source=e.target.closest(sources);
 if(!source)return;
 const spec=describe(source);
 if(!spec||!parallelTool(spec.kind))return;
 e.preventDefault();e.stopImmediatePropagation();
 touchClicks.set(e.pointerId,{source,until:performance.now()+700});
 const facing=Number(source.dataset?.facing)||1,key=touchToolKey({spec,facing});
 if(source.disabled||drag||down||paused||finished||Array.from(touchDrags.values()).some(d=>touchToolKey(d)===key))return;
 if(!touchDrags.size){clearPickup();setTool("none");}
 stopTouchReturn(key);hideTableName();hidePlatedInfo();
 const x=window.MarubiView.x(e),y=window.MarubiView.y(e);
 const d={spec,source,pid:e.pointerId,x,y,last:null,moved:false,facing};
 touchDrags.set(d.pid,d);
 d.nameTimer=setTimeout(()=>{if(touchDrags.get(d.pid)===d&&!d.moved&&touchDrags.size===1){d.named=true;showTableName(d.source);}},1000);
 try{source.setPointerCapture(d.pid);}catch{}
}
function touchToolMove(e){
 const d=touchDrags.get(e.pointerId);
 if(!d)return;
 e.preventDefault();e.stopImmediatePropagation();
 if(paused||finished){finishTouchDrag(d,null,true);return;}
 if(!d.moved&&Math.hypot(window.MarubiView.x(e)-d.x,window.MarubiView.y(e)-d.y)<6)return;
 if(!d.moved){
  clearTimeout(d.nameTimer);hideTableName();hideDragGuide();
  d.moved=true;d.ghost=ghost.cloneNode(false);d.ghost.removeAttribute("id");
  d.ghost.classList.add("touch-tool-ghost");d.ghost.classList.remove("carrying");d.ghost.setAttribute("aria-hidden","true");
  d.ghost.style.cssText="";d.ghost.hidden=true;document.body.append(d.ghost);
  d.source.classList.add("object-source-grabbed");document.body.classList.add("object-dragging");
  refreshTouchDock();sfx("pick:"+d.spec.kind);
 }
 applyTouchDrag(d,e);
}
function touchToolEnd(e){
 const d=touchDrags.get(e.pointerId);
 if(!d||e.type==="lostpointercapture"&&e.target!==d.source)return;
 e.stopImmediatePropagation();if(e.cancelable)e.preventDefault();
 touchClicks.set(d.pid,{source:d.source,until:performance.now()+600});
 finishTouchDrag(d,e,e.type!=="pointerup");
}

function endDrag(cancel=false){
 const d=drag;if(!d)return null;drag=null;if(d.moved||!guidePinned)hideDragGuide();
 d.target?.classList.remove("object-drop-ok","object-drop-no");
 d.source.classList.remove("object-source-grabbed");if(cancel){carryAt(d.spec,null);handBottle=null;setHandMarker();ghost.hidden=true;}
 if(dragOnly(d.spec.kind)){const text=status.textContent;stopNeedle();endScrub();const fromTray=pan.carriedTraySlot>=0,returned=window.Takoyaki.cancelTrayLift(pan);flow.stop();clearPickup();setTool("none");if(returned)setStatus(fromTray?"未放入可用鍋槽或垃圾桶，章魚燒已放回原裝盤位置。":"未放入空格，章魚燒已放回原鍋孔。");else if(d.moved)setStatus(text);}
 document.body.classList.remove("object-dragging");
 const capture=d.capture||d.source;if(capture.hasPointerCapture(d.pid))capture.releasePointerCapture(d.pid);
 if(d.moved)suppress={source:d.source,until:performance.now()+450};
 return d;
}
document.addEventListener("pointerdown",e=>{
 const b=e.target.closest(sources);
 if(!b||b.disabled||drag||touchDrags.size||down||paused||finished||e.button!==0||!e.isPrimary)return;
 const spec=describe(b);if(!spec||spec.kind==="dress"||spec.kind==="fill")return;
 clearPickup();
 if(dragOnly(spec.kind))setTool("none");
 const capture=["transfer","batter"].includes(spec.kind)?stage:b;
 drag={pid:e.pointerId,source:b,capture,spec,x:window.MarubiView.x(e),y:window.MarubiView.y(e),moved:false,target:null};
 if(dragOnly(spec.kind)){if(!e.__startTableDrag&&!guidePinned)showDragGuide(e,spec);}else showPickup(spec,window.MarubiView.x(e),window.MarubiView.y(e),false);
 if(dragOnly(spec.kind)||e.pointerType!=="mouse")capture.setPointerCapture(e.pointerId);
});
document.addEventListener("pointermove",e=>{
 if(!drag||e.pointerId!==drag.pid)return;
 if(!drag.moved&&Math.hypot(window.MarubiView.x(e)-drag.x,window.MarubiView.y(e)-drag.y)<6)return;
 if(!drag.moved){
  hideDragGuide();drag.moved=true;ghost.hidden=false;
  ghost.style.setProperty("--ghost-color",drag.spec.color??"#ddb07c");ghost.dataset.shape=drag.spec.shape??"tool";
  document.body.classList.add("object-dragging");drag.source.classList.add("object-source-grabbed");
  if(dragOnly(drag.spec.kind)){
   setTool(drag.spec.kind,Number(drag.source.dataset.facing)||0);
   if(drag.spec.kind==="turn"){const pt=needlePoint(drag.x,drag.y);needleGrip={id:e.pointerId,prev:pt,start:null,travel:0,x:drag.x,y:drag.y};}
   if(drag.spec.kind==="clean")scrub={pid:e.pointerId,last:null};
  }
  setStatus(drag.spec.kind==="transfer"?"用叉尖挑起成品，再拖到裝盤處空位或左側垃圾桶。":"拖到鍋面上要使用的位置。");
 }
 e.preventDefault();if(!handleUtensil(drag,e))hoverDrag(drag,window.MarubiView.x(e),window.MarubiView.y(e));
},{passive:false});
document.addEventListener("pointerup",e=>{
 if(!drag||e.pointerId!==drag.pid)return;
 if(!drag.moved){const {spec,source}=drag;endDrag();if(dragOnly(spec.kind))showDragGuide(e,spec,source);return;}
 if(dragOnly(drag.spec.kind)){
  const {kind}=drag.spec, previous=handBottle;
  handleUtensil(drag,e,true);
  const from=handBottle?.visible||stage.dataset.renderer!=="webgl"?handBottle:previous;
  const d=endDrag(true);
  if(kind==="batter")startBatterReturn(from,d.source);
  else startUtensilReturn(from,d.source);
  paint();e.preventDefault();return;
 }
 const {el,point,good}=hoverDrag(drag,window.MarubiView.x(e),window.MarubiView.y(e));
 const d=endDrag();e.preventDefault();
 if(!good){carryAt(d.spec,null);handBottle=null;setHandMarker();ghost.hidden=true;setStatus(d.spec.kind==="dress"?"沒放到木舟上的章魚燒，未加調味。":"這裡不能使用 "+d.spec.label+"，沒有加入。");return;}
 const {kind,value}=d.spec;
 if(kind==="fill"&&value){filling.value=value;syncIngredient();}
 if(kind==="dress"&&value)condiment.value=value;
 setTool(kind);
 // Direct drag already applied materials when entering the pan. Keep its short queued burst.
 if(!point&&el)perform(Number(el.dataset.i),kind,.51,true);
 held=d.spec;carryPt=null;carriedPour=false;showPickup(held,window.MarubiView.x(e),window.MarubiView.y(e),Boolean(point&&flow.state.outlet&&flow.state.queue));
});
document.addEventListener("click",e=>{
 if(suppress&&performance.now()>suppress.until)suppress=null;
 if(suppress&&(e.detail>0||e.pointerType)&&suppress.source.contains(e.target)){e.preventDefault();e.stopImmediatePropagation();suppress=null;}
},true);
for(const type of ["pointercancel","lostpointercapture"])document.addEventListener(type,e=>{if(drag?.pid===e.pointerId&&(type==="pointercancel"||(e.target===(drag.capture||drag.source)&&(!["transfer","batter"].includes(drag.spec.kind)||!(e.buttons&1)))))endDrag(true);});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&(drag||held||active==="dress"||active==="fill")){endDrag(true);clearPickup();setTool("none");flow.stop();setStatus("已放下道具。");}});
let needleGrip=null;
const isNeedle=t=>t==="turn"||t==="half";
const needleScale=()=>window.MarubiView.w()<=600?.55:1;
function dockedNeedlePoint(x,y,facing){const g=needleScale(),dir=facing<0?-1:1;return window.Takoyaki.needleTip(x+dir*11*g,y-5*g,g,facing);}
function needlePoint(x,y,facing=needleFacing){
 if(stage.dataset.renderer==="webgl"){
  const tip=kitchen?.freeHandPose?.("fork",x,y,facing)?.screen;
  if(tip)return tip;
 }
 return dockedNeedlePoint(x,y,facing);
}
function needleHit(x,y){
 const rect=window.MarubiView.rect(stage);if(x<rect.left||x>rect.right||y<rect.top||y>rect.bottom)return null;
 if(stage.dataset.renderer==="webgl")return kitchen.needleAt(x,y,pan);
 const b=hit(x,y);if(!b)return null;
 const i=Number(b.dataset.i),p=pan[i],ball=views[i].ball,r=window.MarubiView.rect(ball);
 if(!p.batter||p.served||!r.width||!r.height)return null;
 const u=(x-r.left-r.width*.5)/(r.width*.5),v=(y-r.top-r.height*.5)/(r.height*.5);
 if(u*u+v*v>1)return null;const [px,pz]=window.Takoyaki.position(i);
 return {i,x:px+u*.38,y:.19,z:pz+v*.38};
}
function needleVisual(x,y,working=false,facing=needleFacing){
 const pt=needlePoint(x,y,facing), contact=needleHit(...pt);
 ghost.hidden=handModel("fork",x,y,working&&!!contact,facing);ghost.dataset.shape="needle";ghost.dataset.action=handBottle?.inside?"work":"hold";ghost.dataset.valid=String(!!contact);
 ghost.style.left=x+"px";ghost.style.top=y+"px";
 ghost.style.setProperty("--needle-scale",needleScale());ghost.style.setProperty("--needle-scale-x",facing*needleScale());
 if(!ghost.querySelector(".needle-icon:not(.transfer-needle)"))ghost.append(needleIcon());
 stage.dataset.needleContact=contact?String(contact.i):"";
 return {pt,contact};
}
function stopNeedle(){
 needleGrip=null;stage.dataset.needleContact="";if(isNeedle(active)){ghost.hidden=true;if(handBottle?.kind==="fork")handBottle={...handBottle,inside:false,visible:false};}
}
function needleStroke(e,ending=false){
 if(!needleGrip||needleGrip.id!==e.pointerId)return;
 if(!ending&&e.pointerType==="mouse"&&(e.buttons&1)===0){stopNeedle();return;}
 needleStrokeFor(needleGrip,e,ending,needleFacing,active==="half");
}
function needleStrokeFor(grip,e,ending,facing,half){
 if(!grip||grip.id!==e.pointerId)return;
 const {pt,contact}=needleVisual(window.MarubiView.x(e),window.MarubiView.y(e),true,facing),prev=grip.prev;
 const onTip=skewerDragContact(pan,contact,contact,true);
 grip.travel+=Math.hypot(window.MarubiView.x(e)-grip.x,window.MarubiView.y(e)-grip.y);
 grip.x=window.MarubiView.x(e);grip.y=window.MarubiView.y(e);
 if(!grip.dragging&&grip.travel<4&&(grip.start||!onTip)){
  if(ending&&skewerTap(pan,grip.start,contact,grip.travel,half)){
   setStatus("已翻轉。");paint();
  }
  return;
 }
 grip.dragging=true;
 const dx=pt[0]-prev[0],dy=pt[1]-prev[1],dist=Math.hypot(dx,dy);
 if(onTip&&dist>0&&dist<500){
  const count=Math.ceil(dist/2);
  const camera=kitchen?.rollFrame?.()||cameraRollFrame([0,.60,.78]);
  for(let j=1;j<=count;j++){
   const hit=needleHit(prev[0]+dx*(j-.5)/count,prev[1]+dy*(j-.5)/count);
   const q=skewerDragContact(pan,onTip,hit||(!grip.start&&j===count?onTip:null),true);if(!q)continue;
   const p=pan[q.i];
   if(half){if(!grip.half){perform(q.i,"half");grip.half=true;}}
   else if(turnDragged(p,dx/count,dy/count,window.MarubiView.rect(views[q.i].b).width,camera)){
    if(!grip.turned){setStatus("已挑起麵糊，隨拖曳方向翻轉。");grip.turned=true;}
   }
  }
 }
 grip.prev=pt;
}
function hit(x,y){return window.MarubiView.at(x,y)?.closest(".well[data-i]:not(:disabled)")}
const liquidTool=t=>t==="batter";
function strokeAt(stroke,point,start=false){
 const t=stroke.t;
 if(t==="oil"){brushBetween(start?null:stroke.previous,point);stroke.previous=point;}
 else if(liquidTool(t)){flow.aimAt(point.x,point.z,start,.16,t);sfx("pour");}
 else if(start||!stroke.previous||Math.hypot(point.x-stroke.previous.x,point.z-stroke.previous.z)>.64){
  freeApplication({kind:t},point);stroke.previous=point;
 }
}
function visit(el,ev,entered){if(!el||!down)return;const i=Number(el.dataset.i);if(down.i!==i){down.i=i;inspected=i;}
 const t=down.t;
 if(panTool(t)){
  const pt=t==="oil"?dropTarget(window.MarubiView.x(ev),window.MarubiView.y(ev),{kind:t}).point:panPoint(window.MarubiView.x(ev),window.MarubiView.y(ev),el);
  if(pt){strokeAt(down,pt,!entered);return;}
  if(t==="oil")return;
 }
 if(!["plate","turn","half"].includes(t)&&!down.seen.has(i)){down.seen.add(i);perform(i,t);}
}
wells.addEventListener("pointerdown",e=>{
 const el=e.target.closest(".well:not(:disabled)");if(!el||active!=="fill"||e.button>0||down||drag||paused||finished)return;
 if(e.pointerType==="mouse")el.focus({preventScroll:true});
 e.preventDefault();down={pid:e.pointerId,t:active,i:-1,seen:new Set(),start:Number(el.dataset.i),x:window.MarubiView.x(e),y:window.MarubiView.y(e),origin:[window.MarubiView.x(e),window.MarubiView.y(e)],motion:0,size:window.MarubiView.rect(el).width};if(e.pointerType!=="mouse")wells.setPointerCapture(e.pointerId);visit(el,e,false);
});
document.addEventListener("pointermove",e=>{if(!down||down.pid!==e.pointerId)return;
 if(e.pointerType==="mouse"&&e.buttons===0){down=null;return;}
 if(isNeedle(down.t)){down=null;return;}
 const b=hit(window.MarubiView.x(e),window.MarubiView.y(e));
 if(b&&panPoint(window.MarubiView.x(e),window.MarubiView.y(e),b))visit(b,e,true);
 else if(panTool(down.t)){
  const pt=down.t==="oil"?dropTarget(window.MarubiView.x(e),window.MarubiView.y(e),{kind:"oil"}).point:panPoint(window.MarubiView.x(e),window.MarubiView.y(e),window.MarubiView.at(window.MarubiView.x(e),window.MarubiView.y(e)));down.i=pt?-2:-1;
  if(pt)strokeAt(down,pt);else if(down.t==="oil")down.previous=null;
 }else down.i=-1;
});
document.addEventListener("pointerup",e=>{if(down?.pid===e.pointerId)down=null;});
document.addEventListener("pointercancel",e=>{if(down?.pid===e.pointerId)down=null;});
window.addEventListener("blur",()=>{down=null;freeStroke=null;});
wells.addEventListener("click",e=>{const el=e.target.closest(".well:not(:disabled)");if(el&&e.detail===0&&active==="fill")perform(Number(el.dataset.i),"fill")});
stage.addEventListener("pointerdown",e=>{
 if(down||drag||freeStroke||paused||finished||active!=="fill"||e.button!==0||e.target.closest(".well,.serving,.scene-action-stack")||e.target.closest(sources))return;
 const pt=active==="oil"?dropTarget(window.MarubiView.x(e),window.MarubiView.y(e),{kind:"oil"}).point:panPoint(window.MarubiView.x(e),window.MarubiView.y(e),e.target);if(!pt&&!(kitchen?.tableAt?.(window.MarubiView.x(e),window.MarubiView.y(e))||stage.dataset.renderer!=="webgl"&&fallbackTableAt(window.MarubiView.x(e),window.MarubiView.y(e))))return;
 freeStroke={pid:e.pointerId,t:active,pt};stage.setPointerCapture(e.pointerId);e.preventDefault();
 if(pt)strokeAt(freeStroke,pt,true);
});
stage.addEventListener("pointermove",e=>{
 if(freeStroke?.pid!==e.pointerId)return;
 const pt=freeStroke.t==="oil"?dropTarget(window.MarubiView.x(e),window.MarubiView.y(e),{kind:"oil"}).point:panPoint(window.MarubiView.x(e),window.MarubiView.y(e),window.MarubiView.at(window.MarubiView.x(e),window.MarubiView.y(e)));
 freeStroke.pt=pt;if(pt)strokeAt(freeStroke,pt);
});
stage.addEventListener("pointerup",e=>{
 if(freeStroke?.pid!==e.pointerId)return;
 freeStroke=null;
});
for(const evt of ["pointercancel","lostpointercapture"])stage.addEventListener(evt,e=>{if(freeStroke?.pid===e.pointerId)freeStroke=null});
function setPause(v){if(v){cancelTouchDrags();hideDragGuide();endScrub();clearPickup();stopNeedle();}paused=v;syncAudio();freeStroke=null;stall?.setPaused(v);if(v)sfx("pause");down=null;endDrag(true);const dialog=$("pauseDialog");if(v&&!dialog.open)dialog.showModal();if(!v&&dialog.open)dialog.close();$("pause").setAttribute("aria-pressed",v);setStatus(v?"已暫停，火候保留。":"繼續料理，別忘了看兩面火候。");paint()}
$("pause").onclick=()=>setPause(!paused);
$("resumeGame").onclick=()=>setPause(false);
$("pauseDialog").addEventListener("cancel",e=>{e.preventDefault();setPause(false);});
document.addEventListener("visibilitychange",()=>{cancelTouchDrags();clearPickup();down=null;freeStroke=null;endDrag(true);dropDelivery();if(!guidePinned)hideDragGuide();last=performance.now();frameDeadline=0;diagnosticsAt=0});
function restart(keepStatus=false){cancelTouchDrags();hidePlatedInfo();dropDelivery();activeDiscardFX?.remove();activeDiscardFX=null;hissMeasure=0;nextHiss=0;hissStrength=0;clearPickup();cancelSeason();pan=initTray();flow=createPour(Math.random,impactSound);solids=createBodies(Math.random,impactSound);effect=null;inspected=-1;finished=false;setPause(false);setHeat(DEFAULT_HEAT);setTool("none");sfx("reset");$("finish").setAttribute("aria-label","交付評分");paint();}
stall=window.createStallUI({stored,persist,onReset:restart,getPan:()=>pan,getPlated:()=>pan.plated,onDelivered:items=>{for(let i=0;i<8;i++)if(items.includes(pan.plated[i]))pan.plated[i]=null;paint();},setStatus,sfx,button});
$("reset").onclick=()=>{if(finished||!pan.some(p=>p.batter||p.oil)){restart();return} $("resetDialog").showModal();down=null;};
$("cancelReset").onclick=()=>$("resetDialog").close();
$("confirmReset").onclick=()=>{$("resetDialog").close();restart()};

let scorePreviewFrame=0,scorePreviewStart=0,scorePreviewLast=-Infinity,scorePreviewMode="";
 const reducedScoreMotion=matchMedia("(prefers-reduced-motion: reduce)");
 function scoreFallback(){
  const host=$("scoreCloseup"),canvas=$("scoreCloseupCanvas"),fallback=$("scoreCloseupFallback");
  canvas.hidden=true;fallback.hidden=false;fallback.replaceChildren();
  const tray=plate.cloneNode(true);tray.removeAttribute("id");tray.classList.add("score-closeup-plate");
  tray.setAttribute("aria-hidden","true");tray.querySelectorAll("button").forEach(b=>{b.tabIndex=-1;b.removeAttribute("id");b.removeAttribute("style");});
  const c=getComputedStyle(plate);tray.style.background=c.background;tray.style.borderColor=c.borderColor;
  fallback.append(tray);host.dataset.renderer="fallback";scorePreviewMode="fallback";
 }
 function scorePreviewTick(now){
  scorePreviewFrame=0;const result=$("result");
  if(!result.open||scorePreviewMode!=="webgl")return;
  const canvas=$("scoreCloseupCanvas"),q=document.body.dataset.renderQuality||"high",interval=1000/(q==="low"?15:q==="medium"?20:24);
  if(!document.hidden&&(now-scorePreviewLast>=interval||scorePreviewLast===-Infinity)){
   try{
    if(!kitchen?.renderScorePreview?.(canvas,pan,now-scorePreviewStart))throw Error("Preview unavailable");
    scorePreviewLast=now;
   }catch(e){kitchen?.releaseScorePreview?.();scoreFallback();return;}
  }
  if(document.hidden||!reducedScoreMotion.matches)scorePreviewFrame=requestAnimationFrame(scorePreviewTick);
 }
 function showScoreCloseup(){
  clearScoreCloseup();const host=$("scoreCloseup"),canvas=$("scoreCloseupCanvas"),fallback=$("scoreCloseupFallback");
  if(!kitchen?.renderScorePreview){scoreFallback();return;}
  scorePreviewStart=performance.now();scorePreviewLast=-Infinity;scorePreviewMode="webgl";
  canvas.hidden=false;fallback.hidden=true;host.dataset.renderer="webgl";
  scorePreviewFrame=requestAnimationFrame(scorePreviewTick);
 }
 function clearScoreCloseup(){
  if(scorePreviewFrame)cancelAnimationFrame(scorePreviewFrame);scorePreviewFrame=0;scorePreviewMode="";
  kitchen?.releaseScorePreview?.();
  const canvas=$("scoreCloseupCanvas");canvas.width=1;canvas.height=1;canvas.hidden=true;
  delete canvas.dataset.scorePhase;delete canvas.dataset.scoreYaw;delete canvas.dataset.scoreDistance;
  $("scoreCloseupFallback").replaceChildren();$("scoreCloseupFallback").hidden=true;delete $("scoreCloseup").dataset.renderer;
  if(typeof setQuick==="function")setQuick();
 }
 function showScoreRank(points){
  const rank=$("rank"),perfect=points===100;
  rank.classList.toggle("perfect-rank",perfect);
  rank.replaceChildren();
  if(!perfect){rank.textContent=points>=85?"金黃滿堂":points>=65?"屋台好手":"下一盤會更好";return;}
  const title=document.createElement("span");title.className="perfect-rank-title";title.textContent="風華絕代";
  const colors=["#ff577f","#ffd76a","#68e7f5","#a48cff","#7cf5b8","#ff9b5d"];
  const makePopper=(side)=>{
   const popper=document.createElement("span");popper.className="perfect-popper "+side;popper.setAttribute("aria-hidden","true");
   const cone=document.createElement("i");cone.className="perfect-popper-cone";popper.append(cone);
   const stream=document.createElement("span");stream.className="perfect-popper-stream";
   for(let i=0;i<14;i++){
    const piece=document.createElement("i");piece.className="perfect-confetti";
    piece.style.setProperty("--color",colors[(i+(side==="right"?2:0))%colors.length]);
    piece.style.setProperty("--dx",(38+(i%7)*10)+"px");
    piece.style.setProperty("--dy",(-17+(i%5)*9-(i%3)*7)+"px");
    piece.style.setProperty("--spin",(90+(i%5)*120)+"deg");
    piece.style.setProperty("--delay",(i%7)*30+"ms");
    stream.append(piece);
   }
   popper.append(stream);return popper;
  };
  rank.append(makePopper("left"),title,makePopper("right"));
 }
 function clearScoreRank(){const rank=$("rank");rank.classList.remove("perfect-rank");rank.textContent="料理評分";}
 $("result").addEventListener("close",()=>{clearScoreCloseup();clearScoreRank();});

$("finish").onclick=()=>{if(!getCount()||finished||stall.playing()||seasonPending)return;finished=true;cancelTouchDrags();syncAudio();paint();const s=score(pan.plated.filter(Boolean));$("score").textContent=s.points;$("scoreMeter").value=s.points;
 showScoreRank(s.points);
  void window.MarubiScoreHistory?.record(s).catch(()=>{$("scoreSaveStatus").textContent="評分紀錄未能儲存。";});
 $("feedback").textContent="各顆獨立評分，前四項平均後加上裝盤數量分數。";
 $("scoreAverage").textContent=s.average.toFixed(1)+" / 92";$("scoreActual").textContent=s.total+" 顆";$("scoreTotal").textContent="8 顆";
 $("breakdown").replaceChildren(...["雙面火候 / 40","成形與份量 / 24","內餡搭配 / 16","刷油與裝飾 / 12","裝盤數 / 8"].map((n,i)=>{const a=document.createElement("li");a.textContent=n+"：取得 "+s.rows[i];return a}));
 $("result").showModal();showScoreCloseup();setQuick();sfx(740);
};
$("again").onclick=()=>{$("result").close();restart();setQuick()};$("closeResult").onclick=()=>{$("result").close();setQuick()};
let lastSceneDraw=0,lastRenderQuality='high';
function loop(now){
 requestAnimationFrame(loop);
 // On 90/120 Hz touch displays avoid processing redundant complete scenes; input handlers remain immediate.
 if(document.hidden){last=now;frameDeadline=0;return;}
 if(mobilePacing.matches){
  if(frameDeadline&&now+1.2<frameDeadline)return;
  frameDeadline=frameDeadline&&now-frameDeadline<33?frameDeadline+1000/60:now+1000/60;
 }else frameDeadline=0;
 const elapsed=Math.max(0,(now-last)/1000), dt=Math.min(.1,elapsed);last=now;
 if(!paused&&!finished&&!document.hidden&&!$("resetDialog").open&&!$("modeDialog").open){
  stall.tick(elapsed);step(pan,heat,dt,stall.stableHeat());const pouring=touchPouring()||carriedPour||Boolean(liquidTool(freeStroke?.t)&&freeStroke.pt)||liquidTool(down?.t)&&down.i!==-1;
  updateSizzle(now);
  flow.simulate(pan,dt,pouring,solids.surface);solids.step(dt,pan,flow.disturb);
  
  for(const p of pan){
   if(p.orientation)p.visualOrientation=blendOrientation(p.visualOrientation||[0,0,0,1],p.orientation,Math.min(1,dt*18));
  }
 }
 if(now-paintAt>=115){paint();$("finishQuick").hidden=Boolean(stall.playing());paintAt=now}
 yaw+=Math.sign(angle-yaw)*Math.min(Math.abs(angle-yaw),Math.max(0.75,Math.abs(angle-yaw)*.2));

 const returning=animateBatterReturn(now)||animateUtensilReturn(now);
 const touchHands=touchHandModels(now);
 if(kitchen&&!($("result").open&&finished)){if(effect&&now-effect.start>.72*1000)effect=null;const scrollBusy=mobilePacing.matches&&now<(window.marubiScrollBusyUntil||0)&&document.querySelector("dialog[open]");
  const quality=document.body.dataset.renderQuality||'high',changed=lastRenderQuality!==quality;
   const interval=quality==='medium'?1000/45:quality==='low'?1000/30:0;
   // Only the WebGL draw cadence changes. Physics, input, cooking and customer timers above run as before.
   if((!scrollBusy||now-lastSceneDraw>=1000/24)&&(changed||now-lastSceneDraw+1>=interval)){lastSceneDraw=now;lastRenderQuality=quality;const rendered=kitchen.render(pan,heat,yaw,zoom,now,flow,effect,solids.bodies,solids.surface,handBottle||returning,touchHands);if(rendered||active!=="none"||guidePinned||drag||touchDrags.size||glowKey)updateSeasoningGlow();}
  if(now-diagnosticsAt>=115){diagnosticsAt=now;stage.dataset.surfaceMass=flow.state.surfaceVolume.toFixed(3);stage.dataset.looseItems=solids.surface.length;stage.dataset.foodImpacts=flow.state.foodHits;stage.dataset.oilVolume=flow.state.oilVolume.toFixed(3);stage.dataset.pourImpacts=flow.state.hits;stage.dataset.pourWall=flow.state.wallHits;}
 }
}
const noticeSource=$("stallNotice");
 if(noticeSource)new MutationObserver(()=>{
  if(active==="none"&&!drag&&!touchDrags.size&&!held&&noticeSource.textContent.trim())setStatus(noticeSource.textContent);
 }).observe(noticeSource,{childList:true,characterData:true,subtree:true});
 const orderObserver=new ResizeObserver(alignOrderCard);
orderObserver.observe(stage);orderObserver.observe(stage.querySelector(".service-hud"));
setHeat(DEFAULT_HEAT);setTool("none");paint();requestAnimationFrame(loop);
const quick=$("finishQuick");
const setQuick=()=>{const remake=finished&&!stall.playing();quick.hidden=Boolean(stall.playing());quick.textContent=remake?"重新製作":"交付評分";quick.dataset.action=remake?"remake":"score";quick.setAttribute("aria-label",quick.textContent);quick.disabled=remake?$("result").open:$("finish").disabled;};
new MutationObserver(setQuick).observe($("finish"),{attributes:true,attributeFilter:["disabled"]});setQuick();

quick.addEventListener("click",()=>{if(finished&&!stall.playing()&&!$("result").open){restart();setQuick();}else $("finish").click();});

})();

const sceneGuides=[document.getElementById("flavorGuide"),document.getElementById("help")];
document.addEventListener("pointerdown",e=>{
 // The profile accordion owns its own switching. Closing a section on pointerdown moves the next summary before click.
 if(document.getElementById("profileDialog")?.open)return;
 for(const guide of sceneGuides)if(guide.open&&!guide.contains(e.target))guide.open=false;
},true);
for(const guide of sceneGuides)guide.addEventListener("keydown",e=>{
 if(e.key==="Escape"&&guide.open){guide.open=false;guide.querySelector("summary").focus();e.stopPropagation();}
});
