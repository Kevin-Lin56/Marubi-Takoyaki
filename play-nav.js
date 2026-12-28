"use strict";

(()=>{
  const box=document.getElementById("adminCoinDialog"), ok=document.getElementById("adminCoinConfirm");
  if(!box||!ok)return;
  let pending=null,timer=0;
  function showWhenReady(){
   timer=0;
   if(!pending||box.open)return;
   if(document.hidden||document.querySelector("dialog[open]")||document.querySelector(".app")?.inert){
    timer=setTimeout(showWhenReady,350);return;
   }
   box.showModal();
  }
  window.MarubiShowCoinNotice=done=>{
   if(pending||box.open)return;
   pending=typeof done==="function"?done:()=>{};
   clearTimeout(timer);timer=setTimeout(showWhenReady,650);
  };
  ok.onclick=()=>box.close();
  box.addEventListener("cancel",e=>{e.preventDefault();box.close();});
  box.addEventListener("close",()=>{const done=pending;pending=null;if(done)void Promise.resolve(done()).catch(()=>{});});
  if(window.MarubiGuestCoinNoticePending)window.MarubiShowCoinNotice(window.MarubiGuestCoinAcknowledged);
})();

(()=>{
 const byId=id=>document.getElementById(id);
 const member=location.pathname.startsWith("/game/");
 byId("profileName").textContent=member?"讀取中…":"訪客";
 const home=byId("gameHome"),admin=byId("gameAdmin"),navStatus=byId("accountNavStatus");
 let signingOut=false;
 const me=async()=>{
  const res=await fetch("/api/me",{cache:"no-store",credentials:"same-origin"});
  if(!res.ok)throw Error("account_unavailable");
  return res.json();
 };
 async function showRole(){
  if(!member||!admin)return;
  admin.hidden=true;
  try{const {player}=await me();byId("profileName").textContent=player?.handle||"請重新登入";admin.hidden=!(player&&(player.admin===true||player.admin===1));}catch{byId("profileName").textContent="暫時無法讀取帳號";}
 }
 if(member&&home?.dataset.home){
  home.addEventListener("click",async event=>{
   event.preventDefault();if(signingOut)return;
   signingOut=true;home.setAttribute("aria-disabled","true");navStatus.hidden=false;navStatus.textContent="正在登出…";
   try{
    const {player,csrf}=await me();
    if(player){
     if(typeof csrf!=="string"||!csrf)throw Error("account_unavailable");
     const res=await fetch("/api/auth/logout",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json","X-Marubi-CSRF":csrf},body:"{}"});
     if(!res.ok||!(await res.json()).ok)throw Error("logout_failed");
    }
    location.replace(home.dataset.home);
   }catch{navStatus.textContent="未能登出，請再按一次「回首頁」。";}
   finally{signingOut=false;home.removeAttribute("aria-disabled");}
  });
  window.addEventListener("pageshow",event=>{if(event.persisted)showRole();});
 }
 for(const [open,dialog] of [["profileOpen","profileDialog"],["avatarOpen","avatarDialog"]]){
  const trigger=byId(open),panel=byId(dialog);
  trigger.onclick=()=>{if(open==="profileOpen"){byId("friendsDialog").close();showRole();}panel.showModal();};
  panel.querySelector("[data-close-dialog]").onclick=()=>panel.close();
  panel.addEventListener("close",()=>trigger.focus({preventScroll:true}));
 }

 // Render-only preferences are local to this browser; never modify the simulation.
 const qualityButton=byId("graphicsQuality"),levels=["high","medium","low"],qualityNames={high:"高",medium:"中",low:"低"};
 const qualityInfo={high:"維持原有畫質",medium:"降低渲染負載",low:"大幅降低渲染負載"};
 const qualityKey="marubi.renderQuality";
 let renderQuality="high";
 function applyQuality(value,save=false){
   renderQuality=levels.includes(value)?value:"high";
   document.body.dataset.renderQuality=renderQuality;
   qualityButton.dataset.quality=renderQuality;
   qualityButton.textContent="品質："+qualityNames[renderQuality];
   const next=levels[(levels.indexOf(renderQuality)+1)%levels.length];
   qualityButton.setAttribute("aria-label","目前渲染品質："+qualityNames[renderQuality]+"，點擊切換為"+qualityNames[next]);
   qualityButton.title=qualityInfo[renderQuality]+"；點擊切換高、中、低";
   if(save)try{localStorage.setItem(qualityKey,renderQuality)}catch{}
 }
 let storedQuality=null;try{storedQuality=localStorage.getItem(qualityKey)}catch{}
 applyQuality(storedQuality);
 qualityButton.addEventListener("click",()=>applyQuality(levels[(levels.indexOf(renderQuality)+1)%levels.length],true));

 // One desktop HUD scale for the visible gameplay and both control panels.
 const scaleChoices=byId("hudScaleChoices"),scaleLabel=byId("hudScaleValue"),allowedScales=[100,125,150,175,200];
 const setupDialog=byId("hudSetupDialog"),setupChoices=byId("hudSetupChoices"),setupConfirm=byId("hudSetupConfirm");
 const guestSessionKey="marubi.hudSetup.guest.session";
 let scaleStorage="marubi.hudScale."+(member?"member":"guest"),activeScale=150;
 const readScale=()=>{try{const n=Number(localStorage.getItem(scaleStorage));return allowedScales.includes(n)?n:null}catch{return null}};
 function applyHudScale(value,save=false){
   const n=Number(value),pct=allowedScales.includes(n)?n:150;
   activeScale=pct;document.body.dataset.hudScale=String(pct);
   document.body.style.setProperty("--hud-user-scale",String(pct/100));
   scaleLabel.textContent=pct+"%";
   for(const group of [scaleChoices,setupChoices])for(const b of group.querySelectorAll("[data-hud-scale]"))b.setAttribute("aria-pressed",String(Number(b.dataset.hudScale)===pct));
   if(save)try{localStorage.setItem(scaleStorage,String(pct));}catch{}
 }
 const showSetup=()=>{if(!setupDialog.open)setupDialog.showModal()};
 const phoneHint=byId("phoneOrientationHint");
 const isPhone=()=>matchMedia("(pointer: coarse)").matches&&(
  /iPhone|iPod|Windows Phone|Android.*Mobile/i.test(navigator.userAgent)||
  (navigator.maxTouchPoints>0&&Math.min(screen.width,screen.height)<=600));
 let entryShown=false;
 function showEntry(needsSetup){
  if(entryShown)return;entryShown=true;
  const reload=performance.getEntriesByType("navigation")[0]?.type==="reload";
  if(isPhone()&&!reload){
   phoneHint.addEventListener("close",()=>{if(needsSetup)showSetup()},{once:true});
   phoneHint.showModal();
  }else if(needsSetup)showSetup();
 }
 byId("phoneOrientationConfirm").onclick=()=>phoneHint.close();
 setupDialog.addEventListener("cancel",e=>e.preventDefault());
 setupConfirm.addEventListener("click",()=>{
   applyHudScale(activeScale,true);
   if(!member)try{sessionStorage.setItem(guestSessionKey,"1")}catch{}
   setupDialog.close();
 });
 for(const b of setupChoices.querySelectorAll("[data-hud-scale]"))b.addEventListener("click",()=>applyHudScale(b.dataset.hudScale));
 for(const b of scaleChoices.querySelectorAll("[data-hud-scale]"))b.addEventListener("click",()=>applyHudScale(b.dataset.hudScale,true));
 applyHudScale(readScale()||150);
 if(member){
   // Wait only for the already-authenticated player's handle, not for wallet data.
   const app=document.querySelector(".app");app.inert=true;
   (async()=>{
     try {
       const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),4000);
       try{
         const res=await fetch("/api/me",{cache:"no-store",credentials:"same-origin",signal:controller.signal});
         if(res.ok){const {player}=await res.json();if(typeof player?.handle==="string"&&player.handle){
           scaleStorage+="."+player.handle;byId("profileName").textContent=player.handle;
           if(admin)admin.hidden=!(player.admin===true||player.admin===1);
         }}
       }finally{clearTimeout(timeout)}
     }catch{}
     const saved=readScale();applyHudScale(saved||150);
     app.inert=false;showEntry(saved===null);
   })();
 }else{
   // A fresh guest entry opens the preview; reloading a confirmed game does not.
   let done=false;try{done=sessionStorage.getItem(guestSessionKey)==="1"}catch{}
   const ref=document.referrer;let cameFromHome=false;
   try{const from=new URL(ref),here=new URL(location.href);cameFromHome=from.origin===here.origin&&(from.pathname.endsWith("/")||from.pathname.endsWith("/index.html"))}catch{}
   const reload=performance.getEntriesByType("navigation")[0]?.type==="reload";
   showEntry(!done||(cameFromHome&&!reload));
   home?.addEventListener("click",()=>{try{sessionStorage.removeItem(guestSessionKey)}catch{}});
 }
 const profileSections=[...byId("profileDialog").querySelectorAll(":scope > details, :scope > .score-tools > details")];
 for(const section of profileSections){
   section.setAttribute("name","marubi-profile-sections");
   section.querySelector("summary").addEventListener("click",event=>{
     event.preventDefault();
     if(section.id==="copyrightNotice" && event.detail>0 && !event.target.closest(".copyright-trigger"))return;
     const shouldOpen=!section.open;
     for(const other of profileSections)if(other!==section)other.open=false;
     section.open=shouldOpen;
   });
 }
 const animals=[["🐱","小貓","#ffd898"],["🐶","小狗","#eac1a9"],["🐰","小兔","#f8cde2"],["🐼","熊貓","#d6e1e6"],["🦊","狐狸","#ffbd87"],["🐻","小熊","#d9af9a"],["🐨","無尾熊","#cedbf3"],["🐸","青蛙","#c5e79d"],["🐹","倉鼠","#ffe4a6"],["🐧","企鵝","#abdbef"]];
 const storage="marubi.avatar."+(member?"member":"guest");
 let selected=0;try{const n=Number(localStorage.getItem(storage));if(Number.isInteger(n)&&animals[n])selected=n;}catch{}
 const avatars=[byId("userAvatar"),byId("profileAvatar")], choices=byId("avatarChoices");
 function paint(){
  const [symbol,name,tint]=animals[selected];
  for(const avatar of avatars){avatar.textContent=symbol;avatar.style.setProperty("--avatar-tint",tint);}
  byId("profileOpen").setAttribute("aria-label","使用者資訊與頭貼，目前為"+name);
  byId("avatarOpen").setAttribute("aria-label","更換使用者頭貼，目前為"+name);
  for(const [i,b] of [...choices.children].entries())b.setAttribute("aria-pressed",String(i===selected));
 }
 animals.forEach(([symbol,name,tint],i)=>{
  const b=document.createElement("button"),icon=document.createElement("span"),label=document.createElement("small");
  b.type="button";icon.textContent=symbol;icon.setAttribute("aria-hidden","true");icon.style.setProperty("--avatar-tint",tint);label.textContent=name;b.append(icon,label);
  b.onclick=()=>{selected=i;try{localStorage.setItem(storage,String(i));}catch{}paint();};choices.append(b);
 });
 paint();
})();

