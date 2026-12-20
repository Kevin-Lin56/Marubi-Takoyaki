"use strict";
// This fragment only changes navigation labels. It never grants access.
const memberNavigation=location.hash==="#account";
document.querySelector("#gameSignIn").hidden=memberNavigation;
document.querySelector("#gameManage").hidden=!memberNavigation;
document.querySelector("#gameSignOut").hidden=!memberNavigation;
const accountMenu=document.querySelector(".game-account-menu");
accountMenu.addEventListener("keydown", e=>{if(e.key==="Escape"){accountMenu.open=false;accountMenu.querySelector("summary").focus();}});
