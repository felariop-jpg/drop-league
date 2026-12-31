/* Drop League scoreboard. Reads /api/data (numbers only when logged in); everything shown is computed here. */
const REPO='felariop-jpg/drop-league',COLS=['date','revenue','costs','fees','refunds','sales','listings'];
const COLORS=['#ff6b4a','#3ad1c5','#9b8cff','#7cc4ff','#6fd07f','#ff8fc8']; // gold (#f5c451) is reserved for wins
let CHAMP=null; // {id,date,ok,wait}: first to the goal. ok=false while the win is still provisional
let D,TZ='America/New_York',ROWS={},LOG=[],W,LP=null,CW=0,ME=null,TOKEN=null,STATIC=false,PL=[];
const $=s=>document.querySelector(s);
const SHARE_IC='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cents=x=>Math.round((x+(x<0?-1e-9:1e-9))*100)/100||0; // every money sum goes through this: no float leftovers, no −0
const usd=(x,c=2)=>{const s=Math.abs(x).toLocaleString('en-US',{minimumFractionDigits:c,maximumFractionDigits:c});return (x<0&&/[1-9]/.test(s)?'−':'')+'$'+s};
const usd0=x=>usd(x,Math.abs(x)>=1000?0:2);
const short=x=>x>=1000?'$'+(x/1000).toLocaleString('en-US',{maximumFractionDigits:1})+'K':'$'+x;
const dayET=(d=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
const add=(iso,n)=>{const d=new Date(iso+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const diff=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/864e5);
const nice=iso=>new Date(iso+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
const niceY=iso=>new Date(iso+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
const plural=(n,w)=>n+' '+w+(n===1?'':'s');

/* glossary for beginners: hover, tap or tab to any dotted word */
const G={
 net:['Net profit','What you actually keep: sale money minus everything it cost to make the sale.'],
 revenue:['Revenue','What buyers paid you on eBay: item price plus any shipping they paid. Leave out sales tax; eBay collects and pays that itself.'],
 costs:['Source costs','What the Amazon orders cost you: item price + tax + shipping. Your Amazon order history shows each order total.'],
 fees:['eBay + ad fees','eBay\'s selling fees plus Promoted Listings (ad) fees. Seller Hub → Payments → Transactions shows both for each order.'],
 refunds:['Refunds','Money you sent back to buyers that day (returns, cancellations, cases).'],
 listings:['Live listings','How many items are for sale in your store right now. Your eBay page shows it as "Search all N items". Info only, not scored.'],
 pace:['Projected finish','At your last 7 days\' average daily profit, the day you\'d reach $1,000. It moves as you grow.'],
 privlink:['Private link','Your personal link to this site with a secret key in it. Open it once on each device and the site knows it\'s you. Don\'t share it: anyone with it can report as you.'],
 checkin:['Check-in','A store is checked in once yesterday\'s numbers are in. A $0 day counts.'],
 milestone:['Milestone','Profit checkpoints on the way to $1,000. The first player to reach each one claims it for good.']
};
const tip=$('#tipbox');
function showTip(el){const g=G[el.dataset.g];if(!g)return;tip.innerHTML='<b>'+g[0]+'</b>'+g[1];tip.style.display='block';
 const r=el.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
 tip.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left))+'px';tip.style.top=(r.bottom+8+h>innerHeight?r.top-h-8:r.bottom+8)+'px'}
function hideTip(){tip.style.display='none'}
function tipify(){document.querySelectorAll('[data-g]:not([tabindex])').forEach(e=>{e.tabIndex=0;e.setAttribute('role','button');e.setAttribute('aria-label',(G[e.dataset.g]||[e.textContent])[0]+': what this means')})}
document.addEventListener('mouseover',e=>{const t=e.target.closest('[data-g]');t?showTip(t):hideTip()});
document.addEventListener('focusin',e=>{const t=e.target.closest('[data-g]');t?showTip(t):hideTip()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideTip()});
document.addEventListener('click',e=>{const t=e.target.closest('[data-g]');t?showTip(t):hideTip()});
addEventListener('scroll',hideTip,{passive:true});

/* CSV */
// Quote-aware; comma, semicolon or tab; columns in any order. Gives raw text cells: checkRows() does the checking.
function csvCells(text,sep){
 const out=[];let row=[],c='',q=false,line=1,at=1;const end=()=>{row.push(c);c=''},stop=()=>{end();out.push({line:at,v:row.map(x=>x.trim())});row=[]};
 for(let i=0;i<text.length;i++){const ch=text[i];
  if(q){if(ch==='"'){if(text[i+1]==='"'){c+='"';i++}else q=false}else{if(ch==='\n')line++;c+=ch}}
  else if(ch==='"'&&!c.trim()){q=true;c=''}else if(ch===sep)end();else if(ch==='\n'){stop();at=++line}else c+=ch}
 if(q)throw new Error('Line '+at+': a quote (") is opened but never closed.');
 stop();return out.filter(r=>r.v.some(Boolean))}
function parseCSV(text){
 text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');let best=null,err=null;
 for(const sep of [',',';','\t']){let recs;try{recs=csvCells(text,sep)}catch(e){err=err||e;continue}
  const hi=recs.findIndex(r=>r.v.some(h=>h.toLowerCase()==='date'));if(hi<0)continue;
  const head=recs[hi].v.map(h=>h.toLowerCase()),miss=COLS.filter(c=>!head.includes(c));
  if(!best||miss.length<best.miss.length)best={head,miss,recs:recs.slice(hi+1)}}
 if(!best)throw err||new Error('The first line must be the header: '+COLS.join(','));
 if(best.miss.length)throw new Error('Missing column(s): '+best.miss.join(', '));
 const {head,recs}=best,twice=COLS.find(c=>head.indexOf(c)!==head.lastIndexOf(c));if(twice)throw new Error('The header has the "'+twice+'" column twice.');
 return recs.map(({line,v})=>{const r={at:'Line '+line};COLS.forEach(c=>r[c]=v[head.indexOf(c)]);
  if(v.length!==head.length)r.err='has '+plural(v.length,'value')+', but the header has '+head.length+' columns.'+(v.length>head.length?' Write numbers without commas: 1234.56, not 1,234.56.':'');
  return r});
}
/* checking numbers before they're sent (same rules as the server) */
const LABEL={revenue:'Revenue',costs:'Source costs',fees:'Fees',refunds:'Refunds',sales:'Sales',listings:'Live listings'},MAX_MONEY=1e5;
const NO_STORE='Add a store first ("Do it myself" → "Add a store").';
const toCents=x=>Math.round(x*100)/100,netOf=r=>toCents(r.revenue-r.costs-r.fees-r.refunds),signed=x=>(x>0?'+':'')+usd(x);
const isDay=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'')&&!isNaN(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
const lastDone=()=>add(dayET(),-1); // newest day that can be saved: yesterday, US Eastern
const raceStart=st=>st&&st.start>D.settings.start?st.start:D.settings.start;
const storeOf=u=>LOCKED()?undefined:allStores().find(s=>s.username===u);
const savedRow=(u,d)=>(ROWS[u]||[]).find(r=>r.date===d);
function cellNum(v,c){const t=String(v??'').trim(),L=LABEL[c],q='"'+t.slice(0,24)+'"';
 if(!t)return c==='listings'?[0]:[0,L+' is blank. Write 0 if there was none.'];
 if(t.includes(','))return [0,L+' '+q+' has a comma in it. Write it without commas, like 1234.56.'];
 if(/^\$?\s*[-−(]/.test(t))return [0,L+' '+q+' can\'t be negative.'];
 if(!/^\$?\s*(\d+\.?\d*|\.\d+)$/.test(t))return [0,L+' '+q+' isn\'t a number.'];
 const n=Number(t.replace(/[$\s]/g,''));
 if(c==='sales'||c==='listings')return n%1||n>1e9?[0,L+' '+q+' must be a whole number.']:[n];
 return n>MAX_MONEY?[0,L+' '+q+' is over $100,000, so it looks like a typo.']:[toCents(n)]}
// raw text rows -> checked rows: errs (why it can't be saved), old (what's saved for that day), same (identical)
function checkRows(raws,st){const from=raceStart(st),last=lastDone(),seen=new Set();
 return raws.map(x=>{const r={date:x.date,at:x.at,cells:x,errs:x.err?[x.err]:[]};if(x.err)return r;
  if(!isDay(r.date))r.errs.push('The date "'+(r.date||'')+'" should look like 2026-12-05.');
  else if(r.date>last)r.errs.push(r.date+' isn\'t over yet. Save it once the day is done (US Eastern).');
  else if(r.date<from)r.errs.push(r.date+' is before this store\'s race start ('+from+').');
  else if(seen.has(r.date))r.errs.push(r.date+' is in here twice.');
  seen.add(r.date);
  for(const c of COLS.slice(1)){const [n,e]=cellNum(x[c],c);r[c]=n;if(e)r.errs.push(e)}
  if(!r.errs.length&&r.revenue>0&&!r.sales)r.errs.push('Revenue but 0 sales. How many orders was that?');
  r.profit=netOf(r);
  const o=st&&!r.errs.length&&savedRow(st.username,r.date);
  if(o){r.old=o;r.same=['revenue','costs','fees','refunds','sales'].every(c=>toCents(o[c])===r[c])&&(!r.listings||r.listings===o.listings)}
  return r})}
const rowData=r=>Object.fromEntries(COLS.map(c=>[c,r[c]]));
function rowsTable(rows){
 const nums=r=>['revenue','costs','fees','refunds'].map(c=>'<td>'+usd(r[c])+'</td>').join('')+'<td>'+r.sales+'</td><td class="'+(r.profit<0?'neg':'')+'"><b>'+usd(r.profit)+'</b></td>';
 const why=(cls,t)=>'<tr class="why '+cls+'"><td colspan="7"><div>'+t+'</div></td></tr>';
 return '<div class="tw"><table class="days rev"><thead><tr><th>Day</th><th>Revenue</th><th>Costs</th><th>Fees</th><th>Refunds</th><th>Sales</th><th>Profit</th></tr></thead><tbody>'
  +rows.map(r=>{const day=isDay(r.date)?nice(r.date):esc(String(r.date||'?').slice(0,14));
   if(r.cells.err)return why('bad','<b>'+day+'</b> '+esc(r.errs[0]));
   if(r.errs.length)return '<tr class="has"><td>'+day+'</td>'+COLS.slice(1,6).map(c=>'<td>'+esc(String(r.cells[c]??'').slice(0,14))+'</td>').join('')+'<td>–</td></tr>'+why('bad',r.errs.map(esc).join('<br>'));
   if(!r.old)return '<tr><td>'+day+'</td>'+nums(r)+'</tr>';
   if(r.same)return '<tr class="has"><td>'+day+'</td>'+nums(r)+'</tr>'+why('same','Already saved with these numbers.');
   const o={...r.old,profit:netOf(r.old)};
   return '<tr class="has"><td>'+day+' new</td>'+nums(r)+'</tr><tr class="was has"><td>saved</td>'+nums(o)+'</tr>'
    +why('repl','<b>'+day+' is already saved.</b> '+signed(r.profit)+' replaces '+signed(o.profit)+(r.listings&&r.listings!==o.listings?' · live listings '+r.listings.toLocaleString()+' replaces '+(o.listings||0).toLocaleString():'')+'.')}).join('')
  +'</tbody></table></div>'}
const toCSV=rows=>[COLS.join(','),...rows.map(r=>COLS.map(c=>c==='date'?r.date:+(+r[c]).toFixed(2)).join(','))].join('\n');
const api=async(path,body)=>{const h={'content-type':'application/json'};if(TOKEN)h.authorization='Bearer '+TOKEN;
 const r=await fetch('/api/'+path,body===undefined?{headers:h}:{method:'POST',headers:h,body:JSON.stringify(body)}).catch(()=>{throw new Error('Couldn\'t reach the site. Check your connection and try again.')});
 if(r.status===401&&TOKEN&&!['login','claim','signup'].includes(path)){logout(true)}
 const j=await r.json().catch(()=>({ok:false,error:'The server didn\'t answer. Try again in a minute.'}));if(!r.ok||j.ok===false)throw new Error(j.error||'Something went wrong.');return j};

/* numbers */
const ebay=u=>'https://www.ebay.com/usr/'+encodeURIComponent(u);
const slink=(u,name,cls)=>LOCKED()?'<span class="slink'+(cls?' '+cls:'')+'">'+esc(name)+'</span>':'<a class="slink'+(cls?' '+cls:'')+'" href="'+ebay(u)+'" target="_blank" rel="noopener" title="Open '+esc(name)+' on eBay">'+esc(name)+'</a>';
const allStores=()=>Object.values(D.players).flatMap(p=>p.stores||[]);
const winLabel=()=>W.days<7?'Since '+nice(D.settings.start):'Last 7 days';
function storeStats(s){
 const S=D.settings,from=s.start>S.start?s.start:S.start,all=ROWS[s.username]||[];
 const rows=all.filter(r=>r.date>=from&&r.date<W.today); // a day counts once it's over (US Eastern)
 const o={...s,from,rows,early:all.filter(r=>r.date>=W.today),net:0,revenue:0,source:0,fees:0,refunds:0,sales:0,last7:0,last:null};
 for(const r of rows){o.net+=r.profit;o.revenue+=r.revenue;o.source+=r.costs;o.fees+=r.fees;o.refunds+=r.refunds;o.sales+=r.sales;
  if(r.date>W.from&&r.date<=W.end)o.last7+=r.profit}
 for(const k of ['net','revenue','source','fees','refunds','last7'])o[k]=cents(o[k]);
 const lr=all.filter(r=>r.listings>0&&r.date<W.today).pop(),fb=s.listings;
 o.listings=lr&&(!fb||lr.date>=fb.date)?lr.listings:fb?fb.count:0;o.listingsBase=fb||null;
 o.last=rows.length?rows[rows.length-1].date:null;o.costs=cents(o.source+o.fees+o.refunds);return o}
function playerStats(id,i,bare){
 const p=D.players[id],stores=bare?[]:(p.stores||[]).map(storeStats),S=D.settings;
 const pr=p.profile||{};
 const t={id,...p,art:XMAS.art(p.art),name:pr.displayName||p.name,realName:p.name,pr,stores,net:0,revenue:0,costs:0,sales:0,last7:0,listings:0,color:COLORS[i%COLORS.length],byDay:{},hit:{}};
 for(const s of stores)for(const k of ['net','revenue','costs','sales','last7','listings'])t[k]=cents(t[k]+s[k]);
 t.avg=t.sales?t.net/t.sales:0;
 for(const s of stores)for(const r of s.rows)t.byDay[r.date]=cents((t.byDay[r.date]||0)+r.profit);
 t.series=[];let c=0;
 for(let d=S.start;d<=W.end;d=add(d,1)){c=cents(c+(t.byDay[d]||0));t.series.push([d,c]);
  for(const m of [...(S.milestones||[]),S.goal])if(c>=m&&!t.hit[m])t.hit[m]=d}
 // Day N view: each player's own Day 1 = first day any of their stores counts in the league.
 t.d1=stores.length?stores.map(s=>s.start>S.start?s.start:S.start).sort()[0]:S.start;
 t.dseries=t.series.filter(([d])=>d>=t.d1).map(([d,v])=>[diff(t.d1,d)+1,v,d]);if(!t.dseries.length)t.dseries=[[1,0,t.d1]];
 t.dayNow=Math.max(1,diff(t.d1,W.today)+1);
 t.days7=Math.max(1,Math.min(W.days,diff(t.d1,W.end)+1));t.pace=t.last7/t.days7;
 t.crossed=t.hit[S.goal];
 const left=t.pace>=0.01?Math.ceil((S.goal-t.net)/t.pace):0;
 if(!t.crossed&&left>0&&left<=1826)t.finish=add(W.end,left); // more than 5 years out isn't a projection
 return t}
/* the winner: first date a running total reaches the goal; same date: higher total that day, then higher net that day, then player order.
   From then on p.net is the total through the winning date (the final standings); p.live keeps counting. */
function lockRace(P){
 P.forEach(p=>p.live=p.net);CHAMP=null;if(LOCKED())return;
 const at=(p,d)=>p.series.find(s=>s[0]===d)?.[1]??0;
 const c=P.filter(p=>p.crossed).sort((a,b)=>a.crossed<b.crossed?-1:a.crossed>b.crossed?1:at(b,b.crossed)-at(a,a.crossed)||b.byDay[b.crossed]-a.byDay[a.crossed])[0];
 if(!c)return;const date=c.crossed;
 const gap=s=>{const have=new Set(s.rows.map(r=>r.date));for(let d=s.from;d<=date;d=add(d,1))if(!have.has(d))return true;return false};
 const wait=P.filter(p=>p.stores.some(gap));
 CHAMP={id:c.id,date,wait:wait.map(p=>p.name),ok:!wait.length||diff(date,W.today)>=3};
 P.forEach(p=>{p.net=at(p,date);p.finish=undefined})}
const isFirst=(p,m)=>!!p.hit[m]&&(m===D.settings.goal&&CHAMP?p.id===CHAMP.id:PL.every(o=>!o.hit[m]||o.hit[m]>=p.hit[m]));
/* who won a day. Players count from their own Day 1; it's settled once every store that's racing has a row, or after 7 days with whoever reported. */
function dayResult(d,P=PL){
 // a store that has gone quiet (no row in the 7 days before) doesn't hold up the others, as long as its player has another store going
 const quiet=s=>s.rows.reduce((m,r)=>r.date<=d&&r.date>m?r.date:m,add(s.from,-1))<add(d,-7);
 const on=P.filter(p=>p.stores.some(s=>s.from<=d)),wait=on.filter(p=>{const st=p.stores.filter(s=>s.from<=d),go=st.filter(s=>!quiet(s));return (go.length?go:st).some(s=>!s.rows.some(r=>r.date===d))});
 const v=on.filter(p=>p.byDay[d]!==undefined).map(p=>({p,v:p.byDay[d]})).sort((a,b)=>b.v-a.v),done=!wait.length||diff(d,W.today)>7;
 const m=done&&v.length>1?cents(v[0].v-v[1].v):0;
 return {v,wait,done,win:m>0?v[0].p:null,m}}
function windowNow(){
 const S=D.settings,today=dayET(),latest=add(today,-1); // windows always end yesterday
 const end=latest<S.start?S.start:latest,days=Math.max(1,Math.min(7,diff(S.start,end)+1));
 return {today,end,from:add(end,-days),days}}

/* render */
// one broken card or section must never take the rest of the page down
const safe=(fn,...a)=>{try{const r=fn(...a);if(r&&r.catch)r.catch(e=>console.error(e));return r}catch(e){console.error(e)}};
function render(){
 const S=D.settings;W=windowNow();
 const day=Math.max(1,diff(S.start,W.today)+1);
 $('#season').innerHTML='Race to <b>'+usd0(S.goal)+'</b> net profit · Season '+S.season+' · <b>Day '+day+'</b> · first to '+short(S.goal)+' ends it';
 const P=Object.keys(D.players).map((id,i)=>{try{return playerStats(id,i)}catch(e){console.error(e);return playerStats(id,i,true)}});
 lockRace(P);
 if(CHAMP)$('#season').innerHTML='Race to <b>'+usd0(S.goal)+'</b> net profit · Season '+S.season+' · '+(CHAMP.ok?'<b>Season over</b>':'<b>Finish under review</b>');
 if(S.stakes){$('#stake').textContent=S.stakes;$('#stake').hidden=false}
 const won=p=>!!CHAMP&&p.id===CHAMP.id;
 P.sort((a,b)=>won(b)-won(a)||b.net-a.net);
 // ranks with ties
 P.forEach((p,i)=>p.rank=i&&p.net===P[i-1].net&&!won(P[i-1])?P[i-1].rank:i+1);
 const tied=P.length>1&&P.every(p=>p.rank===1);
 safe(crowns,P);
 PL=P;safe(renderCheckin,P);safe(renderRace,P,tied);safe(renderBoard,P,tied);safe(renderMilestones,P);
 LP=P;safe(chart,P);safe(renderFeed);safe(renderBadges,P);safe(fillForms,P);
 if(location.hash.startsWith('#u/')&&!document.querySelector('#adm .linkbox'))safe(renderProfile); // a one-time link on screen stays put
 safe(renderLocks);safe(tipify);
 if(ME&&!LOCKED()&&typeof autoPost==='function')setTimeout(autoPost,1500);
 if(typeof WR_PENDING!=='undefined'&&WR_PENDING){WR_PENDING=false;safe(openWrapped)}
 if(XMAS.after)safe(XMAS.after);
}
function renderCheckin(P){
 const y=add(W.today,-1);let missing=0,due=0;
 $('#checkin').innerHTML='<span class="lbl"><span data-g="checkin">Today\'s check-in</span></span>'+P.flatMap(p=>p.stores.map(s=>{
  const from=s.start>D.settings.start?s.start:D.settings.start;
  if(from>y)return '<span class="chip new" title="Counts from '+nice(from)+'. Its first check-in is due '+nice(add(from,1))+'."><span class="m" aria-hidden="true">＋</span>'+plink(p)+' · '+slink(s.username,s.name)+' <small>starts '+nice(from)+'</small></span>';
  const ok=s.rows.some(r=>r.date===y);due++;if(!ok)missing++;
  return '<span class="chip '+(ok?'in':'out')+'" title="'+(s.last?'Last report: '+nice(s.last):'No reports yet')+'"><span class="m" aria-hidden="true">'+(ok?'✓':'✗')+'</span><span class="sr">'+(ok?'In: ':'Missing: ')+'</span>'+plink(p)+' · '+slink(s.username,s.name)+'</span>'})).join('')
  +'<span class="note">'+(missing?'Waiting on ✗ for '+nice(y)+'. <a href="#submit">Send numbers</a>':due?'Everyone\'s in.':'Nothing due yet.')+'</span>'}
function renderRace(P,tied){
 const S=D.settings,y=add(W.today,-1);let h;
 if(!P.length){$('#winner').innerHTML='';$('#race').innerHTML='<div class="big">No players yet</div>';return}
 const champ=CHAMP&&P.find(p=>p.id===CHAMP.id),tab=P.filter(p=>p!==champ).map(p=>p.name);
 $('#winner').innerHTML=champ?'<div class="winner">🏆 '+esc(champ.name)+' hit '+usd0(S.goal)+' on '+niceY(champ.crossed)+'. '+(CHAMP.ok?'Season over. '+(tab.length?esc(tab.join(' & '))+(tab.length>1?' have':' has')+' the tab. ':'')+'<a class="wlink" href="#wrapped">▶ Watch Season Wrapped</a>'
  :'Provisional: waiting on numbers through '+nice(CHAMP.date)+' from '+esc(CHAMP.wait.join(', '))+'. Final by '+nice(add(CHAMP.date,3))+' at the latest.')+'</div>':'';
 const top=P.filter(p=>p.rank===1),gap=P.length>1?cents(P[0].net-P[1].net):0;
 if(tied)h='<div class="big">Dead even at '+usd(P[0].net)+'</div>';
 else if(P.length===1)h='<div class="big" style="--lead:'+P[0].color+'">'+plink(P[0])+' is at <em>'+usd(P[0].net)+'</em></div>';
 else if(champ)h='<div class="big" style="--lead:'+champ.color+'">'+plink(champ)+(gap>0?' won by <em>'+usd(gap)+'</em>':' won on the tie-break')+'</div>';
 else if(top.length>1)h='<div class="big">'+top.map(plink).join(' & ')+' are tied for the lead at '+usd(P[0].net)+'</div>';
 else h='<div class="big" style="--lead:'+P[0].color+'">'+plink(P[0])+' leads by <em>'+usd(gap)+'</em></div>';
 const res=dayResult(y,P),ys=res.v;
 let yl;
 if(!ys.length)yl='No numbers in for '+nice(y)+' yet.';
 else yl=nice(y)+': '+ys.map(o=>esc(o.p.name)+' '+(o.v>0?'+':'')+usd(o.v)).join(' · ')+
   (res.wait.length?' · waiting on '+esc(res.wait.map(p=>p.name).join(', ')):ys.length>1?(res.win?' → '+esc(res.win.name)+' took the day':' → even day'):'');
 $('#race').innerHTML=h+'<div class="y">'+yl+'</div><div class="note">'+(CHAMP?'The race ended on Day '+(diff(S.start,CHAMP.date)+1)+' ('+nice(CHAMP.date)+'). Later days still show in the daily numbers but don\'t change the standings.':'Day '+Math.max(1,diff(S.start,W.today)+1)+' of the race. No end date: it\'s over when someone reaches '+usd0(S.goal)+'.')+'</div><button class="shr" type="button" data-share="race" aria-label="Share the race as an image">'+SHARE_IC+'<span>Share</span></button>'}
function renderBoard(P,tied){
 const S=D.settings,open=new Set([...document.querySelectorAll('.tog[aria-expanded="true"]')].map(b=>b.getAttribute('aria-controls')));
 $('#board').innerHTML=P.map((p,i)=>{try{
  const pct=Math.max(0,Math.min(100,p.net/S.goal*100));
  const next=CHAMP?null:(S.milestones||[]).find(m=>p.net<m&&!p.hit[m]);
  const fin=p.crossed?'Reached '+usd0(S.goal)+' on '+nice(p.crossed)+(CHAMP&&p.crossed>CHAMP.date?', after the finish':''):CHAMP?'Finished #'+p.rank:p.finish?'<span data-g="pace">On pace</span> for ~<b>'+niceY(p.finish)+'</b>':'No pace yet: needs a profitable week';
  const one=p.stores.length===1;
  return '<li class="pl'+(p.rank===1&&!tied&&p.net>0?' first':'')+'" style="--pc:'+p.color+'">'
  +'<div class="ph"><div class="rk">'+(tied?'=':p.rank)+'</div>'+'<a class="artlink" href="#u/'+p.id+'" aria-label="'+esc(p.name)+'\'s profile">'+charBox(p,'art')+'</a>'
  +'<div><div class="nm"><a class="h plink" href="#u/'+p.id+'">'+esc(p.name)+'</a><span class="note">'+(p.crowns?'<span class="crowns" title="Weekly crowns won (most profit Mon–Sun)">👑 '+p.crowns+'</span>':'')+plural(p.stores.length,'store')+'<button class="shr sm" type="button" data-share="player" data-pid="'+p.id+'" aria-label="Share '+esc(p.name)+'\'s player card">'+SHARE_IC+'</button></span></div>'+(p.pr.trash?'<div class="trash">“'+esc(p.pr.trash)+'”</div>':'')
  +'<div class="money'+(p.net<0?' neg':'')+'">'+usd(p.net)+'</div>'
  +(CHAMP&&p.live!==p.net?'<div class="note">Final standing. '+usd(p.live)+' with the days after the finish.</div>':'')
  +'<div class="bar" role="progressbar" aria-label="'+esc(p.name)+'\'s progress to '+usd0(S.goal)+'" aria-valuenow="'+pct.toFixed(1)+'" aria-valuemin="0" aria-valuemax="100"><i style="width:'+pct+'%"></i></div>'
  +'<div class="sub"><span>'+pct.toFixed(1)+'% of '+usd0(S.goal)+(next&&next<S.goal?' · next <span data-g="milestone">milestone</span> '+short(next)+' ('+usd(next-p.net)+' to go)':'')+'</span><span class="f">'+fin+'</span></div></div></div>'
  +'<div class="stats">'
  +'<div><span><span data-g="revenue">Revenue</span></span><b>'+usd0(p.revenue)+'</b></div>'
  +'<div><span><span data-g="costs">Total costs</span></span><b>'+usd0(p.costs)+'</b></div>'
  +'<div><span>Sales</span><b>'+p.sales.toLocaleString()+'</b></div>'
  +'<div><span>Avg profit / sale</span><b>'+(p.sales?usd(p.avg):'–')+'</b></div>'
  +'<div><span>'+(p.days7<7?'Since '+nice(p.d1>D.settings.start?p.d1:D.settings.start):'Last 7 days')+'</span><b>'+usd0(p.last7)+'</b></div>'
  +'<div><span><span data-g="listings">Live listings</span></span><b>'+p.listings.toLocaleString()+'</b></div></div>'
  +'<button class="tog" aria-expanded="false" aria-controls="st-'+p.id+'">'+(one?'Daily numbers':plural(p.stores.length,'store')+' and daily numbers')+'</button>'
  +'<div class="stores" id="st-'+p.id+'" hidden>'+(p.stores.length?p.stores.map(s=>storePanel(s,one)).join(''):'<div class="empty">No stores yet.</div>')+'</div></li>'}catch(e){console.error(e);return '<li class="pl empty">Couldn\'t show '+esc(p.name)+'\'s numbers.</li>'}}).join('');
 open.forEach(id=>{const b=document.querySelector('.tog[aria-controls="'+CSS.escape(id)+'"]'),el=document.getElementById(id);if(b&&el){b.setAttribute('aria-expanded',true);el.hidden=false}});
 document.querySelectorAll('.tog').forEach(b=>b.onclick=()=>{const o=b.getAttribute('aria-expanded')==='true';b.setAttribute('aria-expanded',!o);document.getElementById(b.getAttribute('aria-controls')).hidden=o});
}
function storePanel(s,one){
 const head='<div class="top2"><span>'+slink(s.username,s.name)+' <span class="note">'+esc(s.username)+' ↗</span></span>'+(one?'<span class="note">'+(s.last?'Last report '+nice(s.last):'No reports yet')+'</span>':'<span class="'+(s.net<0?'neg':'')+'">'+usd(s.net)+'</span>')+'</div>';
 const k=one?'':'<div class="k"><div><span>Revenue</span><b>'+usd(s.revenue)+'</b></div><div><span>Total costs</span><b>'+usd(s.costs)+'</b></div>'
   +'<div><span>Sales</span><b>'+s.sales+'</b></div><div><span>Avg profit / sale</span><b>'+(s.sales?usd(s.net/s.sales):'–')+'</b></div>'
   +'<div><span>'+winLabel()+'</span><b>'+usd(s.last7)+'</b></div><div><span>Live listings</span><b>'+s.listings.toLocaleString()+'</b></div>'
   +'<div><span>Source / fees / refunds</span><b>'+usd0(s.source)+' / '+usd0(s.fees)+' / '+usd0(s.refunds)+'</b></div><div><span>Last report</span><b>'+(s.last?nice(s.last):'none yet')+'</b></div></div>';
 const rows=s.rows.slice(-7).reverse();
 const tbl=rows.length?'<div class="tw" style="margin-top:10px"><table class="days"><thead><tr><th>Day</th><th>Revenue</th><th>Costs</th><th>Fees</th><th>Refunds</th><th>Sales</th><th>Profit</th></tr></thead><tbody>'
  +rows.map(r=>'<tr data-day="'+r.date+'" data-store="'+esc(s.username)+'" title="Tap to share this day"><td>'+nice(r.date)+'</td><td>'+usd(r.revenue)+'</td><td>'+usd(r.costs)+'</td><td>'+usd(r.fees)+'</td><td>'+usd(r.refunds)+'</td><td>'+r.sales+'</td><td class="'+(r.profit<0?'neg':'')+'"><b>'+usd(r.profit)+'</b></td></tr>').join('')
  +'</tbody></table></div>'+(s.rows.length>7?'<p class="note" style="margin:6px 0 0">Last 7 reported days. Full history: <a href="api/entries/'+encodeURIComponent(s.username)+'.csv" target="_blank" rel="noopener">'+esc(s.username)+'.csv</a></p>':'')
  :'<p class="note" style="margin:8px 0 0">No days reported yet.</p>';
 const early=(s.early||[]).length?'<p class="note" style="margin:6px 0 0">'+s.early.map(r=>nice(r.date)).join(', ')+' saved early. It counts once the day is over.</p>':'';
 return '<div class="st">'+head+k+tbl+early+'</div>'}
const MSN={1:'First blood',25:'Gas money',50:'Pizza money',100:'Benjamin',150:'Ballin\' on a budget',250:'Quarter stack',400:'Rent\'s due',500:'Halfway house',750:'Final boss music',1000:'Drop Lord'};
function renderMilestones(P){
 const S=D.settings,ms=S.milestones||[S.goal];
 $('#ms').innerHTML=ms.map(m=>{
  const first=P.filter(p=>isFirst(p,m));
  if(!first.length){const lead=P[0],need=cents(m-(lead?lead.net:0));return '<div class="open"><b>'+short(m)+'</b><i>'+(MSN[m]||'')+'</i>'+(lead&&lead.net>0&&!CHAMP?esc(lead.name)+' is '+usd0(need)+' away':'Unclaimed')+'</div>'}
  return '<div class="got"><b>'+short(m)+'</b><i>'+(MSN[m]||'')+'</i>'+first.map(p=>plink(p)).join(' & ')+' · '+nice(first[0].hit[m])+'</div>'}).join('');
}
function renderFeed(){
 const byStore={};for(const p of Object.values(D.players))for(const s of p.stores||[])byStore[s.username]={store:s.name,player:p.name,pid:Object.keys(D.players).find(k=>D.players[k]===p)};
 const items=LOG.slice(0,12);
 $('#feed').innerHTML=items.length?items.map(r=>{const w=byStore[r.store]||{store:r.store,player:''};
  const span=r.from===r.to?nice(r.from):nice(r.from)+'–'+nice(r.to);
  const when=new Date(r.at).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:TZ});
  const pp=PL.find(x=>x.id===w.pid);return '<li><div><b>'+(pp?plink(pp):esc(w.player))+'</b> · '+slink(r.store,w.store)+' · '+span+(r.replaced?' <span class="note">(correction)</span>':'')
   +'<div class="w">sent by '+esc(r.by)+', '+when+' ET'+(r.days>1?' · '+r.days+' days':'')+'</div></div>'
   +'<div class="p'+(r.profit<0?' neg':'')+'">'+usd(r.profit)+'</div></li>'}).join('')
  :'<li><div class="note">No reports yet.</div></li>'}

function chart(P){
 const el=$('#chart'),S=D.settings,any=P.some(p=>p.stores.some(s=>s.rows.length));
 $('#legend').innerHTML=P.map(p=>'<span><i style="background:'+p.color+'"></i>'+esc(p.name)+'</span>').join('');
 if(!any){el.innerHTML='<div class="empty">No profit reported yet. The first report draws the first line.</div>';return}
 CW=el.clientWidth;const w=Math.max(300,CW),h=w<500?220:280,m={l:56,r:16,t:12,b:28},iw=w-m.l-m.r,ih=h-m.t-m.b;
 const n=Math.max(1,diff(S.start,W.end));
 let hi=0,lo=0;P.forEach(p=>p.series.forEach(([,v])=>{hi=Math.max(hi,v);lo=Math.min(lo,v)}));
 const step=[10,25,50,100,250,500,1000,2500].find(s=>(hi-lo)/s<=5)||2000;hi=Math.ceil(Math.max(hi,step)/step)*step;lo=Math.floor(lo/step)*step;
 const X=d=>m.l+diff(S.start,d)/n*iw,Y=v=>m.t+ih-(v-lo)/(hi-lo)*ih;
 let g='';for(let v=lo;v<=hi;v+=step)g+='<line x1="'+m.l+'" x2="'+(w-m.r)+'" y1="'+Y(v)+'" y2="'+Y(v)+'" stroke="#fff" stroke-opacity="'+(v===0?.3:.07)+'"/><text x="'+(m.l-8)+'" y="'+(Y(v)+4)+'" text-anchor="end" font-size="12" fill="var(--mute)">'+usd0(v).replace('.00','')+'</text>';
 const ticks=[S.start,W.end];if(n>6)ticks.splice(1,0,add(S.start,Math.round(n/2)));
 ticks.forEach((d,i)=>g+='<text x="'+X(d)+'" y="'+(h-6)+'" font-size="12" fill="var(--mute)" text-anchor="'+(i===0?'start':i===ticks.length-1?'end':'middle')+'">'+nice(d)+'</text>');
 const lines=P.map(p=>{const pts=p.series.map(([d,v])=>X(d).toFixed(1)+','+Y(v).toFixed(1)).join(' ');const [ld,lv]=p.series[p.series.length-1];
  const area=pts+' '+X(ld).toFixed(1)+','+Y(Math.max(lo,0))+' '+X(S.start).toFixed(1)+','+Y(Math.max(lo,0));
  return '<polygon points="'+area+'" fill="'+p.color+'" fill-opacity=".08"/><polyline fill="none" stroke="'+p.color+'" stroke-width="3" stroke-linejoin="round" points="'+pts+'"/><circle cx="'+X(ld)+'" cy="'+Y(lv)+'" r="4" fill="'+p.color+'"><title>'+esc(p.name)+': '+usd(lv)+' by '+nice(ld)+'</title></circle>'}).join('');
 el.innerHTML='<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Cumulative net profit by player">'+g+lines+'</svg>';
}

/* weekly crown: most profit Mon–Sun (finished weeks) wears the crown all next week */
let WEEKS=[];
function crowns(P){const S=D.settings;P.forEach(p=>{p.crowns=0;p.crown=false;p.crownWeeks=[]});WEEKS=[];
 for(let ws=weekMon(S.start);add(ws,6)<W.today;ws=add(ws,7)){
  const tot=P.map(p=>{let v=0;for(let i=0;i<7;i++)v=cents(v+(p.byDay[add(ws,i)]||0));return [p,v]}),top=Math.max(...tot.map(x=>x[1]));
  const win=top>0.004?tot.filter(x=>top-x[1]<0.005).map(x=>x[0]):[];
  win.forEach(p=>{p.crowns++;p.crownWeeks.push(ws)});WEEKS.push({ws,win,top})}
 const cur=WEEKS[WEEKS.length-1];if(cur&&add(cur.ws,13)>=W.today)cur.win.forEach(p=>p.crown=true)}

/* gear: pixel loot that shows up on your character as you hit milestones (looks only, never scored) */
const PAL={K:'#1b1209',B:'#c8955a',D:'#9c6b3a',R:'#e04a3a',G:'#9aa3b5',g:'#5d6577',W:'#eef1f7',L:'#7fb6d9',Y:'#f5c451',y:'#b8862a',T:'#d9c39a',O:'#ff9f1c'};
const sprite=(rows,cls,title)=>{const h=rows.length,w=rows[0].length;let r='';rows.forEach((row,y)=>[...row].forEach((c,x)=>{if(PAL[c])r+='<rect x="'+x+'" y="'+y+'" width="1.02" height="1.02" fill="'+PAL[c]+'"/>'}));
 return '<svg class="gear '+cls+'" viewBox="0 0 '+w+' '+h+'" shape-rendering="crispEdges" aria-hidden="true"><title>'+title+'</title>'+r+'</svg>'};
const GEAR=[
 [25,'boxes','Box stack','A little pile of orders at your feet.',['..KKKKK..','..KBRBK..','..KDRDK..','KKKKKKKKK','KBBRKBRBK','KDDRKDRDK','KKKKKKKKK']],
 [100,'truck','Hand truck','Moving volume now.',['.G.......','.G.......','.GKKKKKK.','.GKBBRBK.','.GKDDRDK.','.GKKKKKK.','.GKBBRBK.','.GKDDRDK.','.GKKKKKK.','.GGGGGGGG','KKK......','KgK......','KKK......']],
 [250,'gun','Gold tape','Quarter stack. Your tape goes gold.',['..YYYY..','.YyyyyY.','YyY..YyY','Yy....yY','Yy....yY','YyY..YyY','.YyyyyY.','..YYYY..']],
 [400,'van','Delivery van','Your own fleet, parked behind you.',['...KKKKKKKKKKKKKKK..','..KWWWWWWWWWWWWWWWK.','.KLLWWWWWWWWWWWWWWK.','KLLLWWWWWWWWWWWWWWK.','KWWWWWRRRRRRRRRRRRK.','KWWWWWWWWWWWWWWWWWKK','KOWWWWWWWWWWWWWWWWKK','KKKKKKKKKKKKKKKKKKKK','..KKK.........KKK...','..KgK.........KgK...','...K...........K....']],
 [500,'gold','Gold frame','Halfway. Your card goes gold.',null],
 [1000,'trophy','The trophy','$1K. Season over.',['YYYYYYYYY','YyYYYYYyY','Y.YYYYY.Y','.YYYYYYY.','..YYYYY..','...YyY...','....Y....','...yYy...','..YYYYY..','..yyyyy..']]];
const CROWN=['Y...Y...Y','YY.YYY.YY','YYYYYYYYY','YRYYRYYRY','YYYYYYYYY','yyyyyyyyy'];
const gearOf=p=>GEAR.filter(g=>p.hit&&p.hit[g[0]]);
function charBox(p,cls){ // the board character with crown + gear layered on
 const g=gearOf(p),has=k=>g.some(x=>x[1]===k);
 const tip=[p.crown?'👑 Weekly crown holder':'',...g.map(x=>x[2])].filter(Boolean).join(' · ');
 return '<span class="cbox'+(p.art?' png':'')+(has('gold')?' gilded':'')+'" style="--pc:'+p.color+'"'+(tip?' title="'+esc(tip)+'"':'')+'>'
  +(has('van')?sprite(GEAR[3][4],'van','Delivery van'):'')+avatar(p,cls)
  +(has('boxes')?sprite(GEAR[0][4],'boxes','Box stack'):'')+(has('truck')?sprite(GEAR[1][4],'truck','Hand truck'):'')
  +(has('gun')?sprite(GEAR[2][4],'gun','Gold tape'):'')+(has('trophy')?sprite(GEAR[5][4],'trophy','Trophy'):'')
  +(p.crown?sprite(CROWN,'crown','Weekly crown'):'')+'</span>'}

/* fun badges: bragging only, never scored */
const BADGES=[
 ['🛎️','Cha-ching','Log your first sale.',x=>x.days.find(d=>d.sales>0)?.date],
 ['🍜','Ramen money','A day with $20+ profit.',x=>x.days.find(d=>d.profit>=20)?.date],
 ['🍕','Pizza party','A day with $50+ profit.',x=>x.days.find(d=>d.profit>=50)?.date],
 ['💯','Benjamin day','A day with $100+ profit.',x=>x.days.find(d=>d.profit>=100)?.date],
 ['💰','Big week','$250+ profit in one Monday–Sunday week.',x=>bigWeek(x.days,250)],
 ['🎩','Hat trick','3+ sales in one day.',x=>x.days.find(d=>d.sales>=3)?.date],
 ['🎰','Lucky 7','Exactly 7 sales in one day.',x=>x.days.find(d=>d.sales===7)?.date],
 ['🔟','Double digits','10+ sales in one day.',x=>x.days.find(d=>d.sales>=10)?.date],
 ['🔥','Heating up','3 profitable days in a row.',x=>streak(x.days,d=>d.profit>0,3)],
 ['☄️','Absolute heater','7 profitable days in a row.',x=>streak(x.days,d=>d.profit>0,7)],
 ['🛋️','Weekend warrior','Profit on both Saturday and Sunday of a weekend.',x=>weekend(x.days)],
 ['📅','Perfect attendance','Numbers in for 7 days in a row.',x=>streak(x.days,()=>true,7)],
 ['🗓️','No days off','Numbers in for 30 days in a row.',x=>streak(x.days,()=>true,30)],
 ['🌵','Tumbleweed','Report a $0 day. Respect for showing up.',x=>x.days.find(d=>d.sales===0&&d.revenue===0)?.date],
 ['🧈','Butterfingers','Send a buyer a refund.',x=>x.days.find(d=>d.refunds>0)?.date],
 ['🤡','Paid to work','A day where you lost money.',x=>x.days.find(d=>d.profit<0)?.date],
 ['🧾','The taxman cometh','A sales day where eBay and ad fees beat your profit.',x=>x.days.find(d=>d.sales>0&&d.fees>d.profit)?.date],
 ['🥫','Charity work','A sales day averaging under $3 profit a sale.',x=>x.days.find(d=>d.sales>0&&d.profit/d.sales<3)?.date],
 ['💎','Margin monster','Average $10+ profit a sale once you have 10+ sales.',x=>{let n=0,p=0;for(const d of x.days){n+=d.sales;p=cents(p+d.profit);if(n>=10&&p/n>=10)return d.date}return null}],
 ['🛒','Big spender','$500+ of supplier orders in one day.',x=>x.days.find(d=>d.costs>=500)?.date],
 ['🏛️','Century club','100 total sales.',x=>cumHit(x.days,'sales',100)],
 ['🏪','Grand opening','1,000 live listings.',x=>listHit(x,1000)],
 ['📦','Shelf stocker','2,500 live listings.',x=>listHit(x,2500)],
 ['🏭','Warehouse','10,000 live listings.',x=>listHit(x,10000)],
 ['🏠','Landlord','Run 2 stores at once.',x=>nthStore(x,2)],
 ['🏘️','Slumlord','Run 3+ stores at once.',x=>nthStore(x,3)],
 ['🥷','Day thief','Out-earn everyone on a day.',x=>x.dayWins[0]],
 ['📸','Photo finish','Win a day by less than $1.',x=>x.wins.find(w=>w.m<1)?.d],
 ['💥','Blowout','Win a day by $50 or more.',x=>x.wins.find(w=>w.m>=50)?.d],
 ['😤','Bully','Win 5 days in a row.',x=>x.bully],
 ['🔄','Comeback kid','Take the lead after being behind.',x=>x.comeback],
 ['🦉','Night owl','Send a report between midnight and 5 AM (US Eastern).',x=>x.log.find(r=>{const h=hourET(r.at);return h>=0&&h<5})&&dayET(new Date(x.log.find(r=>{const h=hourET(r.at);return h>=0&&h<5}).at))],
 ['🐓','Early bird','Send a report between 5 and 7 AM (US Eastern).',x=>x.log.find(r=>{const h=hourET(r.at);return h>=5&&h<7})&&dayET(new Date(x.log.find(r=>{const h=hourET(r.at);return h>=5&&h<7}).at))],
 ['⌨️','Ctrl+Z','Correct a day you already reported.',x=>{const r=x.log.find(r=>r.replaced>0);return r?dayET(new Date(r.at)):null}]
];
function bigWeek(days,n){const w={};for(const d of days){const k=weekMon(d.date);w[k]=cents((w[k]||0)+d.profit);if(w[k]>=n)return d.date}return null}
function weekMon(iso){const d=new Date(iso+'T12:00:00Z');return add(iso,-((d.getUTCDay()+6)%7))}
function weekend(days){const m=Object.fromEntries(days.map(d=>[d.date,d]));for(const d of days){if(new Date(d.date+'T12:00:00Z').getUTCDay()===0&&d.profit>0){const sat=m[add(d.date,-1)];if(sat&&sat.profit>0)return d.date}}return null}
function nthStore(x,n){if(x.stores.length<n)return null;const S=D.settings.start;return x.stores.map(s=>s.start>S?s.start:S).sort()[n-1]}
function listHit(x,n){ // first day the player's stores together had n+ live listings (latest known count per store as of that day)
 const ev=[];for(const s of x.stores){if(s.listingsBase)ev.push([s.listingsBase.date,s.username,s.listingsBase.count]);for(const r of s.rows)if(r.listings>0)ev.push([r.date,s.username,r.listings])}
 ev.sort((a,b)=>a[0]<b[0]?-1:1);const cur={};const S=D.settings.start;
 for(const [d,u,c] of ev){cur[u]=c;if(Object.values(cur).reduce((t,v)=>t+v,0)>=n)return d<S?S:d}return null}
const hourET=iso=>+new Intl.DateTimeFormat('en-US',{timeZone:TZ,hour:'numeric',hourCycle:'h23'}).format(new Date(iso));
function streak(days,ok,n){let run=0,prev=null;
 for(const d of days){const cont=prev&&add(prev,1)===d.date;run=ok(d)?(cont?run+1:1):0;if(run>=n)return d.date;prev=d.date}return null}
function cumHit(days,k,n){let c=0;for(const d of days){c+=d[k];if(c>=n)return d.date}return null}
// a report that changed nothing (same store, days and profit as the one before it) earns no badges
const resent=(r,i)=>{const q=LOG.slice(i+1).find(q=>q.store===r.store&&q.from<=r.to&&q.to>=r.from);return r.replaced>=r.days&&!!q&&q.from===r.from&&q.to===r.to&&q.days===r.days&&q.profit===r.profit};
function renderBadges(P){
 const byStore={};P.forEach(p=>p.stores.forEach(s=>byStore[s.username]=p.id));
 const X=P.map(p=>{
  const map={};for(const s of p.stores)for(const r of s.rows){const o=map[r.date]||(map[r.date]={date:r.date,revenue:0,costs:0,fees:0,refunds:0,sales:0,profit:0});
   for(const k of ['revenue','costs','fees','refunds','sales','profit'])o[k]=cents(o[k]+r[k])}
  const days=Object.values(map).sort((a,b)=>a.date<b.date?-1:1);
  return {...p,days,lastDate:days.length?days[days.length-1].date:W.today,log:LOG.filter((r,i)=>byStore[r.store]===p.id&&!resent(r,i)).slice().reverse(),dayWins:[],wins:[],bully:null,comeback:null}});
 // head-to-head days, streaks of wins, comebacks
 if(X.length>1){const dates=[...new Set(X.flatMap(x=>x.days.map(d=>d.date)))].sort();let runs={},behind={};
  for(const dt of dates){const r=dayResult(dt,X),w=r.win;
   if(w){w.dayWins.push(dt);w.wins.push({d:dt,m:r.m});
     const lw=w.dayWins[w.dayWins.length-2];runs[w.id]=lw&&add(lw,1)===dt?(runs[w.id]||0)+1:1;
     X.forEach(x=>{if(x!==w)runs[x.id]=0});if(runs[w.id]>=5&&!w.bully)w.bully=dt}
   else if(r.done)X.forEach(x=>runs[x.id]=0);
   if(CHAMP&&dt>CHAMP.date)continue; // no lead changes after the finish
   const cum=X.filter(x=>x.d1<=dt).map(x=>({x,c:x.series.find(s=>s[0]===dt)?.[1]??0}));const top=Math.max(...cum.map(o=>o.c));
   cum.forEach(o=>{if(o.c<top-0.004)behind[o.x.id]=true;else if(behind[o.x.id]&&cum.filter(q=>q.c===top).length===1&&!o.x.comeback)o.x.comeback=dt})}}
 const rows=BADGES.map(([ic,name,desc,fn])=>{const got=X.map(x=>({x,d:safe(fn,x)})).filter(o=>o.d);return {ic,name,desc,got}});
 window.BROWS=rows;
 rows.sort((a,b)=>(b.got.length>0)-(a.got.length>0));
 const tally=X.map(x=>({x,n:rows.filter(r=>r.got.some(o=>o.x===x)).length})).sort((a,b)=>b.n-a.n);
 $('#bd-sum').innerHTML='<div class="big">Badge case</div><div class="tally">'+tally.map(t=>'<div style="color:'+t.x.color+'"><span>'+t.n+'</span> / '+BADGES.length+' · '+plink(t.x)+'</div>').join('')+'</div><div class="note">Collect them all. Zero points, maximum bragging rights.</div>';
 $('#bd-grid').innerHTML=rows.map(r=>'<div class="bdg'+(r.got.length?' on':'')+'"><div class="ic" aria-hidden="true">'+r.ic+'</div><b>'+esc(r.name)+'</b><p>'+esc(r.desc)+'</p><div class="who">'
  +(r.got.length?r.got.map(o=>'<a class="bchip" href="#u/'+o.x.id+'" style="color:'+o.x.color+'">'+esc(o.x.name)+' · '+nice(o.d)+'</a>').join(''):'<span class="lock">Locked</span>')+'</div></div>').join('');
}

/* forms */
let formsReady=false,PREFILLED=false;
const storeOptions=P=>P.filter(p=>ME&&(p.id===ME.player||ME.admin)).slice().sort((x,y)=>(ME&&y.id===ME.player)-(ME&&x.id===ME.player)).map(p=>'<optgroup label="'+esc(p.name)+'">'+p.stores.map(s=>'<option value="'+esc(s.username)+'">'+esc(s.name)+'</option>').join('')+'</optgroup>').join('');
const DNUMS=['#d-revenue','#d-costs','#d-fees','#d-refunds','#d-sales','#d-listings'];
// The day limit moves at midnight ET, so it's set again on every render. The chosen day only moves while the form is empty.
function syncDates(){const d=$('#d-date'),y=lastDone(),s=$('#s-start'),t=dayET();d.max=y;d.min=D.settings.start;s.max=t;if(!s.value)s.value=t;
 if(!d.value||(d.value===d.dataset.def&&DNUMS.every(i=>!$(i).value)))d.value=y;d.dataset.def=y}
function fillStores(id,opts,all){const el=$(id);if(el.value)el.dataset.was=el.value; // keep the picked store through a log-out and back in
 el.innerHTML=(all||'')+(opts||(ME&&!all?'<option value="">Add a store first</option>':''));const was=el.dataset.was;if(was&&[...el.options].some(o=>o.value===was))el.value=was}
function fillForms(P){
 syncDates();if(formsReady)return;formsReady=true;
 const opts=P.some(p=>ME&&(p.id===ME.player||ME.admin)&&p.stores.length)?storeOptions(P):'';
 fillStores('#d-store',opts);fillStores('#c-store',opts);fillStores('#a-store',opts,'<option value="all">All my stores</option>');
  $('#s-player').innerHTML=Object.entries(D.players).filter(([id])=>ME&&id===ME.player).map(([id,p])=>'<option value="'+id+'">'+esc(p.name)+'</option>').join('');
  $('#s-player').closest('div').hidden=true; // you can only add stores for yourself
 $('#fday').addEventListener('focusin',syncDates);
 const go=$('#fday').querySelector('.go');let armed='',at=0;
 const disarm=()=>{if(!armed)return;armed='';go.textContent='Send report';$('#d-msg').textContent=''};
 // Blank listings: a day that's saved keeps its count, the newest day gets the latest count, any other day is saved as unknown.
 const defListings=()=>{const u=$('#d-store').value,d=$('#d-date').value,st=storeOf(u);if(!st||savedRow(u,d))return 0;
  return (ROWS[u]||[]).some(r=>r.date>d)||(st.listings&&st.listings.date>d)?0:storeStats(st).listings};
 const pre=()=>{const o=savedRow($('#d-store').value,$('#d-date').value);$('#d-listings').placeholder=defListings()||(o&&o.listings)||'optional'};
 // Typing 1,234.56 by hand is fine; 12,50 is not.
 const typed=i=>{const v=$(i).value.trim();return /^\$?\d{1,3}(,\d{3})+(\.\d*)?$/.test(v)?v.replace(/,/g,''):v};
 const live=()=>{disarm();pre();const n=['revenue','costs','fees','refunds'].map(c=>cellNum(typed('#d-'+c)||'0',c));
  const x=n.some(v=>v[1])?NaN:toCents(n[0][0]-n[1][0]-n[2][0]-n[3][0]);$('#d-net').textContent=isFinite(x)?usd(x):'–';$('#d-net').style.color=x<0?'var(--red)':''};
 $('#d-store').onchange=()=>{disarm();pre()};pre();
 [...DNUMS,'#d-date'].forEach(i=>$(i).oninput=live);
 $('#fday').onsubmit=async e=>{e.preventDefault();if(go.disabled||Date.now()-at<600)return;const m=$('#d-msg');m.className='msg err'; // a double click doesn't count as the confirmation
  if(!TOKEN||!ME){m.textContent='Log in first.';openModal('login');return}
  const u=$('#d-store').value,st=storeOf(u);if(!st)return m.textContent=NO_STORE;
  const raw={date:$('#d-date').value};for(const c of COLS.slice(1))raw[c]=typed('#d-'+c)||(c==='listings'?String(defListings()):'0');
  if(!raw.date)return m.textContent='Pick the day these numbers are for.';
  const [r]=checkRows([raw],st);if(r.errs.length)return m.textContent=r.errs[0];
  if(r.revenue===0&&r.sales>0)return m.textContent='You entered sales but no revenue.';
  const sig=JSON.stringify([u,raw]);
  if(armed!==sig){
   if(r.old&&!r.same){armed=sig;at=Date.now();m.className='msg';m.innerHTML=nice(r.date)+' already has different numbers. Press the button again to replace them.'+rowsTable([r]);go.textContent='Replace '+nice(r.date);return}
   if(!r.old&&r.revenue+r.costs+r.fees+r.refunds===0){armed=sig;at=Date.now();m.className='msg';m.textContent='Everything is $0. No sales on '+nice(r.date)+'? Press Send report again to log a $0 day.';return}}
  disarm();go.disabled=true;
  try{await sendRows(u,[r],m,()=>{DNUMS.forEach(i=>$(i).value='');live();document.querySelectorAll('.filled').forEach(e=>e.classList.remove('filled'));clearParam('report')});pre()}finally{go.disabled=false}};
 let csv=null,csvOk='',csvAt=0;const cgo=$('#c-go'),cm=$('#c-msg');
 const csvArm=k=>{csvOk=k||'';cgo.textContent='Send CSV'};
 const csvCheck=()=>{if(!csv)return null;const st=storeOf($('#c-store').value);cgo.disabled=true;cm.className='msg err';
  if(!st){cm.textContent=ME?NO_STORE:'Log in first.';cgo.disabled=!!ME;return null}
  const rows=checkRows(csv,st),bad=rows.filter(r=>r.errs.length);
  if(bad.length){cm.innerHTML='Nothing was sent. Fix '+plural(bad.length,'line')+' and pick the file again:<br>'+bad.slice(0,6).map(r=>esc(r.at+': '+r.errs.join(' '))).join('<br>')+(bad.length>6?'<br>…and '+(bad.length-6)+' more':'');return null}
  rows.sort((a,b)=>a.date<b.date?-1:1);const rpl=rows.filter(r=>r.old&&!r.same),same=rows.filter(r=>r.same).length;
  cm.className='msg';cm.innerHTML=plural(rows.length,'day')+' ('+nice(rows[0].date)+' to '+nice(rows[rows.length-1].date)+') · net profit '+usd(toCents(rows.reduce((a,r)=>a+r.profit,0)))
   +(same?'<br>'+plural(same,'day')+(same===1?' is':' are')+' already saved with these numbers.':'')+(rpl.length?'<br>'+plural(rpl.length,'day')+(rpl.length===1?' replaces':' replace')+' different numbers:<div class="cmp">'+rowsTable(rpl)+'</div>':'');
  cgo.disabled=false;return {rows,rpl}};
 $('#c-store').onchange=()=>{csvArm();csvCheck()};csvCheck();
 $('#c-file').onchange=async()=>{const f=$('#c-file').files[0];csv=null;csvArm();cgo.disabled=true;cm.textContent='';if(!f)return;
  try{const b=await f.arrayBuffer(),h=new Uint8Array(b,0,Math.min(2,b.byteLength));if($('#c-file').files[0]!==f)return;
   csv=parseCSV(new TextDecoder(h[0]===255&&h[1]===254?'utf-16le':'utf-8').decode(b));if(!csv.length){csv=null;throw new Error('No data rows under the header.')}
   csvCheck()}
  catch(err){cm.className='msg err';cm.textContent=err.message}};
 cgo.onclick=async()=>{if(cgo.disabled||Date.now()-csvAt<600)return;if(!TOKEN||!ME){openModal('login');return}
  const u=$('#c-store').value,c=csvCheck();if(!c)return;
  const key=u+c.rpl.map(r=>JSON.stringify([rowData(r),r.old])).join();
  if(c.rpl.length&&csvOk!==key){csvArm(key);csvAt=Date.now();cgo.textContent='Replace '+plural(c.rpl.length,'day')+' and save';cm.insertAdjacentHTML('beforeend','Press the button again to replace '+(c.rpl.length===1?'it.':'them.'));return}
  csvArm();cgo.disabled=true;
  if(!await sendRows(u,c.rows,cm,()=>{csv=null;$('#c-file').value=''})&&csv)cgo.disabled=false};
 setupAI();prefillFromLink();
 $('#fstore').onsubmit=async e=>{e.preventDefault();const m=$('#s-msg'),b=$('#fstore').querySelector('.go');if(b.disabled)return;m.className='msg err';
  const pid=$('#s-player').value,name=$('#s-name').value.trim(),user=$('#s-user').value.trim().toLowerCase().replace(/^@/,''),start=$('#s-start').value;
  if(!TOKEN||!ME){m.textContent='Log in first.';openModal('login');return}
  if(!name)return m.textContent='Give the store a name.';
  if(!/^[a-z0-9][a-z0-9._-]{1,63}$/.test(user))return m.textContent='eBay username: letters, numbers, dots, dashes or underscores.';
  if(allStores().some(s=>s.username===user))return m.textContent='That store is already in the league.';
  if(!start||start>dayET())return m.textContent='Pick a start date that isn\'t in the future.';
  m.className='msg';m.textContent='Adding…';b.disabled=true;
  try{const j=await api('store',{player:pid,name,username:user,start});$('#s-name').value='';$('#s-user').value='';formsReady=false;
   m.textContent='Added '+j.name+'. '+j.player+' now has '+plural(j.count,'store')+' in the race.';if(!await softReload())m.textContent+=NO_REFRESH}
  catch(err){m.className='msg err';m.textContent=err.message}finally{b.disabled=false}};
}
/* ---------- first-time setup questionnaire (private to each player) ---------- */
let SETUP_EDIT=false;
const SQ=[
 ['ai','Which AI will send your numbers?',[['claude-chrome','Claude + Claude in Chrome (recommended)'],['claude','Claude, no Chrome extension yet'],['grok','Grok'],['chatgpt','ChatGPT'],['manual','None, I\'ll type them in']]],
 ['profile','Do you have a Chrome profile signed in to your store\'s eBay?',[['yes','Yes'],['no','No'],['unsure','Not sure']]],
 ['ext','Is Claude in Chrome installed in that profile?',[['yes','Yes'],['no','No'],['unsure','Not sure']],s=>s.ai==='claude-chrome'||s.ai==='claude'],
 ['email','Which email gets your Amazon order emails?','email'],
 ['mailConnected','Is that email connected to your AI (Gmail connector)?',[['yes','Yes'],['no','No'],['unsure','Not sure']],s=>s.ai!=='manual'],
 ['handFulfill','When Dropanion flags an order, where do you usually buy it?',[['amazon','Amazon, by hand'],['other','Sometimes Walmart, Target, etc.'],['rarely','Hasn\'t happened yet']]],
 ['time','What time should the daily run happen? (US Eastern)','time',s=>s.ai!=='manual']
];
function setupForm(s){
 s=s||{ai:'claude-chrome',profile:'yes',ext:'unsure',email:'',mailConnected:'unsure',handFulfill:'amazon',time:'09:00'};
 return '<form id="setup-f" class="setupf"><div class="sq-head"><h2 style="margin:0">Quick setup</h2><span class="note">7 questions · 1 minute · only you see this</span></div>'
  +'<p class="lead2" style="margin-top:8px">Your answers tailor the AI prompts to how you actually run your store, and show you what still needs connecting.</p>'
  +SQ.map(([k,q,opts,show])=>'<fieldset class="sq" data-k="'+k+'"'+(show&&!show(s)?' hidden':'')+'><legend>'+(typeof opts==='string'?'<label for="sq-'+k+'">'+q+'</label>':q)+'</legend>'
   +(opts==='email'?'<input type="email" id="sq-email" name="email" value="'+esc(s.email||'')+'" placeholder="you@gmail.com" autocomplete="email">'
   :opts==='time'?'<input type="time" id="sq-time" name="time" value="'+esc(s.time||'09:00')+'">'
   :'<div class="opts">'+opts.map(([v,l])=>'<label class="opt"><input type="radio" name="'+k+'" value="'+v+'"'+(s[k]===v?' checked':'')+'><span>'+l+'</span></label>').join('')+'</div>')
   +'</fieldset>').join('')
  +'<div class="copyrow"><button class="go" type="submit">Save setup</button>'+(ME&&ME.setup?'<button class="pill ghost" type="button" id="setup-cancel">Cancel</button>':'')+'<span class="msg" id="setup-msg" role="status"></span></div></form>'}
function readSetup(){const f=$('#setup-f'),o={};SQ.forEach(([k,,opts])=>{if(opts==='email'||opts==='time')o[k]=f.elements[k].value.trim();else{const c=f.querySelector('input[name="'+k+'"]:checked');o[k]=c?c.value:null}});return o}
function checklist(s){
 const items=[],yes=v=>v==='yes';
 const hasKey=!!myKey();
 if(s.ai==='manual'){items.push([true,'Using <b>Do it myself</b>. You can switch to an AI anytime by editing your setup.']);return items}
 if(s.ai==='grok'||s.ai==='chatgpt')items.push([false,'<b>'+(s.ai==='grok'?'Grok':'ChatGPT')+' can\'t get into your signed-in eBay Seller Hub</b>, which is where the sales and fees come from. Use Claude with Claude in Chrome for automatic reports, or use Do it myself.']);
 items.push([yes(s.profile),yes(s.profile)?'Chrome profile signed in to your store\'s eBay':'<b>Make a Chrome profile for your store</b> and sign in to its eBay there (the Dropanion course sets one up per store).']);
 if(s.ai==='claude'||s.ai==='claude-chrome')items.push([yes(s.ext),yes(s.ext)?'Claude in Chrome installed in that profile':'<b>Install Claude in Chrome in that same profile</b> (Chrome Web Store), so Claude can read eBay Seller Hub. Extensions are per profile.']);
 items.push([!!s.email&&yes(s.mailConnected),s.email&&yes(s.mailConnected)?'Amazon order emails ('+esc(s.email)+') connected':'<b>Connect '+(s.email?esc(s.email):'the email that gets your Amazon orders')+' to Claude</b> with the Gmail connector (in Claude\'s connector settings). That\'s where the AI finds what you paid. Claude can\'t open Amazon.com itself.']);
 items.push([null,'<b>Stay logged in to Drop League</b> in at least one Chrome window that has Claude in Chrome. Any window works; the AI reads eBay in your store\'s window and saves from whichever one is logged in here.']);
 return items}
function renderSetup(){
 const el=$('#setup');if(!el)return;
 if(!ME||STATIC){el.innerHTML='';el.hidden=true;const sg=document.querySelector('.seg');if(sg&&sg.hidden){sg.hidden=false;setMode('ai1')}return}
 el.hidden=false;const s=ME.setup;const hideModes=(!s&&!PREFILLED)||SETUP_EDIT;document.querySelector('.seg').hidden=hideModes;['ai1','ai2','self'].forEach(k=>{if(hideModes)$('#m-'+k).hidden=true});if(!hideModes&&[...document.querySelectorAll('.mode')].every(x=>x.hidden)){let m=s.ai==='manual'?'self':'ai2';try{m=localStorage.getItem('dl-mode')||m}catch(e){}setMode(m)}
 if(!s||SETUP_EDIT){if(el.dataset.for===ME.player&&$('#setup-f'))return; // a refresh mustn't wipe half-filled answers
  el.dataset.for=ME.player;el.className='card setup';el.innerHTML=setupForm(s);
  const f=$('#setup-f');
  f.addEventListener('change',()=>{const cur=readSetup();SQ.forEach(([k,,,show])=>{const fs=f.querySelector('[data-k="'+k+'"]');if(show)fs.hidden=!show(cur)})});
  f.onsubmit=async e=>{e.preventDefault();const m=$('#setup-msg'),b=f.querySelector('.go');if(b.disabled)return;b.disabled=true;m.className='msg';m.textContent='Saving…';
   try{const o=readSetup();await api('profile',{setup:o});ME=await api('me');SETUP_EDIT=false;$('#s2-time').value=o.time||'09:00';$('#s2-agent').value=(o.ai==='grok'||o.ai==='chatgpt')?'cloud':'claude';renderSetup();updPrompts();renderKeyboxes();
    setMode(o.ai==='manual'?'self':'ai2');toast('Setup saved. Your prompts are tailored now.')}catch(err){m.className='msg err';m.textContent=err.message}finally{b.disabled=false}};
  const c=$('#setup-cancel');if(c)c.onclick=()=>{SETUP_EDIT=false;renderSetup()};return}
 const items=checklist(s),left=items.filter(i=>i[0]===false).length;
 el.className='card setup done';
 el.innerHTML='<div class="sq-head"><h2 style="margin:0">'+(left?'Your setup · '+left+' thing'+(left>1?'s':'')+' left':'Your setup · all set ✓')+'</h2><button class="lnk" type="button" id="setup-edit">Edit answers</button></div>'
  +'<ul class="check">'+items.map(([ok,t])=>'<li class="'+(ok===null?'info':ok?'ok':'todo')+'"><span aria-hidden="true">'+(ok===null?'→':ok?'✓':'○')+'</span><span class="sr">'+(ok===null?'Note: ':ok?'Done: ':'To do: ')+'</span><span>'+t+'</span></li>').join('')+'</ul>';
 $('#setup-edit').onclick=()=>{SETUP_EDIT=true;renderSetup()};
}

/* ---------- league chat ---------- */
let CHAT=[],CHAT_AT=0,CHAT_T=null,CHAT_BUSY=false,CHAT_OPEN=false;
const chatSeen=()=>{try{const n=+localStorage.getItem('dl-chat-seen');return isFinite(n)&&n<=Date.now()+864e5?n:0}catch(e){return 0}};
function markChatSeen(){const last=CHAT.length?CHAT[CHAT.length-1].at:0;try{localStorage.setItem('dl-chat-seen',String(last))}catch(e){}renderChatBadge();chatPill()}
/* Automatic posts: only big moments get the full card. Everything else is one line (tap it for the card),
   and a daily report that made no money doesn't show at all, unless someone replied to it. */
const BIG_MARKS=[100,250,500,750,1000],BIG_DAY=40;
function bigCard(m){const c=m.card;
 if(c.type==='badge')return false;
 if(c.type==='milestone')return BIG_MARKS.includes(+c.m);
 if(c.type!=='day')return true; // weekly wrap, season wrapped
 if((c.trend||[]).some(([d,v])=>d>=c.from&&d<=c.to&&v>=BIG_DAY))return true;
 const p=PL.find(x=>x.id===m.pid);if(!p||!p.series)return false;
 const at=(x,d)=>x.series.reduce((v,[day,sum])=>day<=d?sum:v,0),before=add(c.from,-1);
 if(BIG_MARKS.some(k=>at(p,before)<k&&at(p,c.to)>=k))return true;
 const leads=d=>PL.every(o=>o.id===p.id||at(o,d)<at(p,d));
 return !leads(before)&&leads(c.to)}
const chatShown=m=>!(m.system&&m.card&&m.card.type==='day'&&!(m.card.profit>0))||CHAT.some(x=>x.reply===m.id);
function lineText(m){const c=m.card;if(!c||c.type!=='day')return m.text;
 return c.name+' logged '+(c.profit<0?'':'+')+usd(c.profit)+' · '+(c.from===c.to?nice(c.to):nice(c.from)+' – '+nice(c.to))+(/\(correction\)/.test(m.text)?' (correction)':'')}
const chatFresh=()=>{const seen=chatSeen();return CHAT.filter(m=>m.at>seen&&!(ME&&m.pid===ME.player&&!m.system)&&chatShown(m))};
const chatNear=()=>{const el=$('#chat-list');return el.scrollHeight-el.scrollTop-el.clientHeight<120};
// Reading older messages: don't jump, show a button instead. New ones stay unread until you get down to them.
function chatPill(){const b=$('#chat-new');if(b)b.hidden=!(ME&&CHAT_OPEN&&!chatNear()&&chatFresh().length)}
function chatRead(){if(CHAT_OPEN&&!document.hidden&&chatNear()&&chatFresh().length)markChatSeen();else chatPill()}
function renderChatBadge(){const t=$('#chat-btn');if(!t)return;
 const fresh=chatFresh(),n=fresh.length,at=fresh.some(tagsMe);
 let b=t.querySelector('.cbadge');if(!n){if(b)b.remove();return}
 if(!b){b=document.createElement('span');b.className='cbadge';t.appendChild(b)}b.classList.toggle('at',at);b.textContent=at?'@':n>9?'9+':n;b.setAttribute('aria-label',n+' new messages'+(at?', you were tagged':''))}
/* reactions */
const RX=['🔥','💀','😂','🧢','👀'];
function rxHTML(m){const r=m.reactions||{},ks=RX.filter(k=>(r[k]||[]).length);if(!ks.length)return '';
 return '<div class="rx">'+ks.map(k=>{const who=r[k],mine=ME&&who.includes(ME.player);const names=who.map(id=>(PL.find(p=>p.id===id)||{name:id}).name).join(', ');
  return '<button type="button" class="rxc'+(mine?' mine':'')+'" data-rx="'+k+'" data-rid="'+esc(m.id)+'" title="'+esc(names)+'" aria-label="'+k+' '+who.length+(mine?', yours':'')+'. Tap to toggle">'+k+'<span>'+who.length+'</span></button>'}).join('')+'</div>'}
async function toggleRx(id,emoji){const m=CHAT.find(x=>x.id===id);if(!ME||!m)return;
 const r={...(m.reactions||{})},who=new Set(r[emoji]||[]);who.has(ME.player)?who.delete(ME.player):who.add(ME.player);if(who.size)r[emoji]=[...who];else delete r[emoji];
 m.reactions=r;renderChat(false);
 try{const j=await api('react',{id,emoji});m.reactions=j.reactions;renderChat(false)}catch(e){toast(e.message);loadChat()}}
let RXFOR=null;
function openRxPick(id,x,y){let pk=$('#rxpick');if(!pk){pk=document.createElement('div');pk.id='rxpick';pk.className='rxpick';pk.setAttribute('role','menu');document.body.appendChild(pk);
  document.addEventListener('pointerdown',e=>{if(!pk.hidden&&!pk.contains(e.target))closeRxPick()},true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pk.hidden){e.stopPropagation();closeRxPick()}},true);
  $('#chat-list').addEventListener('scroll',closeRxPick,{passive:true})}
 const m=CHAT.find(z=>z.id===id);if(!ME||!m)return;RXFOR=id;const r=m.reactions||{};
 pk.innerHTML=RX.map(k=>'<button type="button" role="menuitem" data-k="'+k+'" class="'+((r[k]||[]).includes(ME.player)?'on':'')+'" aria-label="React '+k+'">'+k+'</button>').join('')+'<button type="button" class="rp" role="menuitem">↩ Reply</button>';
 pk.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{const k=b.dataset.k;closeRxPick();toggleRx(id,k)});
 pk.querySelector('.rp').onclick=()=>{closeRxPick();setReply(id)};
 pk.hidden=false;const w=pk.offsetWidth,h=pk.offsetHeight;pk.style.left=Math.max(8,Math.min(innerWidth-w-8,x-w/2))+'px';pk.style.top=(y-h-14<8?y+14:y-h-14)+'px';
 const f=pk.querySelector('button');if(f)f.focus({preventScroll:true})}
