/* Drop League share cards. Every card is drawn in the browser on a <canvas> from a small "spec" (a snapshot of numbers),
   so making, sharing and saving images costs no server time. Chat stores only the spec, never the picture. */
const CK={night:'#0B0E16',panel:'#131826',panel2:'#1A2133',line:'rgba(255,255,255,.09)',ink:'#EEF1F7',mute:'#8D96AD',coral:'#FF6B4A',teal:'#3AD1C5',gold:'#F5C451',neg:'#ff8a8a'};
const CARD_LABEL={day:'My day',race:'The race',taunt:'Trash talk',week:'Weekly wrap',player:'Player card',milestone:'Milestone',badge:'Badge unlocked',projection:'Projection',record:'Personal best'};
const r2=x=>Math.round(x*100)/100;
const artOf=p=>p?(p.art||(p.pr&&p.pr.photo)||null):null;

/* ---------- drawing helpers ---------- */
const IMG={};
function loadImg(src){if(!src)return Promise.resolve(null);if(!IMG[src])IMG[src]=new Promise(res=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>res(null);i.src=src});return IMG[src]}
let FONTS=null;
function fontsReady(){return FONTS||(FONTS=Promise.all(['40px "Rubik Mono One"','800 40px Archivo','600 40px Archivo','400 40px Archivo'].map(f=>document.fonts.load(f).catch(()=>{}))))}
const F=(size,w)=>w==='mono'?size+'px "Rubik Mono One", Archivo, sans-serif':(w||800)+' '+size+'px Archivo, system-ui, sans-serif';
function txt(c,s,x,y,o={}){
 let size=o.size||32;c.font=F(size,o.w);
 if(o.maxW)while(size>12&&c.measureText(s).width>o.maxW){size-=2;c.font=F(size,o.w)}
 c.fillStyle=o.color||CK.ink;c.textAlign=o.align||'left';c.textBaseline=o.base||'alphabetic';
 if('letterSpacing' in c)c.letterSpacing=(o.ls||0)+'px';
 c.fillText(s,x,y);if('letterSpacing' in c)c.letterSpacing='0px';return size}
function wrap(c,s,maxW){const words=String(s).split(/\s+/),out=[];let line='';
 for(const w of words){const t=line?line+' '+w:w;if(c.measureText(t).width>maxW&&line){out.push(line);line=w}else line=t}
 if(line)out.push(line);return out}
function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function panel(c,x,y,w,h,o={}){rr(c,x,y,w,h,o.r||28);c.fillStyle=o.fill||CK.panel;c.fill();c.lineWidth=o.lw||2;c.strokeStyle=o.stroke||CK.line;c.stroke()}
function bar(c,x,y,w,h,pct,color){rr(c,x,y,w,h,h/2);c.fillStyle='rgba(255,255,255,.08)';c.fill();
 const f=Math.max(h,w*Math.max(0,Math.min(100,pct))/100);rr(c,x,y,f,h,h/2);c.fillStyle=color;c.fill()}
function photo(c,img,x,y,w,h,r,fallback){
 c.save();rr(c,x,y,w,h,r);c.clip();c.fillStyle=CK.panel2;c.fillRect(x,y,w,h);
 if(img){const photo=/\/api\/photo|mark\.png/.test(img.src); // real photos fill the box; full-body pixel characters fit inside it, head to feet
  const pad=photo?0:Math.round(h*.04),s=photo?Math.max(w/img.width,h/img.height):Math.min((w-pad*2)/img.width,(h-pad*2)/img.height),iw=img.width*s,ih=img.height*s;
  c.imageSmoothingEnabled=photo;c.drawImage(img,x+(w-iw)/2,photo?y+(h-ih)/2:y+h-pad-ih,iw,ih);c.imageSmoothingEnabled=true}
 else if(fallback){txt(c,fallback.text,x+w/2,y+h/2+fallback.size*.36,{w:'mono',size:fallback.size,color:fallback.color,align:'center'})}
 c.restore();rr(c,x,y,w,h,r);c.lineWidth=2;c.strokeStyle=CK.line;c.stroke()}
const initials2=n=>String(n||'?').trim().split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase();
function money(x,hide,sign){if(hide)return (sign&&x<0?'−':'')+'$•••';const s=(x<0?'−':sign&&x>0?'+':'')+'$'+Math.abs(x).toLocaleString('en-US',{minimumFractionDigits:Math.abs(x)>=1000?0:2,maximumFractionDigits:Math.abs(x)>=1000?0:2});return s}

/* "Hide $ amounts": no dollar figure, and nothing it can be worked out from. Percent of the goal gives the total away, and so does
   a bar measured against it, so bars then compare the players with each other and places replace the numbers. */
const ord=n=>n+(['th','st','nd','rd'][n%100>10&&n%100<14?0:n%10]||'th');
const placeOf=(p,i)=>p.rank||i+1;
const relPct=(p,ps)=>{const top=Math.max(...ps.map(q=>q.net||0));return top>0?Math.max(0,p.net||0)/top*100:0};
const hideText=t=>String(t||'').replace(/^Up \$[\d,.]+ on you/,'Up on you').replace(/I'm only \$[\d,.]+ back\./,'I\'m right behind you.').replace(/^Won yesterday\. .*$/,'Won yesterday.')
 .replace(/^First to \$[\d,.]+K?\. Remember that\.$/,'Got to the milestone first. Remember that.').replace(/[−+-]?\$\s?\d[\d,.]*\d*[kKmM]?/g,'$•••');

