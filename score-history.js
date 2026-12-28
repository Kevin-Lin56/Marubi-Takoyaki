/* Personal rest-mode score history. No rewards or shared ranking. */
"use strict";
(()=>{
 const member=location.pathname.startsWith("/game/"),$=id=>document.getElementById(id);
 const open=$("scoreHistoryOpen"),dialog=$("scoreHistoryDialog"),list=$("scoreHistoryList"),
  status=$("scoreHistoryStatus"),best=$("scoreHistoryBest"),count=$("scoreHistoryCount"),more=$("scoreHistoryMore"),retry=$("scoreHistoryRetry");
 if(!open||!dialog||!list)return;
 const guestKey="marubi.scoreHistory.guest.v1",pageSize=20,labels=["雙面火候","成形與份量","內餡搭配","刷油與裝飾","裝盤數量"],maxima=[40,24,16,12,8];
 const rank=points=>points===100?"風華絕代":points>=85?"金黃滿堂":points>=65?"屋台好手":"下一盤會更好";
 const fmt=new Intl.DateTimeFormat("zh-TW",{year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false});
 const randomId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,"0")).join("");
 const valid=r=>r&&/^[a-f0-9]{32}$/.test(r.request_id)&&Number.isInteger(r.points)&&r.points>=0&&r.points<=100&&Number.isFinite(r.average)&&r.average>=0&&r.average<=92&&Number.isInteger(r.total)&&r.total>=1&&r.total<=8&&Array.isArray(r.rows)&&r.rows.length===5&&r.rows.every((v,i)=>Number.isFinite(v)&&v>=0&&v<=maxima[i]);
 const guestRead=()=>{try{const a=JSON.parse(localStorage.getItem(guestKey)||"[]");return Array.isArray(a)?a.filter(r=>valid(r)&&Number.isFinite(r.created_ms)&&r.created_ms>0&&r.created_ms<=8640000000000000):[]}catch{return []}};
 const pendingKey=pid=>"marubi.scoreHistory.pending."+pid;
 const pendingRead=pid=>{try{const a=JSON.parse(sessionStorage.getItem(pendingKey(pid))||"[]");return Array.isArray(a)?a.filter(valid):[]}catch{return []}};
 let pending=[],bound=null,flushTask=null,saveTimer=0,epoch=0,cursor=null,loading=false,guestOffset=0;
 let volatileGuest=[],saveMessage="";
 function saveStatus(text){saveMessage=text;$("scoreSaveStatus").textContent=text;}
 function ensureBound(){
  const pid=window.MarubiAccountId;
  if(!Number.isSafeInteger(pid)||pid<1||bound!==null&&pid!==bound)throw Error("signin_required");
  if(bound===null){bound=pid;pending=pendingRead(pid)}
  return pid;
 }
 function remember(){try{sessionStorage.setItem(pendingKey(bound),JSON.stringify(pending));return true}catch{return false}}
 async function flush(){
  if(!member)return;
  if(flushTask)return flushTask;
  flushTask=(async()=>{
   await window.MarubiWallet.init();const pid=ensureBound();
   while(pending.length){
    if(window.MarubiAccountId!==pid)throw Error("signin_required");
    const entry=pending[0];
    try{await window.MarubiWallet.scoreSave(entry);pending.shift();remember();}
    catch(e){if(e.status===400||e.status===409){pending.shift();remember();saveStatus("評分紀錄未能儲存，請重新製作後評分。");throw e}throw e}
   }
   return true;
  })().finally(()=>{flushTask=null});
  return flushTask;
 }
 function retrySoon(){if(!saveTimer)saveTimer=setTimeout(()=>{saveTimer=0;if(pending.length)void savePending()},5000)}
 async function savePending(){
  try{await flush();if(!pending.length)saveStatus("評分紀錄已儲存");}
  catch(e){if(e.status===401||e.status===403||e.status===400||e.status===409||String(e.message)==="signin_required")return saveStatus("評分紀錄尚未儲存，請確認登入狀態。");
   saveStatus("評分紀錄等待同步，連線恢復後重試。");retrySoon();}
 }
 function guestEntries(){const m=new Map(guestRead().map(r=>[r.request_id,r]));for(const r of volatileGuest)m.set(r.request_id,r);return [...m.values()].sort((a,b)=>b.created_ms-a.created_ms)}
 async function record(s){
  const entry={request_id:randomId(),points:s.points,average:s.average,total:s.total,rows:[...s.rows]};
  if(!valid(entry))return saveStatus("評分紀錄格式異常，未儲存。");
  if(!member){
   const row={...entry,created_ms:Date.now()},all=[row,...guestEntries()];
   try{localStorage.setItem(guestKey,JSON.stringify(all));volatileGuest=[];saveStatus("評分紀錄已儲存")}
   catch{volatileGuest=[row,...volatileGuest];saveStatus("儲存空間不足，本次紀錄僅暫存在目前頁面。")}
   return;
  }
  saveStatus("正在儲存評分紀錄…");
  try{
   // Bind to the game session's immutable account ID before preparing a write.
   if(Number.isSafeInteger(window.MarubiAccountId))ensureBound();
   else {await window.MarubiWallet.init();ensureBound()}
   pending.push(entry);remember();await savePending();
  }catch{saveStatus("評分紀錄尚未儲存，請確認帳號連線。")}
 }
 function text(tag,value,cls){const el=document.createElement(tag);el.textContent=value;if(cls)el.className=cls;return el}
 function card(r){
  const el=document.createElement("details");el.className="score-history-card";
  const h=document.createElement("summary");
  const side=document.createElement("span");side.append(text("strong",r.points+" / 100","score-history-points"),text("small",rank(r.points),"score-history-rank"));
  h.append(side,text("time",fmt.format(new Date(r.created_ms))));el.append(h);
  const d=document.createElement("div");d.className="score-history-details";
  d.append(text("p","平均分數："+r.average.toFixed(1)+" / 92"),text("p","實際交付："+r.total+" 顆　／　需交付：8 顆"));
  const ul=document.createElement("ul");r.rows.forEach((v,i)=>ul.append(text("li",labels[i]+"："+v+" / "+maxima[i])));d.append(ul);el.append(d);
  return el;
 }
 async function load(reset=true){
  if(reset){epoch++;cursor=null;guestOffset=0;list.replaceChildren();best.textContent="—";count.textContent="—";more.hidden=true;}
  else if(loading)return;
  const token=epoch;loading=true;retry.hidden=true;more.disabled=true;status.textContent="讀取評分紀錄中…";
  try{
   let records,total,high,next;
   if(member){
    await window.MarubiWallet.init();ensureBound();
    if(pending.length)try{await flush()}catch{}
    const data=await window.MarubiWallet.scoreHistory(cursor);
    records=data.records;total=data.count;high=data.best;next=data.next_before;
   }else{const all=guestEntries();records=all.slice(guestOffset,guestOffset+pageSize);total=all.length;high=total?all.reduce((m,r)=>Math.max(m,r.points),0):null;next=guestOffset+records.length<total?guestOffset+records.length:null;}
   if(token!==epoch||!dialog.open)return;
   for(const r of records)if(valid(r)&&Number.isFinite(r.created_ms))list.append(card(r));
   best.textContent=high===null?"—":high+" 分";count.textContent=total+" 筆";cursor=member?next:null;guestOffset=member?0:(next??total);
   more.hidden=next===null;status.textContent=!total?"目前尚無評分紀錄，完成第一次交付評分後會自動儲存。":(member&&pending.length?"部分評分等待同步。":"");
  }catch(e){if(token===epoch&&dialog.open){status.textContent="暫時無法讀取評分紀錄，請重試。";retry.hidden=false}}
  finally{if(token===epoch){loading=false;more.disabled=false;}}
 }
 open.onclick=()=>{for(const el of $("profileDialog").querySelectorAll("details[open]"))el.open=false;dialog.showModal();void load()};
 $("scoreHistoryClose").onclick=()=>dialog.close();
 dialog.addEventListener("close",()=>{if(dialog.open)return;epoch++;loading=false;open.focus({preventScroll:true})});
 more.onclick=()=>void load(false);retry.onclick=()=>void load(true);
 window.addEventListener("online",()=>{if(member&&pending.length)void savePending()});
 if(member)window.addEventListener("load",()=>{void window.MarubiWallet.init().then(()=>{ensureBound();if(pending.length)void savePending()}).catch(()=>{})},{once:true});
 window.MarubiScoreHistory={record};
})();