function closeRxPick(){const pk=$('#rxpick');if(pk)pk.hidden=true;RXFOR=null}

/* replies + @mentions */
let REPLY=null;
const handleOf=p=>String(p.name||'').replace(/\s+/g,'');
function playerByTag(t){t=String(t).toLowerCase().replace(/\.+$/,'');return PL.find(p=>[p.id,handleOf(p),String(p.realName||'').replace(/\s+/g,''),p.pr&&p.pr.username].filter(Boolean).some(h=>String(h).toLowerCase()===t))}
function tagsMe(m){if(!ME||m.pid===ME.player&&!m.system)return false;if((m.mentions||[]).includes(ME.player))return true;
 return [...String(m.text||'').matchAll(/@([A-Za-z0-9_.]+)/g)].some(x=>{const p=playerByTag(x[1]);return p&&p.id===ME.player})}
function mentionify(html){let inA=false;return html.split(/(<[^>]+>)/).map(part=>{if(part[0]==='<'){if(/^<a[\s>]/i.test(part))inA=true;else if(/^<\/a>/i.test(part))inA=false;return part}
 return inA?part:part.replace(/@([A-Za-z0-9_.]+)/g,(all,t)=>{const p=playerByTag(t);if(!p)return all;const tail=(t.match(/\.+$/)||[''])[0];return '<a href="#u/'+p.id+'" class="mention'+(ME&&p.id===ME.player?' tagged-me':'')+'" style="--pc:'+p.color+'">@'+esc(handleOf(p))+'</a>'+tail})}).join('')}
