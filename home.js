"use strict";
const origin = "https://marubi-accounts.tail82d941.ts.net";
const q = id => document.getElementById(id);
const status = q("status"), check = q("check");
const layout = q("accountLayout"), panel = q("extraPanel"), loginPanel = q("loginPanel");
const login = q("loginForm"), extra = q("extraForm");
const loginNotice = q("loginFeedback"), notice = q("extraFeedback"), submit = q("extraSubmit");
const register = q("openRegister"), forgot = q("openForgot"), loginButton = login.querySelector("button[type=submit]");
const labels = {
  register: ["註冊", "請使用管理者提供的 註冊邀請碼。", "完成註冊"],
  forgot: ["忘記密碼", "使用救援碼 或 管理者提供的重設碼。", "更新密碼"]
};
const messages = {
  checking:"正在偵測帳號服務…",
  online:"帳號服務啟用",
  offline:"帳號服務未啟用"
};
const errors = {
  invite_invalid:"邀請碼無效、過期、已使用，或與帳號不符。",
  link_invalid:"救援碼 或 管理者重設碼無效、過期、已使用，或與帳號不符。",
  profile_invalid:"請檢查帳號、密碼長度和格式。",
  password_mismatch:"兩次輸入的新密碼不一致。",
  try_later:"操作太頻繁，請稍後再試。",
  request_invalid:"無法送出，請重新整理後再試。"
};
let mode="", pending=null, sending=false, loginSending=false, restoreFocus=null;
function setState(state) {
  document.body.dataset.accountState=state;
  status.textContent=messages[state]; check.disabled=state==="checking";
}
function detect() {
  if (pending) return pending;
  setState("checking");
  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(), 4500);
  pending = (async ()=>{
    try {
      const r = await fetch(origin+"/availability",{mode:"cors",credentials:"omit",cache:"no-store",redirect:"error",signal:controller.signal});
      if (!r.ok) throw Error();
      const data = await r.json();
      if (data.ok!==true || data.service!=="marubi-takoyaki-accounts" || data.inline_auth!==true) throw Error();
      setState("online"); return true;
    } catch {setState("offline");return false;}
    finally {clearTimeout(deadline);pending=null;}
  })();
  return pending;
}
function setField(id,on) {
  const label=q(id), input=label.querySelector("input");
  label.hidden=!on;input.disabled=!on;input.required=on;
}
function openMode(action, op=action==="register"?register:forgot) {
  if (sending || !Object.hasOwn(labels,action)) return;
  const account=mode?extra.elements.handle.value:(action==="forgot"?login.elements.handle.value:"");
  if (!mode) restoreFocus=op;
  mode=action;extra.reset();extra.elements.handle.value=account;
  const [title,intro,actionText]=labels[action];
  q("extraTitle").textContent=title;q("extraIntro").textContent=intro;
  submit.textContent=actionText;
  q("portalAccountLabel").textContent="帳號";
  setField("portalInvite",action==="register");setField("portalToken",action==="forgot");
  register.setAttribute("aria-expanded",String(action==="register"));forgot.setAttribute("aria-expanded",String(action==="forgot"));
  notice.textContent="";login.elements.password.value="";loginPanel.hidden=true;panel.hidden=false;layout.dataset.expanded=action;
  q("extraTitle").focus({preventScroll:true});
}
function closeMode(focus=true) {
  mode="";panel.hidden=true;loginPanel.hidden=false;delete layout.dataset.expanded;extra.reset();notice.textContent="";
  register.setAttribute("aria-expanded","false");forgot.setAttribute("aria-expanded","false");
  if(focus&&restoreFocus)restoreFocus.focus({preventScroll:true});
  restoreFocus=null;
}
register.addEventListener("click",()=>mode==="register"?(!sending&&closeMode()):openMode("register"));
forgot.addEventListener("click",()=>mode==="forgot"?(!sending&&closeMode()):openMode("forgot"));
q("extraClose").addEventListener("click",()=>{if(!sending)closeMode()});
layout.addEventListener("keydown",e=>{if(e.key==="Escape"&&mode&&!sending){e.preventDefault();closeMode()}});
login.addEventListener("submit",async e=>{
  if(document.body.dataset.accountState==="online"&&!loginSending)return;
  e.preventDefault();if(loginSending)return;
  loginSending=true;loginButton.disabled=true;loginNotice.textContent=messages.checking;
  const ok=await detect();loginSending=false;loginButton.disabled=false;
  if(ok){loginNotice.textContent="";login.requestSubmit();}
  else loginNotice.textContent=messages.offline+"，可直接訪客遊玩。";
});
extra.addEventListener("submit",async e=>{
  e.preventDefault();if(sending||!mode)return;
  if(extra.elements.password.value!==extra.elements.confirm_password.value){
    notice.textContent=errors.password_mismatch;extra.elements.confirm_password.focus();return;
  }
  sending=true;submit.disabled=true;
  const op=mode,payload=new URLSearchParams(new FormData(extra)), abort=new AbortController();
  notice.textContent="處理中…";
  const deadline=setTimeout(()=>abort.abort(),10000);
  try{
    const r=await fetch(origin+"/api/auth/"+(op==="register"?"signup":"recover"),{method:"POST",body:payload,credentials:"omit",cache:"no-store",redirect:"error",signal:abort.signal});
    const data=await r.json();
    if(r.ok&&data.ok===true){
      closeMode(false);
      login.elements.handle.value=payload.get("handle")||"";
      login.elements.password.value="";q("loginTitle").focus({preventScroll:true});
      loginNotice.textContent=op==="register"?"註冊完成，現在可以登入。":"密碼已更新，請使用新密碼登入。";
    } else notice.textContent=errors[data.error]||"暫時無法完成，請檢查資料後再試。";
  }catch{notice.textContent=messages.offline+"，請稍後再試。";}
  finally{clearTimeout(deadline);sending=false;submit.disabled=false;}
});
check.addEventListener("click",()=>void detect());
function showHash(){
 const h=location.hash;
 if(!["#login","#register","#forgot","#login-error","#login-wait","#login-active"].includes(h))return;
 history.replaceState(null,"",location.pathname+location.search);
 if(h==="#register"||h==="#forgot"){openMode(h.slice(1));return;}
 if(!sending&&mode)closeMode(false);
 if(h==="#login-error")loginNotice.textContent="登入失敗，請確認帳號和密碼。";
 if(h==="#login-active")loginNotice.textContent="此帳號已在其他裝置登入，請先登出；關閉遊戲後最多等候 5 分鐘。";
 if(h==="#login-wait")loginNotice.textContent="操作太頻繁，請稍後再試。";
 q("loginTitle").focus({preventScroll:true});
}
window.addEventListener("hashchange",showHash);
window.addEventListener("pageshow",e=>{if(e.persisted){login.elements.password.value="";if(!sending)closeMode(false);void detect();}});
showHash();void detect();