function background(c,w,h,accent){
 c.fillStyle=CK.night;c.fillRect(0,0,w,h);
 c.strokeStyle='rgba(255,255,255,.035)';c.lineWidth=1;
 for(let x=0;x<=w;x+=54){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke()}
 for(let y=0;y<=h;y+=54){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}
 const g1=c.createRadialGradient(0,0,0,0,0,w*.9);g1.addColorStop(0,hexA(accent,.28));g1.addColorStop(1,hexA(accent,0));c.fillStyle=g1;c.fillRect(0,0,w,h);
 const g2=c.createRadialGradient(w,h,0,w,h,w*.8);g2.addColorStop(0,hexA(CK.teal,.12));g2.addColorStop(1,hexA(CK.teal,0));c.fillStyle=g2;c.fillRect(0,0,w,h);
 if(XMAS.card)XMAS.card(c,w,h)}
function hexA(hex,a){const n=parseInt(hex.slice(1),16);return 'rgba('+(n>>16&255)+','+(n>>8&255)+','+(n&255)+','+a+')'}

async function header(c,spec,mark,story){
 if(!story){if(mark)photo(c,mark,72,60,76,76,18);txt(c,'DROP LEAGUE',168,114,{w:'mono',size:34})}
 txt(c,(CARD_LABEL[spec.type]||'').toUpperCase(),1008,112,{size:24,color:CK.mute,align:'right',ls:3})}
function footer(c,spec){
 c.fillStyle=CK.line;c.fillRect(72,1000,936,2);
 txt(c,'drop-league.netlify.app',72,1046,{w:600,size:24,color:CK.mute});
 txt(c,'Race to '+short(D.settings.goal)+(spec.dayN?' · Day '+spec.dayN:''),1008,1046,{w:600,size:24,color:CK.mute,align:'right'})}

