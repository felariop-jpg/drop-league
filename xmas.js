/* Drop League, Christmas look. Decoration only: it reads the board that app.js already worked out and never saves,
   sends or changes a number. Everything it remembers (opened boxes, snowball hits, on/off) stays in this browser.
   The on/off switch and the end date live in the small script at the top of index.html. After Jan 5 this file does nothing.

   1 pixel art · 2 sound · 3 lights · 4 snow that lands on the page · 5 the sleigh run · 6 snowballs · 7 twelve boxes · 8 share cards */
(()=>{
const X=window.XMAS;if(!X||!X.season)return;
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches,R=Math.random,root=document.documentElement;
const el=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!==undefined)e.innerHTML=html;return e};
const kind=v=>Array.isArray(v)?'list':typeof v;
const mem=(k,d)=>{try{const v=JSON.parse(X.get(k));return v==null||kind(v)!==kind(d)?d:v}catch(e){return d}}; // junk in storage counts as nothing saved
const keep=(k,v)=>{try{X.set(k,JSON.stringify(v))}catch(e){}};
const opened=()=>mem('dl-xmas-open',[]).filter(d=>Number.isInteger(d)&&d>=1&&d<=12);
const hits=()=>{const h=mem('dl-xmas-hits',{}),o={};for(const k in h)if(h[k]>0)o[k]=Math.floor(+h[k]);return o};

/* the switch in the footer works either way round */
const foot=document.querySelector('.foot');
if(foot){const b=el('button','lnk',X.on?'Christmas look: on':'Christmas look: off');b.type='button';b.dataset.xmToggle='';b.style.cssText='font-weight:600;color:var(--mute)';foot.appendChild(b)}
if(!X.on)return;