const chatText=t=>mentionify(linkify(t));
function snipOf(m){const t=String(m.text||'').replace(/https?:\/\/\S+/g,'').replace(/\s+/g,' ').trim();
 if(t)return t.length>90?t.slice(0,88)+'…':t;return m.card?(m.card.type==='badge'?'🏅 Badge card':m.card.type==='milestone'?'🏁 Milestone card':'📊 '+m.card.type[0].toUpperCase()+m.card.type.slice(1)+' card'):'Message'}
function whoOf(m){const p=PL.find(x=>x.id===m.pid)||{name:m.pid,color:'var(--mute)'};return {p,label:m.system?(m.auto?'Unlock · ':'Report · ')+p.name:p.name}}
function quoteHTML(m){const o=CHAT.find(x=>x.id===m.reply);
 if(!o)return '<div class="rq gone">↩ Original message isn\'t in the chat anymore</div>';
 const w=whoOf(o);return '<button type="button" class="rq" data-jump="'+esc(o.id)+'" style="--qc:'+w.p.color+'" aria-label="Replying to '+esc(w.label)+'. Jump to it"><b>'+esc(w.label)+'</b><span>'+esc(snipOf(o))+'</span></button>'}
function setReply(id){const m=CHAT.find(x=>x.id===id);if(!ME||!m)return;REPLY=id;renderReplyBar();const i=$('#chat-in');if(i&&!i.disabled)i.focus()}
function clearReply(){REPLY=null;renderReplyBar()}
function renderReplyBar(){const f=$('#chat-f');if(!f)return;let bar=$('#chat-reply');const m=REPLY&&CHAT.find(x=>x.id===REPLY);
 if(!m){if(bar)bar.remove();REPLY=null;return}
 if(!bar){bar=document.createElement('div');bar.id='chat-reply';bar.className='chat-reply';f.parentNode.insertBefore(bar,f)}
 const w=whoOf(m);bar.style.setProperty('--qc',w.p.color);
 bar.innerHTML='<div><b>Replying to '+esc(w.label)+'</b><span>'+esc(snipOf(m))+'</span></div><button type="button" class="x" aria-label="Cancel reply">×</button>';
 bar.querySelector('.x').onclick=()=>{clearReply();$('#chat-in').focus()}}
