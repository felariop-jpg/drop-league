/* Vël'OK rides: when a day gets logged (yours or someone else's), a pack of Luxembourg city bikes rides across the screen.
   Green = an ok day, light blue = a good day, orange = a great one. Plays once per player per logged day (all their stores combined), on phone and computer. */
const RIDE_TIERS={
 tumble:{bike:null,label:'Tumbleweed',count:1,dur:[3600,3600],gap:0,lanes:1,size:1},
 flat:{bike:'green',label:'Flat tire',count:1,dur:[7600,7600],gap:0,lanes:1,size:1},
 green:{bike:'green',label:'Green bike day',count:3,dur:[5600,6400],gap:650,lanes:1,size:1},
 blue:{bike:'blue',label:'Light blue bike day',count:8,dur:[3000,3600],gap:240,lanes:2,size:.95},
 orange:{bike:'orange',label:'ORANGE BIKE STAMPEDE',count:24,dur:[1700,2400],gap:85,lanes:3,size:.9}
};
/* which tier a reported day earns:
   orange = $75+ day, being first to a $100+ milestone, or a personal-best day of $25+
   light blue = $25+ day, or beating everyone that day
   green = any other day you logged; a losing day gets one green bike with a flat tire; a day with no sales gets a tumbleweed */
function rideTier(card){
 if(card.tier)return card.tier; // just for show (Christmas look), not a logged day
 const per=card.days>1?card.profit/card.days:card.profit;
 if(!card.sales&&Math.abs(card.profit)<0.005)return 'tumble'; // no sales at all: a tumbleweed rolls by
 if(per<0)return 'flat';
 const p=typeof PL!=='undefined'?PL.find(x=>x.id===card.pid):null;
 let best=false,won=false,milestone=false;
 if(p&&card.days===1){
  best=records(p).some(r=>r.kind==='day'&&r.date===card.to);
  const vals=PL.map(x=>x.byDay[card.to]).filter(v=>v!==undefined);
  won=PL.length>1&&vals.length===PL.length&&p.byDay[card.to]!==undefined&&PL.every(x=>x.id===p.id||x.byDay[card.to]<p.byDay[card.to]-0.004);
  milestone=(D.settings.milestones||[]).some(m=>m>=100&&p.hit[m]===card.to&&PL.every(o=>!o.hit[m]||o.hit[m]>=card.to)); // first to $100+ that day
 }
 if(per>=75||milestone||(best&&per>=25))return 'orange';
 if(per>=25||won)return 'blue';
 return 'green';
}