/* ---------- 1. pixel art ---------- */
const SP={"sleigh":[60,39,{"#1b1209":"M3 0h6v1h-6zM2 1h1v1h-1zM9 1h1v1h-1zM1 2h1v2h-1zM10 2h1v2h-1zM49 2h6v1h-6zM48 3h1v1h-1zM55 3h2v1h-2zM0 4h1v4h-1zM11 4h1v3h-1zM47 4h1v1h-1zM57 4h1v2h-1zM46 5h1v1h-1zM45 6h1v1h-1zM58 6h1v6h-1zM12 7h1v4h-1zM44 7h1v3h-1zM1 8h1v5h-1zM43 10h1v2h-1zM13 11h1v4h-1zM42 12h1v1h-1zM57 12h1v1h-1zM2 13h1v5h-1zM41 13h1v1h-1zM55 13h2v1h-2zM40 14h1v1h-1zM54 14h1v2h-1zM14 15h1v1h-1zM38 15h2v1h-2zM15 16h23v1h-23zM53 16h1v3h-1zM3 18h1v4h-1zM52 19h1v4h-1zM4 22h1v1h-1zM5 23h1v4h-1zM51 23h1v4h-1zM6 27h1v1h-1zM50 27h1v1h-1zM7 28h1v1h-1zM49 28h1v1h-1zM56 28h2v1h-2zM8 29h4v1h-4zM47 29h2v1h-2zM55 29h1v1h-1zM58 29h1v1h-1zM12 30h4v1h-4zM18 30h22v1h-22zM42 30h5v1h-5zM54 30h1v1h-1zM56 30h2v1h-2zM59 30h1v3h-1zM15 31h1v4h-1zM18 31h1v4h-1zM39 31h1v4h-1zM42 31h1v4h-1zM55 31h1v1h-1zM57 31h1v2h-1zM56 33h1v1h-1zM58 33h1v1h-1zM3 34h2v1h-2zM54 34h2v1h-2zM57 34h1v1h-1zM2 35h1v1h-1zM5 35h11v1h-11zM18 35h22v1h-22zM42 35h12v1h-12zM56 35h1v1h-1zM3 36h2v1h-2zM55 36h1v1h-1zM4 37h1v1h-1zM53 37h2v1h-2zM5 38h48v1h-48z","#f5c451":"M3 1h6v1h-6zM2 2h1v1h-1zM9 2h1v1h-1zM49 3h6v1h-6zM1 4h1v1h-1zM10 4h1v1h-1zM48 4h1v1h-1zM55 4h2v1h-2zM47 5h1v1h-1zM46 6h1v1h-1zM57 6h1v1h-1zM11 7h1v1h-1zM45 7h1v1h-1zM44 10h1v1h-1zM12 11h1v1h-1zM43 12h1v1h-1zM42 13h1v1h-1zM41 14h1v1h-1zM13 15h1v1h-1zM40 15h1v1h-1zM14 16h1v1h-1zM38 16h2v1h-2zM15 17h23v1h-23zM22 22h2v1h-2zM27 22h2v1h-2zM34 22h2v1h-2zM21 23h1v1h-1zM24 23h1v2h-1zM29 23h1v2h-1zM33 23h1v1h-1zM36 23h1v2h-1zM20 24h1v1h-1zM32 24h1v1h-1zM21 25h1v1h-1zM23 25h1v1h-1zM28 25h1v1h-1zM33 25h1v1h-1zM35 25h1v1h-1zM56 29h2v1h-2zM55 30h1v1h-1zM58 30h1v3h-1zM57 33h1v1h-1zM56 34h1v1h-1zM3 35h2v1h-2zM54 35h2v1h-2zM5 36h50v1h-50z","#b8862a":"M3 2h6v1h-6zM2 3h1v1h-1zM9 3h1v1h-1zM49 4h6v1h-6zM1 5h1v1h-1zM10 5h1v1h-1zM48 5h1v1h-1zM55 5h2v1h-2zM47 6h1v1h-1zM46 7h1v1h-1zM57 7h1v1h-1zM11 8h1v1h-1zM45 8h1v1h-1zM44 11h1v1h-1zM12 12h1v1h-1zM43 13h1v1h-1zM42 14h1v1h-1zM41 15h1v1h-1zM13 16h1v1h-1zM40 16h1v1h-1zM14 17h1v1h-1zM38 17h2v1h-2zM15 18h23v1h-23zM16 30h2v6h-2zM40 30h2v6h-2zM5 37h48v1h-48z","Q":"M3 3h6v1h-6zM2 4h8v1h-8zM2 5h1v1h-1zM9 5h1v1h-1zM49 5h6v1h-6zM1 6h1v2h-1zM10 6h1v2h-1zM48 6h9v1h-9zM47 7h2v1h-2zM55 7h2v1h-2zM46 8h2v1h-2zM57 8h1v2h-1zM11 9h1v2h-1zM45 9h2v1h-2zM45 10h1v1h-1zM44 12h1v2h-1zM12 13h1v2h-1zM43 14h1v1h-1zM42 15h2v1h-2zM41 16h2v1h-2zM13 17h1v1h-1zM40 17h2v1h-2zM13 18h2v1h-2zM38 18h3v1h-3zM14 19h26v1h-26zM15 20h23v1h-23z","P":"M3 5h6v1h-6zM2 6h8v2h-8zM49 7h6v1h-6zM2 8h9v2h-9zM48 8h9v1h-9zM47 9h10v1h-10zM3 10h8v1h-8zM46 10h9v1h-9zM3 11h9v4h-9zM45 11h9v2h-9zM45 13h8v1h-8zM44 14h9v2h-9zM4 15h9v4h-9zM43 16h9v1h-9zM42 17h10v1h-10zM41 18h11v1h-11zM5 19h9v1h-9zM40 19h12v1h-12zM6 20h9v1h-9zM38 20h13v1h-13zM6 21h45v1h-45zM6 22h16v1h-16zM24 22h3v1h-3zM29 22h5v1h-5zM36 22h15v1h-15zM6 23h15v1h-15zM22 23h2v1h-2zM25 23h4v2h-4zM30 23h3v1h-3zM34 23h2v1h-2zM37 23h14v1h-14zM7 24h13v1h-13zM21 24h3v1h-3zM30 24h2v1h-2zM33 24h3v1h-3zM37 24h13v1h-13zM8 25h13v1h-13zM22 25h1v1h-1zM24 25h4v1h-4zM29 25h4v1h-4zM34 25h1v1h-1zM36 25h13v1h-13zM12 26h35v1h-35z","D":"M2 10h1v3h-1zM55 10h3v1h-3zM54 11h4v1h-4zM54 12h3v1h-3zM53 13h2v1h-2zM53 14h1v2h-1zM3 15h1v3h-1zM52 16h1v3h-1zM4 19h1v1h-1zM4 20h2v2h-2zM51 20h1v3h-1zM5 22h1v1h-1zM6 24h1v1h-1zM50 24h1v1h-1zM6 25h2v1h-2zM49 25h2v1h-2zM6 26h6v1h-6zM47 26h4v1h-4zM7 27h43v1h-43zM8 28h41v1h-41zM12 29h35v1h-35z"}],"gift":[20,22,{"#1b1209":"M6 0h2v1h-2zM12 0h2v1h-2zM5 1h1v1h-1zM8 1h1v1h-1zM11 1h1v1h-1zM14 1h1v1h-1zM4 2h1v3h-1zM6 2h2v1h-2zM9 2h2v1h-2zM12 2h2v1h-2zM15 2h1v3h-1zM6 3h3v1h-3zM11 3h3v1h-3zM8 4h1v1h-1zM11 4h1v1h-1zM1 5h5v1h-5zM9 5h2v1h-2zM14 5h5v1h-5zM0 6h1v4h-1zM19 6h1v4h-1zM1 10h1v11h-1zM18 10h1v11h-1zM2 21h16v1h-16z","#fbf8f1":"M6 1h2v1h-2zM12 1h2v1h-2zM5 2h1v3h-1zM8 2h1v1h-1zM11 2h1v1h-1zM14 2h1v3h-1zM9 3h2v2h-2zM6 5h3v1h-3zM11 5h3v1h-3zM8 6h4v1h-4zM8 7h3v14h-3z","#a5aec6":"M6 4h2v1h-2zM12 4h2v1h-2z","Q":"M1 6h7v4h-7zM12 6h2v4h-2z","P":"M14 6h5v4h-5zM2 10h6v11h-6zM12 10h1v11h-1z","#d5dae8":"M11 7h1v14h-1z","D":"M13 10h5v11h-5z"}],"chute":[30,17,{"#1b1209":"M12 0h6v1h-6zM9 1h3v1h-3zM18 1h3v1h-3zM7 2h2v1h-2zM21 2h2v1h-2zM6 3h1v1h-1zM23 3h1v1h-1zM5 4h1v1h-1zM24 4h1v1h-1zM4 5h1v1h-1zM25 5h1v1h-1zM3 6h1v2h-1zM26 6h1v2h-1zM2 8h1v1h-1zM27 8h1v1h-1zM1 9h1v3h-1zM28 9h1v3h-1zM0 12h1v4h-1zM29 12h1v4h-1zM1 16h28v1h-28z","P":"M12 1h1v1h-1zM14 1h2v1h-2zM17 1h1v1h-1zM9 2h2v1h-2zM13 2h4v2h-4zM19 2h2v1h-2zM7 3h3v1h-3zM20 3h3v1h-3zM6 4h3v1h-3zM12 4h6v5h-6zM21 4h3v1h-3zM5 5h4v1h-4zM21 5h4v1h-4zM4 6h4v2h-4zM22 6h4v2h-4zM3 8h4v1h-4zM23 8h4v1h-4zM2 9h5v2h-5zM11 9h8v3h-8zM23 9h5v2h-5zM2 11h4v1h-4zM24 11h4v1h-4z","#fbf8f1":"M13 1h1v1h-1zM16 1h1v1h-1zM11 2h2v1h-2zM17 2h2v1h-2zM10 3h3v1h-3zM17 3h3v1h-3zM9 4h3v2h-3zM18 4h3v2h-3zM8 6h4v2h-4zM18 6h4v2h-4zM7 8h5v1h-5zM18 8h5v1h-5zM7 9h4v2h-4zM19 9h4v2h-4zM6 11h5v1h-5zM19 11h5v1h-5z","D":"M1 12h5v4h-5zM11 12h8v4h-8zM24 12h5v4h-5z","#d5dae8":"M6 12h5v4h-5zM19 12h5v4h-5z"}],"box":[25,24,{"#1b1209":"M12 0h1v1h-1zM10 1h2v1h-2zM13 1h2v1h-2zM8 2h2v1h-2zM15 2h2v1h-2zM5 3h3v1h-3zM17 3h3v1h-3zM3 4h2v1h-2zM20 4h2v1h-2zM1 5h2v1h-2zM22 5h2v1h-2zM0 6h1v12h-1zM24 6h1v12h-1zM1 18h2v1h-2zM22 18h2v1h-2zM3 19h2v1h-2zM20 19h2v1h-2zM5 20h3v1h-3zM17 20h3v1h-3zM8 21h2v1h-2zM15 21h2v1h-2zM10 22h2v1h-2zM13 22h2v1h-2zM12 23h1v1h-1z","#dba66a":"M12 1h1v1h-1zM10 2h5v1h-5zM9 3h8v1h-8zM5 4h1v1h-1zM11 4h9v1h-9zM3 5h5v1h-5zM13 5h9v1h-9zM2 6h8v1h-8zM16 6h7v1h-7zM4 7h9v1h-9zM18 7h3v1h-3zM6 8h9v1h-9zM9 9h7v1h-7zM11 10h3v1h-3z","#d9c39a":"M8 3h1v1h-1zM6 4h5v1h-5zM8 5h5v1h-5zM10 6h6v1h-6zM13 7h5v1h-5zM15 8h4v1h-4z","#c8955a":"M1 6h1v1h-1zM1 7h3v1h-3zM1 8h5v1h-5zM1 9h8v1h-8zM1 10h10v1h-10zM1 11h11v7h-11zM3 18h9v1h-9zM5 19h7v1h-7zM8 20h4v1h-4zM10 21h2v1h-2z","#9c6b3a":"M23 6h1v1h-1zM21 7h3v1h-3zM20 8h4v5h-4zM16 9h1v1h-1zM14 10h3v1h-3zM12 11h5v3h-5zM18 13h6v1h-6zM12 14h12v4h-12zM12 18h10v1h-10zM12 19h8v1h-8zM12 20h5v1h-5zM12 21h3v1h-3zM12 22h1v1h-1z","#b89a68":"M19 8h1v1h-1zM17 9h3v4h-3zM17 13h1v1h-1z"}],"boxopen":[32,28,{"#1b1209":"M11 0h1v1h-1zM19 0h1v1h-1zM9 1h2v1h-2zM12 1h1v1h-1zM18 1h1v1h-1zM20 1h2v1h-2zM7 2h2v1h-2zM13 2h1v1h-1zM17 2h1v1h-1zM22 2h2v1h-2zM5 3h2v1h-2zM14 3h1v2h-1zM16 3h1v2h-1zM24 3h3v1h-3zM3 4h2v1h-2zM27 4h2v1h-2zM1 5h2v1h-2zM15 5h1v1h-1zM29 5h2v1h-2zM0 6h1v1h-1zM31 6h1v1h-1zM1 7h1v2h-1zM30 7h1v1h-1zM29 8h1v2h-1zM2 9h1v2h-1zM28 10h1v1h-1zM3 11h1v1h-1zM27 11h1v1h-1zM2 12h1v2h-1zM28 12h1v2h-1zM1 14h1v1h-1zM29 14h1v1h-1zM0 15h1v1h-1zM30 15h1v1h-1zM1 16h2v1h-2zM28 16h2v1h-2zM3 17h1v5h-1zM27 17h1v5h-1zM4 22h2v1h-2zM25 22h2v1h-2zM6 23h2v1h-2zM23 23h2v1h-2zM8 24h3v1h-3zM20 24h3v1h-3zM11 25h2v1h-2zM18 25h2v1h-2zM13 26h2v1h-2zM16 26h2v1h-2zM15 27h1v1h-1z","#dba66a":"M11 1h1v1h-1zM9 2h4v1h-4zM7 3h7v1h-7zM5 4h9v1h-9zM3 5h12v1h-12zM1 6h14v1h-14zM2 7h12v1h-12zM2 8h10v1h-10zM3 9h6v1h-6zM3 10h4v1h-4zM4 11h1v1h-1zM26 11h1v1h-1zM3 12h4v1h-4zM24 12h4v1h-4zM3 13h6v1h-6zM22 13h6v1h-6zM2 14h10v1h-10zM19 14h10v1h-10zM1 15h13v1h-13zM17 15h13v1h-13zM3 16h25v1h-25zM5 17h10v1h-10zM16 17h10v1h-10zM8 18h6v1h-6zM17 18h6v1h-6zM10 19h4v1h-4zM17 19h4v1h-4zM12 20h1v1h-1zM18 20h1v1h-1z","#c8955a":"M19 1h1v1h-1zM18 2h4v1h-4zM17 3h7v1h-7zM17 4h10v1h-10zM16 5h13v1h-13zM15 6h16v1h-16zM17 7h13v1h-13zM19 8h10v1h-10zM22 9h7v1h-7zM24 10h4v1h-4zM4 17h1v1h-1zM4 18h4v1h-4zM14 18h1v2h-1zM4 19h6v1h-6zM4 20h8v1h-8zM13 20h2v1h-2zM4 21h11v1h-11zM6 22h9v1h-9zM8 23h7v1h-7zM11 24h4v1h-4zM13 25h2v1h-2z","#7a4f28":"M14 7h3v1h-3zM12 8h7v1h-7zM9 9h13v1h-13zM7 10h17v1h-17zM5 11h21v1h-21zM7 12h17v1h-17zM9 13h13v1h-13zM12 14h7v1h-7zM14 15h3v1h-3z","#9c6b3a":"M15 17h1v1h-1zM26 17h1v1h-1zM15 18h2v2h-2zM23 18h4v1h-4zM21 19h6v1h-6zM15 20h3v1h-3zM19 20h8v1h-8zM15 21h12v1h-12zM15 22h10v1h-10zM15 23h8v1h-8zM15 24h5v1h-5zM15 25h3v1h-3zM15 26h1v1h-1z"}],"today":[25,28,{"#1b1209":"M7 0h3v1h-3zM15 0h3v1h-3zM6 1h1v1h-1zM10 1h1v1h-1zM14 1h1v1h-1zM18 1h1v1h-1zM5 2h1v1h-1zM11 2h1v1h-1zM13 2h1v1h-1zM19 2h1v1h-1zM4 3h1v2h-1zM12 3h1v1h-1zM20 3h1v2h-1zM5 5h1v1h-1zM19 5h1v1h-1zM6 6h1v1h-1zM18 6h1v1h-1zM5 7h3v1h-3zM18 7h2v1h-2zM3 8h2v1h-2zM20 8h2v1h-2zM1 9h2v1h-2zM22 9h2v1h-2zM0 10h1v12h-1zM24 10h1v12h-1zM1 22h2v1h-2zM22 22h2v1h-2zM3 23h2v1h-2zM20 23h2v1h-2zM5 24h3v1h-3zM18 24h2v1h-2zM8 25h2v1h-2zM15 25h3v1h-3zM10 26h2v1h-2zM13 26h2v1h-2zM12 27h1v1h-1z","#f5c451":"M7 1h3v1h-3zM15 1h3v1h-3zM6 2h5v1h-5zM14 2h5v1h-5zM5 3h2v2h-2zM10 3h2v1h-2zM13 3h2v1h-2zM18 3h2v2h-2zM10 4h1v1h-1zM14 4h1v1h-1zM6 5h5v1h-5zM14 5h5v1h-5zM7 6h3v1h-3zM15 6h3v1h-3z","#b8862a":"M7 3h3v2h-3zM15 3h3v2h-3z","#ffe08a":"M11 4h3v5h-3z","#ef5a4c":"M10 6h1v1h-1zM14 6h1v1h-1zM9 7h2v1h-2zM14 7h3v1h-3zM5 8h1v1h-1zM14 8h1v1h-1zM3 9h5v1h-5zM18 9h4v1h-4zM2 10h8v1h-8zM16 10h7v1h-7zM4 11h4v1h-4zM18 11h3v1h-3zM11 12h4v1h-4zM9 13h7v1h-7zM11 14h3v1h-3z","#fbf8f1":"M8 7h1v1h-1zM17 7h1v1h-1zM6 8h5v1h-5zM15 8h5v1h-5zM8 9h10v1h-10zM10 10h6v1h-6zM8 11h10v1h-10zM6 12h5v1h-5zM15 12h4v1h-4zM6 13h3v11h-3zM8 24h1v1h-1z","#d2312e":"M1 10h1v1h-1zM1 11h3v1h-3zM1 12h5v10h-5zM9 14h2v1h-2zM9 15h3v10h-3zM3 22h3v1h-3zM5 23h1v1h-1zM10 25h2v1h-2z","#a02027":"M23 10h1v1h-1zM21 11h3v1h-3zM20 12h4v10h-4zM16 13h1v1h-1zM14 14h3v1h-3zM12 15h5v10h-5zM20 22h2v1h-2zM12 25h3v1h-3zM12 26h1v1h-1z","#d5dae8":"M19 12h1v1h-1zM17 13h3v11h-3zM17 24h1v1h-1z"}],"ball":[14,14,{"#5d6a8c":"M5 0h4v1h-4zM3 1h2v1h-2zM9 1h2v1h-2zM2 2h1v1h-1zM11 2h1v1h-1zM1 3h1v2h-1zM12 3h1v2h-1zM0 5h1v4h-1zM13 5h1v4h-1zM1 9h1v2h-1zM12 9h1v2h-1zM2 11h1v1h-1zM11 11h1v1h-1zM3 12h2v1h-2zM9 12h2v1h-2zM5 13h4v1h-4z","#fbf8f1":"M5 1h4v1h-4zM3 2h8v1h-8zM2 3h10v2h-10zM1 5h12v4h-12zM2 9h2v1h-2z","#d5dae8":"M4 9h4v1h-4zM9 9h3v1h-3zM2 10h10v1h-10zM3 11h8v1h-8zM5 12h4v1h-4z","#a5aec6":"M8 9h1v1h-1z"}],"bucket":[28,30,{"#1b1209":"M12 0h3v1h-3zM10 1h2v1h-2zM15 1h5v1h-5zM9 2h1v1h-1zM20 2h1v1h-1zM6 3h4v1h-4zM21 3h1v1h-1zM5 4h1v1h-1zM22 4h1v1h-1zM4 5h1v1h-1zM23 5h1v1h-1zM3 6h1v1h-1zM23 6h2v1h-2zM2 7h1v4h-1zM25 7h1v2h-1zM26 9h1v3h-1zM1 11h2v1h-2zM0 12h1v3h-1zM27 12h1v3h-1zM1 15h1v1h-1zM26 15h1v1h-1zM2 16h1v5h-1zM25 16h1v5h-1zM3 21h1v5h-1zM24 21h1v5h-1zM4 26h1v3h-1zM23 26h1v3h-1zM5 29h18v1h-18z","#fbf8f1":"M12 1h3v1h-3zM10 2h10v1h-10zM10 3h11v1h-11zM6 4h16v1h-16zM5 5h18v1h-18zM4 6h19v1h-19zM3 7h22v1h-22zM3 8h10v1h-10zM15 8h10v1h-10zM3 9h23v1h-23zM3 10h16v1h-16zM21 10h5v1h-5zM3 11h2v1h-2zM7 11h9v1h-9zM18 11h8v1h-8z","#d5dae8":"M13 8h2v1h-2zM19 10h2v1h-2zM5 11h2v1h-2zM16 11h2v1h-2z","#c4cbd9":"M1 12h26v3h-26z","#9aa3b5":"M2 15h16v1h-16zM3 16h15v3h-15zM3 19h1v2h-1zM4 22h13v4h-13zM5 26h12v3h-12z","#5d6577":"M18 15h8v1h-8zM18 16h7v3h-7zM24 19h1v2h-1zM17 22h7v4h-7zM17 26h6v3h-6z","#d2312e":"M4 19h20v3h-20z"}],"bulb":[10,16,{"#141a2a":"M3 0h4v1h-4zM2 1h1v5h-1zM7 1h1v5h-1zM1 6h1v1h-1zM8 6h1v1h-1zM0 7h1v4h-1zM9 7h1v4h-1zM1 11h1v2h-1zM8 11h1v2h-1zM2 13h1v1h-1zM7 13h1v1h-1zM3 14h1v1h-1zM6 14h1v1h-1zM4 15h2v1h-2z","#5d6577":"M3 1h4v1h-4zM3 3h4v2h-4z","#9aa3b5":"M3 2h4v1h-4z","P":"M3 5h4v1h-4zM2 6h1v1h-1zM4 6h4v1h-4zM1 7h1v3h-1zM4 7h5v1h-5zM4 8h2v3h-2zM8 8h1v3h-1zM1 10h2v1h-2zM2 11h4v2h-4zM7 12h1v1h-1zM3 13h2v1h-2zM6 13h1v1h-1zM4 14h1v1h-1z","Q":"M3 6h1v1h-1zM2 7h2v3h-2zM3 10h1v1h-1z","D":"M6 8h2v4h-2zM6 12h1v1h-1zM5 13h1v2h-1z"}],"coal":[15,14,{"#0c0e14":"M8 0h1v1h-1zM6 1h2v1h-2zM9 1h1v1h-1zM3 2h3v1h-3zM10 2h2v1h-2zM2 3h1v2h-1zM12 3h1v1h-1zM13 4h1v3h-1zM1 5h1v2h-1zM0 7h1v2h-1zM14 7h1v3h-1zM1 9h1v2h-1zM13 10h1v1h-1zM2 11h1v2h-1zM11 11h2v1h-2zM10 12h1v1h-1zM3 13h7v1h-7z","#4a5164":"M8 1h1v1h-1zM6 2h3v1h-3zM3 3h3v1h-3zM8 3h1v1h-1zM4 4h6v2h-6zM5 6h3v1h-3zM5 7h1v1h-1z","#2b2f3c":"M9 2h1v1h-1zM9 3h3v1h-3zM3 4h1v1h-1zM10 4h3v2h-3zM2 5h2v1h-2zM2 6h3v1h-3zM8 6h5v1h-5zM1 7h4v1h-4zM6 7h8v1h-8zM1 8h9v1h-9zM11 8h3v1h-3zM2 9h12v1h-12zM2 10h11v1h-11zM3 11h8v1h-8zM3 12h7v1h-7z","#8d96ad":"M6 3h2v1h-2zM10 8h1v1h-1z"}],"snowman":[33,48,{"#1b1209":"M10 0h1v4h-1zM22 0h1v4h-1zM9 4h2v1h-2zM22 4h2v1h-2zM8 5h3v1h-3zM22 5h3v1h-3zM8 6h17v1h-17zM9 7h2v1h-2zM21 7h3v1h-3zM9 8h1v6h-1zM22 8h1v1h-1zM23 9h1v5h-1zM14 10h1v1h-1zM19 10h1v1h-1zM9 14h2v1h-2zM22 14h2v1h-2zM1 15h1v1h-1zM8 15h1v5h-1zM24 15h1v5h-1zM0 16h1v1h-1zM2 16h1v1h-1zM31 16h1v1h-1zM1 17h1v1h-1zM3 17h1v1h-1zM29 17h2v1h-2zM32 17h1v1h-1zM2 18h1v1h-1zM4 18h2v1h-2zM28 18h1v1h-1zM31 18h1v1h-1zM3 19h1v1h-1zM6 19h1v1h-1zM27 19h1v1h-1zM29 19h2v1h-2zM4 20h2v1h-2zM7 20h1v1h-1zM24 20h3v1h-3zM28 20h1v1h-1zM6 21h1v1h-1zM27 21h1v1h-1zM7 22h1v4h-1zM25 22h2v1h-2zM16 23h1v1h-1zM25 23h1v3h-1zM8 26h1v2h-1zM24 26h1v2h-1zM16 27h1v1h-1zM9 28h1v1h-1zM23 28h1v2h-1zM8 29h1v1h-1zM7 30h1v1h-1zM24 30h1v1h-1zM6 31h1v2h-1zM25 31h1v1h-1zM26 32h1v2h-1zM5 33h1v8h-1zM16 34h1v1h-1zM27 34h1v7h-1zM6 41h1v2h-1zM26 41h1v2h-1zM7 43h1v1h-1zM25 43h1v1h-1zM8 44h1v1h-1zM24 44h1v1h-1zM9 45h1v1h-1zM23 45h1v1h-1zM10 46h1v1h-1zM22 46h1v1h-1zM11 47h2v1h-2zM20 47h2v1h-2z","#2b2f3c":"M11 0h11v6h-11z","#fbf8f1":"M11 7h8v1h-8zM10 8h10v2h-10zM10 10h4v1h-4zM15 10h4v1h-4zM10 11h10v1h-10zM11 12h6v1h-6zM12 13h5v1h-5zM13 14h4v1h-4zM9 19h10v1h-10zM8 20h11v2h-11zM9 22h10v1h-10zM8 23h8v1h-8zM17 23h2v1h-2zM9 24h10v2h-10zM10 26h10v1h-10zM11 27h5v1h-5zM17 27h2v1h-2zM13 28h4v1h-4zM9 29h2v1h-2zM8 30h4v1h-4zM21 30h1v1h-1zM7 31h7v1h-7zM19 31h4v1h-4zM7 32h16v1h-16zM6 33h18v1h-18zM6 34h10v1h-10zM17 34h7v1h-7zM6 35h18v4h-18zM7 39h16v2h-16zM8 41h14v1h-14zM9 42h12v1h-12zM10 43h10v1h-10zM12 44h6v1h-6z","#d5dae8":"M19 7h2v1h-2zM20 8h2v1h-2zM20 9h3v3h-3zM10 12h1v1h-1zM22 12h1v2h-1zM10 13h2v1h-2zM11 14h2v1h-2zM17 14h5v1h-5zM23 19h1v2h-1zM23 21h2v1h-2zM23 22h1v1h-1zM23 23h2v3h-2zM8 24h1v2h-1zM9 26h1v1h-1zM20 26h4v1h-4zM9 27h2v1h-2zM19 27h5v1h-5zM10 28h3v1h-3zM17 28h6v1h-6zM11 29h12v1h-12zM12 30h9v1h-9zM22 30h2v1h-2zM14 31h5v1h-5zM23 31h2v1h-2zM23 32h3v1h-3zM24 33h2v1h-2zM24 34h3v5h-3zM6 39h1v2h-1zM23 39h4v2h-4zM7 41h1v1h-1zM22 41h4v1h-4zM7 42h2v1h-2zM21 42h5v1h-5zM8 43h2v1h-2zM20 43h5v1h-5zM9 44h3v1h-3zM18 44h6v1h-6zM10 45h13v1h-13zM11 46h11v1h-11zM13 47h7v1h-7z","#ff9f1c":"M17 12h5v2h-5z","#d2312e":"M9 15h15v3h-15zM9 18h10v1h-10zM23 18h1v1h-1z","#7a4f28":"M1 16h1v1h-1zM2 17h1v1h-1zM31 17h1v1h-1zM3 18h1v1h-1zM29 18h2v1h-2zM4 19h2v1h-2zM28 19h1v1h-1zM6 20h1v1h-1zM27 20h1v1h-1zM7 21h1v1h-1zM25 21h2v1h-2zM8 22h1v1h-1zM24 22h1v1h-1z","#a02027":"M19 18h4v8h-4z"}],"house":[56,63,{"#1b1209":"M33 0h16v1h-16zM32 1h1v4h-1zM49 1h1v4h-1zM33 5h1v3h-1zM48 5h1v3h-1zM26 6h4v1h-4zM25 7h1v1h-1zM30 7h1v1h-1zM24 8h1v1h-1zM31 8h1v1h-1zM34 8h2v1h-2zM46 8h2v1h-2zM23 9h1v1h-1zM32 9h1v1h-1zM35 9h1v2h-1zM46 9h1v13h-1zM22 10h1v1h-1zM33 10h1v1h-1zM20 11h2v1h-2zM34 11h2v1h-2zM19 12h1v1h-1zM18 13h1v1h-1zM17 14h1v1h-1zM16 15h1v1h-1zM15 16h1v1h-1zM13 17h2v1h-2zM12 18h1v1h-1zM11 19h1v1h-1zM10 20h1v1h-1zM9 21h1v1h-1zM7 22h2v1h-2zM47 22h2v1h-2zM6 23h1v1h-1zM49 23h1v1h-1zM5 24h1v1h-1zM50 24h1v1h-1zM4 25h1v1h-1zM51 25h1v1h-1zM3 26h1v1h-1zM52 26h1v1h-1zM2 27h1v1h-1zM53 27h1v1h-1zM1 28h1v1h-1zM54 28h1v1h-1zM0 29h1v6h-1zM55 29h1v6h-1zM2 34h1v1h-1zM4 34h3v1h-3zM49 34h3v1h-3zM53 34h1v1h-1zM1 35h1v1h-1zM3 35h1v1h-1zM6 35h1v27h-1zM49 35h1v27h-1zM52 35h1v1h-1zM54 35h1v1h-1zM12 39h10v1h-10zM30 39h10v1h-10zM12 40h1v9h-1zM21 40h1v9h-1zM30 40h1v9h-1zM39 40h1v9h-1zM12 49h10v1h-10zM30 49h10v1h-10zM7 62h42v1h-42z","#fbf8f1":"M33 1h16v3h-16zM26 7h4v1h-4zM25 8h6v1h-6zM24 9h8v1h-8zM23 10h10v1h-10zM22 11h12v1h-12zM20 12h6v1h-6zM30 12h6v1h-6zM19 13h6v1h-6zM31 13h5v1h-5zM18 14h6v1h-6zM32 14h4v1h-4zM17 15h6v1h-6zM33 15h3v1h-3zM16 16h6v1h-6zM34 16h2v1h-2zM15 17h5v1h-5zM13 18h6v1h-6zM12 19h6v1h-6zM11 20h6v1h-6zM10 21h6v1h-6zM9 22h6v1h-6zM46 22h1v1h-1zM7 23h6v1h-6zM46 23h3v1h-3zM6 24h6v1h-6zM46 24h4v1h-4zM5 25h6v1h-6zM46 25h5v1h-5zM4 26h6v1h-6zM46 26h6v1h-6zM3 27h6v1h-6zM47 27h6v1h-6zM2 28h5v1h-5zM49 28h5v1h-5zM1 29h5v1h-5zM50 29h5v1h-5zM1 30h4v1h-4zM51 30h4v1h-4zM1 31h3v1h-3zM52 31h3v1h-3zM1 32h2v1h-2zM53 32h2v1h-2zM1 33h1v1h-1zM54 33h1v1h-1zM3 34h1v1h-1zM52 34h1v1h-1zM11 50h12v2h-12zM30 50h11v2h-11z","#d5dae8":"M33 4h2v1h-2zM38 4h1v1h-1zM43 4h1v1h-1zM47 4h2v1h-2zM26 12h4v1h-4zM25 13h1v1h-1zM30 13h1v1h-1zM24 14h1v1h-1zM31 14h1v1h-1zM23 15h1v1h-1zM32 15h1v1h-1zM22 16h1v1h-1zM33 16h1v1h-1zM20 17h2v1h-2zM34 17h2v1h-2zM19 18h1v1h-1zM18 19h1v1h-1zM17 20h1v1h-1zM16 21h1v1h-1zM15 22h1v1h-1zM13 23h2v1h-2zM12 24h1v1h-1zM11 25h1v1h-1zM10 26h1v1h-1zM9 27h1v1h-1zM46 27h1v1h-1zM7 28h2v1h-2zM47 28h2v1h-2zM6 29h1v1h-1zM49 29h1v1h-1zM5 30h1v1h-1zM50 30h1v1h-1zM4 31h1v1h-1zM51 31h1v1h-1zM3 32h1v1h-1zM52 32h1v1h-1zM2 33h1v1h-1zM53 33h1v1h-1zM1 34h1v1h-1zM54 34h1v1h-1z","#8a4b3a":"M35 4h3v1h-3zM39 4h4v1h-4zM44 4h3v1h-3zM34 5h14v3h-14zM7 34h30v3h-30zM9 37h6v1h-6zM17 37h6v1h-6zM25 37h6v1h-6zM33 37h4v1h-4zM7 38h30v1h-30zM7 39h5v2h-5zM22 39h8v2h-8zM7 41h4v1h-4zM22 41h5v1h-5zM29 41h1v1h-1zM7 42h5v3h-5zM22 42h8v3h-8zM9 45h3v1h-3zM22 45h1v1h-1zM25 45h5v1h-5zM7 46h5v3h-5zM22 46h8v3h-8zM7 49h4v3h-4zM22 49h1v1h-1zM7 52h16v1h-16zM30 52h7v1h-7zM9 53h6v1h-6zM17 53h6v1h-6zM30 53h1v1h-1zM33 53h4v1h-4zM7 54h16v3h-16zM30 54h7v3h-7zM7 57h4v1h-4zM13 57h6v1h-6zM21 57h2v1h-2zM30 57h5v1h-5zM7 58h16v4h-16zM30 58h7v4h-7z","#a35c47":"M36 8h6v18h-6zM7 37h2v1h-2zM15 37h2v1h-2zM23 37h2v1h-2zM31 37h2v1h-2zM11 41h1v1h-1zM27 41h2v1h-2zM7 45h2v1h-2zM23 45h2v1h-2zM11 49h1v1h-1zM7 53h2v1h-2zM15 53h2v1h-2zM31 53h2v1h-2zM11 57h2v1h-2zM19 57h2v1h-2zM35 57h2v1h-2z","#7d4439":"M42 8h4v18h-4zM39 37h2v1h-2zM47 37h2v1h-2zM43 41h2v1h-2zM40 45h1v1h-1zM47 45h2v1h-2zM43 49h2v1h-2zM39 53h2v1h-2zM47 53h2v1h-2zM43 57h2v1h-2z","#4d2f3a":"M26 13h4v1h-4zM25 14h6v1h-6zM24 15h8v1h-8zM23 16h10v1h-10zM22 17h12v1h-12zM20 18h16v1h-16zM19 19h17v1h-17zM18 20h18v1h-18zM17 21h19v1h-19zM16 22h20v1h-20zM15 23h21v1h-21zM13 24h23v1h-23zM12 25h24v1h-24zM11 26h35v1h-35zM10 27h36v1h-36zM9 28h38v1h-38zM7 29h42v1h-42zM6 30h44v1h-44zM5 31h46v1h-46zM4 32h48v1h-48zM3 33h50v1h-50z","#6b3830":"M37 34h12v3h-12zM37 37h2v1h-2zM41 37h6v1h-6zM37 38h12v1h-12zM40 39h9v2h-9zM16 40h1v4h-1zM34 40h1v4h-1zM40 41h3v1h-3zM45 41h4v1h-4zM40 42h9v3h-9zM13 44h8v1h-8zM31 44h8v1h-8zM16 45h1v4h-1zM34 45h1v4h-1zM41 45h6v1h-6zM40 46h9v3h-9zM40 49h3v1h-3zM45 49h4v1h-4zM41 50h8v2h-8zM37 52h12v1h-12zM37 53h2v1h-2zM41 53h6v1h-6zM37 54h12v3h-12zM37 57h6v1h-6zM45 57h4v1h-4zM37 58h12v4h-12z","#ffe08a":"M13 40h3v4h-3zM31 40h3v4h-3z","#f5c451":"M17 40h4v4h-4zM35 40h4v4h-4zM13 45h3v4h-3zM17 45h4v4h-4zM31 45h3v4h-3zM35 45h4v4h-4zM28 55h1v1h-1z","#2f6b4f":"M23 49h7v6h-7zM23 55h5v1h-5zM29 55h1v1h-1zM23 56h7v6h-7z"}],"post":[18,20,{"#fbf8f1":"M0 0h18v3h-18zM2 3h2v1h-2zM9 3h1v1h-1zM14 3h1v1h-1z","#1b1209":"M0 3h1v8h-1zM17 3h1v8h-1zM1 11h7v1h-7zM11 11h6v1h-6zM7 12h1v8h-1zM11 12h1v8h-1z","#c8955a":"M1 3h1v1h-1zM4 3h5v1h-5zM10 3h4v1h-4zM15 3h2v1h-2zM1 4h16v5h-16z","#9c6b3a":"M1 9h16v2h-16z","#7a4f28":"M8 11h3v9h-3z"}],"tree":[40,56,{"#1b1209":"M18 0h1v2h-1zM21 0h1v2h-1zM16 2h2v1h-2zM22 2h2v1h-2zM15 3h1v1h-1zM24 3h1v1h-1zM16 4h2v1h-2zM22 4h2v1h-2zM17 5h1v1h-1zM19 5h2v1h-2zM22 5h1v1h-1zM18 6h1v2h-1zM21 6h1v2h-1zM17 8h1v2h-1zM22 8h1v2h-1zM16 10h1v2h-1zM23 10h1v2h-1zM15 12h1v2h-1zM24 12h1v2h-1zM14 14h1v1h-1zM25 14h1v1h-1zM13 15h1v2h-1zM26 15h1v2h-1zM12 17h1v2h-1zM27 17h1v2h-1zM11 19h1v2h-1zM28 19h1v2h-1zM10 21h1v1h-1zM29 21h1v1h-1zM9 22h1v1h-1zM30 22h1v1h-1zM10 23h4v1h-4zM26 23h4v1h-4zM12 24h1v2h-1zM27 24h1v2h-1zM11 26h1v1h-1zM28 26h1v1h-1zM10 27h1v2h-1zM29 27h1v2h-1zM9 29h1v1h-1zM30 29h1v1h-1zM8 30h1v2h-1zM31 30h1v2h-1zM7 32h1v1h-1zM32 32h1v1h-1zM6 33h1v2h-1zM33 33h1v2h-1zM5 35h1v1h-1zM34 35h1v1h-1zM4 36h1v1h-1zM35 36h1v1h-1zM5 37h6v1h-6zM29 37h6v1h-6zM9 38h1v2h-1zM30 38h1v2h-1zM8 40h1v1h-1zM31 40h1v1h-1zM7 41h1v1h-1zM32 41h1v1h-1zM6 42h1v1h-1zM33 42h1v1h-1zM5 43h1v2h-1zM34 43h1v2h-1zM4 45h1v1h-1zM35 45h1v1h-1zM3 46h1v1h-1zM36 46h1v1h-1zM2 47h1v1h-1zM37 47h1v1h-1zM1 48h1v1h-1zM38 48h1v1h-1zM0 49h1v1h-1zM39 49h1v1h-1zM1 50h16v1h-16zM23 50h16v1h-16zM16 51h1v5h-1zM23 51h1v5h-1z","#f5c451":"M19 0h2v2h-2zM18 2h4v1h-4zM16 3h8v1h-8zM18 4h4v1h-4zM18 5h1v1h-1zM21 5h1v1h-1zM23 19h2v2h-2zM10 34h2v2h-2zM8 44h2v2h-2z","#3f8f63":"M19 6h2v2h-2zM18 8h2v2h-2zM17 10h2v2h-2zM16 12h2v2h-2zM15 14h2v1h-2zM14 15h3v2h-3zM19 15h2v2h-2zM13 17h3v2h-3zM18 17h2v1h-2zM17 18h2v2h-2zM12 19h3v1h-3zM12 20h1v1h-1zM16 20h2v1h-2zM11 21h1v1h-1zM13 21h4v1h-4zM10 22h1v1h-1zM12 22h1v1h-1zM15 22h2v1h-2zM14 23h3v1h-3zM15 24h1v2h-1zM12 26h3v1h-3zM11 27h4v2h-4zM19 27h1v2h-1zM10 29h4v1h-4zM18 29h2v1h-2zM9 30h4v2h-4zM17 30h2v1h-2zM16 31h2v1h-2zM8 32h5v1h-5zM15 32h2v2h-2zM7 33h5v1h-5zM7 34h1v1h-1zM14 34h3v1h-3zM6 35h1v1h-1zM8 35h2v1h-2zM13 35h3v1h-3zM5 36h1v1h-1zM7 36h1v1h-1zM9 36h1v1h-1zM12 36h3v1h-3zM11 37h4v1h-4zM10 38h4v2h-4zM9 40h4v1h-4zM8 41h5v1h-5zM7 42h5v1h-5zM6 43h5v1h-5zM6 44h2v1h-2zM10 44h1v2h-1zM5 45h3v1h-3zM4 46h1v1h-1zM7 46h3v1h-3zM3 47h1v1h-1zM5 47h4v1h-4zM2 48h7v1h-7zM1 49h1v1h-1zM3 49h1v1h-1zM5 49h1v1h-1zM7 49h1v1h-1z","#1f4a3a":"M20 8h2v2h-2zM21 10h2v2h-2zM21 12h3v2h-3zM21 14h4v1h-4zM22 15h4v2h-4zM20 17h7v1h-7zM21 18h6v1h-6zM21 19h2v2h-2zM25 19h3v2h-3zM21 21h5v1h-5zM27 21h2v1h-2zM11 22h1v1h-1zM13 22h1v1h-1zM21 22h9v1h-9zM22 23h4v1h-4zM22 24h5v2h-5zM22 26h6v1h-6zM23 27h6v2h-6zM20 29h2v1h-2zM23 29h7v1h-7zM21 30h10v1h-10zM21 31h6v2h-6zM29 31h2v1h-2zM29 32h3v1h-3zM21 33h12v1h-12zM22 34h8v1h-8zM31 34h2v1h-2zM22 35h9v1h-9zM32 35h2v1h-2zM6 36h1v1h-1zM8 36h1v1h-1zM10 36h1v1h-1zM22 36h13v1h-13zM23 37h6v1h-6zM23 38h7v2h-7zM23 40h2v1h-2zM27 40h4v1h-4zM24 41h1v1h-1zM27 41h5v1h-5zM24 42h9v1h-9zM24 43h10v1h-10zM24 44h8v1h-8zM25 45h7v1h-7zM34 45h1v1h-1zM25 46h8v1h-8zM34 46h2v1h-2zM25 47h9v1h-9zM35 47h2v1h-2zM26 48h12v1h-12zM2 49h1v1h-1zM4 49h1v1h-1zM6 49h1v1h-1zM8 49h1v1h-1zM10 49h1v1h-1zM12 49h1v1h-1zM14 49h1v1h-1zM16 49h1v1h-1zM18 49h1v1h-1zM20 49h1v1h-1zM22 49h1v1h-1zM24 49h1v1h-1zM26 49h13v1h-13z","#2f6b4f":"M19 10h2v2h-2zM18 12h3v2h-3zM19 14h2v1h-2zM21 15h1v2h-1zM17 16h2v1h-2zM16 17h2v1h-2zM16 18h1v1h-1zM19 18h2v2h-2zM15 19h2v1h-2zM15 20h1v1h-1zM18 20h3v1h-3zM17 21h4v2h-4zM14 22h1v1h-1zM17 23h5v1h-5zM16 24h6v2h-6zM15 26h7v1h-7zM15 27h4v2h-4zM22 27h1v3h-1zM14 29h4v1h-4zM13 30h4v1h-4zM19 30h2v1h-2zM13 31h3v1h-3zM18 31h3v1h-3zM13 32h2v1h-2zM17 32h4v2h-4zM12 33h3v1h-3zM12 34h2v1h-2zM17 34h5v1h-5zM12 35h1v1h-1zM16 35h6v1h-6zM11 36h1v1h-1zM15 36h7v1h-7zM15 37h2v1h-2zM19 37h4v2h-4zM14 38h3v1h-3zM14 39h9v1h-9zM13 40h10v1h-10zM13 41h11v1h-11zM12 42h12v1h-12zM11 43h13v2h-13zM11 45h14v1h-14zM10 46h5v1h-5zM17 46h5v2h-5zM24 46h1v2h-1zM9 47h6v1h-6zM9 48h17v1h-17zM9 49h1v1h-1zM11 49h1v1h-1zM13 49h1v1h-1zM15 49h1v1h-1zM17 49h1v1h-1zM19 49h1v1h-1zM21 49h1v1h-1zM23 49h1v1h-1zM25 49h1v1h-1z","#ef5a4c":"M17 14h2v2h-2zM27 31h2v2h-2zM32 44h2v2h-2z","#fbf8f1":"M13 20h2v1h-2zM12 21h1v1h-1zM26 21h1v1h-1zM8 34h2v1h-2zM30 34h1v1h-1zM7 35h1v1h-1zM31 35h1v1h-1zM5 46h2v1h-2zM33 46h1v1h-1zM4 47h1v1h-1zM34 47h1v1h-1z","#3ad1c5":"M13 24h2v2h-2zM17 37h2v2h-2zM15 46h2v2h-2z","#9b8cff":"M20 27h2v2h-2zM25 40h2v2h-2zM22 46h2v2h-2z","#7a4f28":"M17 50h6v6h-6z"}]};
const svg=(n,cls='')=>{const [w,h,p]=SP[n];return '<svg class="xs '+cls+'" viewBox="0 0 '+w+' '+h+'" aria-hidden="true">'+Object.entries(p).map(([c,d])=>'<path '+(c[0]==='#'?'fill="'+c+'"':'class="'+c+'"')+' d="'+d+'"/>').join('')+'</svg>'};
function stamp(c,n,x,y,s,pal){ // same art on a canvas
 c.save();c.translate(x,y);c.scale(s,s);for(const [k,d] of Object.entries(SP[n][2])){c.fillStyle=k[0]==='#'?k:pal[k];c.fill(new Path2D(d))}c.restore()}