function jumpTo(id){const el=$('#chat-list').querySelector('[data-mid="'+CSS.escape(id)+'"]');if(!el)return;el.scrollIntoView({block:'center',behavior:'smooth'});el.classList.remove('flash');void el.offsetWidth;el.classList.add('flash')}
let CHAT_COUNTS=null,CHAT_GOT=false; // messages per player (from the server) · has the first page of chat arrived
const inLog=m=>{const c=m.card;return !!c&&LOG.some(r=>r.from===c.from&&r.to===c.to&&r.profit===c.profit&&Math.abs(Date.parse(r.at)-m.at)<15e3)};
async function loadChat(){
 if(!ME){CHAT_COUNTS=null;CHAT_GOT=false;CHAT=[];CHAT_AT=0;renderChat(true);renderChatBadge();return}
 if(CHAT_BUSY||STATIC)return;CHAT_BUSY=true;let fresh=false;
 try{const r=await fetch('/api/chat?since='+CHAT_AT,{headers:TOKEN?{authorization:'Bearer '+TOKEN}:{}});if(!r.ok)throw 0;const j=await r.json();
  if(j.locked){CHAT=[];CHAT_AT=0;renderChat(true);renderChatBadge();return}
  if(j.counts)CHAT_COUNTS=j.counts;
  if(j.messages.length){const byId=new Map(CHAT.map((m,i)=>[m.id,i]));
   fresh=CHAT_GOT&&j.messages.some(m=>m.system&&!m.auto&&!byId.has(m.id)&&!inLog(m)); // someone sent numbers this page doesn't have yet
   j.messages.forEach(m=>{if(byId.has(m.id))CHAT[byId.get(m.id)]=m;else CHAT.push(m)});
   CHAT.sort((a,b)=>a.at-b.at);CHAT_AT=Math.max(CHAT_AT,...j.messages.map(m=>m.up||m.at));
   if(CHAT_OPEN)renderChat();renderChatBadge();chatRead()}
  else if(!$('#chat-list').dataset.ready)renderChat(true);
 CHAT_GOT=true;
 if(typeof checkRides==='function')checkRides();
 }catch(e){}finally{CHAT_BUSY=false}
 if(fresh)refresh()}
