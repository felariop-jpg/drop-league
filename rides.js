/* Vël'OK rides: when a day gets logged (yours or someone else's), a pack of Luxembourg city bikes rides across the screen.
   Green = an ok day, light blue = a good day, orange = a great one. Plays once per report, on phone and computer. */
const RIDE_TIERS={
 flat:{bike:'green',label:'Flat tire',count:1,dur:[7600,7600],gap:0,lanes:1,size:1},
 green:{bike:'green',label:'Green bike day',count:3,dur:[5600,6400],gap:650,lanes:1,size:1},
 blue:{bike:'blue',label:'Light blue bike day',count:8,dur:[3000,3600],gap:240,lanes:2,size:.95},
 orange:{bike:'orange',label:'ORANGE BIKE STAMPEDE',count:24,dur:[1700,2400],gap:85,lanes:3,size:.9}
};
/* which tier a reported day earns:
   orange = $75+ day, being first to a $100+ milestone, or a personal-best day of $25+
   light blue = $25+ day, or beating everyone that day
   green = any other day you logged; a losing day gets one green bike with a flat tire */
function rideTier(card){
 const per=card.days>1?card.profit/card.days:card.profit;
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
 const who=(card.name||'Someone'),amt=card.profit<0?'−$'+Math.abs(card.profit).toFixed(2):'+$'+card.profit.toFixed(2);
 const when=card.days>1?card.days+' days':nice(card.to);
 ov.innerHTML='<div class="ride-tag"><span class="ride-dot"></span><b>'+esc(who)+' '+amt+'</b><span>'+when+' · '+T.label+'</span></div>';
 document.body.appendChild(ov);
 const anims=[];let ended=false;
 const finish=()=>{if(ended)return;ended=true;anims.forEach(a=>{try{a.cancel()}catch(e){}});ov.classList.add('out');setTimeout(()=>{ov.remove();nextRide()},300);document.documentElement.classList.remove('ride-shake')};
 ov.addEventListener('pointerdown',finish);
 const lanesY=[...Array(T.lanes)].map((_,i)=>vh-bh-(mobile?18:28)-i*Math.round(bh*.42));
 let last=0;
 for(let i=0;i<T.count;i++){
  const img=new Image();img.src='bike-'+T.bike+'.png';img.className='ride-bike';img.alt='';
  const lane=i%T.lanes,s=1-lane*.12,w=Math.round(bw*s);
  img.style.width=w+'px';img.style.top=(lanesY[lane]+(bh-w*252/360))+'px';img.style.zIndex=10-lane;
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
 let seen=null;try{seen=JSON.parse(localStorage.getItem('dl-rides')||'null')}catch(e){}
 const days=CHAT.filter(m=>m.system&&m.card&&m.card.type==='day'); // only real saves, not day cards someone re-shares
 if(!seen){ // first time on this device: don't replay history, just the latest report from the last day
  seen=days.map(m=>m.id);const fresh=days.filter(m=>Date.now()-m.at<36e5*24).pop();
  if(fresh){seen=seen.filter(id=>id!==fresh.id)}}
 const todo=days.filter(m=>!seen.includes(m.id)).slice(-3);
 todo.forEach(m=>{seen.push(m.id);playRide(m.card)});
 try{localStorage.setItem('dl-rides',JSON.stringify(seen.slice(-300)))}catch(e){}
}