/* ---------- card layouts (all drawn on a 1080 × 1080 frame) ---------- */
const DRAW={
 async day(c,s,o){
  const img=await loadImg(s.art);
  photo(c,img,72,180,190,250,26,{text:initials2(s.name),size:72,color:s.color});
  txt(c,s.name.toUpperCase(),300,236,{w:'mono',size:46,color:s.color,maxW:700});
  const when=s.days>1?nice(s.from)+' – '+nice(s.to)+' · '+s.days+' days':new Date(s.to+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric',timeZone:'UTC'});
  txt(c,when,300,298,{size:36,maxW:700});
  if(s.store)txt(c,s.store,300,346,{w:600,size:28,color:CK.mute,maxW:700});
  txt(c,money(s.profit,o.hide,true),72,590,{w:'mono',size:136,color:s.profit<0?CK.neg:s.color,maxW:936});
  txt(c,'net profit',76,640,{w:600,size:28,color:CK.mute});
  const box=[['Sales',String(s.sales)],['Revenue',money(s.revenue,o.hide)],['Avg / sale',s.sales?money(s.profit/s.sales,o.hide):'–']];
  box.forEach(([l,v],i)=>{const x=72+i*316;panel(c,x,672,296,128,{r:22});txt(c,l,x+24,714,{w:600,size:24,color:CK.mute});txt(c,v,x+24,772,{size:44,maxW:250})});
  const t=(s.trend||[]).slice(-7);
  if(t.length>1){txt(c,'Last '+t.length+' days',72,846,{w:600,size:24,color:CK.mute});
   const top=Math.max(1,...t.map(d=>Math.abs(d[1]))),hasNeg=t.some(d=>d[1]<0),H=96,base=hasNeg?864+H/2:864+H,bw=936/t.length;
   t.forEach(([d,v],i)=>{const h=Math.max(4,Math.abs(v)/top*(hasNeg?H/2:H));const x=72+i*bw+10;
    rr(c,x,v<0?base:base-h,bw-20,h,8);c.fillStyle=d===s.to?(v<0?CK.neg:s.color):hexA(v<0?CK.neg:s.color,.35);c.fill();
    txt(c,new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'short',timeZone:'UTC'}),x+(bw-20)/2,990,{w:600,size:20,color:CK.mute,align:'center'})})}},
 async race(c,s,o){
  const ps=s.ps.slice(0,4),L=ps[0];
  if(s.tied||ps.length<2)txt(c,'DEAD EVEN',72,250,{w:'mono',size:64});
  else if(o.hide)txt(c,L.name.toUpperCase()+(s.won?' WINS':' LEADS'),72,250,{w:'mono',size:56,color:L.color,maxW:936});
  else{c.font=F(60,'mono');const a=L.name.toUpperCase()+(s.won?' WINS BY ':' LEADS BY ');txt(c,a,72,250,{w:'mono',size:56,color:L.color,maxW:600});
   c.font=F(56,'mono');const w=Math.min(600,c.measureText(a).width);txt(c,money(s.gap,o.hide),72+w,250,{w:'mono',size:56,color:CK.ink,maxW:936-w})}
  txt(c,'First to '+money(s.goal,false)+' net profit wins'+(s.stakes?' · '+s.stakes:''),72,300,{w:600,size:28,color:CK.mute,maxW:936});
  const each=Math.min(260,640/ps.length),top=340+(640-each*ps.length)/2;
  for(let i=0;i<ps.length;i++){const p=ps[i],y=top+i*each,img=await loadImg(p.art);
   photo(c,img,72,y+10,112,each-30,20,{text:initials2(p.name),size:40,color:p.color});
   txt(c,'#'+p.rank,210,y+60,{w:'mono',size:34,color:CK.mute});
   txt(c,p.name.toUpperCase(),290,y+60,{w:'mono',size:40,color:p.color,maxW:420});
   if(!o.hide)txt(c,money(p.net,false),1008,y+64,{size:56,align:'right',maxW:300});
   bar(c,210,y+90,798,22,o.hide?relPct(p,ps):p.pct,p.color);
   txt(c,o.hide?(s.tied||ps.length<2?'In the race':p.rank===1?'Everyone\'s chasing this one':'Bar is compared with '+L.name):p.pct.toFixed(1)+'% of '+money(s.goal,false)+(p.last7!=null?' · '+money(p.last7,false,true)+' last 7 days':''),210,y+146,{w:600,size:24,color:CK.mute,maxW:798})}},
 async taunt(c,s,o){
  if(o.hide)s={...s,line:hideText(s.line)};
  c.font=F(72);let size=72,lines=wrap(c,s.line,900);
  while(lines.length>4&&size>40){size-=4;c.font=F(size);lines=wrap(c,s.line,900)}
  const blockH=110+lines.length*size*1.2+70,y0=170+Math.max(0,(560-blockH)/2);
  txt(c,'“',72,y0+120,{w:'mono',size:120,color:s.color});
  lines.forEach((l,i)=>txt(c,l,90,y0+130+(i+1)*size*1.15,{size}));
  const yEnd=y0+130+lines.length*size*1.15;
  txt(c,'— '+s.name,90,yEnd+70,{w:'mono',size:34,color:s.color});
  const ps=s.ps,cols=ps.length>4?2:1,rows=Math.ceil(ps.length/cols),each=Math.min(80,256/rows),W=cols>1?450:936,top=984-rows*each,fs=Math.min(30,Math.round(each*.44)); // everyone, two columns past four players
  ps.forEach((p,i)=>{const x=72+Math.floor(i/rows)*486,y=top+i%rows*each;txt(c,p.name,x,y+fs-2,{size:fs,color:p.color,maxW:W*.62});
   txt(c,o.hide?ord(placeOf(p,i)):money(p.net,false),x+W,y+fs-2,{size:fs,align:'right',maxW:W*.36});bar(c,x,y+fs+8,W,Math.min(16,each*.2),o.hide?relPct(p,ps):p.pct,p.color)})},
 async week(c,s,o){
  txt(c,nice(s.from)+' – '+nice(s.to),72,250,{w:'mono',size:56,maxW:936});
  txt(c,'Monday to Sunday · '+s.ps.length+' players',72,300,{w:600,size:28,color:CK.mute});
  const ps=s.ps.slice(0,4),each=Math.min(160,460/ps.length),top=340+(460-each*ps.length)/2;
  ps.forEach((p,i)=>{const y=top+i*each-(each<130?9:0);panel(c,72,y+(each<130?9:0),936,each-18,{r:22}); // four rows are tighter: lift the text
   txt(c,p.name.toUpperCase(),104,y+52,{w:'mono',size:36,color:p.color,maxW:420});
   txt(c,'won '+p.won+' day'+(p.won===1?'':'s')+' · '+p.sales+' sale'+(p.sales===1?'':'s'),104,y+(each<130?88:96),{w:600,size:26,color:CK.mute});
   txt(c,money(p.profit,o.hide,true),976,y+80,{size:60,align:'right',color:p.profit<0?CK.neg:CK.ink,maxW:420})});
  if(s.best){panel(c,72,830,936,140,{r:22,stroke:hexA(CK.gold,.5),fill:'rgba(245,196,81,.07)'});
   txt(c,'BEST DAY OF THE WEEK',104,880,{size:24,color:CK.gold,ls:3});
   txt(c,s.best.name+' '+money(s.best.profit,o.hide,true)+' on '+new Date(s.best.date+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'long',timeZone:'UTC'}),104,940,{size:42,color:s.best.color,maxW:870})}},
 async player(c,s,o){
  panel(c,72,172,936,788,{r:36,stroke:hexA(s.color,.7),lw:4,fill:CK.panel});
  const g=c.createLinearGradient(0,172,0,960);g.addColorStop(0,hexA(s.color,.16));g.addColorStop(1,hexA(s.color,0));rr(c,72,172,936,788,36);c.fillStyle=g;c.fill();
  const img=await loadImg(s.art);photo(c,img,112,212,330,420,28,{text:initials2(s.name),size:110,color:s.color});
  txt(c,'#'+s.rank+' of '+s.n,480,258,{w:'mono',size:30,color:CK.mute});
  txt(c,s.name.toUpperCase(),480,330,{w:'mono',size:62,color:s.color,maxW:490});
  if(s.trash)txt(c,'“'+(o.hide?hideText(s.trash):s.trash)+'”',480,380,{w:600,size:28,color:CK.mute,maxW:490});
  if(o.hide){txt(c,s.rank===1?'In the lead':'In the hunt',480,494,{size:88,maxW:490});txt(c,'in the race to '+short(D.settings.goal),484,538,{w:600,size:26,color:CK.mute})}
  else{txt(c,money(s.net,false),480,494,{size:88,maxW:490});txt(c,'net profit',484,538,{w:600,size:26,color:CK.mute})}
  if(!o.hide)bar(c,480,572,490,20,s.pct,s.color);if(!o.hide)txt(c,s.pct.toFixed(1)+'% of '+short(D.settings.goal),480,624,{w:600,size:24,color:CK.mute});
  const st=[['Sales',String(s.sales)],['Avg / sale',s.sales?money(s.avg,o.hide):'–'],['Last 7 days',money(s.last7,o.hide,true)],['Live listings',(s.listings||0).toLocaleString()],['Badges',String(s.badges)],['Pace',s.finish?short(D.settings.goal)+' '+new Date(s.finish+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',year:'numeric',timeZone:'UTC'}):'–']];
  st.forEach(([l,v],i)=>{const x=112+(i%3)*292,y=666+Math.floor(i/3)*136;panel(c,x,y,272,116,{r:20,fill:CK.panel2});txt(c,l,x+22,y+42,{w:600,size:22,color:CK.mute});txt(c,v,x+22,y+90,{size:36,maxW:232})})},
 async milestone(c,s,o){
  const g=c.createRadialGradient(540,520,0,540,520,520);g.addColorStop(0,hexA(CK.gold,.22));g.addColorStop(1,hexA(CK.gold,0));c.fillStyle=g;c.fillRect(0,150,1080,850);
  txt(c,'★',540,400,{size:170,color:CK.gold,align:'center'});
  txt(c,o.hide?'MILESTONE':money(s.m,false).replace('.00',''),540,610,{w:'mono',size:170,color:CK.gold,align:'center',maxW:936});
  if(!o.hide)txt(c,s.label||'',540,700,{size:60,align:'center',maxW:936});
  txt(c,s.name+(s.first?' · first to claim it':'')+' · '+nice(s.date),540,o.hide?710:780,{w:600,size:36,color:s.color,align:'center',maxW:936});
  txt(c,(o.hide?'One step closer to ':'Milestone '+(s.idx||'')+' on the way to ')+usd0(D.settings.goal),540,o.hide?780:900,{w:600,size:26,color:CK.mute,align:'center'})},
 async badge(c,s,o){
  c.beginPath();c.arc(540,440,180,0,Math.PI*2);c.fillStyle='rgba(245,196,81,.08)';c.fill();c.lineWidth=5;c.strokeStyle=hexA(CK.gold,.6);c.stroke();
  txt(c,s.ic,540,505,{w:400,size:180,align:'center'});
  txt(c,(s.bname||'').toUpperCase(),540,730,{w:'mono',size:62,align:'center',maxW:936});
  c.font=F(36,600);wrap(c,o.hide&&/\$/.test(s.desc||'')?'':s.desc||'',860).slice(0,2).forEach((l,i)=>txt(c,l,540,800+i*46,{w:600,size:36,color:CK.mute,align:'center'}));
  txt(c,s.name+' · '+nice(s.date),540,930,{size:38,color:s.color,align:'center'})},
 async projection(c,s,o){
  txt(c,'ON PACE FOR '+short(D.settings.goal)+' BY',72,236,{size:30,color:CK.mute,ls:3});
  txt(c,s.finish?new Date(s.finish+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}):'No pace yet',72,330,{w:'mono',size:80,color:s.color,maxW:936});
  txt(c,s.name+' · '+(o.hide?'':money(s.pace,false)+'/day over the last 7 days · ')+(o.hide?'pace over the last 7 days':money(s.net,false)+' so far'),72,388,{w:600,size:28,color:CK.mute,maxW:936});
  const X=110,Y=440,Wd=880,Hd=470,ser=s.series||[];if(!ser.length)return;
  const d0=ser[0][0],dEnd=s.finish||ser[ser.length-1][0],span=Math.max(1,diff(d0,dEnd));
  const px=d=>X+diff(d0,d)/span*Wd,peak=Math.max(1,...ser.map(d=>d[1])),py=v=>Y+Hd-(o.hide&&v<s.goal?Math.max(0,v)/peak*.45:Math.max(0,v)/s.goal)*Hd; // hidden: the shape of the run so far, not its height
  c.strokeStyle='rgba(255,255,255,.08)';c.lineWidth=2;[0,.25,.5,.75,1].forEach(f=>{c.beginPath();c.moveTo(X,Y+Hd-f*Hd);c.lineTo(X+Wd,Y+Hd-f*Hd);c.stroke();if(!o.hide||f===1)txt(c,short(s.goal*f),X-14,Y+Hd-f*Hd+8,{w:600,size:20,color:CK.mute,align:'right'})});
  if(o.hide)txt(c,'Not to scale',X+Wd,Y+Hd-14,{w:600,size:20,color:CK.mute,align:'right'});
  c.setLineDash([10,10]);c.strokeStyle=hexA(CK.gold,.7);c.beginPath();c.moveTo(X,py(s.goal));c.lineTo(X+Wd,py(s.goal));c.stroke();
  const last=ser[ser.length-1];
  if(s.finish){c.strokeStyle=hexA(s.color,.6);c.beginPath();c.moveTo(px(last[0]),py(last[1]));c.lineTo(px(s.finish),py(s.goal));c.stroke()}
  c.setLineDash([]);c.strokeStyle=s.color;c.lineWidth=6;c.beginPath();ser.forEach(([d,v],i)=>i?c.lineTo(px(d),py(v)):c.moveTo(px(d),py(v)));c.stroke();
  c.beginPath();c.arc(px(last[0]),py(last[1]),10,0,Math.PI*2);c.fillStyle=s.color;c.fill();
  txt(c,nice(d0),X,Y+Hd+44,{w:600,size:22,color:CK.mute});txt(c,s.finish?niceY(s.finish):nice(last[0]),X+Wd,Y+Hd+44,{w:600,size:22,color:CK.mute,align:'right'})},
 async record(c,s,o){
  const img=await loadImg(s.art);photo(c,img,72,180,190,250,26,{text:initials2(s.name),size:72,color:s.color});
  txt(c,s.name.toUpperCase(),300,240,{w:'mono',size:46,color:s.color,maxW:700});
  txt(c,'set a new personal best',300,300,{w:600,size:34,color:CK.mute});
  txt(c,'🏆',72,600,{w:400,size:120});
  txt(c,s.title,230,560,{size:54,maxW:780});
  const val=s.kind==='day'?money(s.value,o.hide,true):s.kind==='sales'?s.value+' sales':s.value+' days';
  txt(c,val,72,790,{w:'mono',size:130,color:s.color,maxW:936});
  txt(c,(s.kind==='streak'?'Profitable days in a row, through ':'On ')+nice(s.date)+(s.prev!=null?' · previous best '+(s.kind==='day'?money(s.prev,o.hide,true):s.prev):''),72,870,{w:600,size:30,color:CK.mute,maxW:936})}
};

/* fill in name, color and picture from the live board when a spec only has the player id */
function resolveSpec(spec){
 const s={...spec},p=typeof PL!=='undefined'?PL.find(x=>x.id===s.pid):null;
 if(p){s.color=s.color||p.color;s.name=s.name||p.name;if(s.art===undefined)s.art=artOf(p)}
 s.color=s.color||CK.teal;
 if(s.ps)s.ps=s.ps.map(q=>{const pp=PL.find(x=>x.id===q.pid);return {...q,color:q.color||(pp&&pp.color)||CK.teal,art:q.art!==undefined?q.art:artOf(pp)}});
 return s}

async function drawCard(spec,size='square',scale=1,opts={}){
 opts={...opts,hide:!!(opts.hide||spec.hide)}; // a card sent with amounts hidden stays hidden in chat
 await fontsReady();
 const s=resolveSpec(spec),H=size==='story'?1920:1080,cv=document.createElement('canvas');
 cv.width=Math.round(1080*scale);cv.height=Math.round(H*scale);
 const c=cv.getContext('2d');c.scale(scale,scale);
 background(c,1080,H,s.type==='milestone'||s.type==='badge'?CK.gold:s.color||CK.coral);
 const mark=await loadImg('mark.png');
 if(size==='story'){
  if(mark)photo(c,mark,440,150,200,200,44);
  txt(c,'DROP LEAGUE',540,450,{w:'mono',size:72,align:'center'});
  txt(c,'Race to '+usd0(D.settings.goal)+' net profit',540,512,{w:600,size:34,color:CK.mute,align:'center'});
  c.save();c.translate(0,560);
  await header(c,s,null,true);await DRAW[s.type](c,s,opts);c.restore();
  txt(c,'Race to '+short(D.settings.goal)+(s.dayN?' · Day '+s.dayN:''),540,1760,{w:600,size:30,color:CK.mute,align:'center'});
  txt(c,'drop-league.netlify.app',540,1810,{w:600,size:30,color:CK.mute,align:'center'})}
 else{await header(c,s,mark);await DRAW[s.type](c,s,opts);footer(c,s)}
 return cv}

/* ---------- specs: snapshots built from the live board ---------- */
const raceDay=()=>Math.max(1,diff(D.settings.start,W.today)+1);
function dayRows(p){const m={};for(const st of p.stores)for(const r of st.rows){const o=m[r.date]||(m[r.date]={date:r.date,revenue:0,costs:0,fees:0,refunds:0,sales:0,profit:0});
 for(const k of ['revenue','costs','fees','refunds','sales','profit'])o[k]=cents(o[k]+r[k])}
 return Object.values(m).sort((a,b)=>a.date<b.date?-1:1)}
function specDay(p,date){const days=dayRows(p);const i=date?days.findIndex(d=>d.date===date):days.length-1;if(i<0)return null;const d=days[i];
 return {type:'day',pid:p.id,name:p.name,from:d.date,to:d.date,days:1,profit:r2(d.profit),sales:d.sales,revenue:r2(d.revenue),
  store:p.stores.length===1?p.stores[0].name:plural(p.stores.length,'store'),trend:days.slice(Math.max(0,i-6),i+1).map(x=>[x.date,r2(x.profit)]),dayN:raceDay()}}
const snap=p=>({pid:p.id,name:p.name,net:r2(p.net),pct:Math.max(0,Math.min(100,p.net/D.settings.goal*100)),rank:p.rank,last7:r2(p.last7)});
function specRace(){const ps=PL.map(snap),tied=PL.length>1&&PL[1].rank===1;
 return {type:'race',ps,tied,...(CHAMP?{won:true}:{}),gap:PL.length>1?r2(PL[0].net-PL[1].net):0,goal:D.settings.goal,stakes:D.settings.stakes||'',dayN:raceDay()}}
function badgeCount(p){return (window.BROWS||[]).filter(r=>r.got.some(o=>o.x.id===p.id)).length}
function specPlayer(p){return {type:'player',pid:p.id,name:p.name,rank:p.rank,n:PL.length,net:r2(p.net),pct:Math.max(0,Math.min(100,p.net/D.settings.goal*100)),sales:p.sales,avg:r2(p.avg),
 last7:r2(p.last7),listings:p.listings,badges:badgeCount(p),finish:p.finish||null,trash:p.pr.trash||'',dayN:raceDay()}}
function specMilestone(p,m){const ms=D.settings.milestones||[],first=isFirst(p,m);
 return {type:'milestone',pid:p.id,name:p.name,m,label:MSN[m]||'',date:p.hit[m],first,idx:(ms.indexOf(m)+1)+' of '+ms.length,dayN:raceDay()}}
function specBadge(p,row,date){return {type:'badge',pid:p.id,name:p.name,ic:row.ic,bname:row.name,desc:row.desc,date,dayN:raceDay()}}
function specProjection(p){const ser=p.series,k=Math.max(1,Math.ceil(ser.length/60));
 return {type:'projection',pid:p.id,name:p.name,net:r2(p.net),pct:Math.max(0,Math.min(100,p.net/D.settings.goal*100)),pace:r2(p.pace),finish:p.finish||null,goal:D.settings.goal,
  series:ser.filter((x,i)=>i%k===0||i===ser.length-1).map(([d,v])=>[d,r2(v)]),dayN:raceDay()}}
function weekStartOf(iso){const d=new Date(iso+'T12:00:00Z'),dow=(d.getUTCDay()+6)%7;return add(iso,-dow)}
function specWeek(ws){const we=add(ws,6),dates=[];for(let d=ws;d<=we;d=add(d,1))dates.push(d);
 const ps=PL.map(p=>{const dr=Object.fromEntries(dayRows(p).map(x=>[x.date,x]));let profit=0,sales=0,any=false;
  dates.forEach(d=>{if(dr[d]){profit+=dr[d].profit;sales+=dr[d].sales;any=true}});return {pid:p.id,name:p.name,color:p.color,profit:r2(profit),sales,won:0,any,dr}});
 if(!ps.some(p=>p.any))return null;
 let best=null;
 dates.forEach(d=>{const v=ps.filter(p=>p.dr[d]).map(p=>({p,v:p.dr[d].profit})),win=dayResult(d).win;if(win)ps.find(p=>p.pid===win.id).won++;
  v.forEach(o=>{if(!best||o.v>best.profit)best={name:o.p.name,color:o.p.color,date:d,profit:r2(o.v)}})});
 ps.sort((a,b)=>b.profit-a.profit);
 return {type:'week',from:ws,to:we,ps:ps.map(({dr,any,...r})=>r),best:best&&best.profit>0?best:null,dayN:raceDay()}}
function records(p){const days=dayRows(p);if(days.length<3)return [];const last=days[days.length-1],prev=days.slice(0,-1),out=[];
 const pmax=Math.max(...prev.map(d=>d.profit));if(last.profit>0&&last.profit>pmax+0.004)out.push({type:'record',pid:p.id,name:p.name,kind:'day',title:'Biggest day ever',value:r2(last.profit),date:last.date,prev:pmax>0?r2(pmax):null,dayN:raceDay()});
 const smax=Math.max(...prev.map(d=>d.sales));if(last.sales>0&&last.sales>smax)out.push({type:'record',pid:p.id,name:p.name,kind:'sales',title:'Most sales in a day',value:last.sales,date:last.date,prev:smax||null,dayN:raceDay()});
 let run=0,best=0,cur=0,prevD=null;for(const d of days){const cont=prevD&&add(prevD,1)===d.date;run=d.profit>0?(cont?run+1:1):0;best=Math.max(best,run);prevD=d.date}cur=run;
 const before=(()=>{let r=0,b=0,pd=null;for(const d of prev){const cont=pd&&add(pd,1)===d.date;r=d.profit>0?(cont?r+1:1):0;b=Math.max(b,r);pd=d.date}return b})();
 if(cur>=3&&cur>before)out.push({type:'record',pid:p.id,name:p.name,kind:'streak',title:'Longest profit streak',value:cur,date:last.date,prev:before||null,dayN:raceDay()});
 return out}
function tauntLines(me){
 if(!me||PL.length<2)return [];
 const others=PL.filter(p=>p.id!==me.id),rival=me.rank===1?others.slice().sort((a,b)=>b.net-a.net)[0]:PL.find(p=>p.rank===1&&p.id!==me.id)||others[0];
 const gap=me.net-rival.net,out=[],y=add(W.today,-1);
 const myY=me.byDay[y],rvWeek=Object.entries(rival.byDay).filter(([d])=>d>add(y,-7)&&d<=y).reduce((t,[,v])=>t+v,0);
 if(Math.abs(gap)<0.005)out.push('Dead even with '+rival.name+'. Not for long.');
 const run=!CHAMP; // no pace talk once the race is over
 if(gap>0){out.push('Up '+usd(gap)+' on you, '+rival.name+'. Tab\'s on you.');
  if(run&&rival.pace>me.pace&&rival.pace>0)out.push('At your pace you catch me in '+Math.ceil(gap/(rival.pace-me.pace))+' days, '+rival.name+'. Good luck.');
  else if(run)out.push('At your pace you never catch me, '+rival.name+'.')}
 if(gap<0){out.push('Enjoy the lead, '+rival.name+'. I\'m only '+usd(-gap)+' back.');
  if(run&&me.pace>rival.pace&&me.pace>0)out.push('My pace beats yours. I pass you in '+Math.ceil(-gap/(me.pace-rival.pace))+' days.')}
 if(myY>0&&myY>rvWeek)out.push('I made more yesterday than you did all week, '+rival.name+'.');
 if(myY>0&&rival.byDay[y]!==undefined&&myY>rival.byDay[y])out.push('Won yesterday. '+usd(myY)+' to your '+usd(rival.byDay[y])+'.');
 const mb=badgeCount(me),rb=badgeCount(rival);if(mb>rb)out.push(mb+' badges to your '+rb+', '+rival.name+'. Catch up.');
 const ms=(D.settings.milestones||[]).filter(m=>isFirst(me,m)).pop();
 if(ms)out.push('First to '+short(ms)+'. Remember that.');
 if(me.sales>rival.sales)out.push(me.sales+' sales to your '+rival.sales+'. Keep listing, '+rival.name+'.');
 return out}

/* ---------- the share / send window ---------- */
let CARD_URL=null;
async function openCard(spec,o={}){
 const dlg=$('#modal');if(!dlg)return;
 const st={size:'square',hide:!!spec.hide,line:0};
 const lines=spec.type==='taunt'?(o.lines||[spec.line]):null;
 const canSend=o.send&&ME&&!LOCKED();
 dlg.innerHTML='<div class="mform cardm"><div class="mhead"><h3>'+esc(CARD_LABEL[spec.type])+'</h3><button class="x" type="button" aria-label="Close">×</button></div>'
  +'<div class="cprev"><img id="cimg" style="visibility:hidden" alt="'+esc(CARD_LABEL[spec.type])+' card preview"><span class="cload">Drawing…</span></div>'
  +(lines&&lines.length>1?'<label class="sr" for="cline">Line</label><select id="cline">'+lines.map((l,i)=>'<option value="'+i+'">'+esc(l)+'</option>').join('')+'</select>':'')
  +'<div class="ctools"><div class="seg2" role="group" aria-label="Size"><button type="button" data-sz="square" aria-pressed="true">Square</button><button type="button" data-sz="story" aria-pressed="false">Story</button></div>'
  +'<label class="tgl"><input type="checkbox" id="chide"'+(spec.hide?' checked disabled':'')+'> Hide $ amounts</label></div>'
  +'<div class="mfoot cbtns">'+(canSend?'<button class="go" type="button" id="csend">Send to chat</button>':'')
  +'<button class="'+(canSend?'pill':'go')+'" type="button" id="cshare">'+(navigator.canShare?'Share / Save':'Download image')+'</button>'
  +(navigator.canShare?'<button class="pill ghost dl" type="button" id="csave" aria-label="Download image" title="Download image"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/></svg></button>':'')+'</div>'
  +'<p class="note cnote">'+(canSend?'Only league players can see the chat. ':'')+'Shared images go wherever you send them; turn on "Hide $ amounts" for public posts.</p></div>';
 if(!dlg.open)dlg.showModal();
 dlg.querySelector('.x').onclick=closeModal;
 const cur=()=>{const s=lines?{...spec,line:lines[st.line]}:spec;return st.hide?{...s,hide:true,...(s.type==='taunt'?{line:hideText(s.line)}:{})}:s};
 let busy=0;
 const draw=async()=>{const n=++busy;$('.cload').hidden=false;const cv=await drawCard(cur(),st.size,1,{hide:st.hide});if(n!==busy)return;
  if(CARD_URL)URL.revokeObjectURL(CARD_URL);const b=await new Promise(r=>cv.toBlob(r,'image/png'));CARD_URL=URL.createObjectURL(b);
  const im=$('#cimg');im.src=CARD_URL;im.className=st.size;im.style.visibility='';$('.cload').hidden=true;dlg._blob=b};
 dlg.querySelectorAll('[data-sz]').forEach(b=>b.onclick=()=>{st.size=b.dataset.sz;dlg.querySelectorAll('[data-sz]').forEach(x=>x.setAttribute('aria-pressed',x===b));draw()});
 const cl=$('#cline');
 $('#chide').onchange=e=>{st.hide=e.target.checked;if(cl)[...cl.options].forEach((q,i)=>q.textContent=st.hide?hideText(lines[i]):lines[i]);draw()};
 if(cl)cl.onchange=()=>{st.line=+cl.value;draw()};
 const fname=()=>'Drop League '+CARD_LABEL[spec.type]+' '+dayET()+(st.size==='story'?' story':'')+'.png';
 const download=()=>{const a=document.createElement('a');a.href=CARD_URL;a.download=fname();document.body.appendChild(a);a.click();a.remove()};
 $('#cshare').onclick=async()=>{if(!dlg._blob)return;const f=new File([dlg._blob],fname(),{type:'image/png'});
  if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f]})}catch(e){}}else download()};
 const sv=$('#csave');if(sv)sv.onclick=download;
 const sd=$('#csend');if(sd)sd.onclick=async()=>{sd.disabled=true;try{const s=cur();await api('chat',{card:s,text:s.type==='taunt'?s.line:''});closeModal();toast('Sent to chat.');await loadChat();if(typeof WR!=='undefined'&&WR)return; // Wrapped covers the chat: stay in it
  if(!CHAT_OPEN)openChat();else renderChat(true)}catch(e){toast(e.message)}finally{sd.disabled=false}};
 draw();
}