document.querySelectorAll('.logo-mark,.foot img').forEach(i=>i.src='xmas/mark.svg');
document.querySelectorAll('link[rel=icon][type="image/svg+xml"]').forEach(l=>l.href='xmas/mark.svg');

/* ---------- 2. sound (same switch as the ride sounds) ---------- */
function snd(fn){if(!soundOn())return;const c=actx();if(!c)return;const go=()=>fn(c,out(c,.4),c.currentTime+.02);
 c.state==='running'?go():c.resume().then(go).catch(()=>{})}
function chime(c,m,t,f,v=.4){[[1,1,1.5],[2,.35,.8],[4.02,.12,.35]].forEach(([k,a,d])=>{const o=c.createOscillator(),g=c.createGain();o.frequency.value=f*k;
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*a,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(m);o.start(t);o.stop(t+d+.05)})}
const jingle=n=>snd((c,m,t)=>{for(let i=0;i<n;i++){const at=t+i*.13;noise(c,m,at,.09,{type:'highpass',f0:7000,f1:9000,q:.5,v:.16,attack:.004});tone(c,m,at,4300+R()*300,4100,.1,{type:'sine',v:.03,lp:9000})}});
const splatSnd=()=>snd((c,m,t)=>{noise(c,m,t,.16,{type:'lowpass',f0:1500,f1:240,q:.6,v:.7,attack:.004});noise(c,m,t+.03,.25,{f0:3500,f1:1800,q:.7,v:.12,attack:.01})});
const whoosh=()=>snd((c,m,t)=>noise(c,m,t,.32,{f0:500,f1:1500,q:1.4,v:.16,attack:.12}));