(()=>{
 const $=id=>document.getElementById(id), dialog=$("friendsDialog"), trigger=$("friendsOpen"), search=$("friendSearch"), notice=$("friendStatus"), matches=$("friendMatch"), groups=$("friendGroups");
 // Do not call an account API from the GitHub guest origin.
 const member=location.pathname.startsWith("/game/");
 let csrf="",busy=-1,alive=0;
 async function api(op,body){
   const res=await fetch(op==="me"?"/api/me":"/api/social/"+op,op==="me"?{cache:"no-store"}:{method:"POST",headers:{"Content-Type":"application/json","X-Marubi-CSRF":csrf},body:JSON.stringify(body)});
   const obj=await res.json();
   if(!res.ok)throw new Error(({signin_required:"登入已失效，請返回首頁重新登入。",player_unavailable:"找不到這位玩家。",request_exists:"已送過申請，或你們已是好友。",try_later:"操作太頻繁，請稍後再試。",friends_limit:"好友或邀請已達上限。",action_unavailable:"此項目已更新，請重新開啟清單。"})[obj.error]||"好友功能暫時無法使用。");
   return obj;
 }
 const btn=(label,fn)=>{const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=fn;return b};
 function task(fn){return async()=>{if(busy===alive)return;const epoch=alive;busy=epoch;notice.textContent="";try{await fn(epoch)}catch(e){if(epoch===alive&&dialog.open)notice.textContent=e instanceof TypeError?"連不到帳號服務，請稍後再試。":e.message;}finally{if(busy===epoch)busy=-1;}}}
 const active=epoch=>dialog.open&&epoch===alive;
 function anchor(){
  const rect=window.MarubiView.rect(trigger),scale=(Number(document.body.dataset.hudScale)||100)/100;
  const width=(dialog.offsetWidth||315)*scale;
  const x=Math.max(8,Math.min(rect.left,window.MarubiView.w()-width-8)),y=Math.max(8,Math.min(rect.bottom+6*scale,window.MarubiView.h()-100));
  // CSS zoom magnifies offsets as well as content; convert the stage anchor back to local units.
  dialog.style.left=(x/scale)+"px";dialog.style.top=(y/scale)+"px";
  dialog.style.maxHeight=(Math.max(92,window.MarubiView.h()-y-8)/scale)+"px";
 }
 function collapse(focus=false){
  if(!dialog.open)return;
  alive++;dialog.close();trigger.setAttribute("aria-expanded","false");search.reset();if(focus)trigger.focus({preventScroll:true});
 }
 window.addEventListener("marubi:framefit",()=>{if(dialog.open)anchor();});
 document.addEventListener("pointerdown",event=>{if(dialog.open&&!dialog.contains(event.target)&&!trigger.contains(event.target))collapse();},true);
 document.addEventListener("keydown",event=>{if(event.key==="Escape"&&dialog.open){event.preventDefault();collapse(true);}});
 async function list(epoch){
   const {entries}=await api("list",{});if(!active(epoch))return;
   groups.replaceChildren();
   for(const [type,title,actions] of [
       ["friend","好友",[["移除","remove"]]],["received","收到邀請",[["接受","accept"],["拒絕","decline"]]],["sent","已送邀請",[["取消申請","cancel"]]]]){
     const section=document.createElement("section"), h=document.createElement("h3"), ul=document.createElement("ul");h.textContent=title;
     const set=entries.filter(row=>row.status===type);
     if(!set.length){const li=document.createElement("li");li.textContent="目前沒有項目";ul.append(li);}
     for(const row of set){
       const li=document.createElement("li"),label=document.createElement("span");label.textContent=row.handle;li.append(label);
       for(const [name,op] of actions)li.append(btn(name,task(async epoch=>{await api(op,{id:row.id});await list(epoch);if(active(epoch))notice.textContent="好友名單已更新。";})));
       ul.append(li);
     }
     section.append(h,ul);groups.append(section);
   }
 }
 trigger.onclick=()=>{
  if(dialog.open){collapse(true);return;}
  alive++;
  // Clear last-open state before native dialog focusing steps run.
  $("friendsGuest").hidden=member;search.hidden=true;matches.replaceChildren();groups.replaceChildren();notice.textContent="";
  anchor();dialog.show();dialog.scrollTop=0;$("friendsTitle").focus({preventScroll:true});
  trigger.setAttribute("aria-expanded","true");anchor();
  if(member)task(async epoch=>{const d=await api("me");if(!active(epoch))return;if(!d.player)throw new Error("請先登入。");csrf=d.csrf;search.hidden=false;await list(epoch)})();
 };
 search.onsubmit=e=>{e.preventDefault();const handle=new FormData(search).get("handle");task(async epoch=>{
   const {player}=await api("search",{handle});if(!active(epoch))return;matches.replaceChildren();
   if(!player){notice.textContent="找不到這位玩家。";return;}
   const label=document.createElement("span");label.textContent=player.handle;
   matches.append(label,btn("送出好友邀請",task(async epoch=>{await api("request",{handle:player.handle});if(!active(epoch))return;matches.replaceChildren();await list(epoch);if(active(epoch))notice.textContent="好友邀請已送出。";})));
 })();};
 dialog.querySelector("[data-close-dialog]").onclick=()=>collapse(true);
 dialog.addEventListener("close",()=>{if(!dialog.open)trigger.setAttribute("aria-expanded","false");});
})();



