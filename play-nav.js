"use strict";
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
 const profileSections=[...byId("profileDialog").querySelectorAll(":scope > details")];
 for(const section of profileSections){
   section.setAttribute("name","marubi-profile-sections");
   section.querySelector("summary").addEventListener("click",event=>{
     event.preventDefault();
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
  const rect=window.MarubiView.rect(trigger),x=Math.max(8,Math.min(rect.left,window.MarubiView.w()-dialog.offsetWidth-8)),y=rect.bottom+6;
  dialog.style.left=x+"px";dialog.style.top=y+"px";dialog.style.maxHeight=Math.max(92,window.MarubiView.h()-y-8)+"px";
 }
 function collapse(focus=false){
  if(!dialog.open)return;
  alive++;dialog.close();trigger.setAttribute("aria-expanded","false");search.reset();if(focus)trigger.focus({preventScroll:true});
 }
 window.addEventListener("resize",()=>{if(dialog.open)anchor();});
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
  alive++;dialog.show();trigger.setAttribute("aria-expanded","true");anchor();
  $("friendsGuest").hidden=member;search.hidden=true;matches.replaceChildren();groups.replaceChildren();notice.textContent="";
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
 const $=id=>document.getElementById(id), b=$("fullscreenGame"), note=$("fullscreenNote"), root=document.documentElement;
 const native=()=>Boolean(document.fullscreenElement||document.webkitFullscreenElement);
 const pseudo=()=>root.dataset.marubiMaximized==="true";
 let timer,busy=false;
 function sync(){const full=native()||pseudo();
  b.setAttribute("aria-pressed",String(full));b.title=full?"退出全螢幕":"全螢幕遊玩";b.setAttribute("aria-label",b.title);}
 function setPseudo(v){if(v)root.dataset.marubiMaximized="true";else delete root.dataset.marubiMaximized;
  window.dispatchEvent(new Event("marubi-fullscreen-layout"));sync();}
 function hint(){note.textContent="此瀏覽器不支援原生全螢幕，已切換遊戲滿版模式。若使用 iPhone，可加入主畫面開啟以隱藏瀏覽器工具列。";
  note.hidden=false;clearTimeout(timer);timer=setTimeout(()=>{note.hidden=true},5000);}
 function fallback(){if(!native()){setPseudo(true);hint();}}
 b.onclick=async()=>{
  if(busy)return;busy=true;try{
   if(native()){const exit=document.exitFullscreen||document.webkitExitFullscreen;if(exit)await exit.call(document);}
   else if(pseudo()){setPseudo(false);note.hidden=true;}
   else{
    const enter=root.requestFullscreen||root.webkitRequestFullscreen;
    if(!enter){fallback();return;}
    try{
     const result=enter.call(root);
     if(result&&typeof result.then==="function")await result;
     else if(!native())await new Promise(resolve=>setTimeout(resolve,450));
     if(!native())fallback();
    }catch{fallback();}
   }
  }finally{busy=false;sync();}
 };
 const nativeChanged=()=>{if(native()&&pseudo())setPseudo(false);sync();};
 document.addEventListener("fullscreenchange",nativeChanged);document.addEventListener("webkitfullscreenchange",nativeChanged);sync();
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