// Each check is one Netlify function call (costs credits), so only check while someone's actually looking:
// every 8s with chat open, every 60s with it closed, never in a background tab or when logged out.
function chatLoop(){clearTimeout(CHAT_T);if(document.hidden||!ME||STATIC)return;CHAT_T=setTimeout(async()=>{await loadChat();chatLoop()},CHAT_OPEN?8000:60000)}
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(CHAT_T);return}refresh(15e3).then(()=>{if(ME&&!document.hidden){loadChat();chatLoop()}chatRead()})});
const chatTime=ms=>new Date(ms).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
function renderChat(scroll){
 const el=$('#chat-list');if(!el)return;el.dataset.ready=1;
 const near=chatNear(),top=el.getBoundingClientRect().top,keep=near||scroll?null:[...el.querySelectorAll('[data-mid]')].find(x=>x.getBoundingClientRect().bottom>top),keepY=keep&&keep.getBoundingClientRect().top;
 if(!ME){ // visitors see blurred filler, never real messages
  const fill=['Yeah that day was big','No shot you hit that','Watch the board tomorrow','Ok that one was lucky','Night out is on you','Running it back this week'];
  el.innerHTML='<div class="chat-lock"><div class="chat-blur" aria-hidden="true">'+fill.map((t,i)=>'<div class="msg-row'+(i%2?' mine':'')+'"><span class="av-space"></span><div class="bubble"><div class="txt">'+t+'</div></div></div>').join('')+'</div>'
   +'<div class="lock-cta"><b>🔒 League chat is private</b><span>Log in to read it.</span><button class="pill" type="button" data-open="login">Log in</button></div></div>';
  el.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>openModal(b.dataset.open));
 }
 else if(!CHAT.some(chatShown))el.innerHTML='<div class="chat-empty">No messages yet. Open with some trash talk.</div>';
 else{let prev=null,html='';
  CHAT.filter(chatShown).forEach(m=>{const p=PL.find(x=>x.id===m.pid)||{id:m.pid,name:m.pid,color:'var(--mute)',pr:{}};
   const day=new Date(m.at).toDateString();if(!prev||new Date(prev.at).toDateString()!==day)html+='<div class="chat-day">'+new Date(m.at).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})+'</div>';
   if(m.system&&m.card&&!bigCard(m)){html+='<div class="chat-cardsys line" data-mid="'+esc(m.id)+'"><button type="button" class="chat-sys" data-open-card="'+esc(m.id)+'" title="Tap to see the card"><span style="color:'+p.color+'">●</span> '+esc(lineText(m))+' <time>'+chatTime(m.at).split(', ').pop()+'</time></button>'+rxHTML(m)+'</div>';prev={at:m.at};return}
   if(m.system){html+=(m.card?'<div class="chat-cardsys" data-mid="'+esc(m.id)+'"><button type="button" class="ccard" data-open-card="'+m.id+'" aria-label="Open '+esc(m.text)+'"><img data-cid="'+m.id+'" alt=""></button>':'')+'<div class="chat-sys"'+(m.card?'':' data-mid="'+esc(m.id)+'"')+' title="Double-click to reply"><span style="color:'+p.color+'">●</span> '+chatText(m.text)+' <time>'+chatTime(m.at).split(', ').pop()+'</time></div>'+rxHTML(m)+(m.card?'</div>':'');prev={at:m.at};return}
   const mine=ME&&m.pid===ME.player,grouped=prev&&prev.pid===m.pid&&!prev.system&&m.at-prev.at<5*60e3&&!m.reply;
   html+='<div class="msg-row'+(mine?' mine':'')+(grouped?' grouped':'')+(tagsMe(m)?' tagme':'')+'" data-mid="'+esc(m.id)+'" title="Double-click to reply" style="--pc:'+p.color+'">'
    +(grouped?'<span class="av-space"></span>':'<a href="#u/'+p.id+'" class="av" aria-label="'+esc(p.name)+'">'+face(p,'mini')+'</a>')
    +'<div class="bubble">'+(grouped?'':'<div class="who"><a href="#u/'+p.id+'" class="plink" style="color:'+p.color+'">'+esc(p.name)+'</a> <time>'+chatTime(m.at)+'</time></div>')
    +(m.reply?quoteHTML(m):'')
    +(m.card?'<button type="button" class="ccard" data-open-card="'+m.id+'" aria-label="Open card"><img data-cid="'+m.id+'" alt="'+esc(m.card.type)+' card"></button>':'')
    +(m.text?'<div class="txt">'+chatText(m.text)+'</div>':'')+rxHTML(m)+'</div></div>';prev=m});
  el.innerHTML=html;if(typeof fillCardThumbs==='function')fillCardThumbs(el)}
 if(scroll||near)el.scrollTop=el.scrollHeight;
 else if(keep){const k=el.querySelector('[data-mid="'+CSS.escape(keep.dataset.mid)+'"]');if(k)el.scrollTop+=k.getBoundingClientRect().top-keepY}
 chatPill();
 const f=$('#chat-f'),inp=$('#chat-in');
 if(!ME){f.classList.add('locked');inp.disabled=true;inp.placeholder='Log in to chat';}else{f.classList.remove('locked');inp.disabled=false;inp.placeholder='Talk your talk… (@ to tag)'}
 renderReplyBar();
}
function openChat(){const p=$('#chat-panel');if(!p)return;CHAT_OPEN=true;p.hidden=false;$('#chat-scrim').hidden=innerWidth<=600;
 const b=$('#chat-btn');if(b)b.setAttribute('aria-expanded','true');renderChat(true);markChatSeen();loadChat();chatLoop();
 setTimeout(()=>{const i=$('#chat-in');if(i&&!i.disabled&&innerWidth>600)i.focus()},50)}
function closeChat(){CHAT_OPEN=false;$('#chat-panel').hidden=true;$('#chat-scrim').hidden=true;const b=$('#chat-btn');if(b){b.setAttribute('aria-expanded','false');b.focus()}chatLoop()}
const toggleChat=()=>CHAT_OPEN?closeChat():openChat();
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&CHAT_OPEN&&!$('#modal').open)closeChat()});
function setupChat(){
 $('#chat-close').onclick=closeChat;$('#chat-scrim').onclick=closeChat;
 $('#chat-new').onclick=()=>{const l=$('#chat-list');l.scrollTop=l.scrollHeight;markChatSeen()};
 const f=$('#chat-f'),inp=$('#chat-in');if(!f||f.dataset.on)return;f.dataset.on=1;
 const plus=$('#chat-plus');if(plus)plus.onclick=e=>{e.stopPropagation();if(!ME)return openModal('login');cardMenu()};
 const list=$('#chat-list');
 const pick=e=>{const r=e.target.closest('[data-mid]');return r&&list.contains(r)&&!e.target.closest('a,.rq')?r.dataset.mid:null};
 list.addEventListener('dblclick',e=>{const id=pick(e);if(!id)return;e.preventDefault();const s=getSelection();if(s)s.removeAllRanges();setReply(id)});
 let tap={id:null,t:0,x:0,y:0}; // phones: double-tap (dblclick isn't reliable on touch)
 list.addEventListener('pointerup',e=>{if(e.pointerType==='mouse')return;if(lp){clearTimeout(lp.t);if(lp.fired){lp=null;tap.id=null;return}lp=null}const id=pick(e);if(!id){tap.id=null;return}
  const now=Date.now();if(tap.id===id&&now-tap.t<350&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<30){tap.id=null;e.preventDefault();setReply(id);return}
  tap={id,t:now,x:e.clientX,y:e.clientY}});
 list.addEventListener('scroll',chatRead,{passive:true});
 list.addEventListener('click',e=>{const c=e.target.closest('[data-rx]');if(c){e.preventDefault();toggleRx(c.dataset.rid,c.dataset.rx);return}
  const q=e.target.closest('[data-jump]');if(q){e.preventDefault();jumpTo(q.dataset.jump)}});
 list.addEventListener('contextmenu',e=>{const id=pick(e);if(!id||!ME)return;e.preventDefault();openRxPick(id,e.clientX,e.clientY)});
 let lp=null; // touch: hold ~0.45s to react
 list.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;const id=pick(e);if(!id||!ME)return;const x=e.clientX,y=e.clientY;
  clearTimeout(lp&&lp.t);lp={x,y,t:setTimeout(()=>{lp.fired=true;tap.id=null;if(navigator.vibrate)navigator.vibrate(12);openRxPick(id,x,y)},450)}});
 const lpEnd=()=>{if(lp)clearTimeout(lp.t)};
 list.addEventListener('pointermove',e=>{if(lp&&Math.hypot(e.clientX-lp.x,e.clientY-lp.y)>10)lpEnd()});
 list.addEventListener('pointercancel',lpEnd);list.addEventListener('scroll',lpEnd,{passive:true});
 // @ autocomplete
 const ac=document.createElement('div');ac.className='tagbox';ac.setAttribute('role','listbox');ac.hidden=true;f.parentNode.insertBefore(ac,f);let acSel=0,acList=[];
 const acQuery=()=>{const v=inp.value.slice(0,inp.selectionStart||0),m=v.match(/(^|\s)@([A-Za-z0-9_.]*)$/);return m?m[2].toLowerCase():null};
 function acRender(){const q=acQuery();if(q===null||!ME){ac.hidden=true;acList=[];return}
  acList=PL.filter(p=>p.id!==ME.player&&[handleOf(p),p.realName,p.pr&&p.pr.username].filter(Boolean).some(h=>String(h).toLowerCase().replace(/\s+/g,'').startsWith(q))).concat(PL.filter(p=>p.id===ME.player&&handleOf(p).toLowerCase().startsWith(q)&&q)).slice(0,6);
  if(!acList.length){ac.hidden=true;return}acSel=Math.min(acSel,acList.length-1);
  ac.innerHTML=acList.map((p,i)=>'<button type="button" role="option" aria-selected="'+(i===acSel)+'" data-i="'+i+'" class="'+(i===acSel?'on':'')+'">'+face(p,'mini')+'<b style="color:'+p.color+'">@'+esc(handleOf(p))+'</b>'+(p.pr&&p.pr.username?'<span>'+esc(p.pr.username)+'</span>':'')+'</button>').join('');ac.hidden=false;
  ac.querySelectorAll('button').forEach(b=>b.onmousedown=ev=>{ev.preventDefault();acInsert(acList[+b.dataset.i])})}
 function acInsert(p){const pos=inp.selectionStart||0,before=inp.value.slice(0,pos).replace(/@([A-Za-z0-9_.]*)$/,'@'+handleOf(p)+' ');inp.value=before+inp.value.slice(pos).replace(/^\S*\s?/,'');inp.setSelectionRange(before.length,before.length);ac.hidden=true;acSel=0;inp.focus()}
 inp.addEventListener('input',()=>{acSel=0;acRender()});inp.addEventListener('click',acRender);inp.addEventListener('blur',()=>setTimeout(()=>ac.hidden=true,120));
 inp.addEventListener('keydown',e=>{if(!ac.hidden&&acList.length){if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();acSel=(acSel+(e.key==='ArrowDown'?1:acList.length-1))%acList.length;acRender();return}
   if(e.key==='Enter'||e.key==='Tab'){e.preventDefault();acInsert(acList[acSel]);return}if(e.key==='Escape'){e.preventDefault();e.stopPropagation();ac.hidden=true;return}}
  if(e.key==='Escape'&&REPLY){e.preventDefault();e.stopPropagation();clearReply()}});
 f.onsubmit=async e=>{e.preventDefault();if(!ME){openModal('login');return}const t=inp.value.trim();if(!t||inp.disabled)return;
  inp.disabled=true;try{await api('chat',REPLY?{text:t,reply:REPLY}:{text:t});inp.value='';clearReply();ac.hidden=true;await loadChat();renderChat(true);markChatSeen()}catch(err){toast(err.message)}finally{inp.disabled=false;inp.focus()}};
 f.addEventListener('click',()=>{if(!ME)openModal('login')});
 loadChat();chatLoop();
}

/* ---------- AI modes on the Submit tab ---------- */
const SITE=location.origin+'/';
let AIKEY=null;try{AIKEY=localStorage.getItem('dl-aikey')}catch(e){}
if(!/^dl_[\w-]+$/.test(AIKEY||''))AIKEY=null;
const myKey=()=>AIKEY&&ME&&ME.aiKey&&AIKEY.endsWith(ME.aiKey.hint)?AIKEY:null; // never another player's key left in this browser
function dropKey(){AIKEY=null;try{localStorage.removeItem('dl-aikey')}catch(e){}}
const myStores=()=>{const p=meP();return p?p.stores:[]};
const fillLink=(u,d,key)=>`${SITE}api/report?key=${key}&store=${u}&date=${d}&revenue=REVENUE&costs=COSTS&fees=FEES&refunds=REFUNDS&sales=SALES&listings=LISTINGS`;
const KEYTXT=()=>myKey()||'PASTE_YOUR_AI_KEY';
function defs(){
 const s=(ME&&ME.setup)||{},email=s.email||'my email';
 const other=s.handFulfill==='other'?' Also check Walmart, Target, Home Depot, Lowe\'s and Best Buy order emails, since I sometimes buy substitutes there.':'';
 return `   Start from eBay, not Dropanion. eBay has every sale, including flagged orders I fulfilled by hand:
   a. eBay Seller Hub → Orders (ebay.com/sh/ord), in my store's Chrome profile: every order placed that day (US Eastern; eBay shows Pacific times). Skip orders marked Canceled.
   b. Open each order's page directly: https://www.ebay.com/mesh/ord/details?mode=SH&orderid=<order number> (for example 07-15521-13856). Its "What you earned" box shows Order total, Sales tax, Selling costs (Transaction fees, Ad Fee Standard) and Order earnings.
      revenue = Order total minus Sales tax
      fees = revenue minus Order earnings (covers the transaction fee and the Promoted Listings ad fee)
   c. refunds = money sent back to buyers that day, for any order (status "Refunded", returns, partial refunds). 0 if none.
   d. sales = number of those orders (not counting canceled ones)
   Only per-order money counts. Leave out eBay Store subscriptions, plan credits and other monthly charges; that's the league rule, so no need to mention them.
   e. costs = what I paid to buy each order, from my Amazon order emails in ${email} (use the Gmail connector; don't open amazon.com).
      Search: from:auto-confirm@amazon.com, from the eBay sale date to 7 days after (flagged orders can be bought days later).
      Each "Ordered" email shows the ship-to as "FirstName - CITY, ST" and a "Grand Total". Match each eBay order by the buyer's first name and city/state; the Grand Total is the cost. The inbox can also have orders for my other stores, so only use emails that match an order on this store.${other}
   Only save a day once every order on it has a cost. If an order is still waiting to be bought, or has no matching email, do NOT guess and do NOT save that day: list those orders (buyer name, item, eBay order number, unshipped or unmatched) for me instead. The day can be saved later.`}