(()=>{
 for(const id of ["profileDialog","avatarDialog","skinShop","gameAdminDialog"]){
  const dialog=document.getElementById(id);if(!dialog)continue;
  let pointer=null,closeOnClick=false;
  const outside=e=>{
   if(!dialog.open||e.target!==dialog)return false;
   const r=dialog.getBoundingClientRect();
   return e.clientX<r.left||e.clientX>=r.right||e.clientY<r.top||e.clientY>=r.bottom;
  };
  dialog.addEventListener("pointerdown",e=>{closeOnClick=false;pointer=e.isPrimary&&e.button===0&&outside(e)?e.pointerId:null;});
  dialog.addEventListener("pointerup",e=>{closeOnClick=pointer!==null&&pointer===e.pointerId&&outside(e);pointer=null;});
  dialog.addEventListener("pointercancel",()=>{pointer=null;closeOnClick=false;});
  dialog.addEventListener("click",e=>{
   const close=closeOnClick&&outside(e);closeOnClick=false;if(close)dialog.close();
  });
  dialog.addEventListener("close",()=>{pointer=null;closeOnClick=false;});
 }
})();


/* Shop filters expand in the existing shop instead of opening a second modal.
   The original selects remain the source of truth for filtering and change events. */
(()=>{
 const shop=document.getElementById("skinShop");if(!shop)return;
 const filters=["skinCategory","skinTier"].map(id=>document.getElementById(id)).filter(Boolean);
 let opened=null;
 function collapse(focus=false){
  if(!opened)return;
  const {button,list}=opened;opened=null;list.hidden=true;button.setAttribute("aria-expanded","false");
  if(focus&&button.isConnected&&!button.disabled)button.focus({preventScroll:true});
 }
 shop.addEventListener("close",()=>{if(!shop.open)collapse()});
 shop.querySelector("#skinShopClose")?.addEventListener("click",()=>collapse(),true);
 shop.addEventListener("cancel",e=>{if(opened){e.preventDefault();collapse(true)}});
 document.addEventListener("pointerdown",e=>{if(opened&&!opened.wrap.contains(e.target))collapse()},true);
 for(const select of filters){
  const label=select.labels?.[0],name=select.id==="skinCategory"?"\u5916\u89c0\u5206\u985e":"\u7b49\u7d1a";
  const wrap=document.createElement("span"),button=document.createElement("button"),value=document.createElement("span"),arrow=document.createElement("span"),list=document.createElement("span");
  wrap.className="shop-filter-dropdown";button.type="button";button.id=select.id+"Choice";button.className="game-choice-trigger";
  list.id=select.id+"Options";list.className="shop-filter-options";list.hidden=true;list.setAttribute("role","group");list.setAttribute("aria-label",name);
  button.setAttribute("aria-expanded","false");button.setAttribute("aria-controls",list.id);
  arrow.textContent="\u25be";arrow.setAttribute("aria-hidden","true");button.append(value,arrow);wrap.append(button,list);
  select.classList.add("game-choice-native");select.tabIndex=-1;select.setAttribute("aria-hidden","true");
  select.insertAdjacentElement("afterend",wrap);if(label?.htmlFor===select.id)label.htmlFor=button.id;
  const sync=()=>{value.textContent=select.selectedOptions[0]?.textContent?.trim()||"\u5c1a\u7121\u9078\u9805";button.disabled=select.disabled||!select.options.length;button.setAttribute("aria-label",name+"\uff1a"+value.textContent);if(opened?.button===button&&button.disabled)collapse()};
  function populate(){
   list.replaceChildren();
   for(const opt of select.options){
    if(opt.hidden)continue;const item=document.createElement("button");item.type="button";item.className="shop-filter-option";
    item.textContent=opt.textContent;item.disabled=opt.disabled;item.setAttribute("aria-pressed",String(opt.selected));
    item.onclick=e=>{e.preventDefault();e.stopPropagation();if(opened?.button!==button||select.disabled||opt.disabled||!select.contains(opt))return;
     const previous=select.value;select.value=opt.value;sync();collapse(true);
     if(previous!==select.value){select.dispatchEvent(new Event("input",{bubbles:true}));select.dispatchEvent(new Event("change",{bubbles:true}));}
    };list.append(item);
   }
  }
  select.addEventListener("change",()=>{sync();if(opened?.button===button)populate()});
  new MutationObserver(()=>{sync();if(opened?.button===button)populate()}).observe(select,{attributes:true,childList:true,subtree:true,characterData:true});
   function fitList(){
    if(list.hidden||!shop.open)return;
    const v=window.MarubiView,b=v.rect(button),r=v.rect(shop),scale=b.height/Math.max(1,button.offsetHeight);
    const room=Math.floor((Math.min(r.bottom,v.h())-b.bottom-6*scale)/Math.max(.01,scale));
    list.style.setProperty("--shop-filter-room",Math.max(0,room)+"px");
   }
   window.addEventListener("resize",fitList);
   window.addEventListener("marubi:framefit",fitList);
   button.onclick=e=>{
    e.preventDefault();e.stopPropagation();sync();if(button.disabled)return;
   if(opened?.button===button){collapse(true);return;}collapse();populate();
   opened={button,list,wrap};list.hidden=false;button.setAttribute("aria-expanded","true");fitList();
   const chosen=list.querySelector('[aria-pressed="true"]');list.scrollTop=chosen?Math.max(0,chosen.offsetTop-list.clientHeight/2):0;
  };
  wrap.addEventListener("keydown",e=>{
   if(e.key==="Escape"&&opened?.button===button){e.preventDefault();e.stopPropagation();collapse(true);return;}
   if(opened?.button!==button)return;const items=[...list.querySelectorAll("button:not(:disabled)")];if(!items.length)return;
   const i=items.indexOf(document.activeElement);let next;
   if(e.key==="ArrowDown")next=(i+1)%items.length;else if(e.key==="ArrowUp")next=(i<0?items.length-1:(i+items.length-1)%items.length);else if(e.key==="Home")next=0;else if(e.key==="End")next=items.length-1;else return;
   e.preventDefault();items[next].focus();
  });
  sync();
 }
})();
/* In-game option picker: retain select values/events as the source of truth.
   The actual interactive controls are part of the same rotated game frame. */