let RIDING=false;const RIDE_Q=[];
function playRide(card){
 if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 RIDE_Q.push(card);if(!RIDING)nextRide();
}
function nextRide(){
 const card=RIDE_Q.shift();if(!card){RIDING=false;return}
 RIDING=true;
 const tier=rideTier(card),T=RIDE_TIERS[tier],vw=innerWidth,vh=innerHeight,mobile=vw<600;
 const bw=Math.round((mobile?118:190)*T.size),bh=Math.round(bw*252/360);
 const ov=document.createElement('div');ov.className='ride ride-'+tier;ov.setAttribute('aria-hidden','true');
 const who=(card.name||'Someone'),amt=card.profit<0?'−$'+Math.abs(card.profit).toFixed(2):(Math.abs(card.profit)<0.005?'$0.00':'+$'+card.profit.toFixed(2));
 const when=card.days>1?card.days+' days':nice(card.to);
 ov.innerHTML='<div class="ride-tag"><span class="ride-dot"></span><b>'+(card.title?esc(card.title):esc(who)+' '+amt)+'</b><span>'+(card.sub?esc(card.sub):when+' · '+T.label)+'</span></div>';
 document.body.appendChild(ov);
 rideSound(tier);
 const anims=[];let ended=false;
 const finish=()=>{if(ended)return;ended=true;anims.forEach(a=>{try{a.cancel()}catch(e){}});ov.classList.add('out');setTimeout(()=>{ov.remove();nextRide()},300);document.documentElement.classList.remove('ride-shake')};
 ov.addEventListener('pointerdown',finish);
 if(tier==='tumble'){const sz=mobile?64:96,y=vh-sz-(mobile?26:40),tw=new Image();tw.src='tumbleweed.png';tw.className='ride-bike ride-tw';tw.alt='';tw.style.width=sz+'px';tw.style.top=y+'px';ov.appendChild(tw);
  const fr=[];for(let k=0;k<=16;k++){const f=k/16,x=-sz+(vw+sz*2)*f,hop=Math.abs(Math.sin(f*Math.PI*5))*(mobile?-26:-40);fr.push({transform:'translate('+x+'px,'+hop+'px) rotate('+(f*1080)+'deg)'})}
  anims.push(tw.animate(fr,{duration:3600,easing:'linear',fill:'both'}));setTimeout(finish,3750);return}
 const xm=XMAS.on,ratio=(xm?322:252)/360; // the Christmas bikes are taller: antlers
 const lanesY=[...Array(T.lanes)].map((_,i)=>vh-bh-(mobile?18:28)-i*Math.round(bh*.42));
 let last=0;
 for(let i=0;i<T.count;i++){
  const img=new Image();img.src=(xm?'xmas/':'')+'bike-'+T.bike+'.png';img.className='ride-bike';img.alt='';
  const lane=i%T.lanes,s=1-lane*.12,w=Math.round(bw*s);
  img.style.width=w+'px';img.style.top=(lanesY[lane]+(bh-w*ratio))+'px';img.style.zIndex=10-lane;
  if(lane)img.style.filter='brightness('+(1-lane*.12)+')';
  ov.appendChild(img);
  const dur=T.dur[0]+Math.random()*(T.dur[1]-T.dur[0]),delay=i*T.gap+(tier==='orange'?Math.random()*120:0);
  const hop=tier==='orange'?10:tier==='blue'?6:tier==='flat'?3:2,tilt=tier==='flat'?4:tier==='orange'?3:1.5;
  const frames=[];const steps=12;
  for(let k=0;k<=steps;k++){const f=k/steps,x=-w-20+(vw+w*2+40)*f,y=(k%2?-hop:0)*(tier==='flat'?(k%4===1?2:0):1),r=(k%2?tilt:-tilt)*(tier==='flat'?1:.6);
   frames.push({transform:'translate('+x+'px,'+y+'px) rotate('+r+'deg)'})}
  const a=img.animate(frames,{duration:dur,delay,easing:tier==='flat'?'linear':'cubic-bezier(.35,.05,.65,.95)',fill:'both'});anims.push(a);
  last=Math.max(last,delay+dur);
  if(tier!=='green'&&tier!=='flat'&&Math.random()<(tier==='orange'?.35:.4)){ // bell rings
   const b=document.createElement('span');b.className='ride-bell';b.textContent='🔔';b.style.top=(lanesY[lane]-18)+'px';ov.appendChild(b);
   anims.push(b.animate([{transform:'translateX('+(-w)+'px)',opacity:0},{opacity:1,offset:.3},{transform:'translateX('+(vw*.55)+'px) translateY(-14px)',opacity:0}],{duration:dur*.7,delay:delay+dur*.15,fill:'both'}))}
  if(tier==='orange'&&i%3===0){ // dust
   for(let d=0;d<3;d++){const p=document.createElement('span');p.className='ride-dust';p.style.top=(lanesY[lane]+bh*.78)+'px';ov.appendChild(p);
    const start=vw*(.15+.25*d);
    anims.push(p.animate([{transform:'translate('+start+'px,0) scale(.4)',opacity:0},{opacity:.55,offset:.2},{transform:'translate('+(start-60)+'px,-26px) scale(1.6)',opacity:0}],{duration:900,delay:delay+dur*(.2+.25*d),fill:'both'}))}}
 }
 if(tier==='flat'){const t=document.createElement('span');t.className='ride-bell';t.textContent='💨 pssshh';t.style.top=(lanesY[0]-10)+'px';ov.appendChild(t);
  anims.push(t.animate([{transform:'translateX(-80px)',opacity:0},{opacity:1,offset:.2},{transform:'translateX('+vw+'px)',opacity:.8}],{duration:7600,fill:'both'}))}
 if(tier==='orange')setTimeout(()=>{if(!ended)document.documentElement.classList.add('ride-shake')},300);
 setTimeout(()=>document.documentElement.classList.remove('ride-shake'),Math.min(last,2600));
 setTimeout(finish,last+150);
}

/* play each newly logged day once per browser */
function checkRides(){
 if(!ME||typeof CHAT==='undefined'||!CHAT.length||typeof PL==='undefined'||!PL.length)return;
 let seen=null;try{seen=JSON.parse(localStorage.getItem('dl-rides')||'null')}catch(e){}if(!Array.isArray(seen))seen=null;
 const days=CHAT.filter(m=>m.system&&m.card&&m.card.type==='day'); // only real saves, not day cards someone re-shares
 if(!seen){ // first time on this device: don't replay history, just the latest report from the last day
  seen=days.map(m=>m.id);const fresh=days.filter(m=>Date.now()-m.at<36e5*24).pop();
  if(fresh){seen=seen.filter(id=>id!==fresh.id)}}
 // one ride per player per day: a player with several stores saves one report per store, so merge those
 // into a single card with their combined profit and sales before picking the tier
 const groups=new Map();
 days.filter(m=>!seen.includes(m.id)).forEach(m=>{seen.push(m.id);const c=m.card,k=c.pid+'|'+c.from+'|'+c.to;
  const g=groups.get(k);if(!g)groups.set(k,{...c,profit:+c.profit||0,sales:+c.sales||0,stores:1});
  else{g.profit=Math.round((g.profit+(+c.profit||0))*100)/100;g.sales+=+c.sales||0;g.stores++;g.days=Math.max(g.days,c.days)}});
 [...groups.values()].slice(-3).forEach(playRide);
 try{localStorage.setItem('dl-rides',JSON.stringify(seen.slice(-300)))}catch(e){}
}

