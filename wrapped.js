/* Season Wrapped: a story-style recap of the season, plus a shareable card.
   Final once someone reaches the goal; before that it plays as "the season so far". Everything is computed in the browser. */
let WR_PENDING=false,WR=null;

function wrapStats(){
 const S=D.settings,P=PL.slice(),champ=CHAMP&&P.find(p=>p.id===CHAMP.id)||null,lead=champ||P[0],end=champ?CHAMP.date:W.end; // a finished season stops at the winning date
 const ps=P.map(p=>{const days=dayRows(p).filter(d=>d.date<=end);let best=null,run=0,streak=0,pd=null;
  for(const d of days){if(!best||d.profit>best.profit)best=d;const cont=pd&&add(pd,1)===d.date;run=d.profit>0?(cont?run+1:1):0;streak=Math.max(streak,run);pd=d.date}
  return {p,best:best&&best.profit>0.004?best:null,streak,sales:days.reduce((t,d)=>t+d.sales,0),crowns:(p.crownWeeks||[]).filter(w=>add(w,6)<=end).length,
   badges:(window.BROWS||[]).filter(r=>r.got.some(o=>o.x.id===p.id&&(!champ||o.d<=end))).length,
   firsts:(S.milestones||[]).filter(m=>isFirst(p,m)).length,
   chat:CHAT_COUNTS?CHAT_COUNTS[p.id]||0:(CHAT||[]).filter(m=>m.pid===p.id&&!m.system).length}});
 const top=(k)=>ps.slice().sort((a,b)=>(b[k]||0)-(a[k]||0))[0];
 const big=ps.filter(x=>x.best).sort((a,b)=>b.best.profit-a.best.profit)[0]||null;
 const crown=top('crowns'),streak=top('streak'),loud=top('chat');
 const rxn=m=>Object.values(m.reactions||{}).reduce((t,a)=>t+a.length,0);
 const msg=(CHAT||[]).filter(m=>!m.system&&m.text&&rxn(m)>0).sort((a,b)=>rxn(b)-rxn(a)||b.at-a.at)[0]||null;
 return {S,P,champ,lead,final:!!champ,ps,big,crown:crown&&crown.crowns?crown:null,streak:streak&&streak.streak>1?streak:null,
  loud:loud&&loud.chat?loud:null,msg,rxn,tab:champ?P.filter(p=>p!==champ):P.length>1?P.slice(1):[],
  totalNet:cents(P.reduce((t,p)=>t+p.net,0)),totalSales:ps.reduce((t,x)=>t+x.sales,0),days:Math.max(1,diff(S.start,champ?end:W.today)+1)}}

/* ---------- shareable card ---------- */
CARD_LABEL.wrapped='Season Wrapped';
function specWrapped(){const w=wrapStats(),L=w.lead;
 return {type:'wrapped',pid:L.id,name:L.name,final:w.final,season:w.S.season,net:r2(L.net),date:L.crossed||null,dn:L.crossed?diff(L.d1||w.S.start,L.crossed)+1:null,
  ps:w.ps.map(({p,crowns})=>({pid:p.id,name:p.name,net:r2(p.net),crowns})),
  big:w.big?{name:w.big.p.name,profit:r2(w.big.best.profit),date:w.big.best.date}:null,
  tab:w.tab.map(p=>p.name),stakes:w.S.stakes||'',dayN:w.days}}