/* ---------- 3. the lights ---------- */
const BULBS=['#ff6b4a','#f5c451','#3ad1c5','#9b8cff','#7cc4ff'];
const STEP=[0,2,4,5,7,9,11],NOTE='CDEFGAB';
const TUNE=[2,2,2,2,2,2,2,4,0,1,2]; // Jingle Bells (1857), as steps of the scale
const L={el:null,n:0,pos:-1,t:null,told:false};
function lights(){
 const w=root.clientWidth;if(L.el&&L.w===w)return;L.w=w;if(L.el)L.el.remove();
 const n=L.n=Math.max(8,Math.min(21,Math.round(w/66)));L.base=n>14?1:0;L.pos=-1; // wide screens get an octave below too
 const e=L.el=el('div','xm-lights');e.setAttribute('role','group');e.setAttribute('aria-label','Christmas lights. Each one plays a note.');
 const sw=w/Math.max(2,Math.round(w/300)),sag=x=>{const t=(x%sw)/sw;return 5+15*(1-(2*t-1)**2)};
 let d='M0 5';for(let x=6;x<=w;x+=6)d+='L'+x+' '+sag(x).toFixed(1);
 e.innerHTML='<svg class="wire"><path d="'+d+'"/></svg>'+Array.from({length:n},(_,i)=>{const x=(i+.5)*w/n;
  return '<button type="button" class="xm-b" data-i="'+i+'" tabindex="'+(i?-1:0)+'" aria-label="Light '+(i+1)+', plays '+NOTE[i%7]+'" style="--pc:'+BULBS[i%5]+';--i:'+i+';left:'+x.toFixed(1)+'px;top:'+(sag(x)-3).toFixed(1)+'px">'+svg('bulb')+'</button>'}).join('');
 document.body.appendChild(e);
 e.onclick=ev=>{const b=ev.target.closest('.xm-b');if(b)tap(+b.dataset.i)};
 e.onkeydown=ev=>{const b=ev.target.closest('.xm-b'),k={ArrowRight:1,ArrowLeft:-1}[ev.key];if(!b||!k)return;ev.preventDefault();const o=e.querySelectorAll('.xm-b'),t=o[(+b.dataset.i+k+n)%n];b.tabIndex=-1;t.tabIndex=0;t.focus()};
}
const bulb=i=>L.el.querySelector('[data-i="'+i+'"]');
const freq=i=>261.63*2**((12*(Math.floor(i/7)+1-L.base)+STEP[i%7])/12);
function ring(i,quiet){const b=bulb(i);if(!b)return;if(!quiet)snd((c,m,t)=>chime(c,m,t,freq(i)));b.classList.add('lit');clearTimeout(b._t);b._t=setTimeout(()=>b.classList.remove('lit'),320);
 if(!RM)b.animate([{transform:'rotate(0)'},{transform:'rotate(13deg)'},{transform:'rotate(-9deg)'},{transform:'rotate(4deg)'},{transform:'rotate(0)'}],{duration:620,easing:'ease-out'})}
