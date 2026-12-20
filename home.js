"use strict";
const origin = "https://marubi-accounts.tail82d941.ts.net";
const status = document.querySelector("#status"), check = document.querySelector("#check");
const buttons = [...document.querySelectorAll("[data-account]")];
const panel = document.querySelector("#accountPanel"), form = document.querySelector("#portalForm");
const heading = document.querySelector("#accountTitle"), intro = document.querySelector("#accountIntro");
const notice = document.querySelector("#portalFeedback"), submit = document.querySelector("#portalSubmit");
const switches = [...panel.querySelectorAll("[data-switch-mode]")];
const labels = {
  login: ["登入", "以 Email 登入，成功後直接進入遊戲。", "登入並進入遊戲", "密碼"],
  register: ["註冊", "請使用管理者提供的一次性邀請碼。", "完成註冊", "設定密碼"],
  forgot: ["忘記密碼", "使用救援碼或管理者發給你的一次性重設碼，不會寄信。", "更新密碼", "新密碼"]
};
const messages = {
  checking:"正在偵測帳號服務…",
  online:"帳號服務可用",
  offline:"帳號服務未連線，可直接訪客遊玩"
};
const errors = {
  invite_invalid:"邀請碼無效、過期、已使用，或與 Email／玩家 ID 不符。",
  link_invalid:"救援碼或重設碼無效、過期、已使用，或與 Email 不符。",
  profile_invalid:"請檢查玩家 ID、密碼長度和格式。",
  email_invalid:"請檢查 Email 格式。",
  try_later:"操作太頻繁，請稍後再試。",
  request_invalid:"無法送出，請重新整理後再試。"
};
let mode="login", pending=null, sending=false, restoreFocus=null, changing=false;
function setState(state) {
  document.body.dataset.accountState=state;
  status.textContent=messages[state];
  check.disabled=state==="checking";
  for (const b of buttons) b.disabled=state==="checking";
}
function detect() {
  if (pending) return pending;
  setState("checking");
  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(), 4500);
  pending = (async ()=>{
    try {
      const r = await fetch(origin+"/availability",{mode:"cors", credentials:"omit", cache:"no-store", redirect:"error", signal:controller.signal});
      if (!r.ok) throw Error();
      const data = await r.json();
      if (data.ok !== true || data.service !== "marubi-takoyaki-accounts" || data.inline_auth!==true) throw Error();
      setState("online"); return true;
    } catch { setState("offline"); return false; }
    finally { clearTimeout(deadline); pending=null; }
  })();
  return pending;
}
function setField(id, on) {
  const label=document.querySelector(id), input=label.querySelector("input");
  label.hidden=!on; input.disabled=!on; input.required=on;
}
function openMode(action, message="", email="") {
  if (!Object.prototype.hasOwnProperty.call(labels,action)) return;
  mode=action;
  form.reset();
  form.elements.email.value=email;
  document.querySelector("#passwordLabel").textContent=labels[mode][3];
  form.elements.password.autocomplete=mode==="login"?"current-password":"new-password";
  form.elements.password.minLength=mode==="login"?1:6;
  setField("#portalHandle",mode==="register");setField("#portalInvite",mode==="register");setField("#portalToken",mode==="forgot");
  heading.textContent=labels[mode][0];intro.textContent=labels[mode][1];submit.textContent=labels[mode][2];
  notice.textContent=message;
  form.action=origin+"/api/auth/portal";
  for(const b of switches)b.setAttribute("aria-pressed",String(b.dataset.switchMode===mode));
  if(!panel.open){restoreFocus=document.activeElement;panel.showModal();}
  form.elements.email.focus();
}
for (const b of buttons) b.addEventListener("click",()=>openMode(b.dataset.account,document.body.dataset.accountState==="online"?"":messages.offline));
for (const b of switches) b.addEventListener("click",()=>{if(!sending)openMode(b.dataset.switchMode,"",form.elements.email.value);});
document.querySelector("#portalClose").addEventListener("click",()=>{if(!sending)panel.close();});
panel.addEventListener("cancel",e=>{if(sending)e.preventDefault();});
panel.addEventListener("close",()=>{form.reset();notice.textContent="";if(restoreFocus instanceof HTMLElement) restoreFocus.focus();});
form.addEventListener("submit", async e=>{
  if(mode==="login"&&document.body.dataset.accountState==="online"&&!sending){return;}
  e.preventDefault();if(sending)return;
  if(mode==="login"){
    notice.textContent="正在重新偵測帳號服務…";
    if(await detect())form.requestSubmit();else notice.textContent=messages.offline;
    return;
  }
  sending=true; submit.disabled=true;
  const op=mode; const payload=new URLSearchParams(new FormData(form));
  const abort=new AbortController();const deadline=setTimeout(()=>abort.abort(),10000);
  notice.textContent="處理中…";
  try{
    const r=await fetch(origin+"/api/auth/"+(op==="register"?"signup":"recover"),{method:"POST",body:payload,credentials:"omit",cache:"no-store",redirect:"error",signal:abort.signal});
    const data=await r.json();
    if(r.ok && data.ok===true) openMode("login",op==="register"?"註冊完成，現在可以登入。":"密碼已更新，請使用新密碼登入。",payload.get("email")||"");
    else notice.textContent=errors[data.error]||"暫時無法完成，請檢查資料後再試。";
  }catch{notice.textContent=messages.offline;}
  finally{clearTimeout(deadline);sending=false;submit.disabled=false;}
});
check.addEventListener("click",()=>void detect());
function showHash(){
 if(changing)return;
 const h=location.hash;
 const routes={"#login":["login",""],"#register":["register",""],"#forgot":["forgot",""],"#login-error":["login","登入失敗，請確認帳號和密碼。"],"#login-wait":["login","操作太頻繁，請稍後再試。"]};
 if(!Object.prototype.hasOwnProperty.call(routes,h))return;
 changing=true;history.replaceState(null,"",location.pathname+location.search);
 openMode(...routes[h]);changing=false;
}
window.addEventListener("hashchange",showHash);
window.addEventListener("pageshow",(e)=>{if(e.persisted){form.reset();void detect();}});
showHash();void detect();