const RULES=`Rules: only read eBay Seller Hub and my order emails. The only thing you press is the Save button on my own Drop League site (drop-league.netlify.app). Never change a listing, order, price or setting, and never message a buyer. If a number is unclear, tell me instead of guessing. If a site asks you to log in, verify a code or solve a captcha, stop and tell me.`;
function missingDays(st){
 const from=st.start>D.settings.start?st.start:D.settings.start,last=lastDone(),have=new Set((ROWS[st.username]||[]).map(r=>r.date)),out=[];
 for(let d=from;d<=last;d=add(d,1))if(!have.has(d))out.push(d);return out}
const fmtDays=ds=>ds.length?(ds.length>6&&diff(ds[0],ds[ds.length-1])===ds.length-1?ds[0]+' through '+ds[ds.length-1]+' ('+ds.length+' days)':ds.join(', ')):'none, up to date';
const daysLink=(u,ds)=>`${SITE}?save=${u}&days=`+(ds.length?ds.map(d=>d+',REV,COSTS,FEES,REFUNDS,SALES,LISTINGS').join(';'):'DATE,REV,COSTS,FEES,REFUNDS,SALES,LISTINGS');
function preflight(sts,cloud){
 const s=(ME&&ME.setup)||{},email=s.email||'my email',names=sts.map(x=>x.username);
 return `0. Preflight. Check all of these before doing anything else. If ${names.length>1?'b or c fails (a has its own rule below)':'any check fails'}, stop right away and tell me which one failed and what you saw. Don't try to work around it.
${names.length>1?`   a. Find each store's browser. eBay only lets one account be signed in per Chrome profile, so each store is usually in its own Chrome profile, and each shows up as a separate connected browser. Go through every connected browser (switch between them with select_browser); in each one open https://www.ebay.com/sh/ovw (eBay Seller Hub overview) and read the feedback score link (next to "is your feedback score"): it points to /fdbk/feedback_profile/<username>. Write down which browser is signed in as which of my stores: ${names.join(', ')}.
      A store that isn't signed in in any connected browser gets skipped this run (don't stop): carry on with the stores you found, and at the end tell me "Skipped <store>: not signed in to eBay in any connected browser. Open its Chrome profile with Claude in Chrome connected." Only stop if none of my stores is found.
      From here on, before reading anything for a store, switch to that store's browser and check the feedback link still shows that store's username. Never read one store's orders in another store's browser.`:`   a. Right browser: open https://www.ebay.com/sh/ovw (eBay Seller Hub overview). On that page, the feedback score link (next to "is your feedback score") points to /fdbk/feedback_profile/<username>. The username must be ${names[0]}.
      If you see a sign-in page or a different username and more than one Chrome browser is connected to you, switch to another one and check again. If none is signed in as ${names[0]}, stop and tell me: "eBay isn't signed in to ${names[0]} in any connected browser."`}
   b. Amazon emails: using the Gmail connector, search ${email==='my email'?'':email+' for '}from:auto-confirm@amazon.com newer_than:30d. If the Gmail connector isn't available to you, or there are no Amazon order emails at all, stop and tell me: "I can't see the Amazon order emails in ${email}."
${cloud?`   c. Drop League key: open ${SITE}api/keycheck?key=${KEYTXT()} and check it says "ok": true. If it doesn't, stop and tell me the error.`:`   c. Drop League login: open ${SITE}#submit and look near the top for "Logged in as ${(ME&&meP()&&meP().name)||'<my name>'}". It does NOT have to be the same browser as eBay: check every connected browser, and remember which one shows it. That's the browser you'll save from. If none of them does, stop and tell me: "Drop League isn't logged in in any connected browser. Log in once, then run me again."`}
   Only if ${names.length>1?'b and c pass and at least one store was found in a':'all three pass'}, carry on. (It's normal for eBay and Drop League to be in different browsers: read eBay in the store's browser, save in the Drop League one.)`}
function promptCatchup(which){
 const sts=(which==='all'?myStores():allStores().filter(s=>s.username===which));
 const list=sts.map(s=>({s,ds:missingDays(s)}));
 const todo=list.filter(x=>x.ds.length);
 if(!sts.length)return NO_STORE;
 if(!todo.length)return 'You\'re up to date through yesterday ('+nice(lastDone())+'). Nothing to catch up. Today\'s numbers can go in tomorrow, once the day is over.';
 return `Bring my Drop League numbers up to date.

Days to fill in (US Eastern dates; today isn't over yet, so this stops at yesterday):
${todo.map(x=>`- ${x.s.name} (eBay username: ${x.s.username}): ${fmtDays(x.ds)}`).join('\n')}

${preflight(todo.map(x=>x.s))}

Then double-check what's already saved: in the browser where you're logged in to Drop League, open ${SITE}api/data and look at "entries" for each store above. Skip any of these days that already have a row.

1. For each day and store, work out:
${defs()}
2. Live listings: open https://www.ebay.com/usr/<eBay username> and read "Search all N items". Use that number for the most recent day you save; use 0 for older days (0 means "unknown" and keeps the count already saved for that day, if there is one).
3. Save each store's days: in the browser where Drop League says "Logged in as …" (from check c), open this link with the numbers filled in:
${todo.map(x=>'   '+daysLink(x.s.username,x.ds)).join('\n')}
   Each day is one group of exactly 7 values: date, revenue, costs, fees, refunds, sales, listings. Groups are separated by ";". Write plain numbers with no $ and no commas inside them (1234.56, not 1,234.56). Never add today: a day can only be saved once it's over (US Eastern).
   Replace REV, COSTS, FEES, REFUNDS, SALES and LISTINGS with that day's numbers, and leave out any day you couldn't finish (it stays missing, so it gets picked up next time). A day with no orders is still saved with zeros.
   A "Review and save" window opens on Drop League with each day and its net profit. Check they match your numbers. If it says a day is already saved with different numbers, don't press Save: tell me both. Otherwise press the "Save" button. It says "Saved ✓" when done. If it shows an error, tell me what it says.
4. Finish with one line per store and day: the date and net profit (revenue - costs - fees - refunds), or why it was skipped (with the unmatched or unshipped orders).

${RULES}`}
function promptDaily(agent,time){
 const sts=myStores(),t=/^\d\d:\d\d/.test(time||'')?time:'09:00',[h,mi]=t.split(':').map(Number),ampm=(h%12||12)+':'+String(mi).padStart(2,'0')+(h<12?' AM':' PM');
 if(ME&&!sts.length)return NO_STORE;
 const list=sts.length?sts.map(s=>`- ${s.name} (eBay username: ${s.username}, counts from ${s.start>D.settings.start?s.start:D.settings.start})`).join('\n'):'- (add your stores on the site first)';
 return `${agent==='claude'?'Create a scheduled task that runs every day at '+ampm+' US Eastern time on my computer, using my Chrome (Claude in Chrome), with these instructions:':'Scheduled task: run every day at '+ampm+' US Eastern time.'}

Drop League daily report. Save my eBay profit numbers to https://drop-league.netlify.app.

My stores:
${list}

Each run:
${preflight(sts,agent!=='claude')}
1. See what's already saved: ${agent==='claude'?'in the browser where you\'re logged in to Drop League, open '+SITE+'api/data':'open '+SITE+'api/data?key='+KEYTXT()} and look at "entries" for each of my stores (each row has a "date"). ${agent==='claude'?`If it says "locked": true, that browser isn't logged in to Drop League: reload ${SITE} there once and try again, and if it's still locked, stop and tell me.`:`If it says "locked": true or shows an error, the key is wrong: stop and tell me.`} List every day from the store's start date (shown above) through yesterday (US Eastern) that has no row. Usually that's just yesterday; after missed runs it's several days, and they all get filled in now.
2. For each missing day and store, work out:
${defs()}
   A day that's skipped because of an unmatched or unshipped order stays missing, so the next run tries it again.
3. Live listings: open https://www.ebay.com/usr/<eBay username> and read "Search all N items". Use it for the most recent day you save; use 0 for older catch-up days (0 means "unknown" and keeps the count already saved for that day, if there is one).
${agent==='claude'?`4. Save each store's days: in the browser where Drop League says "Logged in as …" (from check c), open:
   ${SITE}?save=<eBay username>&days=<YYYY-MM-DD>,<revenue>,<costs>,<fees>,<refunds>,<sales>,<listings>;<next day>,...
   Each day is one group of exactly 7 values, in that order; groups are separated by ";". Write plain numbers with no $ and no commas inside them (1234.56, not 1,234.56). Never include today: a day can only be saved once it's over (US Eastern).
   A "Review and save" window opens with each day and its net profit. Check them, press "Save", and wait for "Saved ✓". If it says a day is already saved with different numbers, don't press Save: tell me both. A day with no sales is still saved with zeros, so my check-in turns green. Leave out days you couldn't finish.`:`4. Save each store's days by opening:
   ${SITE}api/report?key=${KEYTXT()}&store=<eBay username>&days=<YYYY-MM-DD>,<revenue>,<costs>,<fees>,<refunds>,<sales>,<listings>;<next day>,...
   Each day is one group of exactly 7 values, in that order; groups are separated by ";". Write plain numbers with no $ and no commas inside them (1234.56, not 1,234.56). Never include today: a day can only be saved once it's over (US Eastern).
   It answers {"ok": true, ...} when saved. A day with no sales is still saved with zeros, so my check-in turns green. Leave out days you couldn't finish.`}
5. Finish with one line per store and day: the date and net profit (revenue - costs - fees - refunds), or why it was skipped (unmatched orders listed) or the error if saving failed.