const tuneAt=p=>TUNE[p]+7*L.base; // always played in the middle octave
function guide(p){L.pos=p;L.el.querySelectorAll('.next').forEach(b=>b.classList.remove('next'));L.el.classList.toggle('tune',p>=0);clearTimeout(L.t);if(p<0)return;
 const b=bulb(tuneAt(p));void b.offsetWidth;b.classList.add('next');L.t=setTimeout(()=>guide(-1),12000)}
function tap(i){ring(i);
 if(L.pos<0){guide(i===tuneAt(0)?1:0);if(!L.told){L.told=true;toast('Follow the glowing light. It knows a song.')}return}
 if(i!==tuneAt(L.pos)){guide(L.pos);return}
 if(L.pos+1<TUNE.length){guide(L.pos+1);return}
 guide(-1);chase(1);if(RM)toast('That was Jingle Bells. Well played.');else setTimeout(()=>playRide({tier:'blue',profit:0,days:1,to:dayET(),title:'Jingle Bells',sub:'Played by hand'}),900)}
function chase(rounds,ms=70){let k=0;const n=L.n,t=setInterval(()=>{ring(k%n,k%2===1);if(++k>=n*rounds)clearInterval(t)},ms)}

/* ---------- 4. snow ---------- */
const PX=3,REF=10; // screen px per snow pixel; the row of a pile that sits on the card's top edge
const back=el('canvas','xm-snow back'),front=el('canvas','xm-snow front'),abs=el('div');abs.id='xm-abs';
[back,front,abs].forEach(e=>{e.setAttribute('aria-hidden','true');document.body.appendChild(e)});
const bc=back.getContext('2d'),fc=front.getContext('2d');
let VW=1,VH=1,flakes=[],bits=[],piles=[],FX=null,rockets=[];const HEAP=new Map();
const calm={back:1,front:1,wind:.12,g:1,c:null,art:null};
const now=()=>FX&&performance.now()<FX.until?FX:(FX&&(FX=null,fill(),paintAll()),calm);
const weather=(o,sec)=>{FX={...calm,...o,until:performance.now()+sec*1000};fill();paintAll()};
function fit(){VW=Math.ceil(innerWidth/PX);VH=Math.ceil(innerHeight/PX);for(const c of [back,front]){c.width=VW;c.height=VH}fill()}
const flake=(f,top)=>({f,x:R()*VW,y:top?(now().g>0?-R()*12:VH+R()*12):R()*VH,v:(f?.55:.28)+R()*.45,p:R()*6.3,s:f?(R()<.5?2:1):(R()<.25?2:1)});
function fill(){if(RM)return;const m=FX||calm,a=VW*VH/1000,nb=Math.min(230,Math.round(a*1.05*m.back)),nf=Math.min(170,Math.round(Math.max(9,a*.16)*m.front));
 const b=flakes.filter(q=>!q.f).slice(0,nb),f=flakes.filter(q=>q.f).slice(0,nf);while(b.length<nb)b.push(flake(0,flakes.length>0));while(f.length<nf)f.push(flake(1,flakes.length>0));flakes=b.concat(f)}
const GLY={box:[['#1b1209',0,0,8,7],['#c8955a',1,1,6,5],['#9c6b3a',5,1,2,5],['#d9c39a',3,1,2,2]],cash:[['#6fd07f',1,0,3,1],['#6fd07f',0,1,2,1],['#6fd07f',1,2,3,1],['#6fd07f',3,3,2,1],['#6fd07f',1,4,3,1],['#bff0c6',2,-1,1,7]]};
const glyph=(c,g,x,y)=>g.forEach(([k,a,b,w,h])=>{c.fillStyle=k;c.fillRect(x+a,y+b,w,h)});

function docPos(e){let x=0,y=0;for(let q=e;q;q=q.offsetParent){x+=q.offsetLeft;y+=q.offsetTop}return [x,y]}
/* where snow settles: the tops of cards, and the tops of the letters in the logo */
function targets(){const v=root.dataset.xmView,o=[];const add=(k,e)=>{if(e&&e.offsetWidth>80&&!e.closest('[hidden]'))o.push([k,e])};
 if(v==='sb'){add('scene',$('#xm-scene'));add('check',$('#checkin'));document.querySelectorAll('#board>.pl').forEach((e,i)=>add('pl'+i,e));document.querySelectorAll('#v-sb>.card').forEach((e,i)=>{if(!e.matches('.race,.checkin'))add('c'+i,e)})}
 else if(v==='bd')document.querySelectorAll('#v-bd .card,#v-bd .bdg').forEach((e,i)=>add('b'+i,e));
 else if(v==='pf')document.querySelectorAll('#v-pf .card').forEach((e,i)=>add('p'+i,e));
 return o}
const wave=(x,s)=>Math.sin(x*.045+s)*1.1+Math.sin(x*.13+s*2.3)*.8+Math.sin(x*.31+s*5)*.5;
function pile(key,x,y,cols,base,peak,over){
 let H=HEAP.get(key);if(!H||H.cols!==cols){const s=[...key].reduce((t,c)=>t*31+c.charCodeAt(0)|0,7)%50,full=new Uint8Array(cols),lip=new Uint8Array(cols);
  for(let i=0;i<cols;i++){if(base[i]>50)continue;const edge=over?Math.min(1,Math.min(i+1,cols-i)/9):1;full[i]=Math.max(1,Math.round((peak+wave(i,s))*edge));lip[i]=over?Math.max(1,Math.round(1.6+wave(i*2.1,s+9)*.9)):R()<.35?1:0}
  H={cols,full,lip,h:full.slice()};HEAP.set(key,H)}
 const rows=REF+Math.max(0,...[...base].filter(b=>b<50))+5,cv=el('canvas','xm-pile');cv.width=cols;cv.height=rows;
 cv.style.cssText='left:'+x+'px;top:'+(y-REF*PX)+'px;width:'+cols*PX+'px;height:'+rows*PX+'px';abs.appendChild(cv);
 const p={x,y,cols,base,H,cv,c:cv.getContext('2d')};piles.push(p);paint(p)}
function paint(p){const {c,cols,base,H}=p,Y=now().c==='#ffd84a';c.clearRect(0,0,cols,p.cv.height);
 for(let i=0;i<cols;i++){const h=H.h[i];if(!h||base[i]>50)continue;const t=REF+base[i];
  c.fillStyle=Y?'#ffe27a':'#eef3fc';c.fillRect(i,t-h,1,h);c.fillStyle=Y?'#fff3b8':'#fff';c.fillRect(i,t-h,1,Math.min(2,h));
  const l=H.lip[i];if(l){c.fillStyle=Y?'#e0ad2e':'#c5d2ec';c.fillRect(i,t,1,l)}}p.dirty=false}
const paintAll=()=>piles.forEach(paint);
const corner=[4,2,1,1,0];
function lay(){abs.textContent='';piles=[];
 for(const [k,e] of targets()){const [x,y]=docPos(e),cols=Math.floor(e.offsetWidth/PX),base=new Uint8Array(cols);corner.forEach((b,i)=>{base[i]=base[cols-1-i]=b});pile(k,x,y,cols,base,3.2,true)}
 try{letters()}catch(e){}}
function letters(){const h=$('h1'),node=h&&h.firstChild;if(!node||!node.data)return;const st=getComputedStyle(h),cv=document.createElement('canvas'),c=cv.getContext('2d',{willReadFrequently:true});let at=0;
 for(const w of node.data.split(' ')){const r=document.createRange();r.setStart(node,at);r.setEnd(node,at+w.length);at+=w.length+1;const b=r.getBoundingClientRect();if(!b.width)continue;
  cv.width=Math.ceil(b.width);cv.height=Math.ceil(b.height);c.font=st.fontSize+' "Rubik Mono One",Archivo,sans-serif';if('letterSpacing' in c)c.letterSpacing=st.letterSpacing==='normal'?'0px':st.letterSpacing;
  c.fillText(w,0,c.measureText(w).fontBoundingBoxAscent);const d=c.getImageData(0,0,cv.width,cv.height).data,cols=Math.floor(b.width/PX),tops=[];
  for(let i=0;i<cols;i++){let y=0;while(y<cv.height&&d[(y*cv.width+i*PX+1)*4+3]<128)y++;tops.push(y)}
  const cap=Math.min(...tops),base=Uint8Array.from(tops,y=>y-cap>7?99:Math.round((y-cap)/PX));
  pile('w'+w,b.left+scrollX,b.top+scrollY+cap+1,cols,base,1.1,false)}}
let lt;const relay=()=>{clearTimeout(lt);lt=setTimeout(()=>X.on&&lay(),70)};

/* swipe the snow off: whatever the pointer crosses comes loose and falls */
function puff(x,y,n,vx,vy,c){if(RM)return;for(let i=0;i<n&&bits.length<420;i++)bits.push({x:x+R()*3-1.5,y:y+R()*3-1.5,vx:vx+(R()-.5)*1.5,vy:vy-R()*1.1,s:R()<.4?2:1,c:c||(now().c==='#ffd84a'?'#ffd84a':'#fff'),t:70+R()*50})}
function sweep(px,py,rad,vx,vy){ // page coordinates
 for(const p of piles){if(py<p.y-(REF-1)*PX||py>p.y+rad*1.6||px<p.x-rad||px>p.x+p.cols*PX+rad)continue;
  const m=(px-p.x)/PX,r=rad/PX;let hit=false;
  for(let i=Math.max(0,Math.ceil(m-r));i<=Math.min(p.cols-1,m+r);i++){const h=p.H.h[i];if(!h||p.base[i]>50)continue;const cut=Math.abs(i-m)<r*.7?h:h>>1;if(!cut)continue;p.H.h[i]=h-cut;hit=true;
   if(R()<.75)puff((p.x+i*PX-scrollX)/PX,(p.y-h*PX-scrollY)/PX,1+(cut>2),vx,vy)}
  if(hit){p.dirty=true;if(RM)paint(p)}}}
