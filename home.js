"use strict";
// Only the approved, public HTTPS account origin goes here. No runtime secrets.
const accountOrigin = "https://marubi-accounts.tail82d941.ts.net";
const status = document.querySelector("#status");
const check = document.querySelector("#check");
const buttons = [...document.querySelectorAll("[data-account]")];
const actions = new Set(["login","register","forgot"]);
const messages = {
  inactive:"帳號服務尚未開放，可直接訪客遊玩",
  checking:"正在偵測帳號服務…",
  online:"帳號服務可用",
  offline:"帳號服務未連線，可直接訪客遊玩"
};
function setState(state) {
  document.body.dataset.accountState=state;
  status.textContent=messages[state];
  check.disabled=state==="checking";
  for (const b of buttons) b.disabled=state==="checking";
}
function approvedOrigin() {
  try {
    const u = new URL(accountOrigin);
    return u.protocol==="https:" && !u.username && !u.password && (u.pathname==="/" && !u.search && !u.hash) ? u.origin : "";
  } catch { return ""; }
}
const origin = approvedOrigin();
let pending = null;
function detect() {
  if (pending) return pending;
  if (!origin) { setState("inactive"); return Promise.resolve(false); }
  setState("checking");
  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(), 4500);
  pending = (async ()=>{
    try {
      const r = await fetch(origin+"/availability",{
        mode:"cors", credentials:"omit", cache:"no-store", redirect:"error", signal:controller.signal
      });
      if (!r.ok) throw new Error("Unavailable");
      const data = await r.json();
      if (data.ok !== true || data.service !== "marubi-takoyaki-accounts") throw new Error("Unavailable");
      setState("online");
      return true;
    } catch {
      setState("offline");
      return false;
    } finally {
      clearTimeout(deadline);
      pending = null;
    }
  })();
  return pending;
}
for (const b of buttons) b.addEventListener("click", async ()=>{
  const action = b.dataset.account;
  if (!actions.has(action)) return;
  if (await detect()) {
    location.assign(origin+"/#"+action);
  } else {
    status.textContent=(origin?"帳號主機未連線":"帳號服務尚未開放")+"，請先用訪客遊玩";
  }
});
check.addEventListener("click",()=>void detect());
window.addEventListener("pageshow",(e)=>{if(e.persisted) void detect()});
void detect();