(()=>{
 const selects=["skinGiftFriend"].map(id=>document.getElementById(id)).filter(Boolean);
 if(!selects.length)return;
 const dialog=document.createElement("dialog");
 dialog.id="gameChoiceDialog";dialog.className="game-metal-dialog game-choice-dialog";
 dialog.setAttribute("aria-labelledby","gameChoiceTitle");
 const title=document.createElement("h2");title.id="gameChoiceTitle";
 const options=document.createElement("div");options.className="game-choice-options";
 const close=document.createElement("button");close.type="button";close.className="game-choice-close";close.textContent="\u53d6\u6d88";
 dialog.append(title,options,close);document.body.append(dialog);
 let active=null,trigger=null,pointer=null;
 function finish(){if(dialog.open)dialog.close();reset()}
 function reset(){if(trigger){trigger.setAttribute("aria-expanded","false");if(trigger.isConnected&&!trigger.disabled)trigger.focus({preventScroll:true})}active=null;trigger=null;pointer=null;}
 close.onclick=finish;
 dialog.addEventListener("close",()=>{if(!dialog.open)reset()});
 const outside=e=>{const r=dialog.getBoundingClientRect();return e.target===dialog&&(e.clientX<r.left||e.clientX>=r.right||e.clientY<r.top||e.clientY>=r.bottom)};
 dialog.addEventListener("pointerdown",e=>{pointer=outside(e)?e.pointerId:null});
 dialog.addEventListener("pointerup",e=>{if(pointer===e.pointerId&&outside(e))finish();pointer=null});
 dialog.addEventListener("pointercancel",()=>{pointer=null});
 options.addEventListener("keydown",e=>{
  const items=[...options.querySelectorAll("button:not(:disabled)")];if(!items.length)return;
  let i=items.indexOf(document.activeElement),next;
  if(e.key==="ArrowDown")next=(i+1)%items.length;
  else if(e.key==="ArrowUp")next=(i+items.length-1)%items.length;
  else if(e.key==="Home")next=0;else if(e.key==="End")next=items.length-1;else return;
  e.preventDefault();items[next].focus();
 });
 for(const select of selects){
  const label=select.labels?.[0],name=(label?.textContent||"").replace(select.textContent,"").trim()||({skinCategory:"\u5916\u89c0\u5206\u985e",skinTier:"\u7b49\u7d1a",skinGiftFriend:"\u597d\u53cb"}[select.id]);
  const button=document.createElement("button"),value=document.createElement("span"),arrow=document.createElement("span");
  button.type="button";button.id=select.id+"Choice";button.className="game-choice-trigger";
  button.setAttribute("aria-haspopup","dialog");button.setAttribute("aria-controls",dialog.id);button.setAttribute("aria-expanded","false");
  arrow.textContent="\u25be";arrow.setAttribute("aria-hidden","true");button.append(value,arrow);
  const sync=()=>{value.textContent=select.selectedOptions[0]?.textContent?.trim()||"\u5c1a\u7121\u9078\u9805";button.disabled=select.disabled||!select.options.length;button.setAttribute("aria-label",name+"\uff1a"+value.textContent);if(active===select&&button.disabled)finish()};
  select.classList.add("game-choice-native");select.tabIndex=-1;select.setAttribute("aria-hidden","true");
  select.insertAdjacentElement("afterend",button);
  if(label&&label.htmlFor===select.id)label.htmlFor=button.id;
  select.addEventListener("change",sync);new MutationObserver(sync).observe(select,{attributes:true,childList:true,subtree:true,characterData:true});
  button.onclick=e=>{
   e.preventDefault();e.stopPropagation();sync();if(button.disabled||dialog.open)return;
   active=select;trigger=button;title.textContent=name;options.replaceChildren();
   for(const opt of select.options){
    if(opt.hidden)continue;
    const item=document.createElement("button");item.type="button";item.className="game-choice-option";
    item.textContent=opt.textContent;item.disabled=opt.disabled;item.setAttribute("aria-pressed",String(opt.selected));
    item.onclick=()=>{if(active!==select||select.disabled||opt.disabled||!select.contains(opt)){finish();return}
     const previous=select.value;select.value=opt.value;sync();finish();
     if(previous!==select.value){select.dispatchEvent(new Event("input",{bubbles:true}));select.dispatchEvent(new Event("change",{bubbles:true}));}
    };
    options.append(item);
   }
   button.setAttribute("aria-expanded","true");dialog.showModal();
   (options.querySelector('[aria-pressed="true"]:not(:disabled)')||options.querySelector("button:not(:disabled)")||close).focus();
  };
  sync();
 }
})();