${RULES}`}
function keyboxHTML(){
 if(!ME)return '<span><b>Log in first.</b> Your AI key is tied to your account.</span><button class="pill" type="button" data-open="login">Log in</button>';
 const can='It can save numbers only for your own stores, and it can read the whole league\'s numbers. Keep it private.',rev='<button class="lnk" type="button" data-revoke>Revoke</button>';
 if(myKey())return '<span>🔑 Your AI key (ending <b>'+esc(ME.aiKey.hint)+'</b>) is filled in on the "Grok or another cloud agent" prompt. '+can+'</span><span class="btns"><button class="lnk" type="button" data-newkey>Make a new key</button> '+rev+'</span>';
 if(ME.aiKey)return '<span>🔑 You have an AI key (ending <b>'+esc(ME.aiKey.hint)+'</b>), but this browser doesn\'t know it. To fill it in on the prompt, make a new one here; the old one stops working. '+can+'</span><span class="btns"><button class="pill" type="button" data-newkey>Make a new key</button> '+rev+'</span>';
 return '<span>🔑 Make an AI key so a bot can save your numbers without logging in. '+can+'</span><button class="pill" type="button" data-newkey>Make AI key</button>'}
function renderKeyboxes(){
 document.querySelectorAll('[data-keybox]').forEach(el=>{el.innerHTML=keyboxHTML();el.classList.toggle('ok',!!myKey());
  el.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>openModal(b.dataset.open));
  el.querySelectorAll('[data-newkey],[data-revoke]').forEach(b=>b.onclick=async()=>{const rv='revoke' in b.dataset;if(b.disabled||Date.now()-(b.dataset.sure||0)<600)return;
   if(ME.aiKey&&!b.dataset.sure){b.dataset.sure=Date.now();b.textContent=rv?'Bots using it stop working. Sure?':'Old key stops working. Sure?';return}
   const all=el.querySelectorAll('button');all.forEach(x=>x.disabled=true);
   try{const j=await api('aikey',rv?{revoke:true}:{});if(rv)dropKey();else{AIKEY=j.key;try{localStorage.setItem('dl-aikey',j.key)}catch(e){}}
    ME.aiKey=rv?null:{hint:j.key.slice(-4)};renderKeyboxes();renderSetup();updPrompts();toast(rv?'AI key revoked. It doesn\'t work anymore.':'AI key made. It\'s in the cloud agent prompt now.')}
   catch(e){toast(e.message);all.forEach(x=>x.disabled=false)}})});
}
let updPrompts=()=>{};
function renderGaps(){const el=$('#a-gaps');if(!el)return;const sts=myStores();
 if(!ME){el.innerHTML='';return}
 if(!sts.length){el.innerHTML='<div class="gap"><b>Add a store first</b><span>The prompts need one. <button class="lnk" type="button" id="gap-add">Add a store</button></span></div>';$('#gap-add').onclick=()=>{setMode('self');$('#s-name').focus()};return}
 el.innerHTML=sts.map(s=>{const ds=missingDays(s);return '<div class="gap'+(ds.length?'':' ok')+'"><b>'+esc(s.name)+'</b><span>'+(ds.length?plural(ds.length,'day')+' missing · '+(ds.length>1?nice(ds[0])+' – '+nice(ds[ds.length-1]):nice(ds[0])):'Up to date through '+nice(lastDone()))+'</span></div>'}).join('')}
function setupAI(){
 if(ME&&ME.setup){$('#s2-time').value=ME.setup.time||'09:00';$('#s2-agent').value=(ME.setup.ai==='grok'||ME.setup.ai==='chatgpt')?'cloud':'claude'}
 updPrompts=()=>{$('#a-prompt').value=promptCatchup($('#a-store').value||'all');renderGaps();
  const ag=$('#s2-agent').value;$('#s2-prompt').value=promptDaily(ag,$('#s2-time').value);
  const n=$('#s2-note');n.className='agentnote'+(ag==='cloud'?' warn':'');
  n.innerHTML=ag==='claude'?'<b>Best option.</b> Paste this into the Claude desktop app on your computer. It runs on schedule using Claude in Chrome in your store\'s Chrome profile (for eBay) and your Gmail connector (for Amazon costs). Your computer needs to be awake; a missed day gets caught up on the next run.'
   :'<b>Heads up:</b> cloud agents (like Grok\'s scheduled tasks) run on their own servers, not in your browser, so they can\'t get into your signed-in eBay Seller Hub, which is where sales and fees come from. This prompt saves with your AI key (make one in "For other bots: AI key" below), so saving works from anywhere, but the eBay step usually won\'t. Use the Claude option for hands-off reports. Never share this prompt: it contains your key.';
  $('#a-copy').disabled=$('#s2-copy').disabled=!!ME&&!myStores().length;$('#a-msg').textContent='';$('#s2-msg').textContent=''};
 ['#a-store','#s2-agent','#s2-time'].forEach(i=>$(i).oninput=$(i).onchange=updPrompts);
 const copy=(ta,msg)=>async()=>{updPrompts();const t=$(ta);try{await navigator.clipboard.writeText(t.value)}catch(e){t.select();document.execCommand('copy')}
  $(msg).className='msg';$(msg).textContent='Copied. Paste it into '+(ta==='#s2-prompt'&&$('#s2-agent').value==='cloud'?'your AI.':'Claude.')};
 $('#a-copy').onclick=copy('#a-prompt','#a-msg');$('#s2-copy').onclick=copy('#s2-prompt','#s2-msg');
 document.querySelectorAll('.seg [data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
 let m=ME&&ME.setup?(ME.setup.ai==='manual'?'self':'ai2'):'ai1';try{m=localStorage.getItem('dl-mode')||m}catch(e){}
 if(new URLSearchParams(location.search).get('report'))m='self';
 setMode(m);updPrompts();renderKeyboxes();
}
function setMode(m){if(!['ai1','ai2','self'].includes(m))m='ai1';
 document.querySelectorAll('.seg [data-mode]').forEach(b=>b.setAttribute('aria-selected',b.dataset.mode===m));
 ['ai1','ai2','self'].forEach(k=>$('#m-'+k).hidden=k!==m);try{localStorage.setItem('dl-mode',m)}catch(e){}}
function clearParam(...ks){const q=new URLSearchParams(location.search);if(!ks.some(k=>q.has(k)))return;ks.forEach(k=>q.delete(k));
 history.replaceState(null,'',location.pathname+(q.toString()?'?'+q:'')+location.hash)}
// /?save=<store>&days=… : the link stays in the address bar until it's saved or closed, so a log-in on the way brings the review back.
let RS_BUSY=false;
function saveFromLink(note){
 const q=new URLSearchParams(location.search),u=(q.get('save')||'').trim().toLowerCase(),raw=q.get('days');if(!u||!raw)return false;
 const st=ME?storeOf(u):undefined,dlg=$('#modal'),own=st&&Object.keys(D.players).find(k=>(D.players[k].stores||[]).includes(st));
 const rows=checkRows(raw.split(';').map(x=>x.trim()).filter(Boolean).map((x,i)=>{const v=x.split(',').map(y=>y.trim()),r={at:'Day '+(i+1)};COLS.forEach((c,k)=>r[c]=v[k]);
  if(v.length!==7)r.err='has '+plural(v.length,'value')+' instead of 7 ('+x.slice(0,80)+'). It needs date,revenue,costs,fees,refunds,sales,listings, with no commas inside numbers (1234.56, not 1,234.56).';
  return r}),st);
 const bad=rows.filter(r=>r.errs.length).length,rpl=rows.filter(r=>r.old&&!r.same).length,same=rows.filter(r=>r.same).length;
 const stop=!rows.length?'This link has no days in it.':!ME?'':!st?(myStores().length?'"'+u+'" isn\'t a store in the league.':'"'+u+'" isn\'t a store in the league. '+NO_STORE)
  :own!==ME.player&&!ME.admin?st.name+' belongs to '+D.players[own].name+'. You\'re logged in as '+(meP()||{}).name+', and you can only save your own stores.':'';
 const body=(stop?'<p class="msg err">'+esc(stop)+'</p>':'')+(rows.length?'<p class="sub2">'+esc(st?st.name:u)+' · '+plural(rows.length,'day')+'. '
   +(bad?'<b class="neg">'+(bad===1?'One day has':bad+' days have')+' a problem, so nothing can be saved. Fix the link and open it again.</b>':rpl?'<b class="warn">'+(rpl===1?'One day replaces':rpl+' days replace')+' numbers that are already saved.</b> Check them, then save.':same===rows.length?'Already saved with these exact numbers.':'Check the numbers, then save.')+'</p>'
  +rowsTable(rows)+(bad?'':'<p style="margin:4px 0 0;font-weight:800">Net profit: '+usd(toCents(rows.reduce((t,r)=>t+r.profit,0)))+'</p>'):'');
 const label='Save '+plural(rows.length,'day');
 dlg.innerHTML='<div class="mform"><div class="mhead"><h3>Review and save</h3><button class="x" type="button" aria-label="Close">×</button></div><div class="mbody">'+body+'</div><div class="msg'+(note?' err':'')+'" id="m-msg" role="status">'+esc(note||'')+'</div>'
  +'<div class="mfoot">'+(stop||bad?(rows.length?'<button class="go" type="button" id="rs-save" disabled>'+label+'</button>':''):ME?'<button class="go" type="button" id="rs-save">'+label+'</button><span class="note">Saving as '+esc(meP()?meP().name:'you')+'</span>'
   :'<button class="go" type="button" id="rs-login">Log in to save</button><span class="note">You need to be logged in on this browser. This review comes back after you log in.</span>')+'</div></div>';
 MCLOSE=()=>{if(!RS_BUSY)clearParam('save','days')};
 dlg.querySelector('.x').onclick=dismissModal;
 const lg=$('#rs-login');if(lg)lg.onclick=()=>{openModal('login');MCLOSE=()=>saveFromLink()};
 const sv=$('#rs-save');if(sv)sv.onclick=async()=>{if(sv.disabled)return;sv.disabled=RS_BUSY=true;modalMsg('Saving…');const here=()=>dlg.open&&sv.isConnected;
  let j;try{j=await api('report',{store:u,rows:rows.map(rowData)})}
  catch(err){RS_BUSY=false;if(!TOKEN&&here()){saveFromLink('You were logged out, so this isn\'t saved yet. Log in and it comes right back.');return}
   if(here())modalMsg(err.message,true);else toast('Not saved. '+err.message);sv.disabled=false;return}
  RS_BUSY=false;clearParam('save','days');const t=savedText(j,rows);if(here())modalMsg(t);else toast(t);sv.remove();
  if(!await softReload()&&dlg.open&&$('#m-msg'))modalMsg(t+NO_REFRESH)};
 if(!dlg.open)dlg.showModal();
 return true;
}
function prefillFromLink(){
 const q=new URLSearchParams(location.search).get('report');if(!q||PREFILLED)return;
 const v=q.split(',').map(x=>x.trim()),m=$('#d-msg');
 const u=v[0].toLowerCase(),d=v[1],nums=v.slice(2);
 if(!ME){m.className='msg err';m.textContent='Log in and the numbers from your link get filled in.';return}
 PREFILLED=true;m.className='msg err';setMode('self');location.hash='#submit';
 if(!allStores().some(s=>s.username===u)){m.textContent=myStores().length?'The link names a store that isn\'t in the league: '+u:NO_STORE;return}
 if(nums.length>6){m.textContent='The link has too many values, so nothing was filled in. Write numbers without commas: 1234.56, not 1,234.56.';return}
 $('#d-store').value=u;
 $('#d-date').value=isDay(d)?d:'';
 COLS.slice(1).forEach((c,i)=>{if(nums[i]!==undefined&&nums[i]!==''){const el=$('#d-'+c);el.value=nums[i];el.classList.add('filled')}});
 $('#d-revenue').dispatchEvent(new Event('input'));
 if(isDay(d)){m.className='msg';m.textContent='Filled in from your link. Check the numbers, then press Send report.'}
 else m.textContent='Filled in from your link, but its date "'+(d||'')+'" isn\'t a real day like 2026-12-05. Pick the day.';
 setTimeout(()=>$('#fday').scrollIntoView({behavior:'smooth',block:'center'}),300);
}
const NO_REFRESH=' The page couldn\'t refresh, so reload it to see the change.';
const softReload=()=>reload().then(v=>v!==false,()=>false); // a failed refresh must not look like a failed save
const savedText=(j,rows)=>j.unchanged||rows.every(r=>r.same)?'Saved ✓ These exact numbers were already saved for '+j.store+', so nothing changed.'
 :'Saved ✓ '+plural(j.days,'day')+' for '+j.store+(j.replaced?' ('+j.replaced+' corrected)':'')+' · net profit '+usd(j.profit)+'.';
async function sendRows(u,rows,m,done){
 m.className='msg';m.textContent='Saving…';let j;
 try{j=await api('report',{store:u,rows:rows.map(rowData)})}
 catch(err){m.className='msg err';m.textContent=err.message;
  if(!TOKEN){m.textContent='You were logged out, so this isn\'t saved yet. Log in and send it again; your numbers are still here.';openModal('login')}
  return false}
 done();const t=savedText(j,rows);m.className='msg';m.textContent=t;
 m.textContent=t+(await softReload()?' The scoreboard is updated.':NO_REFRESH);return true}

/* tabs */
function route(){let h=location.hash;
 if(h==='#chat'){openChat();history.replaceState(null,'',location.pathname+location.search);h=''}
 if(h==='#wrapped'){if(typeof openWrapped==='function')openWrapped();h=''}
 const v=h==='#submit'?'sub':h==='#badges'?'bd':h.startsWith('#u/')?'pf':'sb';
 for(const k of ['sb','bd','sub','pf']){$('#v-'+k).hidden=k!==v;const t=$('#t-'+k);if(t)t.setAttribute('aria-current',k===v?'page':'false')}
 if(v==='sb'&&LP)chart(LP);if(v==='pf'&&D)renderProfile()}
addEventListener('hashchange',()=>{route();scrollTo(0,0)});
let rt;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(()=>{const w=$('#chart').clientWidth;if(LP&&w&&w!==CW)chart(LP)},150)});

/* ---------- accounts: who's logged in ---------- */
const initials=n=>String(n||'?').trim().split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase();
function avatar(p,cls){
 if(p.art)return '<img class="'+cls+'" src="'+esc(p.art)+'" alt="'+esc(p.name)+'\'s pixel character">';
 if(p.pr&&p.pr.photo)return '<img class="'+cls+' photo" src="'+esc(p.pr.photo)+'" alt="'+esc(p.name)+'">';
 return '<span class="'+cls+' ini" style="--pc:'+p.color+'">'+esc(initials(p.name))+'</span>'}
function face(p,cls){ // round photo for menus and profile headers
 if(p.pr&&p.pr.photo)return '<img class="'+cls+'" src="'+esc(p.pr.photo)+'" alt="">';
 return '<span class="'+cls+' ini" style="--pc:'+(p.color||'var(--red)')+'">'+esc(initials(p.name))+'</span>'}
const linkify=t=>esc(t).replace(/https?:\/\/[^\s<]+/g,u=>'<a href="'+u+'" target="_blank" rel="noopener nofollow ugc">'+u.replace(/^https?:\/\/(www\.)?/,'').slice(0,48)+(u.length>56?'…':'')+'</a>');
const plink=p=>'<a class="plink" href="#u/'+p.id+'" style="color:'+p.color+'">'+esc(p.name)+'</a>';
const meP=()=>ME&&PL.find(p=>p.id===ME.player);

async function restoreSession(){
 try{TOKEN=localStorage.getItem('dl-token')}catch(e){TOKEN=null}
 if(!/^[\w.-]+$/.test(TOKEN||''))TOKEN=null; // damaged storage: act logged out instead of failing every request
 if(!TOKEN||STATIC){ME=null;return}
 try{ME=await api('me');setCookie(TOKEN)}catch(e){ME=null}
}
function setCookie(t){document.cookie='dl_s='+(t?encodeURIComponent(t)+'; max-age='+120*864e2:'; max-age=0')+'; path=/api; secure; samesite=lax'}
function saveSession(j){TOKEN=j.token;setCookie(TOKEN);try{localStorage.setItem('dl-token',j.token);localStorage.removeItem('dl-key')}catch(e){}}
function logout(expired){TOKEN=null;ME=null;setCookie(null);try{localStorage.removeItem('dl-token')}catch(e){}dropKey();
 ADM_NOTE='';SETUP_EDIT=false;REPLY=null;if(!expired){$('#fday').reset();$('#c-file').value='';$('#c-go').disabled=true;for(const i of ['#d-msg','#c-msg','#s-msg'])$(i).textContent=''}
 formsReady=PREFILLED=false;CHAT=[];CHAT_AT=0;if(D)reload().catch(()=>{});
 if(expired)toast('You were logged out. Log in again.')}
function toast(t){let el=$('#toast');if(!el){el=document.createElement('div');el.id='toast';el.setAttribute('role','status');document.body.appendChild(el)}
 el.textContent=t;el.classList.add('on');clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove('on'),3200)}

function renderAcct(){
 const el=$('#acct');if(!el)return;
 if(STATIC){el.innerHTML='';return}
 const p=meP();
 if(!ME||!p){el.innerHTML='<button class="icon-btn" type="button" id="chat-btn" aria-label="League chat" aria-expanded="'+CHAT_OPEN+'" aria-controls="chat-panel"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12z"/></svg></button>'+'<button class="pill" type="button" data-open="login">Log in</button><button class="pill ghost" type="button" data-open="signup">Sign up</button>';}
 else el.innerHTML='<button class="icon-btn" type="button" id="chat-btn" aria-label="League chat" aria-expanded="'+CHAT_OPEN+'" aria-controls="chat-panel"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12z"/></svg></button>'+'<button class="me-btn" type="button" aria-haspopup="menu" aria-expanded="false" id="me-btn">'+face(p,'mini')+'<span class="me-name">'+esc(p.name)+'</span></button>'
  +'<div class="menu" id="me-menu" role="menu" hidden><a role="menuitem" href="#u/'+p.id+'">My profile</a><a role="menuitem" href="#badges">Badges</a><button role="menuitem" type="button" data-open="edit">Edit profile</button><button role="menuitem" type="button" data-open="password">Change password</button><button role="menuitem" type="button" id="sound-tgl">'+(soundOn()?'🔊 Ride sounds: on':'🔇 Ride sounds: off')+'</button>'+(XMAS.season?'<button role="menuitem" type="button" data-xm-toggle>🎄 Christmas look: '+(XMAS.on?'on':'off')+'</button>':'')+'<button role="menuitem" type="button" id="logout">Log out</button></div>';
 el.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{closeMenu();openModal(b.dataset.open)});
 const cb=$('#chat-btn');if(cb)cb.onclick=e=>{e.stopPropagation();toggleChat()};renderChatBadge();
 const mb=$('#me-btn'),mm=$('#me-menu');
 if(mb){mb.onclick=e=>{e.stopPropagation();const o=mm.hidden;mm.hidden=!o;mb.setAttribute('aria-expanded',o)};
  mm.querySelectorAll('a').forEach(x=>x.onclick=closeMenu);$('#logout').onclick=()=>{closeMenu();logout();toast('Logged out.')};
  $('#sound-tgl').onclick=e=>{e.stopPropagation();const on=!soundOn();setSound(on);e.currentTarget.textContent=on?'🔊 Ride sounds: on':'🔇 Ride sounds: off';if(on)rideSound('green')}}
}
function closeMenu(){const m=$('#me-menu');if(m){m.hidden=true;$('#me-btn').setAttribute('aria-expanded','false')}}
document.addEventListener('click',e=>{if(!e.target.closest('#acct'))closeMenu()});
document.addEventListener('keydown',e=>{const m=$('#me-menu');if(e.key!=='Escape'||!m||m.hidden||$('#modal').open)return;e.stopPropagation();closeMenu();$('#me-btn').focus()},true);

function renderMe(){
 const el=$('#me');if(!el)return;
 if(STATIC){el.innerHTML='<b>Preview mode.</b> Reports can\'t be saved from this copy of the site.';return}
 const p=meP();
 el.innerHTML=p?face(p,'mini')+'<span>Logged in as <b>'+esc(p.name)+'</b>'+'</span>'
  :'<span><b>Log in to send numbers.</b> New here? Sign up and Owen approves you.</span><span class="btns"><button class="pill" type="button" data-open="login">Log in</button><button class="pill ghost" type="button" data-open="signup">Sign up</button></span>';
 el.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>openModal(b.dataset.open));
}

/* ---------- modal forms ---------- */
const field=(id,label,type='text',extra='')=>'<div><label for="'+id+'">'+label+'</label><input id="'+id+'" type="'+type+'" '+extra+'></div>';
const MODALS={
 login:{title:'Log in',body:()=>field('m-user','Username','text','autocomplete="username" autocapitalize="off" spellcheck="false"')+field('m-pass','Password','password','autocomplete="current-password"')
  +'<p class="note">Forgot it? Ask Owen for a reset link.</p>',go:'Log in',
  run:async()=>{const j=await api('login',{username:$('#m-user').value,password:$('#m-pass').value});saveSession(j);await afterLogin('Welcome back, '+j.name+'.')},
  foot:'No account? <button class="lnk" type="button" data-open="signup">Sign up</button>'},
 signup:{title:'Join the league',body:()=>'<p class="sub2">Pick a login, tell Owen who you are. He gets an email and approves you, then you can log in.</p>'
  +'<div class="row">'+field('m-name','Your name','text','maxlength="30" autocomplete="name"')+field('m-user','Username','text','autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="24"')+'</div>'
  +field('m-pass','Password (8+ characters)','password','autocomplete="new-password"')
  +'<div class="row">'+field('m-ebay','eBay username (if you have one)','text','autocapitalize="off" maxlength="64"')+field('m-day1','Dropanion Day 1','date')+'</div>'
  +field('m-contact','How Owen can reach you','text','maxlength="80" placeholder="phone, Instagram, email…"'),go:'Request to join',
  run:async()=>{const b={username:$('#m-user').value,password:$('#m-pass').value,name:$('#m-name').value,ebay:$('#m-ebay').value,day1:$('#m-day1').value,contact:$('#m-contact').value};
   await api('signup',b);
   // also ping Netlify Forms so Owen gets an email
   fetch('/',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({'form-name':'join',name:b.name,ebay:b.ebay,day1:b.day1,contact:b.contact+' (username: '+b.username.toLowerCase()+')'}).toString()}).catch(()=>{});
   closeModal();toast('Request sent. You can log in once Owen approves it.')},
  foot:'Already approved? <button class="lnk" type="button" data-open="login">Log in</button>'},
 claim:{title:'Create your login',body:()=>'<p class="sub2">Pick the username and password you\'ll use from now on. This setup link only works once.</p>'
  +field('m-user','Username','text','autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="24"')+field('m-pass','Password (8+ characters)','password','autocomplete="new-password"')+field('m-pass2','Password again','password','autocomplete="new-password"'),go:'Create login',
  run:async()=>{if($('#m-pass').value!==$('#m-pass2').value)throw new Error('The passwords don\'t match.');
   const j=await api('claim',{key:SETUP,username:$('#m-user').value,password:$('#m-pass').value});saveSession(j);SETUP=null;
   const rival=PL.filter(p=>p.id!==j.player).sort((x,y)=>y.net-x.net)[0];await afterLogin('You\'re in, '+j.name+'. Add a photo and bio'+(rival?' so '+rival.name+' knows who they\'re up against.':'.'));if(!$('#modal').open)openModal('edit')}},
 edit:{title:'Edit profile',body:()=>{const p=meP()||{pr:{}};return '<div class="photo-row">'+face(p,'big-face')+'<div><button class="pill" type="button" id="m-pick">'+(p.pr.photo?'Change photo':'Add a photo')+'</button><input id="m-photo" type="file" accept="image/*" hidden>'
  +(p.pr.photo?' <button class="lnk" type="button" id="m-nophoto">Remove</button>':'')+'<p class="note" style="margin:6px 0 0">Shows on your profile and in the menu.</p></div></div>'
  +field('m-name','Display name','text','maxlength="30" value="'+esc(p.name||'')+'"')
  +'<div><label for="m-bio">Bio</label><textarea id="m-bio" rows="3" maxlength="280" placeholder="Where you\'re at, your niche, your goal…">'+esc(p.pr.bio||'')+'</textarea></div>'
  +field('m-trash','Trash talk (shows on the scoreboard)','text','maxlength="80" placeholder="Enjoy second place." value="'+esc(p.pr.trash||'')+'"')},go:'Save',
  init:()=>{const f=$('#m-photo');$('#m-pick').onclick=()=>f.click();f.onchange=async()=>{const file=f.files[0];if(!file)return;try{PHOTO=await shrink(file);const im=document.querySelector('#modal .big-face');
    const img=document.createElement('img');img.className='big-face';img.src=PHOTO;im.replaceWith(img)}catch(e){modalMsg('Couldn\'t read that image.',true)}};
   const np=$('#m-nophoto');if(np)np.onclick=()=>{PHOTO='remove';np.textContent='Photo will be removed';np.disabled=true}},
  run:async()=>{const b={name:$('#m-name').value,bio:$('#m-bio').value,trash:$('#m-trash').value};
   if(PHOTO==='remove')b.removePhoto=true;else if(PHOTO)b.photo=PHOTO;
   await api('profile',b);PHOTO=null;closeModal();toast('Profile saved.'+(await softReload()?'':NO_REFRESH))}},
 password:{title:'Change password',body:()=>field('m-old','Current password','password','autocomplete="current-password"')+field('m-pass','New password (8+ characters)','password','autocomplete="new-password"')+field('m-pass2','New password again','password','autocomplete="new-password"'),go:'Change password',
  run:async()=>{if($('#m-pass').value!==$('#m-pass2').value)throw new Error('The new passwords don\'t match.');
   const j=await api('password',{old:$('#m-old').value,new:$('#m-pass').value});saveSession(j);closeModal();toast('Password changed. Other devices are logged out.')}}
};
let SETUP=null,PHOTO=null,MCLOSE=null; // MCLOSE: what closing the open window with X or Esc also does
function openModal(kind){
 const M=MODALS[kind],dlg=$('#modal');if(!M||!dlg)return;
 if((kind==='edit'||kind==='password')&&!ME)return openModal('login');
 PHOTO=null;MCLOSE=null;
 dlg.innerHTML='<form method="dialog" class="mform" novalidate><div class="mhead"><h3>'+M.title+'</h3><button class="x" type="button" aria-label="Close">×</button></div>'
  +'<div class="mbody">'+M.body()+'</div><div class="msg" id="m-msg" role="status"></div>'
  +'<div class="mfoot"><button class="go" type="submit">'+M.go+'</button>'+(M.foot?'<span class="note">'+M.foot+'</span>':'')+'</div></form>';
 dlg.querySelector('.x').onclick=dismissModal;
 dlg.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>openModal(b.dataset.open));
 dlg.querySelector('form').onsubmit=async e=>{e.preventDefault();const btn=dlg.querySelector('.go');if(btn.disabled)return;btn.disabled=true;modalMsg('Working…');
  try{await M.run()}catch(err){modalMsg(err.message||'Something went wrong.',true)}finally{btn.disabled=false}};
 if(M.init)M.init();
 if(!dlg.open)dlg.showModal();
 const first=dlg.querySelector('input:not([type=hidden]):not([hidden]),textarea');if(first)first.focus();
}
function closeModal(){MCLOSE=null;const d=$('#modal');if(d&&d.open)d.close()}
function dismissModal(){const f=MCLOSE;closeModal();if(f)f()}
$('#modal').addEventListener('cancel',e=>{if(e.target!==e.currentTarget)return;const f=MCLOSE;MCLOSE=null;if(f)setTimeout(f,0)}); // Esc = X
function modalMsg(t,err){const m=$('#m-msg');if(m){m.className='msg'+(err?' err':'');m.textContent=t}}
async function afterLogin(msg){ME=await api('me');formsReady=false;closeModal();const ok=await softReload();toast(msg+(ok?'':NO_REFRESH));if(ok)saveFromLink()}
function shrink(file){return new Promise((res,rej)=>{const img=new Image(),url=URL.createObjectURL(file);
 img.onload=()=>{const s=Math.min(1,512/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);res(c.toDataURL('image/jpeg',0.85))};img.onerror=rej;img.src=url})}
function setupLinks(){
 const jb=$('#join-btn');if(jb)jb.onclick=()=>openModal(ME?'edit':'signup');
 const q=new URLSearchParams(location.search),k=q.get('setup')||q.get('key');
 if(!k)return;q.delete('setup');q.delete('key');history.replaceState(null,'',location.pathname+(q.toString()?'?'+q:'')+location.hash);
 if(ME){toast('You already have a login. You\'re logged in.');return}
 SETUP=k;openModal('claim');
}

/* ---------- privacy: visitors who aren't logged in ---------- */
function renderLocks(){
 document.querySelectorAll('.lock-cta.page').forEach(x=>x.remove());
 if(!LOCKED())return;
 for(const id of ['v-sb','v-bd','v-sub']){const v=$('#'+id);
  v.insertAdjacentHTML('afterbegin','<div class="lock-cta page"><b>🔒 This league is private</b><span>Profits, stores and stats are only for players. Log in to see them.</span><span class="btns"><button class="pill" type="button" data-open="login">Log in</button><button class="pill ghost" type="button" data-open="signup">Sign up</button></span></div>')}
 document.querySelectorAll('.lock-cta.page [data-open]').forEach(b=>b.onclick=()=>openModal(b.dataset.open));
}

/* ---------- profile pages ---------- */
async function renderProfile(){
 let id=location.hash.slice(3);try{id=decodeURIComponent(id)}catch(e){} // a mangled link is just an unknown player
 const p=PL.find(x=>x.id===id),el=$('#v-pf');
 if(!p){el.innerHTML='<div class="card empty">No player called "'+esc(id)+'". <a href="#scoreboard">Back to the scoreboard</a></div>';return}
 const S=D.settings,mine=ME&&ME.player===p.id,pct=Math.max(0,Math.min(100,p.net/S.goal*100));
 const badges=(window.BROWS||[]).filter(r=>r.got.some(o=>o.x.id===p.id)).map(r=>({...r,d:r.got.find(o=>o.x.id===p.id).d}));
 const ms=(S.milestones||[]).filter(m=>p.hit[m]).map(m=>({m,d:p.hit[m],first:isFirst(p,m)}));
 const mylog=LOG.filter(r=>r.byId===p.id||(!r.byId&&p.stores.some(s=>s.username===r.store))).slice(0,8);
 el.innerHTML='<a class="back" href="#scoreboard">← Scoreboard</a>'
 +'<div class="card prof" style="--pc:'+p.color+'"><div class="ptop">'+face(p,'big-face')+(p.art?'<img class="pf-art" src="'+esc(p.art)+'" alt="">':'')
 +'<div class="pinfo"><div class="h" style="color:'+p.color+'">'+esc(p.name)+'</div>'+(p.pr.username?'<div class="note">@'+esc(p.pr.username)+(p.pr.joined?' · joined '+niceY(p.pr.joined):'')+'</div>':LOCKED()?'':'<div class="note">No login yet</div>')
 +(p.pr.bio?'<p class="bio">'+linkify(p.pr.bio)+'</p>':(mine?'<p class="bio note">No bio yet.</p>':''))
 +(p.pr.trash?'<div class="trash">“'+esc(p.pr.trash)+'”</div>':'')
 +'<div class="btns">'+(mine?'<button class="pill" type="button" data-open="edit">Edit profile</button><button class="pill ghost" type="button" data-open="password">Change password</button>':'')+'<button class="pill ghost shr2" type="button" data-share="player" data-pid="'+p.id+'">'+SHARE_IC+' Player card</button>'+(p.finish?'<button class="pill ghost shr2" type="button" data-share="projection" data-pid="'+p.id+'">'+SHARE_IC+' Projection</button>':'')+'</div>'+'</div></div>'
 +'<div class="pstats"><div><span>Rank</span><b>'+(PL.length>1&&PL.every(o=>o.rank===1)?'Tied':'#'+p.rank)+'</b></div><div><span>Net profit</span><b>'+usd(p.net)+'</b></div><div><span>Sales</span><b>'+p.sales+'</b></div><div><span>Avg / sale</span><b>'+(p.sales?usd(p.avg):'–')+'</b></div><div><span>'+winLabel()+'</span><b>'+usd0(p.last7)+'</b></div><div><span>Live listings</span><b>'+p.listings.toLocaleString()+'</b></div></div>'
 +'<div class="bar"><i style="width:'+pct+'%"></i></div><div class="sub"><span>'+pct.toFixed(1)+'% of '+usd0(S.goal)+'</span><span>'+(p.crossed?'Reached '+usd0(S.goal)+' on '+nice(p.crossed):p.finish?'On pace for ~'+niceY(p.finish):CHAMP?'Finished #'+p.rank:'No pace yet')+'</span></div></div>'
 +'<div class="grid2"><div class="card"><h2>Badges · '+badges.length+'</h2>'+(badges.length?'<div class="minis">'+badges.map(b=>'<button type="button" class="mini-b" data-share="badge" data-pid="'+p.id+'" data-b="'+esc(b.name)+'" title="'+esc(b.desc)+' · tap to share"><i>'+b.ic+'</i>'+esc(b.name)+'<small>'+nice(b.d)+'</small></button>').join('')+'</div>':'<p class="note">None yet.</p>')+'</div>'
 +'<div class="card"><h2>Milestones · '+ms.length+'</h2>'+(ms.length?'<div class="minis">'+ms.map(x=>'<button type="button" class="mini-b'+(x.first?' gold':'')+'" data-share="milestone" data-pid="'+p.id+'" data-m="'+x.m+'" title="Tap to share"><i>'+(x.first?'★':'✓')+'</i>'+short(x.m)+' '+esc(MSN[x.m]||'')+'<small>'+nice(x.d)+(x.first?' · first':'')+'</small></button>').join('')+'</div>':'<p class="note">None yet. First stop: $1.</p>')+'</div></div>'
 +'<div class="card"><h2>Gear · '+gearOf(p).length+' / '+GEAR.length+(p.crowns?' <span class="crowns">👑 '+p.crowns+'</span>':'')+'</h2><p class="note" style="margin:0 0 10px">Loot that shows up on '+esc(p.name)+'\'s character as milestones fall. Looks only, no points.'+(p.crowns?' Crowns: '+p.crownWeeks.map(w=>nice(w)+'–'+nice(add(w,6))).join(', ')+'.':' Win a Mon–Sun week on profit to wear the 👑.')+'</p><div class="gearlist">'
  +GEAR.map(g=>{const got=p.hit&&p.hit[g[0]];return '<div class="gi'+(got?' on':'')+'">'+(g[4]?sprite(g[4],'gthumb',g[2]):'<span class="gthumb gf"></span>')+'<div><b>'+esc(g[2])+'</b><span>'+short(g[0])+(got?' · '+nice(p.hit[g[0]]):' · locked')+'</span></div></div>'}).join('')+'</div></div>'
 +'<div class="card"><h2>Stores · '+p.stores.length+'</h2><div class="stores" style="padding:0">'+(p.stores.length?p.stores.map(s=>storePanel(s,false)).join(''):'<div class="empty">No stores yet.</div>')+'</div></div>'
 +'<div class="card"><h2>Recent reports</h2><ul class="feed">'+(mylog.length?mylog.map(r=>{const st=p.stores.find(s=>s.username===r.store);return '<li><div>'+slink(r.store,st?st.name:r.store)+' · '+(r.from===r.to?nice(r.from):nice(r.from)+'–'+nice(r.to))+(r.replaced?' <span class="note">(correction)</span>':'')+'<div class="w">'+new Date(r.at).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:TZ})+' ET</div></div><div class="p'+(r.profit<0?' neg':'')+'">'+usd(r.profit)+'</div></li>'}).join(''):'<li><div class="note">No reports yet.</div></li>')+'</ul></div>'
 +(mine&&ME.admin?'<div class="card admin"><h2>League admin</h2><div id="adm">Loading…</div></div>':'');
 if(LOCKED())el.querySelector('.ptop').insertAdjacentHTML('afterend','<div class="lock-cta inline"><b>🔒 Stats are private</b><span>Log in to see '+esc(p.name)+'\'s numbers.</span><button class="pill" type="button" data-open="login">Log in</button></div>');
 el.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>openModal(b.dataset.open));
 if(mine&&ME.admin)renderAdmin();
 tipify();
}
let ADM_NOTE=''; // stays put when the page refreshes under it
async function renderAdmin(){
 const el=$('#adm');if(!el)return;
 let pend=[];try{pend=(await api('admin/pending')).pending}catch(e){el.textContent=e.message;return}
 if(!el.isConnected)return; // the page was redrawn meanwhile
 el.innerHTML='<h3 class="h3">Sign-up requests</h3>'+(pend.length?pend.map(p=>'<div class="req"><div><b>'+esc(p.name)+'</b> <span class="note">@'+esc(p.username)+'</span><div class="note">'+[p.ebay?'eBay: '+esc(p.ebay):'no store yet',p.day1?'Day 1 '+nice(p.day1):'',p.contact?esc(p.contact):''].filter(Boolean).join(' · ')+'</div></div>'
  +'<span class="btns">'+(()=>{const free=PL.filter(x=>!x.pr.username);if(!free.length)return '';const guess=free.find(x=>x.name.toLowerCase()===String(p.name).toLowerCase()||x.realName.toLowerCase()===String(p.name).toLowerCase());
   return '<label class="sr" for="as-'+esc(p.username)+'">Join as</label><select class="joinas" id="as-'+esc(p.username)+'" data-as="'+esc(p.username)+'"><option value="">New player</option>'+free.map(x=>'<option value="'+x.id+'"'+(guess&&guess.id===x.id?' selected':'')+'>'+esc(x.name)+' (existing, no login yet)</option>').join('')+'</select>'})()+'<button class="pill" type="button" data-ok="'+esc(p.username)+'">Approve</button><button class="pill ghost" type="button" data-no="'+esc(p.username)+'">Decline</button></span></div>').join(''):'<p class="note">None waiting.</p>')
  +'<h3 class="h3">Logins</h3>'+PL.map(p=>'<div class="req"><div>'+plink(p)+' <span class="note">'+(p.pr.username?'@'+esc(p.pr.username):'no login yet')+'</span></div><span class="btns"><button class="pill ghost" type="button" data-reset="'+p.id+'">'+(p.pr.username?'Password reset link':'Setup link')+'</button></span></div>').join('')
  +'<div class="msg" id="adm-msg" role="status"></div>';
 const msg=(t,err)=>{const m=$('#adm-msg');if(!m){if(!err)ADM_NOTE=t;return}m.className='msg'+(err?' err':'');m.innerHTML=t;ADM_NOTE=err?'':t;wire()};
 const wire=()=>{const c=$('#cp'),l=$('#adm .linkbox');if(c)c.onclick=async()=>{try{await navigator.clipboard.writeText(l.value)}catch(e){l.select();document.execCommand('copy')}toast('Link copied.')}};
 if(ADM_NOTE)msg(ADM_NOTE);
 const once=(b,fn)=>async()=>{if(b.disabled)return;const all=b.closest('.req').querySelectorAll('button');all.forEach(x=>x.disabled=true);try{await fn()}catch(e){msg(esc(e.message),true)}finally{all.forEach(x=>x.disabled=false)}};
 el.querySelectorAll('[data-ok]').forEach(b=>b.onclick=once(b,async()=>{const sel=el.querySelector('[data-as="'+b.dataset.ok+'"]'),j=await api('admin/approve',{username:b.dataset.ok,player:sel&&sel.value||undefined});
  ADM_NOTE=j.warning?'<span class="neg">'+esc(j.name)+' is approved, but: '+esc(j.warning)+'</span>':'';toast(j.name+(j.linked?' can log in now.':' is in the league.'));await softReload();if(location.hash.startsWith('#u/'))renderProfile()}));
 el.querySelectorAll('[data-no]').forEach(b=>b.onclick=()=>{if(Date.now()-(b.dataset.sure||0)<600)return;if(!b.dataset.sure){b.dataset.sure=Date.now();b.textContent='Sure?';return}once(b,async()=>{await api('admin/decline',{username:b.dataset.no});await renderAdmin()})()});
 el.querySelectorAll('[data-reset]').forEach(b=>b.onclick=once(b,async()=>{const j=await api('admin/reset',{player:b.dataset.reset});
  msg('One-time link for '+esc(PL.find(p=>p.id===b.dataset.reset).name)+' (send it privately; it works once, within 24 hours):<br><input class="linkbox" readonly aria-label="One-time link" value="'+esc(location.origin+j.link)+'"> <button class="pill" type="button" id="cp">Copy</button>')}));
}

let DATA_AT=0,DATA_N=0,DATA_GOT=0,DATA_RAW='';
async function fetchData(){ // resolves true when something changed since the last load
 const n=++DATA_N;
 const h=TOKEN?{authorization:'Bearer '+TOKEN}:{};
 const r=await fetch('/api/data?t='+Date.now(),{headers:h});if(!r.ok)throw new Error('data '+r.status);const raw=await r.text(),d=JSON.parse(raw);
 if(n<DATA_GOT)return true; // a newer load already finished
 const changed=raw!==DATA_RAW;DATA_GOT=n;DATA_RAW=raw;DATA_AT=Date.now();D=d;STATIC=false;
 TZ=D.settings.tz||TZ;
 ROWS={};for(const [u,rows] of Object.entries(D.entries||{}))ROWS[u]=(rows||[]).filter(o=>o&&/^\d{4}-\d\d-\d\d$/.test(o.date)&&!isNaN(Date.parse(o.date)))
  .map(o=>{const x={...o};for(const c of COLS.slice(1))x[c]=+o[c]||0;x.profit=cents(x.revenue-x.costs-x.fees-x.refunds);return x}).sort((a,b)=>a.date<b.date?-1:1);
 LOG=D.log||[];
 if(D.locked)fakeNumbers();
 document.body.classList.toggle('locked',!!D.locked);
 return changed;
}
/* Logged out: the server sends no numbers at all. These made-up ones only exist so the blurred page has a shape. */
function fakeNumbers(){
 let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const end=add(dayET(),-1);
 allStores().forEach((st,i)=>{const from=st.start>D.settings.start?st.start:D.settings.start,rows=[];
  for(let d=from;d<=end;d=add(d,1)){const sales=Math.floor(rnd()*4),rev=sales*(20+rnd()*30),costs=rev*.58,fees=rev*.15;
   rows.push({date:d,revenue:rev,costs,fees,refunds:0,sales,listings:1000+i*300,profit:rev-costs-fees})}
  // never let the made-up totals reach the goal: a filler league can't have a winner
  const sum=rows.reduce((t,r)=>t+r.profit,0),k=Math.min(1,D.settings.goal*(.2+.12*((i*2)%5))/Math.max(sum,1));
  rows.forEach(r=>{for(const c of ['revenue','costs','fees'])r[c]=cents(r[c]*k);r.profit=cents(r.revenue-r.costs-r.fees)});
  ROWS[st.username]=rows;
  rows.slice(-3).forEach(r=>LOG.push({store:st.username,from:r.date,to:r.date,profit:r.profit,at:Date.parse(r.date+'T23:00:00Z')}))});
 LOG.sort((a,b)=>b.at-a.at);
}
const LOCKED=()=>!!(D&&D.locked);
function showUpd(){const last=Object.values(ROWS).flat().map(r=>r.date).filter(d=>d<W.today).sort().pop();
 $('#upd').textContent=LOCKED()?'Numbers are private. Log in to see them.':last?'Latest numbers: '+nice(last)+'. Profits are self-reported; every report is listed under Recent reports.':'No numbers reported yet.'}
/* When the data or the day changes under an open tab, the submit forms get fresh defaults, but never lose what someone picked or typed. */
const TYPED=['#d-revenue','#d-costs','#d-fees','#d-refunds','#d-sales','#d-listings','#s-name','#s-user'];
document.addEventListener('change',e=>{if(e.target.id==='d-date'||e.target.id==='s-start')e.target.dataset.touched=1});
function keepForms(was){
 if(!formsReady||!was)return ()=>{};
 const day=$('#d-date'),start=$('#s-start'),typed=TYPED.some(i=>$(i).value.trim())||$('#c-file').files.length>0;
 const mine=day.dataset.touched||day.value!==add(was,-1)||!!document.querySelector('#fday .filled'),mineS=start.dataset.touched||start.value!==was; // dates that aren't the default stay
 const old=['#d-date','#s-start','#d-store','#c-store','#a-store','#s2-agent','#s2-time'].map(i=>[i,$(i).value]);
 if(!typed&&!new URLSearchParams(location.search).get('report'))formsReady=false; // untouched: render() rebuilds them
 return ()=>{
  for(const [i,v] of old){const el=$(i);if(i==='#d-date'?!mine:i==='#s-start'&&!mineS)continue;if(el.value===v)continue;
   if(el.options&&![...el.options].some(o=>o.value===v))continue;el.value=v;if(i==='#d-store'&&el.onchange)el.onchange()}
  day.max=add(W.today,-1);start.max=W.today;
  if(!mine&&!typed)day.value=add(W.today,-1);if(!mineS)start.value=W.today;}}
async function reload(quiet){
 const was=W&&W.today,changed=await fetchData();if(quiet&&!changed&&was===dayET())return; // nothing new: leave the page alone
 draw(was,quiet)}
function draw(was,quiet){
 const forms=keepForms(was===dayET()&&!quiet?null:was),menu=$('#me-menu');render();safe(forms);safe(renderMe);
 if(!(quiet&&menu&&!menu.hidden))safe(renderAcct);
 if(!(quiet&&$('#setup-f')))safe(renderSetup); // don't wipe a half-filled questionnaire
 safe(renderKeyboxes);safe(updPrompts);safe(renderChat);safe(loadChat);safe(chatLoop);safe(showUpd)}
/* Keep an open tab current: after someone's report shows up in chat, when the tab comes back, and when the day changes. */
let REFRESHING=false,REFRESH_MORE=false;
async function refresh(minAge=0){
 if(!D||!W||STATIC||document.hidden)return;
 if(dayET()===W.today&&Date.now()-DATA_AT<minAge)return;
 if(REFRESHING){REFRESH_MORE=true;return}REFRESHING=true;
 try{await reload(true)}catch(e){if(dayET()!==W.today)safe(draw,W.today,true)} // offline at midnight: still roll the day over
 finally{REFRESHING=false}
 if(REFRESH_MORE){REFRESH_MORE=false;refresh()}}
setInterval(()=>{if(!document.hidden&&W&&dayET()!==W.today)refresh()},30e3); // no network unless the day really changed

/* load */
(async()=>{
 safe(route);safe(tipify);
 try{await restoreSession();await fetchData();render()}
 catch(e){$('#board').innerHTML='<li class="empty">Couldn\'t load the scoreboard. Refresh in a minute.</li>';console.error(e);if(!D)return}
 for(const f of [renderMe,renderAcct,renderSetup,setupLinks,setupChat,()=>{if(!$('#modal').open)saveFromLink()},showUpd])safe(f);
})();

/* share buttons anywhere on the page */
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-share]'),tr=e.target.closest('tr[data-day]');
 if(!b&&!tr)return;if(LOCKED())return;
 if(tr){const p=PL.find(x=>x.stores.some(s=>s.username===tr.dataset.store));const sp=p&&specDay(p,tr.dataset.day);if(sp)openCard(sp,{send:true});return}
 e.preventDefault();const p=PL.find(x=>x.id===b.dataset.pid),k=b.dataset.share;
 if(k==='race')openCard(specRace(),{send:true});
 else if(k==='player'&&p)openCard(specPlayer(p),{send:true});
 else if(k==='projection'&&p)openCard(specProjection(p),{send:true});
 else if(k==='milestone'&&p)openCard(specMilestone(p,+b.dataset.m),{send:true});
 else if(k==='badge'&&p){const r=(window.BROWS||[]).find(x=>x.name===b.dataset.b),o=r&&r.got.find(g=>g.x.id===p.id);if(o)openCard(specBadge(p,r,o.d),{send:true})}
});