DRAW.wrapped=async function(c,s,o){
 const img=await loadImg(s.art);photo(c,img,72,176,200,262,26,{text:initials2(s.name),size:72,color:s.color});
 txt(c,'SEASON '+(s.season||1)+(s.final?' WRAPPED':' SO FAR'),304,222,{size:28,color:CK.gold,ls:4});
 txt(c,s.name.toUpperCase(),304,296,{w:'mono',size:60,color:s.color,maxW:700});
 txt(c,s.final?'Champion · hit '+short(D.settings.goal)+' '+niceY(s.date)+(s.dn?' · Day '+s.dn:''):'Leading after '+(s.dayN||'?')+' days',304,346,{w:600,size:30,color:CK.mute,maxW:700});
 txt(c,money(s.net,o.hide),304,432,{size:84,maxW:700});
 const rows=s.ps.slice(0,4),y0=478;
 rows.forEach((p,i)=>{const y=y0+i*78;panel(c,72,y,936,64,{r:16,fill:i===0?hexA(p.color,.14):CK.panel,stroke:i===0?hexA(p.color,.5):CK.line});
  txt(c,String(i+1),104,y+44,{w:'mono',size:28,color:CK.mute});
  txt(c,p.name.toUpperCase(),156,y+44,{w:'mono',size:28,color:p.color,maxW:420});
  if(p.crowns)txt(c,'👑 '+p.crowns,690,y+43,{size:26,color:CK.gold});
  txt(c,money(p.net,o.hide),976,y+45,{size:34,align:'right',color:p.net<0?CK.neg:CK.ink})});
 const yb=Math.max(810,y0+rows.length*78+14);
 panel(c,72,yb,456,168,{r:22,stroke:hexA(CK.gold,.45),fill:'rgba(245,196,81,.06)'});
 txt(c,'BIGGEST DAY',100,yb+48,{size:22,color:CK.gold,ls:3});
 if(s.big){txt(c,money(s.big.profit,o.hide,true),100,yb+104,{size:46,maxW:400});txt(c,s.big.name+' · '+nice(s.big.date),100,yb+144,{w:600,size:24,color:CK.mute,maxW:400})}
 else txt(c,'Still waiting',100,yb+104,{size:40,color:CK.mute});
 panel(c,552,yb,456,168,{r:22,stroke:hexA(CK.coral,.45),fill:'rgba(255,107,74,.06)'});
 txt(c,s.final?'THE TAB':'TAB IF IT ENDED NOW',580,yb+48,{size:22,color:CK.coral,ls:3});
 txt(c,s.tab.length?s.tab.join(' & '):'Nobody yet',580,yb+104,{size:42,maxW:400});
 if(s.stakes)txt(c,s.stakes,580,yb+144,{w:600,size:22,color:CK.mute,maxW:400})};

/* ---------- emotes: the pixel characters dance (whole-sprite moves + pixel props) ---------- */
const EMOTES=[['stepback','🏀','Step-back three'],['shuffle','🕺','Shuffle'],['griddy','🦶','Griddy'],['moonwalk','🌙','Moonwalk'],['spin','🌀','Victory spin'],['hype','🙌','Hype jump']];
const BALL=['..OOO..','.OOKOO.','OKOKOKO','OOOKOOO','OKOKOKO','.OOKOO.','..OOO..'];
const HOOP=['........GGG.','........WWW.','........WRW.','........WWW.','RRRRRRRRRWW.','.W.W.W.W.G..','..W.W.W..G..','.W.W.W...G..','..W.W....G..','.........G..','.........G..','.........G..'];
// frameless figure (no card), crown on top if they hold it; photo/initials players keep their avatar
const fig=p=>p.art?'<span class="wfig"><img src="'+esc(p.art)+'" alt="'+esc(p.name)+'">'+(p.crown?sprite(CROWN,'crown','Weekly crown'):'')+'</span>':avatar(p,'art');
const emo=(p,kind)=>'<span class="emo e-'+kind+'">'+fig(p)+'</span>';
function court(p){ // step-back jumper: dribble, step back, rise, splash
 return '<div class="court" style="--pc:'+p.color+'">'+emo(p,'stepback')
  +'<span class="ballx"><span class="bally">'+sprite(BALL,'ball','Basketball')+'</span></span>'+sprite(HOOP,'hoop','Hoop')+'<b class="splash">SPLASH</b></div>'}