/* Build25276: Native momentum in normal landscape; rotation-aware touch
   scrolling in rotated game windows. Never intercept game-table drags. */
(()=>{
 const root=document.documentElement,view=window.MarubiView;
 if(!view)return;
 let gesture=null,momentum=0,momentumBox=null,blocked=null,paintFrame=0;
 const reduce=matchMedia("(prefers-reduced-motion: reduce)");
 const rotated=()=>root.dataset.marubiRotated==="true";
 const busy=()=>{window.marubiScrollBusyUntil=performance.now()+180};
 const dialogFor=el=>el instanceof Element?el.closest("dialog[open]"):null;
 const scrollBox=(target,dialog)=>{
  for(let el=target;el instanceof Element;el=el.parentElement){
   if(el instanceof HTMLElement&&el.scrollHeight-el.clientHeight>1&&/^(auto|scroll|overlay)$/.test(getComputedStyle(el).overflowY))return el;
   if(el===dialog)break;
  }
  return null;
 };
 function stopMomentum(){if(momentum)cancelAnimationFrame(momentum);momentum=0;momentumBox=null;}
 function flush(g){if(paintFrame){cancelAnimationFrame(paintFrame);paintFrame=0}if(g?.box.isConnected){g.box.scrollTop=g.target;busy()}}
 function queue(g){if(!paintFrame)paintFrame=requestAnimationFrame(()=>{paintFrame=0;if(gesture===g&&g.box.isConnected){g.box.scrollTop=g.target;busy()}})}
 function cancel(){if(gesture){if(gesture.moved)flush(gesture);gesture=null}stopMomentum();blocked=null;}
 const clamp=(v,limit)=>Math.max(0,Math.min(limit,v));
 function coast(g,endTime){
  if(reduce.matches||Math.abs(g.velocity)<.05||endTime-g.lastAt>115)return;
  const box=g.box,dialog=g.dialog;let v=Math.max(-2.6,Math.min(2.6,g.velocity)),last=performance.now(),pos=box.scrollTop,limit=g.limit;
  momentumBox=box;
  const tick=now=>{
   if(!dialog.open||!box.isConnected||box.hidden||!rotated()){stopMomentum();return}
   const dt=Math.min(34,Math.max(0,now-last));last=now;
   pos=clamp(pos+v*dt,limit);box.scrollTop=pos;busy();
   v*=Math.exp(-dt/145);
   if(Math.abs(v)<.035||pos===0||pos===limit){stopMomentum();return}momentum=requestAnimationFrame(tick);
  };momentum=requestAnimationFrame(tick);
 }
 document.addEventListener("pointerdown",e=>{
  if(e.pointerType!=="touch"||!e.isPrimary)return;
  stopMomentum();blocked=null;
  if(!rotated()||gesture)return;
  const target=e.target,dialog=dialogFor(target);
  if(!dialog||target.closest("input,textarea,select,[role=slider],[contenteditable=true]"))return;
  const box=scrollBox(target,dialog);if(!box)return;
  const scale=Math.max(.1,view.rect(box).height/Math.max(1,box.offsetHeight));
  const y=view.y(e),x=view.x(e),top=box.scrollTop;
  gesture={id:e.pointerId,box,dialog,scale,x,y,start:top,target:top,limit:Math.max(0,box.scrollHeight-box.clientHeight),lastPos:top,lastAt:e.timeStamp,velocity:0,moved:false};
 },true);
 document.addEventListener("pointermove",e=>{
  const g=gesture;if(!g||e.pointerId!==g.id)return;
  if(!g.dialog.open||!g.box.isConnected){cancel();return}
  const dy=view.y(e)-g.y,dx=view.x(e)-g.x;
  if(!g.moved){
   if(Math.abs(dy)*view.scale()<5)return;
   if(Math.abs(dx)>Math.abs(dy)*1.5){gesture=null;return}
   g.moved=true;try{g.box.setPointerCapture(g.id)}catch{}
  }
  if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();
  const now=e.timeStamp,pos=clamp(g.start-dy/g.scale,g.limit),dt=Math.max(4,now-g.lastAt);
  const instant=(pos-g.lastPos)/dt;g.velocity=g.velocity*.4+instant*.6;g.target=pos;g.lastPos=pos;g.lastAt=now;queue(g);busy();
 },{capture:true,passive:false});
 for(const type of ["pointerup","pointercancel","lostpointercapture"])document.addEventListener(type,e=>{
  const g=gesture;if(!g||e.pointerId!==g.id||type==="lostpointercapture"&&e.target!==g.box)return;
  gesture=null;
  if(!g.moved)return;
  flush(g);if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();
  blocked={box:g.box,id:g.id,until:performance.now()+450};if(type==="pointerup")coast(g,e.timeStamp);
 },true);
 document.addEventListener("click",e=>{
  if(!blocked||!e.isTrusted)return;
  if(performance.now()>blocked.until){blocked=null;return}
  if(e.pointerId===blocked.id||blocked.box.contains(e.target)){e.preventDefault();e.stopImmediatePropagation();blocked=null}
 },true);
 document.addEventListener("scroll",e=>{if(e.target instanceof Element&&dialogFor(e.target))busy()},{capture:true,passive:true});
 document.addEventListener("close",e=>{if(e.target instanceof HTMLDialogElement&&((gesture&&gesture.dialog===e.target)||(momentumBox&&e.target.contains(momentumBox))))cancel()},true);
 for(const event of ["orientationchange","resize","blur","pagehide"])window.addEventListener(event,cancel);
 document.addEventListener("visibilitychange",()=>{if(document.hidden)cancel()});
})();
