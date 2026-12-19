"use strict";
(function(root){
const rgb=hex=>Object.freeze([0,2,4].map(n=>parseInt(hex.slice(n,n+2),16)/255));
const groups=[
 ["floor","地板","▧",95,[
  ["月白釉面","beb8ad","f3dfc4",0,.78],["墨玉大理石","1c4651","b7faf1",1,.71],["琥珀砂岩","aa7347","f8c685",2,.32],["暖柚木","805039","dcaf65",3,.52],["糖果磨石子","907f9e","f6c0a2",4,.56],["晚霞赤銅","834b48","ffba7b",5,.89],["極灰水泥","606572","a9b4b8",6,.26],["群青馬賽克","2955b0","a2e6f6",7,.75],["銀河板岩","2d3041","a4a9de",8,.39],["晴日榻榻米","8f9365","ebe08e",9,.31]]],
 ["screen","屏風","▥",88,[
  ["櫻粉彩釉","a55675","ffe3ab",0,.68],["琉璃玉紋","2f9b9a","e6fffa",1,.67],["淺砂砌石","a0775e","eed4a6",2,.34],["紅檜格柵","855046","f8b582",3,.50],["薰衣草磨石","655b83","f1cce7",4,.54],["星夜金箔","39365e","f5bd6f",5,.87],["霧灰工業","394654","c1cfce",6,.28],["海窯拼花","285a7e","6fe9d6",7,.71],["紫黑板岩","4c345b","9f7ab6",8,.38],["茶室編織","6a6745","e5d293",9,.33]]],
 ["griddle","烤盤","▦",78,[["青銅系列","514944","e4a577",5,.62],["赤焰系列","643939","f89e76",5,.60],["深海系列","35485a","89c8e2",5,.60],["苔綠系列","354e44","8cd0ab",5,.56],["銀白系列","626879","d9e7f4",5,.66]]],
 ["tray","裝盤","▤",64,[["蜜金木盤","94653e","efc785",3,.56],["酒紅木盤","843d4a","f4a0ab",3,.54],["湛藍木盤","335472","83c1ed",3,.54],["翠綠木盤","365e4c","9de1a3",3,.59],["淺櫻木盤","ae796b","f9d0b1",3,.56]]],
 ["bin","垃圾桶","◉",52,[["海風","305c82","9be7ef",5,.56],["梅紅","863f62","f5bdd7",5,.54],["沙丘","846745","f5d58d",5,.58],["青苔","3a6745","9ed69b",5,.51],["石墨","363844","bac5d3",5,.61]]],
 ["scraper","清潔刮刀","▰",42,[["莓果","86385c","ffafcf",0,.49],["湖藍","2e779e","9ce2fa",0,.49],["抹茶","497752","b6df8a",0,.49],["暖陽","ad5c28","ffc364",0,.49],["煙紫","644d92","d4bcff",0,.49]]],
 ["skewer","清潔燒叉","╱",44,[["緋櫻柄","8a4059","fac0cd",3,.49],["浪青柄","3b6082","9ae0fd",3,.49],["苔玉柄","437357","acf0be",3,.49],["紅糖柄","86523e","f8be8c",3,.50],["薰紫柄","604d80","d7baf0",3,.51]]],
 ["transfer","裝盤叉","⋔",46,[["玫瑰柄","a34864","ffe0e6",3,.55],["鈷藍柄","344e8c","93c8fb",3,.55],["玉青柄","3b746e","a1f1dc",3,.55],["柑金柄","a36b31","ffde8c",3,.55],["莓紫柄","704583","f6c1ff",3,.55]]],
 ["brush","油刷","♜",40,[["杏木柄","986344","f6c58f",3,.56],["玫紅柄","903d59","f8bfd2",3,.55],["海水柄","366486","98d7ff",3,.55],["青草柄","386f56","abe6a6",3,.54],["芋紫柄","654584","dee0ff",3,.56]]]
];
const catalog=Object.freeze(Object.fromEntries(groups.map(([key,name,icon,price,items])=>[key,Object.freeze({
 name,icon,items:Object.freeze(items.map(([name,base,accent,material,gloss],n)=>Object.freeze({id:n+1,name,price:price+n*7,base:rgb(base),accent:rgb(accent),hex:'#'+base,trim:'#'+accent,material,gloss})))
})])));
const keys=Object.freeze(Object.keys(catalog));
const get=(key,id)=>Object.hasOwn(catalog,key)&&Number.isInteger(Number(id))&&Number(id)>0?catalog[key].items[Number(id)-1]??null:null;
function normalize(value){
 const owned={},equipped={};
 for(const k of keys){
  owned[k]=[...new Set((Array.isArray(value?.owned?.[k])?value.owned[k]:[]).filter(id=>typeof id==="number"&&get(k,id)))];
  equipped[k]=owned[k].includes(value?.equipped?.[k])?value.equipped[k]:0;
 }
 return {owned,equipped};
}
function transact(wallet,key,id){
 if(!Object.hasOwn(catalog,key)||!Number.isInteger(id)||id<0)return {ok:false,reason:"invalid"};
 const item=get(key,id);if(id&&!item)return {ok:false,reason:"invalid"};
 const c=wallet.cosmetics;
 if(c.equipped[key]===id)return {ok:true,paid:0,changed:false};
 let paid=0;
 if(item&&!c.owned[key].includes(id)){
  if(!Number.isSafeInteger(wallet.money)||wallet.money<item.price)return {ok:false,reason:"funds"};
  paid=item.price;wallet.money-=paid;c.owned[key].push(id);
 }
 c.equipped[key]=id;
 return {ok:true,paid,changed:true};
}
const titleKey=k=>k[0].toUpperCase()+k.slice(1);
function pattern(item){
 const c=item.hex,t=item.trim;
 switch(item.material){
  case 1:return `repeating-linear-gradient(137deg,${c} 0 19px,${t} 31px,${c} 37px 71px)`;
  case 2:return `repeating-linear-gradient(0deg,${c} 0 21px,${t} 22px 24px)`;
  case 3:return `repeating-linear-gradient(12deg,${c} 0 6px,${t} 9px,${c} 11px 18px)`;
  case 4:return `radial-gradient(ellipse,${t} 0 17%,transparent 21%) 0 0/13px 11px,radial-gradient(ellipse,${t} 0 15%,transparent 21%) 5px 4px/17px 15px,${c}`;
  case 5:return `linear-gradient(112deg,${c} 12%,${t} 38%,${c} 64%,${t})`;
  case 6:return `repeating-linear-gradient(150deg,${c} 0 5px,color-mix(in srgb,${c} 80%,${t}) 7px 9px)`;
  case 7:return `conic-gradient(${t} 25%,${c} 0 50%,${t} 0 75%,${c} 0) 0 0/27px 27px`;
  case 8:return `repeating-linear-gradient(171deg,${c} 0 16px,${t} 20px,${c} 22px 35px)`;
  case 9:return `repeating-linear-gradient(0deg,transparent 0 3px,#0005 4px 5px),repeating-linear-gradient(91deg,${c} 0 4px,${t} 5px 8px)`;
  default:return `linear-gradient(145deg,${t},${c} 58%,${t})`;
 }
}
function apply(stage,profile){
 for(const key of keys){
  const id=profile.equipped[key],item=get(key,id);
  stage.dataset["skin"+titleKey(key)]=String(id||0);
  const style=stage.ownerDocument.documentElement.style;
  if(item){style.setProperty("--skin-"+key,item.hex);style.setProperty("--skin-"+key+"-trim",item.trim);if(key==="floor"||key==="screen")style.setProperty("--skin-"+key+"-pattern",pattern(item));}
  else{style.removeProperty("--skin-"+key);style.removeProperty("--skin-"+key+"-trim");style.removeProperty("--skin-"+key+"-pattern");}
 }
}
const api=Object.freeze({catalog,keys,get,normalize,transact,apply});
root.MarubiSkins=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:globalThis);