function setEmote(root,kind){root.querySelectorAll('.emo').forEach((e,i)=>{e.className='emo e-'+kind;e.style.animationDelay=(i*0.12)+'s'});
 root.querySelectorAll('.emopick button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.emote===kind))}

/* ---------- story slides ---------- */
const wfmt=v=>usd(v);
function wslides(w){const L=w.lead,out=[];
 out.push({c:CK.gold,h:'<div class="wk">Drop League · Season '+w.S.season+'</div><div class="wbig">WRAPPED</div>'
  +'<p class="wsub">'+(w.final?'The race is over. Here\'s how it went down.':'The season so far, '+w.days+' days in. Nobody\'s hit '+short(w.S.goal)+' yet.')+'</p>'
  +'<div class="wrow">'+w.P.map((p,i)=>'<span class="wface" style="--pc:'+p.color+'">'+emo(p,['shuffle','griddy','hype','moonwalk'][i%4])+'</span>').join('')+'</div>'});
 out.push({c:L.color,h:'<div class="wk">'+(w.final?'Champion':'Leading the race')+'</div><div class="whero" style="--pc:'+L.color+'">'+court(L)+'</div>'
  +'<div class="wname" style="color:'+L.color+'">'+esc(L.name)+'</div><div class="wmoney" data-count="'+L.net+'">'+wfmt(0)+'</div>'
  +'<p class="wsub">'+(w.final?'Hit '+usd0(w.S.goal)+' on '+niceY(L.crossed)+'.':(L.net/w.S.goal*100).toFixed(1)+'% of the way to '+usd0(w.S.goal)+'.')+'</p>'});
 out.push({c:CK.teal,k:'stand',h:'<div class="wk">Final standings'+(w.final?'':' (for now)')+'</div><ol class="wstand">'+w.P.map((p,i)=>'<li style="--pc:'+p.color+';animation-delay:'+(0.15+i*0.18)+'s"><b>'+(i+1)+'</b>'+face(p,'mini')
  +'<span class="n">'+esc(p.name)+'</span><span class="v" data-count="'+p.net+'">'+wfmt(0)+'</span><i style="width:'+Math.max(2,Math.min(100,p.net/w.S.goal*100))+'%"></i></li>').join('')+'</ol>'
  +'<p class="wsub">'+w.totalSales.toLocaleString()+' sales and '+usd(w.totalNet)+' profit between you.</p>'});
 if(w.big){const b=w.big;out.push({c:b.p.color,k:'big',h:'<div class="wk">Biggest single day</div><div class="wmoney" style="color:'+b.p.color+'" data-count="'+b.best.profit+'" data-sign="1">'+wfmt(0)+'</div>'
  +'<div class="wname">'+esc(b.p.name)+'</div><p class="wsub">'+new Date(b.best.date+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',timeZone:'UTC'})+' · '+plural(b.best.sales,'sale')+'</p>'
  +'<div class="wmini">'+w.ps.filter(x=>x.best&&x!==b).map(x=>'<span style="color:'+x.p.color+'">'+esc(x.p.name)+' '+usd(x.best.profit)+'</span>').join('')+'</div>'})}
 if(w.crown){out.push({c:CK.gold,k:'crown',h:'<div class="wk">Weekly crowns</div><div class="wemoji">👑</div><div class="wname" style="color:'+w.crown.p.color+'">'+esc(w.crown.p.name)+'</div>'
  +'<p class="wsub">Won '+plural(w.crown.crowns,'week')+' on profit.</p><div class="wmini">'+w.ps.map(x=>'<span style="color:'+x.p.color+'">'+esc(x.p.name)+' '+x.crowns+'</span>').join('')+'</div>'})}
 if(w.streak){out.push({c:CK.coral,k:'streak',h:'<div class="wk">Longest heater</div><div class="wemoji">🔥</div><div class="wmoney" style="color:'+w.streak.p.color+'">'+w.streak.streak+' days</div>'
  +'<div class="wname">'+esc(w.streak.p.name)+'</div><p class="wsub">Profitable days in a row.</p>'})}
 if(w.msg||w.loud){const m=w.msg,mp=m&&PL.find(p=>p.id===m.pid);
  out.push({c:CK.teal,k:'chat',h:'<div class="wk">Trash talk of the season</div>'
   +(m?'<blockquote class="wq" style="--pc:'+(mp?mp.color:CK.teal)+'">“'+chatText(m.text)+'”<cite>'+esc(mp?mp.name:m.pid)+' · '+nice(dayOfMs(m.at))+'</cite><span class="wrx">'+Object.entries(m.reactions||{}).filter(([,a])=>a.length).map(([k,a])=>k+' '+a.length).join('  ')+'</span></blockquote>':'')
   +(w.loud?'<p class="wsub">Loudest in chat: <b style="color:'+w.loud.p.color+'">'+esc(w.loud.p.name)+'</b>, '+plural(w.loud.chat,'message')+'.</p>':'')})}
 out.push({c:CK.coral,k:'tab',h:'<div class="wk">'+(w.final?'The tab':'If it ended today')+'</div><div class="wemoji">🍻</div>'
  +(w.tab.length?'<div class="wrow wsad">'+w.tab.map(p=>'<span class="wface" style="--pc:'+p.color+'">'+emo(p,'sad')+'</span>').join('')+'</div>':'')
  +'<div class="wname">'+(w.tab.length?w.tab.map(p=>'<span style="color:'+p.color+'">'+esc(p.name)+'</span>').join(' & '):'Nobody')+'</div>'
  +'<p class="wsub">'+esc(w.S.stakes||'Loser pays the tab')+'.'+(w.final?' Pay up.':' Still time to fix that.')+'</p>'});
 out.push({c:CK.gold,end:true,h:'<div class="wk">That\'s the season'+(w.final?'':' so far')+'</div><div class="wbig sm">GG</div>'
  +'<div class="wrow wgg">'+w.P.map((p,i)=>'<span class="wface" style="--pc:'+p.color+'">'+emo(p,'shuffle')+'</span>').join('')+'</div>'
  +'<div class="emopick" role="group" aria-label="Emotes">'+EMOTES.filter(e=>e[0]!=='stepback').map(e=>'<button type="button" class="pill ghost" data-emote="'+e[0]+'" aria-pressed="'+(e[0]==='shuffle')+'">'+e[1]+' '+e[2]+'</button>').join('')+'</div>'
  +'<div class="wbtns"><button class="go" type="button" data-wshare>Share Wrapped card</button><button class="pill" type="button" data-wreplay>Watch again</button></div>'});
 // the leader shows up on every slide with its own move and a line
 const own=x=>x&&x.p===L,M={stand:['hype',w.final?'Top of the board.':'Top of the board. For now.'],
  big:['spin',own(w.big)?'Light work.':'I\'ll top that.'],crown:['griddy',own(w.crown)?'Heavy is the head.':'Mine next week.'],
  streak:['moonwalk',own(w.streak)?'Can\'t cool down.':'Watch this.'],chat:['shuffle','Say it again.'],tab:['taunt',w.final?'Thanks for dinner.':'Drinks on you?']};
 out.forEach(s=>{const m=M[s.k];if(m)s.h+='<div class="wmascot" style="--pc:'+L.color+'">'+emo(L,m[0])+'<span class="wbubble">'+esc(m[1])+'</span></div>'});
 return out}
const dayOfMs=ms=>new Date(ms).toLocaleDateString('en-CA',{timeZone:TZ});

// Wrapped sits on its own #wrapped history entry, so the browser's Back button closes it. A page that was opened
// straight from a #wrapped link has nothing of ours underneath, so put the scoreboard there first.
let WR_DIRECT=location.hash==='#wrapped'&&!(history.state&&history.state.wr);
addEventListener('hashchange',()=>{WR_DIRECT=false;if(WR&&location.hash!=='#wrapped'){closeModal();closeWrapped(true)}});
async function openWrapped(){
 if(!D||!PL.length){WR_PENDING=true;return}
 if(LOCKED()){openModal('login');return}
 if(WR_DIRECT&&location.hash==='#wrapped'){history.replaceState(null,'',location.pathname+location.search);history.pushState({wr:1},'','#wrapped')}
 WR_DIRECT=false;const from=WR?WR.from:document.activeElement;
 if(ME&&!CHAT.length){try{await loadChat()}catch(e){}}
 closeWrapped(true);const w=wrapStats(),sl=wslides(w);
 const el=document.createElement('div');el.className='wr';el.id='wrapped';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Season Wrapped');
 el.innerHTML='<div class="wbars">'+sl.map(()=>'<i><b></b></i>').join('')+'</div><button class="x wx" type="button" aria-label="Close Wrapped">×</button>'
  +'<div class="wstage">'+sl.map((s,i)=>'<section class="wsl" style="--wc:'+s.c+'" aria-hidden="true" data-i="'+i+'">'+s.h+'</section>').join('')+'</div>'
  +'<button class="wnav prev" type="button" aria-label="Previous"></button><button class="wnav next" type="button" aria-label="Next"></button>';
 document.body.appendChild(el);document.body.classList.add('wr-open');
 el.tabIndex=-1;WR={el,i:-1,n:sl.length,t:null,paused:false,sl,from};
 el.querySelector('.wx').onclick=()=>closeWrapped();
 el.querySelector('.prev').onclick=()=>wgo(WR.i-1);el.querySelector('.next').onclick=()=>wgo(WR.i+1);
 el.addEventListener('click',e=>{const em=e.target.closest('[data-emote]');if(em){setEmote(em.closest('.wsl'),em.dataset.emote);return}if(e.target.closest('[data-wshare]')){openCard(specWrapped(),{send:true})}if(e.target.closest('[data-wreplay]')){wgo(0);el.focus({preventScroll:true});return}
  if(e.target.closest('.wsl')&&!e.target.closest('button,a'))wgo(WR.i+(e.clientX<innerWidth*.3?-1:1))}); // slides lie on top of the prev/next buttons so they can scroll
 el.addEventListener('pointerdown',e=>{if(e.target.closest('.wnav,.wsl')&&!e.target.closest('button:not(.wnav),a')){WR.paused=true;el.classList.add('paused')}});
 const resume=()=>{if(WR&&WR.paused){WR.paused=false;el.classList.remove('paused')}};el.addEventListener('pointerup',resume);el.addEventListener('pointercancel',resume);
 wgo(0);setTimeout(()=>{if(WR&&WR.el===el&&!$('#modal').open)el.focus({preventScroll:true})},50)}
const WR_MS=6500;
function wgo(i){if(!WR)return;if(i<0)i=0;if(i>=WR.n){closeWrapped();return}
 const {el}=WR;WR.i=i;clearInterval(WR.t);
 el.querySelectorAll('.wsl').forEach((s,k)=>{const on=k===i;s.classList.toggle('on',on);s.setAttribute('aria-hidden',!on);s.inert=!on;if(on)s.scrollTop=0});
 el.querySelectorAll('.wbars i').forEach((b,k)=>{b.className=k<i?'done':k===i?'now':''});
 el.style.setProperty('--wc',WR.sl[i].c);
 const cur=el.querySelectorAll('.wsl')[i];
 cur.querySelectorAll('.emo,.ballx,.bally,.splash,.wbubble').forEach(a=>{a.style.animation='none';void a.offsetWidth;a.style.animation=''});
 cur.querySelectorAll('[data-count]').forEach(n=>{const to=+n.dataset.count,sign=!!n.dataset.sign,t0=performance.now(),dur=1100;
  const step=t=>{const k=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-k,3),v=to*e;n.textContent=(sign&&v>0?'+':'')+usd(v);if(k<1&&WR&&WR.i===i)requestAnimationFrame(step)};requestAnimationFrame(step)});
 const bar=el.querySelectorAll('.wbars i')[i].querySelector('b');let el0=0;bar.style.width='0%';cur.onscroll=()=>{el0=0}; // still reading: don't move on yet
 if(WR.sl[i].end){bar.style.width='100%';return}
 WR.t=setInterval(()=>{if(!WR||WR.paused||document.hidden)return;el0+=100;bar.style.width=Math.min(100,el0/WR_MS*100)+'%';if(el0>=WR_MS)wgo(i+1)},100)}
function closeWrapped(quiet){if(!WR)return;clearInterval(WR.t);const f=WR.from;WR.el.remove();WR=null;document.body.classList.remove('wr-open');
 const b=f&&f!==document.body&&f.isConnected?f:document.querySelector('a[href="#wrapped"]');if(b)b.focus({preventScroll:true});
 if(!quiet&&location.hash==='#wrapped')history.back()}
document.addEventListener('keydown',e=>{if(!WR||$('#modal').open)return;
 const at=e.target.closest&&e.target.closest('button,a[href]');
 if(e.key==='Tab'){const f=[...WR.el.querySelectorAll('button,a[href]')].filter(b=>!b.closest('[inert]')),i=f.indexOf(document.activeElement);e.preventDefault();f[(i<0?(e.shiftKey?f.length-1:0):i+(e.shiftKey?-1:1)+f.length)%f.length].focus();return}
 if(at&&(e.key===' '||e.key==='Enter'))return; // Space and Enter press the focused button
 if(e.key==='Escape'){e.preventDefault();closeWrapped()}else if(e.key==='ArrowRight'||e.key===' '){e.preventDefault();wgo(WR.i+1)}else if(e.key==='ArrowLeft'){e.preventDefault();wgo(WR.i-1)}});
// Opened straight from a #wrapped link: the page may route before this file loads, so pick it up here.
if(location.hash==='#wrapped'){if(typeof D!=='undefined'&&D&&PL.length)openWrapped();else WR_PENDING=true}