let lp=null;
function moved(cx,cy){const x=cx+scrollX,y=cy+scrollY,t=performance.now();
 if(lp&&t-lp.t<140){const dx=x-lp.x,dy=y-lp.y,n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/14)),vx=Math.max(-3,Math.min(3,dx/14)),vy=Math.max(-2.4,Math.min(1,dy/14));for(let i=1;i<=n;i++)sweep(lp.x+dx*i/n,lp.y+dy*i/n,15,vx,vy)}
 lp={x,y,t}}
addEventListener('pointermove',e=>{if(e.pointerType==='mouse')moved(e.clientX,e.clientY)},{passive:true});
addEventListener('touchmove',e=>{const t=e.touches[0];if(t)moved(t.clientX,t.clientY)},{passive:true});
addEventListener('touchend',()=>{lp=null},{passive:true});

let last=0,tick=0,wind=.12,sy=0;
function frame(t){if(!X.on)return;requestAnimationFrame(frame);if(document.hidden||t-last<30)return;last=t;tick++;const m=now();
 const ds=Math.max(-14,Math.min(14,(scrollY-sy)/PX));sy=scrollY;wind+=(m.wind+Math.sin(t/5200)*.1-wind)*.04;
 bc.clearRect(0,0,VW,VH);fc.clearRect(0,0,VW,VH);const X0=scrollX/PX,Y0=scrollY/PX;
 for(const q of flakes){q.p+=.035;const v=q.v*(m.speed||1);q.y+=v*m.g;q.x+=wind*(q.f?1.5:1)*(m.speed||1)+Math.sin(q.p)*.16;q.y-=ds*(q.f?.55:.3); // drifts against the scroll, so it feels deep
  if(q.x<-8)q.x=VW+4;else if(q.x>VW+8)q.x=-4;
  if(m.g>0?q.y>VH+8:q.y<-8)Object.assign(q,flake(q.f,1));else if(m.g>0?q.y<-30:q.y>VH+30)q.y=R()*VH;
  const c=q.f?fc:bc,x=q.x|0,y=q.y|0;
  if(m.art&&(q.f||q.s===2)){c.globalAlpha=q.f?1:.5;glyph(c,GLY[m.art],x,y);c.globalAlpha=1}
  else{c.fillStyle=m.c||(q.f?'rgba(255,255,255,.72)':'rgba(214,228,250,'+(q.s===2?.5:.34)+')');c.fillRect(x,y,q.s,q.s)}
  if(q.f&&m.g>0&&!m.art)for(const p of piles){const i=Math.floor(q.x+X0-p.x/PX);if(i<0||i>=p.cols||p.base[i]>50)continue;const top=p.y/PX+p.base[i]-p.H.h[i],y=q.y+Y0;
   if(y>=top&&y<top+v+1.2){if(p.H.h[i]<Math.min(REF-1,p.H.full[i]+2)){p.H.h[i]++;p.dirty=true}Object.assign(q,flake(1,1));break}}}
 bits=bits.filter(b=>{b.vy+=.13*(m.g>0?1:-.5);b.x+=b.vx;b.y+=b.vy-ds;b.vx*=.985;b.t--;fc.fillStyle=b.c;fc.fillRect(b.x|0,b.y|0,b.s,b.s);return b.t>0&&b.y<VH+4});
 if(rockets.length)sky();
 if(tick%8===0)for(const p of piles){const n=1+(p.cols/70|0);for(let k=0;k<n*2;k++){let z=-1,low=1;const i=R()*p.cols|0;for(let j=Math.max(0,i-4);j<=Math.min(p.cols-1,i+4);j++)if(p.base[j]<50){const f=p.H.h[j]/p.H.full[j];if(f<low){low=f;z=j}}if(z>=0){p.H.h[z]++;p.dirty=true}}} // it snows back in over a minute or so
 if(tick%3===0)piles.forEach(p=>{if(p.dirty)paint(p)})}

/* ---------- 5. the sleigh run ---------- */
const LINES=['A 2-tier under-sink organizer. Obviously.','Coal. With free shipping.','One tire inflator. Everyone gets one.','A buyer asking "is this still available?"','$4.12 after fees.','A case. Item not as described.','A watcher. He\'s just looking.','Someone\'s best offer. It\'s $5.','Socks. Pack of 60.','A return request, already in the mail.','Two-day shipping that takes nine.','Five stars, from your mom.','Nothing. Out of stock.','An order from Alaska.','Another box, inside this box.'];
let SC=null,lineBag=[];
const nextLine=()=>{if(!lineBag.length)lineBag=LINES.slice().sort(()=>R()-.5);return lineBag.pop()};
function scene(P){
 const v=$('#v-sb'),race=$('#race');if(!race||!P.length)return;let s=$('#xm-scene');
 if(!s){s=el('section','xm-scene');s.id='xm-scene';v.insertBefore(s,race);s.innerHTML='<canvas class="sky" aria-hidden="true"></canvas><div class="posts" aria-hidden="true"></div><button type="button" class="xm-house" aria-label="The $1K house. Tap the chimney.">'+svg('house')+'<b></b><i class="xm-puff"></i><i class="xm-puff"></i></button><p class="xm-hint'+(mem('dl-xmas-tap',0)?' gone':'')+'">Tap a sleigh to drop a present</p>';
  s.querySelector('.xm-house').onclick=chimney;s.addEventListener('click',e=>{const b=e.target.closest('.xm-sl');if(b){drop(b.dataset.pid);s.querySelector('.xm-hint').classList.add('gone');keep('dl-xmas-tap',1)}})}
 const W=s.clientWidth;if(!W)return;const small=W<600,Ss=small?52:82,G=small?9:14,U=Ss*2+G,UH=Math.round(Ss*1.02),laneH=Math.min(small?50:71,Math.round((small?240:300)/P.length)),ground=small?46:64,H=(small?30:26)+UH+laneH*(P.length-1)+ground-(small?8:12),HW=small?70:118,locked=LOCKED(),goal=D.settings.goal;
 SC={s,W,H,Ss,U,UH,ground,small};
 s.style.cssText='--h:'+H+'px;--S:'+Ss+'px;--G:'+G+'px;--U:'+U+'px;--UH:'+UH+'px;--HW:'+HW+'px';
 s.setAttribute('aria-label','The sleigh run to '+usd0(goal));
 const x0=8,x1=W-HW-20-U,at=f=>x0+(x1-x0)*f;
 s.querySelector('.xm-house').style.bottom=(small?10:14)+'px';s.querySelector('.xm-house b').textContent=short(goal);
 s.querySelector('.posts').innerHTML=(small?[.5]:[.25,.5,.75]).map(f=>'<span class="xm-post" style="left:'+(at(f)+U)+'px;bottom:'+(ground-(small?14:16))+'px">'+svg('post')+'<b>'+(goal*f).toLocaleString()+'</b></span>').join('');
 const fresh=!s.querySelector('.xm-sl');
 P.forEach((p,i)=>{let b=s.querySelector('.xm-sl[data-pid="'+CSS.escape(p.id)+'"]');const f=locked?.05+.11*((i*2)%5):Math.max(0,Math.min(1,p.net/goal)),x=at(f),y=(small?24:14)+i*laneH;
  if(!b){b=el('button','xm-sl');b.type='button';b.dataset.pid=p.id;s.appendChild(b);b.style.transform='translate('+(fresh&&!RM?-U-60:x)+'px,'+y+'px)'}
  const bike=locked?'green':p.rank===1&&p.net>0?'orange':p.rank===2?'blue':'green';
  b.style.setProperty('--pc',p.color);b.style.setProperty('--i',i);b.style.zIndex=1;b._x=x;b._y=y;
  b.setAttribute('aria-label',p.name+(locked?'':', '+usd(p.net))+'. Drop a present.');
  b.innerHTML='<span class="xm-u"><i class="tr"></i><i class="tr"></i><i class="tr"></i><span class="bust">'+(p.art?'<img src="'+esc(p.art)+'" alt="">':face(p,'mini'))+'</span><svg class="rope" viewBox="0 0 40 20" preserveAspectRatio="none" aria-hidden="true"><path d="M0 13Q18 19 40 3"/></svg>'+svg('sleigh','sleigh')+'<img class="bike" src="xmas/bike-'+bike+'.png" alt=""></span><span class="tag"><b>'+esc(p.name)+'</b>'+(locked?'':'<span>'+usd(p.net)+'</span>')+'</span>';
  // name and total: ahead of the bike if they clear the house, else behind the sleigh, else ahead but pulled in to stay on screen
  const tag=b.querySelector('.tag');b.classList.remove('flip');tag.style.maxWidth=W-12+'px';const tw=tag.offsetWidth,x2=x+U+8;
  if(x2+tw>W-HW-10){if(x-12-tw>=4)b.classList.add('flip');else tag.style.left=Math.max(6,Math.min(x2,W-(y+UH<H-(small?10:14)-HW*1.32?8:HW+14)-tw))-x+'px'}
  const go=()=>b.style.transform='translate('+x+'px,'+y+'px)';fresh&&!RM?setTimeout(go,250+i*160):go()});
 s.querySelectorAll('.xm-sl').forEach(b=>{if(!P.some(p=>p.id===b.dataset.pid))b.remove()});
 night(s.querySelector('.sky'),W,H,ground);
 if(fresh&&!RM)setTimeout(()=>{if(SC&&!document.hidden&&root.dataset.xmView==='sb')drop(P[0].id,true)},3400)}
function night(cv,W,H,ground){ // sky, moon, Luxembourg on the horizon (the bridge, the three spires), snow
 const w=cv.width=Math.ceil(W/PX),h=cv.height=Math.ceil(H/PX),c=cv.getContext('2d'),g=Math.round(ground/PX),r=(s=>()=>(s=s*16807%2147483647)/2147483647)(77);
 const rect=(k,x,y,a,b)=>{c.fillStyle=k;c.fillRect(Math.round(x),Math.round(y),Math.round(a),Math.round(b))};
 const S=['#080c1c','#0b1126','#101831','#16203f','#1f2a50','#2b3560','#3d3d6b'],hz=h-g;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=Math.min(.999,y/hz)*S.length-.5+((x+y)%2?.22:-.22);c.fillStyle=S[Math.max(0,Math.min(S.length-1,Math.floor(v+.5)))];c.fillRect(x,y,1,1)}
 for(let i=0;i<w*.42;i++)rect(['#fff','#a9bbe6','#6c7fb2'][r()*3|0],r()*w,r()*hz*.75,1,1);
 for(let i=0;i<4;i++){const x=(.1+.24*i+r()*.08)*w,y=(.08+r()*.3)*hz;rect('#fff',x,y-1,1,3);rect('#fff',x-1,y,3,1)}
 const mx=Math.round(w*(w<200?.84:.6)),my=Math.round(hz*(w<200?.2:.27)),mr=w<200?8:12;
 for(let y=-mr;y<=mr;y++)for(let x=-mr;x<=mr;x++){const d=x*x+y*y;if(d<=mr*mr+1){const s=(x-mr*.35)**2+(y+mr*.2)**2;rect(s>mr*mr*.95?'#c9c3a8':'#f4efd9',mx+x,my+y,1,1)}}
 [[-4,-3,3],[3,2,2],[-2,5,2],[5,-5,2]].forEach(([x,y,a])=>rect('#ddd6ba',mx+x*mr/12,my+y*mr/12,a,a));
 // horizon
 const F='#141c38',N='#1b2747',lit='#f5c451';let b=hz+2;
 const bx=w*.30,bw=Math.min(74,w*.3),bh=Math.min(17,hz*.24);rect(F,bx,b-bh,bw,3);for(let i=0;i<=bw;i++){const t=(i/bw-.5)*2,arch=Math.abs(t)<.62?bh*.86*Math.sqrt(1-(t/.62)**2):0,small=Math.abs(t)>=.68&&Math.abs(t)<.94?bh*.5*Math.sqrt(1-((Math.abs(t)-.81)/.13)**2):0,o=Math.max(arch,small);rect(F,bx+i,b-bh+2,1,Math.max(1,bh-2-o))}
 for(let i=6;i<bw;i+=12)rect(lit,bx+i,b-bh-2,1,1);
 const cx=w*.1,sp=(x,t,a)=>{for(let i=0;i<t;i++){const q=Math.max(1,Math.round(a*(i/t)));rect(F,x-q/2,b-t-6+i,q,1)}rect(F,x-a/2,b-7,a,8)};
 rect(F,cx-9,b-12,22,13);sp(cx-6,24,4);sp(cx+2,29,5);sp(cx+10,24,4);[[cx-4,b-6],[cx+2,b-8],[cx+7,b-6]].forEach(([x,y])=>rect(lit,x,y,1,2));
 for(let x=cx+18;x<w;x+=5+r()*7){if(x>bx-6&&x<bx+bw+2)continue;const a=5+r()*7,t=5+r()*9;rect(F,x,b-t,a,t+2);for(let k=0;k<a/2;k++)rect(F,x+k,b-t-k*.7,a-2*k,1);if(r()<.55)rect(lit,x+1+r()*(a-3),b-t+2+r()*3,1,1)}
 for(let i=0;i<w/9;i++){const x=r()*w,t=6+r()*8;for(let k=0;k<t;k++)rect(k%4===0?'#8ea3cf':N,x-k*.28,b-t+k+3,Math.max(1,k*.56),1)}
 // snow, two banks
 for(let x=0;x<w;x++){const a=hz+2+Math.sin(x*.035+1)*2+Math.sin(x*.11)*.8,d=hz+7+Math.sin(x*.05+4)*2.4;rect('#a9b9dc',x,a,1,h-a);rect('#c9d6ef',x,a,1,1);rect('#e9effa',x,d,1,h-d);rect('#fff',x,d,1,1)}
 for(let i=0;i<w*.5;i++)rect('#cfdbf0',r()*w,hz+11+r()*(g-11),1+r()*3,1)}