/* ---------- sound: made in code with Web Audio, no files ----------
   Phones only allow sound after you've tapped the page, so a ride that starts the moment the site opens is silent.
   On iPhone it also follows the silent switch. Toggle in the profile menu. */
let ACX=null,NOISE=null;
const soundOn=()=>{try{return localStorage.getItem('dl-sound')!=='off'}catch(e){return true}};
function setSound(on){try{localStorage.setItem('dl-sound',on?'on':'off')}catch(e){}}
function actx(){
 if(!ACX){const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;
  try{if(navigator.audioSession)navigator.audioSession.type='ambient'}catch(e){}
  ACX=new C();const len=ACX.sampleRate*2,b=ACX.createBuffer(1,len,ACX.sampleRate),d=b.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1;NOISE=b}
 return ACX}
['pointerdown','keydown','touchend'].forEach(ev=>addEventListener(ev,()=>{const c=actx();if(c&&c.state!=='running')c.resume().catch(()=>{})},{passive:true}));
function out(c,vol){const g=c.createGain();g.gain.value=vol;g.connect(c.destination);return g}
function bell(c,dst,t,f,v=.5){ // a bike bell: bright inharmonic partials, fast ring-out
 [[1,1],[2.76,.45],[5.4,.2],[8.9,.08]].forEach(([m,a])=>{const o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.value=f*m;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*a,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+(m>2?.35:.9));
  o.connect(g);g.connect(dst);o.start(t);o.stop(t+1)})}
function noise(c,dst,t,dur,{type='bandpass',f0=800,f1=800,q=1,v=.3,attack=.05}={}){
 const s=c.createBufferSource(),fl=c.createBiquadFilter(),g=c.createGain();s.buffer=NOISE;s.loop=true;fl.type=type;fl.Q.value=q;
 fl.frequency.setValueAtTime(f0,t);fl.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 s.connect(fl);fl.connect(g);g.connect(dst);s.start(t);s.stop(t+dur+.05)}
function tone(c,dst,t,f0,f1,dur,{type='triangle',v=.2,lp=4000}={}){
 const o=c.createOscillator(),fl=c.createBiquadFilter(),g=c.createGain();o.type=type;fl.type='lowpass';fl.frequency.value=lp;
 o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.02);g.gain.setValueAtTime(v,t+dur*.7);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 o.connect(fl);fl.connect(g);g.connect(dst);o.start(t);o.stop(t+dur+.05)}
function rideSound(tier){
 if(!soundOn())return;const c=actx();if(!c||c.state!=='running')return;
 const t=c.currentTime+.05,m=out(c,.35),R=Math.random;
 if(tier==='green'){ // two lazy dings
  bell(c,m,t+.6,2100,.45);bell(c,m,t+1.0,2100,.35);noise(c,m,t+.2,4,{f0:300,f1:500,q:.7,v:.05,attack:1})}
 else if(tier==='blue'){ // quicker dings + a rolling whoosh
  for(let i=0;i<6;i++)bell(c,m,t+.3+i*.32+R()*.08,1900+R()*500,.35);
  noise(c,m,t,2.6,{f0:400,f1:1600,q:.9,v:.12,attack:.6})}
 else if(tier==='orange'){ // a pile of bells, rumble, then a rising cheer
  for(let i=0;i<22;i++)bell(c,m,t+.15+R()*2.4,1700+R()*900,.22+R()*.15);
  noise(c,m,t,3.2,{type:'lowpass',f0:180,f1:90,q:.5,v:.5,attack:.3});
  noise(c,m,t+.4,2.8,{f0:900,f1:2200,q:.6,v:.14,attack:1.2});
  [523,659,784,1047].forEach((f,i)=>tone(c,m,t+2.1+i*.11,f,f,.5-i*.05,{v:.12}))}
 else if(tier==='tumble'){ // lonely desert wind
  noise(c,m,t,3.6,{f0:350,f1:900,q:6,v:.22,attack:1.2});noise(c,m,t+.6,2.8,{f0:1200,f1:500,q:9,v:.1,attack:.9});tone(c,m,t+.8,880,700,1.6,{type:'sine',v:.035})}
 else if(tier==='flat'){ // pssshh, then a sad "wah wah"
  noise(c,m,t+.3,1.4,{type:'highpass',f0:5000,f1:2500,q:.3,v:.35,attack:.02});
  tone(c,m,t+2.0,330,280,.45,{type:'sawtooth',v:.16,lp:1200});tone(c,m,t+2.55,280,180,.9,{type:'sawtooth',v:.16,lp:1000})}
}