/* ---------- chat: "+" menu of cards ---------- */
function cardMenu(){
 const me=meP();if(!me)return openModal('login');
 const dlg=$('#modal'),y=add(W.today,-1),lines=tauntLines(me),recs=records(me),dayS=specDay(me),proj=specProjection(me);
 const ws=weekStartOf(add(W.today,-7)),wk=specWeek(weekStartOf(y))||specWeek(ws);
 const items=[
  ['day','📈','My day',dayS?'Your latest day: '+nice(dayS.to)+' · '+usd(dayS.profit,2):'Nothing reported yet',dayS?()=>openCard(dayS,{send:true}):null],
  ['race','🏁','The race','Everyone\'s progress to the goal and the gap',()=>openCard(specRace(),{send:true})],
  ['taunt','🗯️','Trash talk',lines.length?plural(lines.length,'line')+' that are true today':'Needs a rival with numbers',lines.length?()=>openCard({...specRace(),type:'taunt',pid:me.id,name:me.name,line:lines[0]},{send:true,lines}):null],
  ['player','🃏','Player card','Your stats as a trading card',()=>openCard(specPlayer(me),{send:true})],
  ['projection','🔮','Projection',me.finish?'On pace for '+niceY(me.finish):'Needs a profitable week first',me.finish?()=>openCard(proj,{send:true}):null],
  ['week','🗓️','Weekly wrap',wk?nice(wk.from)+' – '+nice(wk.to):'No numbers this week yet',wk?()=>openCard(wk,{send:true}):null],
  ['record','🏆','Personal best',recs.length?recs.map(r=>r.title).join(' · '):'Shows up when your latest day sets a record',recs.length?()=>openCard(recs[0],{send:true}):null]];
 dlg.innerHTML='<div class="mform"><div class="mhead"><h3>Send a card</h3><button class="x" type="button" aria-label="Close">×</button></div><div class="cmenu">'
  +items.map(([k,ic,t,d,fn],i)=>'<button type="button" class="citem" data-i="'+i+'"'+(fn?'':' disabled')+'><span class="ic" aria-hidden="true">'+ic+'</span><span><b>'+t+'</b><small>'+esc(d)+'</small></span></button>').join('')
  +'</div><p class="note cnote">Badges, milestones and the Monday weekly wrap post themselves.</p></div>';
 if(!dlg.open)dlg.showModal();dlg.querySelector('.x').onclick=closeModal;
 dlg.querySelectorAll('.citem').forEach(b=>b.onclick=()=>{const fn=items[+b.dataset.i][4];if(fn)fn()});
}