function chimney(){const h=SC&&SC.s.querySelector('.xm-house');if(!h)return;const b=h.getBoundingClientRect();puff((b.left+b.width*.72)/PX,(b.top+2)/PX,26,-.2,-1.6,'#aab6d2');snd((c,m,t)=>noise(c,m,t,.5,{type:'lowpass',f0:500,f1:160,q:.7,v:.5,attack:.03}));
 const lead=PL[0];if(!LOCKED()&&lead)say(h,lead.crossed?lead.name+' got in first.':usd(Math.max(0,D.settings.goal-lead.net))+' and '+lead.name+' is down it.',true)}
function drop(pid,auto){
 if(!SC)return;const {s,W,H,Ss,ground,small}=SC,b=s.querySelector('.xm-sl[data-pid="'+CSS.escape(pid)+'"]');if(!b)return;const p=PL.find(q=>q.id===pid);
 b.classList.remove('xm-loop');void b.offsetWidth;b.classList.add('xm-loop');if(!auto)jingle(5);
 const g=el('button','xm-gift falling','<span class="c">'+svg('chute')+'</span><span class="g">'+svg('gift')+'</span>');g.type='button';g.style.setProperty('--pc',b.style.getPropertyValue('--pc'));g.setAttribute('aria-label','Open the present '+(p?p.name:'')+' dropped');
 const old=s.querySelectorAll('.xm-gift');if(old.length>9)old[0].remove();
 const x=b._x+Ss*.45,y=b._y+Ss*.7,tx=Math.max(24,Math.min(W-(small?96:150),x+(R()-.35)*(small?120:260))),ty=H-ground+18+R()*(ground-44);
 s.appendChild(g);const end='translate('+tx+'px,'+ty+'px)';g.style.transform=end;
 const land=()=>{g.classList.remove('falling');const ch=g.querySelector('.c');if(ch){if(RM)ch.remove();else ch.animate([{transform:'none',opacity:1},{transform:'translate(16px,24px) rotate(38deg) scale(1,.5)',opacity:0}],{duration:520,fill:'forwards'}).onfinish=()=>ch.remove()}
  const r=s.getBoundingClientRect();puff((r.left+tx)/PX,(r.top+ty+18)/PX,8,0,-.7)};
 if(RM)land();else{const n=14,fr=[];for(let i=0;i<=n;i++){const f=i/n,sw=Math.sin(f*9)*(1-f)*16;fr.push({transform:'translate('+(x+(tx-x)*f+sw)+'px,'+(y+(ty-y)*(f*.85+f*f*.15))+'px) rotate('+(-sw*.9)+'deg)'})}
  g.animate(fr,{duration:1500+(ty-y)*7,easing:'linear'}).onfinish=land}
 g.onclick=e=>{e.stopPropagation();if(g.classList.contains('falling')||g._o)return;g._o=true;const r=g.getBoundingClientRect(),cl=[b.style.getPropertyValue('--pc'),'#fff','#f5c451'];for(const k of cl)puff((r.left+22)/PX,(r.top+22)/PX,7,0,-1.7,k);
  snd((c,m,t)=>[659,784,1047].forEach((f,i)=>chime(c,m,t+i*.07,f,.22)));say(g,nextLine());g.querySelector('.g').style.visibility='hidden';setTimeout(()=>g.remove(),400)}}

/* a speech bubble pinned to the page above something */
function say(at,text,right){const r=at.getBoundingClientRect(),b=el('div','xm-say');b.textContent=text;b.style.visibility='hidden';abs.parentNode.appendChild(b);
 const w=b.offsetWidth,h=b.offsetHeight,cx=r.left+scrollX+r.width/2,flip=right||cx+w>root.clientWidth-10;b.classList.toggle('r',flip);
 b.style.left=Math.max(8,Math.min(root.clientWidth-w-8,flip?cx-w+16:cx-10))+'px';b.style.top=Math.max(4,r.top+scrollY-h-6)+'px';b.style.visibility='';b.style.zIndex=17;
 setTimeout(()=>{b.classList.add('bye');setTimeout(()=>b.remove(),400)},Math.max(2200,text.length*75))}

/* ---------- 6. snowballs ---------- */
const OUCH=['Cold.','That\'s a return.','Reported.','Case opened.','Item not as described.','Watch the hat.','Leaving feedback.','Real mature.','I have orders to ship.'];
let AIM=null;const dock=el('div','xm-dock');
dock.innerHTML='<button type="button" id="xm-ball" aria-pressed="false" aria-label="Throw snowballs" title="Throw snowballs">'+svg('bucket')+'</button><button type="button" id="xm-today" aria-label="Today\'s box" title="Today\'s box" hidden>'+svg('today')+'<span class="dot"></span></button><div class="xm-tally" role="status" hidden></div>';
document.body.appendChild(dock);
function tally(first){const t=dock.querySelector('.xm-tally'),h=hits(),ps=PL.filter(p=>h[p.id]);t.hidden=!AIM;t.innerHTML=ps.length&&!first?ps.map(p=>'<span style="--pc:'+p.color+'"><b>'+esc(p.name)+'</b> hit '+h[p.id]+'×</span>').join(''):'Tap anyone to throw. Tap the bucket to stop.'}
function aim(on){const b=$('#xm-ball');b.setAttribute('aria-pressed',on);if(AIM){AIM.remove();AIM=null}
 if(on){AIM=el('div','xm-range');AIM.setAttribute('aria-hidden','true');AIM.onclick=e=>toss(e.clientX,e.clientY);AIM.onpointermove=e=>{if(e.pointerType==='mouse')moved(e.clientX,e.clientY)};document.body.appendChild(AIM)}tally(on)}
$('#xm-ball').onclick=()=>aim(!AIM);
addEventListener('keydown',e=>{if(e.key==='Escape'&&AIM)aim(false)});
function toss(x,y){whoosh();if(RM)return hit(x,y);
 const b=el('div','xm-fly',svg('ball')),r=$('#xm-ball').getBoundingClientRect(),x0=r.left+30,y0=r.top+6,d=Math.hypot(x-x0,y-y0),n=12,fr=[];document.body.appendChild(b);
 for(let i=0;i<=n;i++){const f=i/n;fr.push({transform:'translate('+(x0+(x-x0)*f)+'px,'+(y0+(y-y0)*f-Math.sin(f*Math.PI)*Math.min(150,d*.3))+'px) rotate('+f*540+'deg) scale('+(1.7-.8*f)+')'})}
 b.animate(fr,{duration:260+Math.min(260,d*.3),easing:'linear',fill:'both'}).onfinish=()=>{b.remove();hit(x,y)}}
function hit(x,y){
 const st=document.elementsFromPoint(x,y).filter(e=>!e.closest('.xm-range,.xm-dock')),find=q=>{for(const e of st){const m=e.closest(q);if(m)return m}};
 splatSnd();puff(x/PX,y/PX,16,0,-1);sweep(x+scrollX,y+scrollY,34,0,-1);
 const bl=find('.xm-b'),sl=find('.xm-sl'),bx=find('.cbox'),gf=find('.xm-gift');
 if(bl){ring(+bl.dataset.i);bl.classList.add('out');setTimeout(()=>bl.classList.remove('out'),4000);return}
 splat(x+scrollX,y+scrollY);
 if(gf){gf.click();return}
 let pid=null,who=null;
 if(sl){pid=sl.dataset.pid;who=sl;restart(sl,'xm-spin');drop(pid,true)}
 else if(bx){const a=bx.closest('.pl');const l=a&&a.querySelector('.artlink');pid=l&&decodeURIComponent(l.getAttribute('href').slice(3));who=bx;restart(bx,'xm-hit')}
 else if(find('.pf-art')){who=find('.pf-art');pid=decodeURIComponent(location.hash.slice(3))}
 if(!pid)return;const h=hits();h[pid]=(h[pid]||0)+1;keep('dl-xmas-hits',h);tally();
 document.querySelectorAll('.xm-say').forEach(s=>s.remove());say(who,h[pid]%10===0?'That\'s '+h[pid]+'. Go list something.':OUCH[R()*OUCH.length|0])}
const restart=(e,c)=>{e.classList.remove(c);void e.offsetWidth;e.classList.add(c);setTimeout(()=>e.classList.remove(c),1200)};
function splat(x,y){const n=15,c=(n-1)/2,cv=el('canvas','xm-splat'),g=cv.getContext('2d');cv.width=n;cv.height=n+8;const lobes=Array.from({length:9},()=>2.6+R()*4.4);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=(Math.atan2(j-c,i-c)/6.283+1)%1*9,k=a|0,f=a-k,r=lobes[k]*(1-f)+lobes[(k+1)%9]*f,d=Math.hypot(i-c,j-c);if(d<=r){g.fillStyle=d<r-1.6?'#fff':'#cfdbf0';g.fillRect(i,j,1,1)}}
 for(let k=0;k<3;k++){g.fillStyle='#e6edf9';g.fillRect(c-3+k*3,c+2,1,4+R()*8)}
 cv.style.cssText='left:'+(x-n*PX/2)+'px;top:'+(y-n*PX/2)+'px;width:'+n*PX+'px;height:'+(n+8)*PX+'px;image-rendering:pixelated;z-index:17';document.body.appendChild(cv);
 cv.animate([{transform:'scale(.5)',opacity:1},{transform:'none',opacity:1,offset:.05},{transform:'translateY(4px)',opacity:1,offset:.6},{transform:'translateY(26px)',opacity:0}],{duration:3600,easing:'ease-in'}).onfinish=()=>cv.remove()}

/* ---------- 7. twelve days of drops ---------- */
const D1='2026-12-25';
const TOYS=[
 ['❄️','Blizzard','Whiteout. Nobody\'s shipping today.',()=>{weather({back:4,front:7,wind:2.6,speed:1.9},10);veil(9);gale(9)}],
 ['🟡','Yellow snow','Don\'t.',()=>weather({c:'#ffd84a',back:1.6,front:2},22)],
 ['📦','Box rain','Everything you listed, arriving at once.',()=>weather({art:'box',back:.55,front:3.2,speed:2,wind:.05},13)],
 ['🎹','Player piano','The lights have been practicing.',()=>recital()],
 ['🔮','Snow globe','Somebody shook the league.',()=>{restartRoot('xm-globe',1200);burst();weather({back:4,front:8,speed:1.2},9)}],
 ['🚲','Rudolph rush','24 bikes, 24 red noses.',()=>playRide({tier:'orange',profit:0,days:1,to:dayET(),title:'Rudolph rush',sub:'24 bikes, 24 red noses'})],
 ['🎆','Fireworks','Happy New Year. First one to list wins.',()=>fireworks(11)],
 ['💵','Money snow','Gross, not net.',()=>weather({art:'cash',back:.8,front:3.4,speed:1.2},14)],
 ['🙃','Refunded gravity','Buyer changed their mind about falling.',()=>{burst(-2.6);weather({g:-1,back:1.6,front:3,speed:1.6},11)}],
 ['⚫','Coal delivery','Straight to whoever\'s in last.',()=>coal()],
 ['⛄','Rolling start','It picks up everyone it meets.',()=>roll()],
 ['🌟','Grand finale','All of it. Then the lights come down.',()=>{chase(2,60);fireworks(12);weather({back:3,front:5,wind:.8,speed:1.4},12);setTimeout(()=>playRide({tier:'orange',profit:0,days:1,to:dayET(),title:'See you next year',sub:'Lights come down tonight'}),2600)}]];
const dayN=()=>diff(D1,dayET())+1;
function boxes(){
 let c=$('#xm-12');const n=dayN(),open=opened();
 if(!c){c=el('div','card');c.id='xm-12';$('#board').after(c);
  c.innerHTML='<h2>12 days of drops</h2><p class="note" style="margin:-6px 0 14px">One box opens each day through January 5. Tap an open one to play it again.</p><div class="xm-12in">'+svg('tree','tree')+'<div class="xm-grid"></div></div><p class="xm-line" role="status"></p>';
  c.querySelector('.xm-grid').onclick=e=>{const b=e.target.closest('.xm-box');if(b)unbox(+b.dataset.d)}}
 const g=c.querySelector('.xm-grid'),sig=n+'|'+open.join();if(g.dataset.sig!==sig){g.dataset.sig=sig;
  g.innerHTML=TOYS.map(([em,name],i)=>{const d=i+1,k=open.includes(d)?'open':d<=n?'ready':'locked',when=nice(add(D1,i));
   return '<button type="button" class="xm-box '+k+'" data-d="'+d+'" aria-label="'+(k==='open'?name+'. Play again':k==='ready'?'Open the '+when+' box':'Box for '+when+', still taped shut')+'"'+'><span class="pic">'+svg(k==='open'?'boxopen':k==='ready'?'today':'box')+(k==='open'?'<span class="em" aria-hidden="true">'+em+'</span>':'')+'</span><span>'+(k==='open'?name:k==='ready'&&d===n?'Today':when)+'</span></button>'}).join('')}
 const left=TOYS.some((_,i)=>i+1<=n&&!open.includes(i+1)),t=$('#xm-today');t.hidden=!left}
function unbox(d){const line=$('#xm-12 .xm-line'),b=$('#xm-12 [data-d="'+d+'"]');if(d>dayN()){line.textContent='Taped shut until '+nice(add(D1,d-1))+'.';if(!RM)b.animate([{transform:'none'},{transform:'translateX(-5px)'},{transform:'translateX(5px)'},{transform:'translateX(-3px)'},{transform:'none'}],{duration:300});return}
 const [,name,text,play]=TOYS[d-1],open=opened();
 if(!open.includes(d)){open.push(d);keep('dl-xmas-open',open);const r=b.getBoundingClientRect();['#fff','#d2312e','#f5c451'].forEach(k=>puff((r.left+r.width/2)/PX,(r.top+30)/PX,12,0,-2.1,k));snd((c,m,t)=>[523,659,784,1047].forEach((f,i)=>chime(c,m,t+i*.09,f,.3)));boxes();relay()}
 line.textContent=name+'. '+text+(RM?' (Your device has reduced motion on, so this one stays still.)':'');if(!RM)setTimeout(play,350)}
$('#xm-today').onclick=()=>{const go=()=>$('#xm-12').scrollIntoView({behavior:RM?'auto':'smooth',block:'center'});if(root.dataset.xmView!=='sb'){location.hash='#scoreboard';setTimeout(go,80)}else go()};

const restartRoot=(c,ms)=>{root.classList.add(c);setTimeout(()=>root.classList.remove(c),ms)};
function veil(sec){const v=el('div','xm-veil');document.body.appendChild(v);requestAnimationFrame(()=>requestAnimationFrame(()=>v.classList.add('on')));setTimeout(()=>{v.classList.remove('on');setTimeout(()=>v.remove(),1300)},sec*1000)}
const gale=sec=>snd((c,m,t)=>{noise(c,m,t,sec,{f0:320,f1:700,q:4,v:.35,attack:2});noise(c,m,t+1,sec-1,{f0:900,f1:500,q:7,v:.16,attack:2.5})});
function burst(vy=-2.2){for(const p of piles){if(p.y<scrollY-40||p.y>scrollY+innerHeight)continue;for(let i=0;i<p.cols;i+=2)if(p.H.h[i]&&p.base[i]<50){puff((p.x+i*PX-scrollX)/PX,(p.y-scrollY)/PX-2,1,(R()-.5)*2,vy)}p.H.h.fill(0);p.dirty=true}}
function recital(){const T=[[2,1],[2,1],[2,2],[2,1],[2,1],[2,2],[2,1],[4,1],[0,1.5],[1,.5],[2,4],[3,1],[3,1],[3,1.5],[3,.5],[3,1],[2,1],[2,1],[2,.5],[2,.5],[2,1],[1,1],[1,1],[2,1],[1,2],[4,2]];let t=0;guide(-1);L.el.scrollIntoView({behavior:'smooth',block:'start'});
 for(const [k,b] of T){setTimeout(()=>ring(k+7*L.base),900+t);t+=b*285}}
function fireworks(sec){const end=performance.now()+sec*1000,next=()=>{if(performance.now()>end)return;rockets.push({x:VW*(.12+R()*.76),y:VH,vy:-(3.4+R()*1.1)*Math.sqrt(VH/260),c:BULBS[R()*5|0],t:0});snd((c,m,t)=>tone(c,m,t,500,1500,.5,{type:'sine',v:.03}));setTimeout(next,260+R()*620)};next()}
function sky(){rockets=rockets.filter(r=>{r.y+=r.vy;r.vy+=.045;fc.fillStyle='#ffe7a8';fc.fillRect(r.x|0,r.y|0,1,3);if(r.vy<-.35)return true;
 const n=54,sp=1.5+R()*1.2;for(let i=0;i<n&&bits.length<900;i++){const a=i/n*6.283,k=sp*(i%3?1:.55);bits.push({x:r.x,y:r.y,vx:Math.cos(a)*k,vy:Math.sin(a)*k-.5,s:i%4?1:2,c:i%5?r.c:'#fff',t:34+R()*26})}
 snd((c,m,t)=>{noise(c,m,t,.7,{type:'lowpass',f0:700,f1:90,q:.6,v:.55,attack:.005});noise(c,m,t+.12,.6,{type:'highpass',f0:5000,f1:7000,q:.4,v:.05,attack:.05})});return false})}
function coal(){const p=PL[PL.length-1],li=p&&document.querySelectorAll('#board>.pl')[PL.length-1];if(!li)return;li.scrollIntoView({behavior:'smooth',block:'center'});
 setTimeout(()=>{const [x,y]=docPos(li),box=li.querySelector('.cbox'),[bx]=box?docPos(box):[x+40];
  for(let i=0;i<16;i++){const c=el('div','xm-lump',svg('coal')),tx=bx-6+R()*(box?box.offsetWidth-14:60)+(i>10?(R()-.3)*150:0),ty=y+li.querySelector('.ph').offsetHeight-34-R()*(i<11?16:4);c.style.left=Math.max(x+4,tx)+'px';c.style.top=ty+'px';abs.appendChild(c);const d=i*110;
   c.animate([{transform:'translateY(-620px) rotate(-200deg)'},{transform:'none',offset:.72,easing:'ease-out'},{transform:'translateY(-16px) rotate(20deg)',offset:.86,easing:'ease-in'},{transform:'none'}],{duration:760,delay:d,fill:'both',easing:'ease-in'});
   setTimeout(()=>snd((q,m,t)=>noise(q,m,t,.12,{type:'lowpass',f0:420,f1:120,q:1,v:.6,attack:.003})),d+540);
   setTimeout(()=>c.animate([{opacity:1},{opacity:0}],{duration:900,fill:'forwards'}).onfinish=()=>c.remove(),9000+d)}
  if(box)setTimeout(()=>{restart(box,'xm-hit');say(box,LOCKED()?'Is this about the numbers?':'Wow. Okay.')},1100)},650)}
function roll(){const max=Math.min(300,innerHeight*.42,innerWidth*.6),b=el('div','xm-roll',PL.map((p,i)=>p.art?'<img src="'+esc(p.art)+'" alt="" style="left:'+(33+Math.cos(i*1.57+.4)*27)+'%;top:'+(20+Math.sin(i*1.57+.4)*26)+'%;transform:rotate('+(i*90+110)+'deg)">':'').join(''));b.style.width=b.style.height=max+'px';
 const n0=64,cv=el('canvas'),q=cv.getContext('2d');cv.width=cv.height=n0;cv.style.cssText='width:100%;height:100%;image-rendering:pixelated;display:block';for(let j=0;j<n0;j++)for(let i=0;i<n0;i++){const u=i-31.5,v=j-31.5,d=Math.hypot(u,v)+Math.sin(Math.atan2(v,u)*9)*1.1;if(d<31){q.fillStyle=d>29.6?'#8293ba':d>25||Math.sin(i*.9+j*.35)*Math.sin(j*.8)>.82?'#cfdbf0':'#f7faff';q.fillRect(i,j,1,1)}}b.prepend(cv);document.body.appendChild(b);
 const W=innerWidth,fr=[],n=24;for(let i=0;i<=n;i++){const f=i/n,s=.16+.84*f,h=max*s;fr.push({transform:'translate('+(-max+(W+max*1.4)*f-(max-h)/2)+'px,'+(innerHeight-h/2-max/2+8-Math.abs(Math.sin(f*16))*9)+'px) rotate('+f*1180+'deg) scale('+s+')'})}
 snd((c,m,t)=>noise(c,m,t,5.2,{type:'lowpass',f0:120,f1:260,q:.7,v:.7,attack:1.5}));
 const imgs=[...b.querySelectorAll('img')];imgs.forEach((im,i)=>im.animate([{opacity:0},{opacity:0,offset:.99},{opacity:1}],{duration:900+i*800,fill:'both'}));
 b.animate(fr,{duration:5600,easing:'linear'}).onfinish=()=>b.remove()}

/* ---------- 8. share cards get lights and a snowbank ---------- */
X.card=(c,w,h)=>{const r=(s=>()=>(s=s*16807%2147483647)/2147483647)(41);
 for(let i=0;i<90;i++){const s=r()<.3?9:6;c.fillStyle='rgba(255,255,255,'+(.08+r()*.2)+')';c.fillRect(Math.round(r()*w/3)*3,Math.round(r()*h/3)*3,s,s)}
 c.strokeStyle='#3b4763';c.lineWidth=5;c.beginPath();const sw=w/3,sag=x=>4+20*(1-(2*((x%sw)/sw)-1)**2);for(let x=0;x<=w;x+=6)c.lineTo(x,sag(x));c.stroke();
 for(let i=0;i<13;i++){const x=(i+.5)*w/13,k=BULBS[i%5];c.save();c.shadowColor=k;c.shadowBlur=24;stamp(c,'bulb',x-10,sag(x)-4,2.1,{P:k,Q:'#fff3d6',D:hexA(k,.7)});c.restore()}
 for(let x=0;x<w;x+=6){const t=15+Math.sin(x*.009+1)*5+Math.sin(x*.027)*3;c.fillStyle='#dfe7f6';c.fillRect(x,h-t,6,t);c.fillStyle='#fff';c.fillRect(x,h-t,6,7)}};

/* ---------- go ---------- */
function view(){const h=location.hash,v=h==='#submit'?'sub':h==='#badges'?'bd':h.startsWith('#u/')?'pf':'sb';root.dataset.xmView=v;if(v==='sub'&&AIM)aim(false)}
X.after=()=>{if(typeof PL==='undefined'||!PL.length)return;view();const l=$('#checkin .lbl span[data-g]');if(l&&!l.dataset.xm){l.dataset.xm=l.textContent;l.textContent='Naughty or nice'}
 try{scene(PL);boxes()}catch(e){console.error('xmas',e)}relay()};
view();lights();fit();
addEventListener('hashchange',()=>{if(!X.on)return;view();if(typeof PL!=='undefined'&&PL.length&&root.dataset.xmView==='sb')scene(PL);relay()});
let rz,rw=innerWidth;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(!X.on)return;fit();if(innerWidth!==rw){rw=innerWidth;lights();if(typeof PL!=='undefined'&&PL.length)scene(PL)}relay()},120)});
if(window.ResizeObserver){new ResizeObserver(relay).observe($('.band'))}
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{if(X.on&&typeof PL!=='undefined'&&PL.length)scene(PL);relay()}); // names measure wider once the font is in
if(!RM)requestAnimationFrame(frame);
/* a tab left open past the end date takes the look down in place (no reload, so nothing half-typed is lost) */
function over(){if(!X.on||X.live())return;aim(false);X.on=X.season=false;X.after=X.card=null;X.art=a=>a;clearInterval(ck);root.classList.remove('xmas','xm-globe');SC=null;
 document.querySelectorAll('.xm-lights,.xm-snow,#xm-abs,#xm-scene,#xm-12,.xm-dock,.xm-range,.xm-say,.xm-splat,.xm-fly,.xm-roll,.xm-veil,[data-xm-toggle]').forEach(e=>e.remove());
 const real=Object.values(typeof D!=='undefined'&&D&&D.players||{}).map(p=>p.art||'');
 document.querySelectorAll('img[src^="xmas/"]').forEach(i=>{const f=i.getAttribute('src').slice(5);i.src=real.find(a=>a.split('?')[0]===f)||f});
 document.querySelectorAll('link[rel=icon][href="xmas/mark.svg"]').forEach(l=>l.href='mark.svg');
 if(typeof PL!=='undefined')PL.forEach(p=>{p.art=D.players[p.id]&&D.players[p.id].art||p.art});
 const l=$('#checkin .lbl span[data-g]');if(l&&l.dataset.xm)l.textContent=l.dataset.xm}
const ck=setInterval(()=>{if(!document.hidden)over()},30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)over()});addEventListener('pageshow',over);
if(typeof D!=='undefined'&&D&&typeof PL!=='undefined'&&PL.length)X.after(); // the board drew before this file arrived
})();