/* ---------- chat thumbnails ---------- */
const THUMB=new Map();
function fillCardThumbs(root){
 root.querySelectorAll('img[data-cid]').forEach(img=>{const id=img.dataset.cid,m=CHAT.find(x=>x.id===id);if(!m||!m.card)return;
  if(THUMB.has(id)){img.src=THUMB.get(id);return}
  drawCard(m.card,'square',.45).then(cv=>{const u=cv.toDataURL('image/png');THUMB.set(id,u);img.src=u})});
 root.querySelectorAll('[data-open-card]').forEach(b=>b.onclick=()=>{const m=CHAT.find(x=>x.id===b.dataset.openCard);if(m&&m.card)openCard(m.card,{send:false})});
}

/* ---------- automatic posts: badges, first-to milestones, Monday weekly wrap ---------- */
const AUTO_FROM='2026-12-05';
let AUTO_BUSY=false;
async function autoPost(){
 if(AUTO_BUSY||!ME||LOCKED()||!PL.length)return;AUTO_BUSY=true;
 try{
  let done=[];try{done=JSON.parse(localStorage.getItem('dl-auto')||'[]')}catch(e){}if(!Array.isArray(done))done=[];
  const todo=[],recent=d=>d>=AUTO_FROM&&d>=add(W.today,-7); // old news stays quiet
  for(const m of D.settings.milestones||[]){if(m===D.settings.goal&&!(CHAMP&&CHAMP.ok))continue; // a win is announced once it's final
   for(const p of PL.filter(p=>isFirst(p,m)))if(recent(p.hit[m]))todo.push(['ms:'+m+':'+p.id,specMilestone(p,m),p.name+' hit '+short(m)+' first: '+(MSN[m]||'')])}
  for(const r of window.BROWS||[])for(const o of r.got)if(recent(o.d))todo.push(['bd:'+r.name+':'+o.x.id,specBadge(o.x,r,o.d),o.x.name+' unlocked '+r.name]);
  // last week's wrap waits for every racing store's Sunday, but no longer than Wednesday
  const ws=weekStartOf(add(W.today,-7)),sun=add(ws,6);
  if(recent(sun)&&(!dayResult(sun).wait.length||diff(sun,W.today)>=3)){const wk=specWeek(ws);if(wk)todo.push(['wk:'+ws,wk,'Weekly wrap: '+nice(ws)+' – '+nice(add(ws,6))])}
  // keyed by player, so if a correction changes the winner the real one gets a post too. Dated by the last report that could have decided it.
  const champ=CHAMP&&CHAMP.ok&&PL.find(p=>p.id===CHAMP.id);
  if(champ&&typeof specWrapped==='function'&&recent([CHAMP.date,...LOG.filter(r=>r.from<=CHAMP.date).map(r=>dayET(new Date(r.at)))].sort().pop()))todo.push(['wr:s'+D.settings.season+':'+champ.id,specWrapped(),'🏆 Season '+D.settings.season+' Wrapped is out. '+champ.name+' takes it. Watch it: drop-league.netlify.app/#wrapped']);
  let posted=0,bad=0;
  for(const [key,card,text] of todo){if(done.includes(key))continue;
   try{await api('chat',{key,card,text});done.push(key);posted++}catch(e){if(++bad>2)break}}
  try{localStorage.setItem('dl-auto',JSON.stringify(done.slice(-500)))}catch(e){}
  if(posted)loadChat();
 }finally{AUTO_BUSY=false}
}
