{
const API='https://script.google.com/macros/s/AKfycbzAOP4tsW06j5xXbqn9RpCfHiqZ8HwDXxkT5hnHTRDzfJUFuHZjkDvo5Ssx9UTEAe_e/exec',APP='https://givotolamai-bit.github.io/kavim/';
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const mem={get(k){try{return localStorage.getItem('kav.'+k)}catch{return null}},set(k,v){try{v==null?localStorage.removeItem('kav.'+k):localStorage.setItem('kav.'+k,v)}catch{}}};
const load=(k,d)=>{try{return JSON.parse(mem.get(k))??d}catch{return d}};
let T=mem.get('t'),D=T?load('data',null):null,Q=load('q',[]),view='board',date='',rid='',cur='',plan1=null,warn=null,busy='',sending=false,wh={k:'E',rev:false},find='',mgr=false,tried=new Set();
const pad=n=>String(n).padStart(2,'0'),stamp=(d=new Date())=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+' '+pad(d.getHours())+':'+pad(d.getMinutes()),today=()=>stamp().slice(0,10);
const fmt=d=>{const[y,m,x]=d.split('-').map(Number);return new Date(y,m-1,x).toLocaleDateString('he-IL',{weekday:'long',day:'numeric',month:'numeric'})};
const dur=m=>m<60?m+' דק\'':Math.floor(m/60)+':'+pad(m%60)+' שע\'',ST={done:['נמסר','t-ok'],part:['נמסר חלקית','t-bad'],none:['לא נמסר','t-bad']};

// ---- שרת ----
async function call(f,q){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),60000);let j;
  try{j=await(await fetch(API,{method:'POST',body:JSON.stringify({f,t:T,q:q||{}}),credentials:'omit',signal:c.signal})).json()}catch{throw Object.assign(Error('אין חיבור. בדקו קליטה ונסו שוב.'),{net:1})}finally{clearTimeout(t)}
  if(j.err){if(j.out)logout();throw Error(j.err)}return j.ok}
function logout(){T=null;D=null;Q=[];for(const k of['t','data','q'])mem.set(k,null);render()}
function take(d){if(!T||!d||!d.days)return;D=d;mem.set('data',JSON.stringify(d));if(d.role==='m'&&d.days[0])date=d.days[0].date;render()}
const net=m=>{$('net').hidden=!m;$('net').textContent=m||''};
// פעולות של נהג ומחסן נכנסות לתור: מוצגות מיד, ונשלחות כשיש קליטה
function push(f,q){const l=Q.at(-1);if(f==='plan'&&!sending&&l?.f==='plan'&&l.q.route===q.route&&l.q.date===q.date&&!('sent'in l.q)&&!('sent'in q)&&!q.svc&&!l.q.svc)Object.assign(l.q,q);else Q.push({f,q});mem.set('q',JSON.stringify(Q));mem.set('data',JSON.stringify(D));render();flush()}
async function flush(){
  if(sending||!T||!Q.length)return;sending=true;let last=null;
  while(Q.length&&T){const o=Q[0];try{const r=await call(o.f,o.q);if(r?.days)last=r;net('')}catch(e){if(e.net){net('אין קליטה. הפעולות שמורות בטלפון ויישלחו לבד');break}net('');last=null;say(e.message);Q.shift();mem.set('q',JSON.stringify(Q));sending=false;return Q.length?flush():refresh()}
    if(Q[0]===o)Q.shift();mem.set('q',JSON.stringify(Q))}
  sending=false;if(last&&!Q.length)take(last);else render();settle()}
async function refresh(){if(!T||Q.length||sending)return flush();try{const q=D?.role==='m'?{date}:{},r=await call('data',q);if(!Q.length)take(r);net('')}catch(e){if(e.net)net('אין קליטה. מוצגים הנתונים האחרונים שנשמרו');else if(T)net(e.message)}}
async function act(f,q,ok){busy=f;render();try{const r=await call(f,q);busy='';take(r);if(ok)say(ok);return true}catch(e){busy='';render();say(e.message);return false}}
setInterval(()=>{if(document.visibilityState==='visible'&&!$('dlg').open)refresh()},60000);
document.addEventListener('visibilitychange',()=>document.visibilityState==='visible'&&refresh());addEventListener('online',()=>flush());

// ---- חישוב קו ----
const dayOf=d=>D?.days.find(x=>x.date===d)||null;
const P=(d,c)=>d.products.find(p=>p.c===c)||{c,n:c,k:'',p:0};
const where=s=>clean((s.addr||'')+' '+(s.city||'')),clean=s=>s.replace(/\s+/g,' ').trim();
const win=s=>s.from&&s.to?`אספקה ${s.from}–${s.to}`:s.to?`אספקה עד ${s.to}`:s.from?`אספקה מ-${s.from}`:'';
const waze=s=>'https://waze.com/ul?navigate=yes&'+(s.lat?'ll='+s.lat+'%2C'+s.lng:'q='+encodeURIComponent(where(s)||s.name));
const svc=(r,s)=>r.plan.svc[s.id]||s.svc||D.svc;
const node=(r,s)=>{const l=locate(s,r.name);return{id:s.id,p:l.p,q:l.q,from:toMin(s.from),to:toMin(s.to),svc:svc(r,s)}};
const cache=new Map();
function lineup(d,r){
  LEGS=r.legs||{};const pl=r.plan,st=toMin(pl.start)??360,N=r.stops.map(s=>node(r,s)),by=Object.fromEntries(N.map(n=>[n.id,n])),dp=D.depot||null,k=JSON.stringify([st,dp,N.map(n=>[n.id,n.p,n.from,n.to]),pl.order]);
  let ids=cache.get(k);if(!ids){let o;if(pl.order.length){o=pl.order.filter(x=>by[x]).map(x=>by[x]);REAL=false;for(const n of N)if(!o.includes(n))o=insertBest(o,n,st,dp);REAL=true}else o=suggest(N,st,dp);ids=o.map(n=>n.id);if(cache.size>100)cache.clear();cache.set(k,ids)}
  const o=ids.map(i=>by[i]),S=Object.fromEntries(r.stops.map(s=>[s.id,s]));let sc=schedule(o,st,dp);
  // אחרי היציאה: שעות ההגעה של מה שנשאר מתעדכנות לפי הזמן האמיתי
  if(pl.go&&!pl.end){const done=o.filter(n=>S[n.id].m?.st),left=o.filter(n=>!S[n.id].m?.st);if(cur){const i=left.findIndex(n=>n.id===cur);if(i>0)left.unshift(...left.splice(i,1))}
    const lt=done.map(n=>S[n.id]).sort((a,b)=>a.m.at<b.m.at?1:-1)[0],t=toMin((lt?lt.m.at:pl.go).slice(11)),x=schedule(left,t??st,lt?by[lt.id].p:dp);const R=Object.fromEntries(x.rows.map(z=>[z.id,z]));sc={...x,rows:o.map(n=>R[n.id]||{id:n.id,arr:toMin((S[n.id].m.arr||S[n.id].m.at).slice(11)),late:0,leg:0})}}
  return{d,r,pl,st,nodes:o,sc,list:o.map((n,i)=>({...S[n.id],n,t:sc.rows[i],min:n.svc})),approx:o.filter(n=>n.q!=='exact').length,missing:!legsReady(o,dp),
    state:pl.end?'end':pl.go?'go':r.changed||pl.sent&&pl.sig!==r.sig&&pl.sig!=='local'?'chg':pl.sent?'sent':pl.offer?'offer':pl.ask?'ask':pl.order.length?'edit':'wait'};
}
const legsReady=(o,dp)=>{let a=dp;for(const n of o){if(n.q!=='exact')continue;if(a&&!LEGS[pkey(a)+'>'+pkey(n.p)]&&pkey(a)!==pkey(n.p))return false;a=n.p}return true};
const CH={wait:['ממתין לסידור','y'],edit:['בסידור','y'],ask:['הנהג מבקש סידור','bad'],offer:['ממתין לאישור הנהג','y'],sent:['נשלח למחסן','ok'],chg:['השתנה אחרי השליחה','bad'],go:['בדרך','ok'],end:['הקו הסתיים','ok']};
const chip=L=>`<span class="chip ${CH[L.state][1]}">${CH[L.state][0]}</span>`;
const got=s=>{const m=s.m||{};return m.st==='done'?s.items:m.st==='part'?m.act||[]:m.st==='none'?s.items.map(i=>[i[0],0]):null};
const agg=(d,ss)=>{const m={};for(const s of ss)for(const[c,n]of s.items)m[c]=(m[c]||0)+n;return d.products.filter(p=>m[p.c]).map(p=>({...p,q:m[p.c]}))};
const totTxt=(d,ss)=>{const t={e:0,t:0,m:0};for(const p of agg(d,ss))t[p.k==='M'?'m':p.p?'e':'t']+=p.q;return[t.e&&t.e+' קרטוני ביצים',t.t&&t.t+' תבניות',t.m&&t.m+' מוצרי מחלבה'].filter(Boolean).join(' · ')};
const items=(d,s)=>`<ul class="items">${s.items.map(([c,n])=>`<li><span>${esc(P(d,c).n)}</span><span class="num">${n}</span></li>`).join('')}</ul>`;
// הקו שמוצג עכשיו
function here(){
  if(!D)return null;if(D.role==='m'){const d=dayOf(plan1?.date),r=d?.routes.find(r=>r.id===plan1.id);return r?lineup(d,r):null}
  const all=D.days.flatMap(d=>d.routes.map(r=>({d,r})));if(!all.length)return null;
  const w=all.find(x=>x.d.date+x.r.id===rid)||all.find(x=>x.r.plan.go&&!x.r.plan.end)||all.find(x=>x.d.date===today()&&!x.r.plan.end&&new Date().getHours()<12)||all.find(x=>x.d.date>today())||all[0];return lineup(w.d,w.r)}

// ---- מסכים ----
const loginV=()=>`<form class="login" id="f-login"><h2>${mgr?'כניסת מנהל':'כניסה'}</h2>${mgr?'':'<label>מספר עובד<input id="l-n" inputmode="numeric" autocomplete="username"></label>'}<label>${mgr?'קוד מנהל':'קוד אישי'}<input id="l-c" type="password" autocomplete="current-password"></label><p id="l-e" class="t-bad" role="alert"></p><button class="go">כניסה</button><button type="button" id="mgr">${mgr?'כניסת נהג או מחסן':'כניסת מנהל'}</button></form>`;
function planV(L){
  const m=D.role==='m',lock=!m&&['sent'].includes(L.state)||L.pl.go,late=L.list.filter(s=>s.t.late).length,st=L.pl.start;
  return `${warn&&warn.r===L.r.id&&!lock?`<div class="warn" role="alert">${warn.m.map(x=>`<b>${esc(x)}</b>`).join('')}<div class="row"><button class="go" id="undo">ביטול השינוי</button><button id="keep">להשאיר</button></div></div>`:''}
  ${L.state==='offer'&&!m?'<section class="card now"><h2>המנהל סידר לך את הקו</h2><p>עוברים על הסדר, ואם הכול בסדר מאשרים למטה. אפשר גם לשנות.</p></section>':''}${L.state==='chg'&&!m?'<section class="card now"><h2>ההזמנות בקו השתנו</h2><p>צריך לעבור על הסדר ולשלוח שוב למחסן.</p></section>':''}${L.state==='ask'?`<section class="card"><p><b>${m?'הנהג ביקש שתסדרי לו את הקו':'ביקשת מהמנהל לסדר את הקו'}</b></p>${m?'':'<button id="unask">ביטול הבקשה</button>'}</section>`:''}
  <section class="card"><label>שעת יציאה<input id="start" type="time" value="${esc(st)}" ${lock?'disabled':''}></label>${st?`<div class="stats three"><div><b>${toHM(L.sc.end)}</b>סיום משוער</div><div><b>${Math.floor(L.sc.travel/60)}:${pad(L.sc.travel%60)}</b>שעות נסיעה</div><div><b class="${late?'t-bad':''}">${late}</b>חריגות</div></div>`:'<p>מקלידים שעת יציאה כדי לראות שעת הגעה לכל נקודה.</p>'}<p class="small dim">${sending||Q.length?'מחשב ושומר…':L.approx?`הזמנים בלי פקקים. ב-${L.approx} נקודות אין מיקום מדויק, והחישוב שם לפי העיר.`:L.missing?'זמני הנסיעה משוערים לפי מרחק.':'זמני הנסיעה מגוגל מפות, בלי פקקים.'}</p></section>
  ${lock?`<section class="card"><p class="t-ok"><b>הסידור נשלח למחסן</b></p>${L.d.date<=today()?'<button class="ok" id="go">יצאתי לדרך</button>':`<p>${esc(fmt(L.d.date))} בבוקר יופיע כאן הכפתור "יצאתי לדרך".</p>`}<button id="reopen">שינוי הסידור</button></section>`:`<div class="row sp"><p class="small dim">${L.pl.order.length?'סודר על ידי '+esc(L.pl.by||D.he):'סדר מומלץ'}</p><div class="row">${L.pl.order.length?'<button id="rec">חזרה לסדר המומלץ</button>':''}${m||L.state==='ask'?'':'<button id="ask">לבקש מהמנהל לסדר</button>'}</div></div>`}
  <div>${L.list.map((s,i)=>`<div class="pt" data-row="${esc(s.id)}">${lock?`<span class="num">${i+1}</span>`:`<select data-pos="${esc(s.id)}" aria-label="מיקום בקו">${L.list.map((_,n)=>`<option ${n===i?'selected':''}>${n+1}</option>`).join('')}</select>`}<div><b>${esc(s.name)}${s.plus?' <span class="chip ok">נוספה</span>':''}</b>${st?`<span class="t ${s.t.late?'t-bad':''}">הגעה ${toHM(s.t.arr)}</span>`:''}<span class="small ${s.t.late&&st?'t-bad':'dim'}"> ${esc([win(s),s.t.late&&st?'איחור '+dur(s.t.late):''].filter(Boolean).join(' · '))}</span><br><span class="small dim">${esc(where(s)||'חסרה כתובת')}</span><br>${lock?`<span class="small dim">פריקה ${s.min} דק'</span>`:`<span class="mins"><button data-min="5" data-id="${esc(s.id)}" aria-label="יותר זמן פריקה">+</button><span class="small">פריקה ${s.min} דק'</span><button data-min="-5" data-id="${esc(s.id)}" aria-label="פחות זמן פריקה" ${s.min<=(s.svc||D.svc)?'disabled':''}>−</button></span>`}</div>${lock?'':`<div class="mv"><button data-mv="-1" data-id="${esc(s.id)}" aria-label="להקדים" ${i?'':'disabled'}>▲</button><button data-mv="1" data-id="${esc(s.id)}" aria-label="לאחר" ${i<L.list.length-1?'':'disabled'}>▼</button></div>`}</div>`).join('')}</div>
  ${lock?'':m?`<button class="ok" id="offer">העברה לאישור הנהג</button><button id="send">שליחה ישירה למחסן</button>`:`<button class="ok" id="send">${L.state==='offer'?'אישור ושליחה למחסן':'שליחת הסידור למחסן'}</button>`}`}
function goV(L){
  const left=L.list.filter(s=>!s.m?.st),done=L.list.filter(s=>s.m?.st),s=left.find(x=>x.id===cur)||left[0],d=L.d;
  const row=s=>`<button class="stop" data-pt="${esc(s.id)}"><span class="num">${L.list.findIndex(x=>x.id===s.id)+1}</span><span><b>${esc(s.name)}</b><span class="small dim">${esc([where(s),win(s)].filter(Boolean).join(' · '))}</span></span><span class="small ${s.m?.st?ST[s.m.st][1]:s.t.late?'t-bad':'num'}">${s.m?.st?ST[s.m.st][0]:toHM(s.t.arr)}</span></button>`;
  return `<div><div class="bar"><i style="width:${done.length/L.list.length*100}%"></i></div><p class="small dim">${done.length} מתוך ${L.list.length} נקודות${s?` · סיום משוער ${toHM(L.sc.end)}`:''}</p></div>
  ${s?`<section class="next"><p>${s.m?.arr?'בנקודה מ-'+esc(s.m.arr.slice(11)):'הנקודה הבאה'}</p><h2>${esc(s.name)}</h2>${s.m?.arr?'':`<p><span class="eta">${toHM(s.t.arr)}</span> הגעה משוערת</p>`}<p>${esc(where(s)||'אין כתובת מאומתת. הניווט יחפש לפי שם החנות')}${win(s)?`<br><span class="${s.t.late?'t-bad':''}">${esc(win(s))}</span>`:''}${s.tel?`<br><a href="tel:${esc(s.tel.replace(/[^\d+*]/g,''))}">${esc(s.tel)}</a>`:''}</p>${s.m?.rem?`<p><b>הערה:</b> ${esc(s.m.rem)}</p>`:''}${items(d,s)}<div class="btns"><a class="waze wide" href="${esc(waze(s))}" target="_blank" rel="noopener">ניווט ב-Waze</a>${s.m?.arr?'':`<button data-arr="${esc(s.id)}">הגעתי</button>`}<button data-rem="${esc(s.id)}" ${s.m?.arr?'class="wide"':''}>הערה לנקודה</button><button class="ok wide" data-done="${esc(s.id)}">בוצעה מסירה</button><button class="wide" data-part="${esc(s.id)}">חוסר או החזרה</button></div></section>`:`<section class="next"><h2>כל הנקודות טופלו</h2>${L.pl.end?`<p>הקו הסתיים ב-${esc(L.pl.end.slice(11))}</p>`:'<button class="ok" id="end">סיימתי את הקו</button>'}</section>`}
  ${left.length>1?`<section class="route"><div><h3>בהמשך</h3><p class="small dim">לחיצה על נקודה מעבירה אליה</p></div>${left.filter(x=>x!==s).map(row).join('')}</section>`:''}${done.length?`<section class="route"><div><h3>טופלו</h3><p class="small dim">לחיצה פותחת תיקון</p></div>${done.map(row).join('')}</section>`:L.pl.end?'':'<button id="ungo">עוד לא יצאתי</button>'}`}
function driverV(){
  const L=here();if(!L)return'<div class="cards"><section class="card"><h2>אין לך קו כרגע</h2><p>כשהקו למחר ייטען הוא יופיע כאן.</p></section></div>';
  const all=D.days.flatMap(d=>d.routes.map(r=>({d,r})));measureIf(L);
  return `<div class="cards">${all.length>1?`<label>הקו<select id="pickr">${all.map(x=>`<option value="${esc(x.d.date+x.r.id)}" ${x.d===L.d&&x.r===L.r?'selected':''}>${esc(fmt(x.d.date)+' · '+x.r.name)}</option>`).join('')}</select></label>`:''}<div class="row sp"><h2>${esc(L.r.name)} · ${esc(fmt(L.d.date))}</h2>${chip(L)}</div>${L.pl.go?goV(L):planV(L)}</div>`}
const waT=(d,L)=>`שלום ${L.r.driver}, `+(L.state==='chg'?`היו שינויים בקו ${L.r.name} ל${fmt(d.date)}. צריך לעבור על הסדר ולשלוח שוב למחסן.`:L.state==='offer'?`סידרתי לך את הקו ל${fmt(d.date)} (${L.r.name}). צריך לעבור עליו ולאשר.`:`הקו שלך ל${fmt(d.date)} (${L.r.name}, ${L.list.length} נקודות) נטען וממתין לסידור.`)+'\n'+APP;
const wa=(d,L)=>{let p=(D.people.find(p=>p.he===L.r.driver)?.tel||'').replace(/\D/g,'');if(p.startsWith('0'))p='972'+p.slice(1);return'https://wa.me/'+p+'?text='+encodeURIComponent(waT(d,L))};
const V={
board(d){
  if(plan1){const L=here();if(L){measureIf(L);return`<div class="cards"><button id="back">חזרה לכל הקווים</button><div class="row sp"><h2>${esc(L.r.name)} · ${esc(L.r.driver)}</h2>${chip(L)}</div>${planV(L)}</div>`}plan1=null}
  return `<div class="row"><button class="go" id="add">הזמנה נוספת</button><button id="mail">${busy==='mail'?'בודק מייל…':'בדיקת מייל עכשיו'}</button><button id="up">${busy==='file'?'טוען…':'טעינת קובץ'}</button></div>${D.files?.length&&/שגיאה/.test(D.files.at(-1).st)?`<p class="t-bad">הקובץ האחרון מהמייל לא נטען. ${esc(D.files.at(-1).st)}</p>`:''}<div class="routes">${d.routes.map(r=>{const L=lineup(d,r),n=L.list.filter(s=>s.m?.st).length,late=L.pl.start?L.list.filter(s=>s.t.late).length:0,k=D.people.some(p=>p.he===r.driver&&p.role==='d');
  return `<section class="route"><div><div class="row sp"><h2>${esc(r.name)} <span class="dim small">${esc(r.id)}</span></h2><button data-route="${esc(r.id)}">עריכה</button></div><p>${esc(r.driver||'ללא נהג')}${r.car?' · '+esc(r.car):''}${k?'':' <span class="t-bad small">לא רשום בלשונית עובדים</span>'}</p><div class="row">${chip(L)}${late?`<span class="chip bad">${late} אחרי חלון האספקה</span>`:''}</div><p class="small dim">${L.list.length} נקודות · ${totTxt(d,L.list)}</p>${L.pl.start?`<p class="small dim">${L.pl.go?'יצא ב-'+esc(L.pl.go.slice(11)):'יציאה '+esc(L.pl.start)}, ${L.pl.end?'סיים ב-'+esc(L.pl.end.slice(11)):'סיום משוער '+toHM(L.sc.end)}</p>`:''}${n?`<div class="bar"><i style="width:${n/L.list.length*100}%"></i></div>`:''}<div class="row">${L.pl.go?'':`<button class="${L.state==='ask'?'go':''}" data-arrange="${esc(r.id)}">סידור הקו</button>`}<a class="btn" target="_blank" rel="noopener" href="${esc(wa(d,L))}">וואטסאפ לנהג</a></div></div>${L.list.map((s,i)=>`<button class="stop" data-stop="${esc(s.id)}"><span class="num">${i+1}</span><span><b>${esc(s.name)}</b><span class="small dim">${esc([where(s)||'חסרה כתובת',win(s)].filter(Boolean).join(' · '))}</span></span><span class="small ${s.m?.st?ST[s.m.st][1]:s.plus?'t-ok':'dim'}">${s.m?.st?ST[s.m.st][0]:s.plus?'נוספה':L.pl.start?toHM(s.t.arr):''}</span></button>`).join('')}</section>`}).join('')}</div>`},
wh(d){
  const seg=(a,c,k)=>`<div class="seg">${a.map(([v,t])=>`<button data-${k}="${v}" aria-pressed="${c===v}">${t}</button>`).join('')}</div>`;
  return `<div class="routes">${seg([['E','ביצים'],['M','מחלבה']],wh.k,'whk')}${seg([['0','לפי סדר האספקה'],['1','מהאחרון לראשון']],wh.rev?'1':'0','whr')}</div><div class="routes">${d.routes.map(r=>{const L=lineup(d,r),R=r.plan.ready||[];let l=L.list.map((s,i)=>({...s,no:i+1,it:s.items.filter(i=>P(d,i[0]).k===wh.k)})).filter(s=>s.it.length);if(!l.length)return'';if(wh.rev)l.reverse();const ok=r.plan.sent;
  return `<section class="card"><div class="row sp"><h2>${esc(r.name)} · ${esc(r.driver)}</h2>${chip(L)}</div>${L.state==='chg'?'<p class="t-bad">ההזמנות השתנו אחרי שהנהג שלח. הכמויות כאן מעודכנות, והנהג צריך לאשר את הסדר מחדש.</p>':''}${ok?`<p class="small dim">יציאה ${esc(r.plan.start)}${r.car?' · '+esc(r.car):''}</p><ul class="items w">${l.map(s=>{const k=wh.k+'|'+s.id+'|'+s.it.map(i=>i.join('x')).join();return `<li><label><input type="checkbox" data-ready="${esc(r.id)}" data-k="${esc(k)}" ${R.includes(k)?'checked':''}><span class="num">${s.no}</span><span><b>${esc(s.name)}</b></span></label>${s.it.map(([c,n])=>`<span class="row sp"><span>${esc(P(d,c).n)}</span><b class="num">${n}</b></span>`).join('')}</li>`}).join('')}</ul>`:'<p class="dim">הסדר יופיע אחרי שהנהג יאשר וישלח. בינתיים אפשר להכין לפי הסיכום.</p>'}<div><h3>סיכום הקו</h3><ul class="items">${agg(d,l.map(s=>({items:s.it}))).map(p=>`<li><span>${esc(p.n)}</span><b class="num">${p.q}</b></li>`).join('')}</ul></div>${ok?`<button data-copyload="${esc(r.id)}">העתקת הטבלה</button>`:''}</section>`}).join('')}</div>`},
sum(d){
  const L=d.routes.map(r=>lineup(d,r)),ss=L.flatMap(l=>l.list),n=k=>ss.filter(s=>s.m?.st===k).length,ex=ss.filter(s=>['part','none'].includes(s.m?.st)||s.m?.rem);
  return `<div class="stats"><div><b>${n('done')}</b>נמסרו</div><div><b>${n('part')}</b>חלקית</div><div><b>${n('none')}</b>לא נמסרו</div><div><b>${ss.filter(s=>!s.m?.st).length}</b>פתוחות</div></div>
  <section class="card"><h2>חוסרים, החזרות והערות</h2>${ex.length?`<ul class="items w">${ex.map(s=>{const a=Object.fromEntries(got(s)||s.items),x=s.items.filter(([c,q])=>(a[c]??0)!==q).map(([c,q])=>`${P(d,c).n}: ${a[c]??0} מתוך ${q}`);return `<li><b>${esc(s.name)}</b>${s.m.st==='none'?'<span class="t-bad">לא נמסר</span>':x.length?`<span class="t-bad">${esc(x.join(', '))}</span>`:''}${s.m.note?`<span>${esc(s.m.note)}</span>`:''}${s.m.rem?`<span>${esc((s.m.kind?s.m.kind+': ':'')+s.m.rem)}</span>`:''}</li>`}).join('')}</ul>`:'<p class="dim">אין כרגע. מה שהנהגים ידווחו יופיע כאן.</p>'}</section>
  <section class="card"><h2>הוזמן מול נמסר</h2><ul class="items">${(()=>{const g={};for(const s of ss)for(const[c,x]of got(s)||[])g[c]=(g[c]||0)+x;return agg(d,ss).map(p=>`<li><span>${esc(p.n)}</span><span><b class="num">${g[p.c]||0}</b> <span class="dim">מתוך ${p.q}</span></span></li>`).join('')})()}</ul><button class="go" id="tsv">העתקת הפירוט לאקסל</button></section>`},
cust(){return `<section class="card"><h2>הגדרות חישוב</h2><label>מיקום המחסן (קואורדינטות או קישור מפה)<input id="s-loc" value="${esc(D.depot.join(', '))}"></label><label>דקות פריקה בכל נקודה<input id="s-svc" type="number" min="1" value="${D.svc}"></label><button class="go" id="s-save">שמירה</button></section><section class="card"><h2>לקוחות קבועים</h2><label>חיפוש<input id="q" type="search" value="${esc(find)}"></label><div id="cl">${custL()}</div></section>`}};
function custL(){const l=D.custs.filter(c=>!find||(c.name+' '+c.id).includes(find)).sort((a,b)=>a.name.localeCompare(b.name,'he'));return `<p class="small dim">${l.length} לקוחות</p>${l.slice(0,60).map(c=>`<button class="stop" data-cust="${esc(c.id)}"><span></span><span><b>${esc(c.name)}</b><span class="small dim">${esc(c.ok?clean(c.addr+' '+c.city):'חסרה כתובת')}${c.ok&&!c.lat?' · לא נמצא במפה':''}${c.real?` · פריקה בפועל ${c.real} דק'`:''}</span></span><span class="small dim">${esc(c.from||c.to?(c.from||'')+'–'+(c.to||''):'אין חלון')}</span></button>`).join('')}${l.length>60?'<p class="small dim">מוצגים 60 הראשונים. אפשר לצמצם בחיפוש.</p>':''}`}
let dirty=false;
function render(){
  const a=document.activeElement;if(T&&a&&$('main').contains(a)&&/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)&&a.type!=='checkbox'){dirty=true;return}dirty=false;
  const y=scrollY,m=D?.role==='m',d=m?dayOf(date)||D.days[0]:null;
  $('tools').innerHTML=T?`${m&&D.list.length?`<select id="day" aria-label="יום חלוקה">${[...D.list].reverse().slice(0,60).map(x=>`<option value="${x}" ${x===date?'selected':''}>${esc(fmt(x))}</option>`).join('')}</select>`:''}<button id="out">יציאה</button>`:'';
  $('sub').textContent=D?m?'מנהל':D.he:'גבעות עולם';
  $('nav').innerHTML=m?[['board','קווים'],['wh','מחסן'],['sum','סיכום'],['cust','לקוחות']].map(([v,t])=>`<button data-v="${v}" ${v===view?'aria-current="page"':''}>${t}</button>`).join(''):'';
  $('main').innerHTML=!T?loginV():!D?'<p>טוען נתונים…</p>':m?(view==='cust'?V.cust():d?V[view](d):'<section class="card"><h2>ממתינים לקובץ ההזמנות</h2><p>הקובץ נטען לבד מהמייל. אפשר גם לבדוק עכשיו או לטעון ידנית.</p><div class="row"><button id="mail">בדיקת מייל עכשיו</button><button id="up">טעינת קובץ</button></div></section>'):D.role==='w'?(D.days.length?D.days.map(d=>`<h2>${esc(fmt(d.date))}</h2>${V.wh(d)}`).join(''):'<section class="card"><h2>אין כרגע קווים להכנה</h2></section>'):driverV();
  scrollTo(0,y)}
document.addEventListener('focusout',()=>setTimeout(()=>dirty&&render(),60));

// ---- חלונות ----
const open=h=>{$('dlg').innerHTML=h;if(!$('dlg').open)$('dlg').showModal()},shut=()=>$('dlg').close(),say=m=>open(`<div><p>${esc(m)}</p><button class="go" data-x>סגירה</button></div>`);
async function copy(t,ok){try{await navigator.clipboard.writeText(t);say(ok)}catch{open(`<div><p>אפשר לסמן ולהעתיק מכאן:</p><textarea rows="10" readonly>${esc(t)}</textarea><button data-x>סגירה</button></div>`)}}
const S=id=>{const L=D.role==='m'?null:here();if(L)return{L,s:L.list.find(s=>s.id===id)};const d=dayOf(date);for(const r of d.routes){const L=lineup(d,r),s=L.list.find(s=>s.id===id);if(s)return{L,s}}return{}};
function custF(c){return `<label>כתובת<input id="c-addr" value="${esc(c.addr)}"></label><label>עיר<input id="c-city" value="${esc(c.city)}"></label>${c.addr&&!c.ok?'<p class="small t-bad">הכתובת בכרטיס לא נראית שייכת לשם הזה. שמירה כאן מאשרת אותה.</p>':''}<label>מיקום מדויק (לא חובה: קואורדינטות או קישור מפה)<input id="c-loc" value="${esc(c.lat?c.lat+', '+c.lng:'')}"></label><div class="row"><label>אספקה משעה<input id="c-from" type="time" value="${esc(c.from)}"></label><label>עד שעה<input id="c-to" type="time" value="${esc(c.to)}"></label><label>דקות פריקה<input id="c-svc" type="number" min="1" value="${esc(c.svc||'')}"></label></div><label>טלפון בחנות<input id="c-tel" type="tel" value="${esc(c.tel)}"></label>`}
const custOf=id=>D.custs.find(c=>c.id===id)||{id,name:id,addr:'',city:''};
const line=d=>`<div class="ln"><select data-pc aria-label="מוצר"><option value="">מוצר</option>${d.products.map(p=>`<option value="${esc(p.c)}">${esc(p.n)}</option>`).join('')}</select><input data-pq type="number" inputmode="decimal" min="0" step="any" placeholder="כמות" aria-label="כמות"></div>`;
const loc=t=>{let x=String(t||'');try{x=decodeURIComponent(x)}catch{}const m=/(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/.exec(x);return m?{lat:+m[1],lng:+m[2]}:null};
function partD(id){const{L,s}=S(id),a=Object.fromEntries(got(s)||s.items);open(`<form id="fp" data-id="${esc(id)}"><h2>${esc(s.name)}</h2><p class="small dim">כמה נמסר בפועל?</p><ul class="items">${s.items.map(([c,n])=>`<li><span>${esc(P(L.d,c).n)} <span class="small dim">מתוך ${n}</span></span><span class="step"><button type="button" data-st="1" aria-label="הוספה">+</button><input type="number" inputmode="decimal" min="0" step="any" data-c="${esc(c)}" value="${a[c]??0}" aria-label="${esc(P(L.d,c).n)}"><button type="button" data-st="-1" aria-label="הפחתה">−</button></span></li>`).join('')}</ul><label>פירוט החוסר או ההחזרה<input id="p-note" value="${esc(s.m?.note)}"></label><button class="go">שמירה</button><button type="button" data-none>לא נמסר כלל</button>${s.m?.st?'<button type="button" data-unmark>ביטול הסימון</button>':''}<button type="button" data-x>חזרה</button></form>`)}
const KIND=['כתובת לא מדויקת','תלונת לקוח','שעות קבלה','אחר'];
function remD(id){const{s}=S(id);open(`<form id="fn" data-id="${esc(id)}"><h2>הערה לנקודה</h2><p>${esc(s.name)}</p><label>סוג<select id="n-k">${KIND.map(k=>`<option ${k===s.m?.kind?'selected':''}>${k}</option>`).join('')}</select></label><label>מה לכתוב למנהל<textarea id="n-t" rows="4">${esc(s.m?.rem)}</textarea></label><button class="go">שליחה</button><button type="button" data-x>ביטול</button></form>`)}

// ---- פעולות ----
const key=L=>({date:L.d.date,route:L.r.id});
const stay=L=>{if(D.role==='d')rid=L.d.date+L.r.id}; // נשארים על הקו שעובדים עליו
function setPlan(L,patch,extra){stay(L);Object.assign(L.r.plan,patch);push('plan',{...key(L),...patch,...(extra||{})})}
function mark(id,m){const{L}=S(id);stay(L);const r=L.r.stops.find(x=>x.id===id);r.m={...(r.m||{}),...m};if(m.st!==undefined&&m.st)cur='';push('mark',{...key(L),stop:id,...m});
  if(L.r.stops.every(x=>x.m?.st)&&L.pl.go&&!L.pl.end)setPlan(L,{end:stamp()},{end:1,at:stamp()})}
// שולח לגוגל רק סדר שעוד לא נמדד, פעם אחת לכל סדר
function measureIf(L){if(!L.missing||sending||Q.length||L.pl.go)return;const k=L.r.id+L.nodes.map(n=>n.id).join();if(tried.has(k))return;tried.add(k);setTimeout(()=>push('plan',{...key(L),measure:L.nodes.map(n=>n.id)}),0)}
let judge=null;
function reorder(id,to){const L=here(),ids=L.nodes.map(n=>n.id),i=ids.indexOf(id);if(i<0||to<0||to>=ids.length||to===i)return;const old=[...ids];ids.splice(i,1);ids.splice(to,0,id);
  if(!judge)judge={r:L.r.id,old,was:L.pl.order.length?[...L.pl.order]:[]};warn=null;setPlan(L,{order:ids},{measure:ids})}
// האזהרה מחושבת אחרי שזמני הנסיעה של הסדר החדש חזרו
function settle(){if(!judge||Q.length||sending)return;const j=judge;judge=null;const L=here();if(!L||L.r.id!==j.r)return;const by=Object.fromEntries(L.nodes.map(n=>[n.id,n])),b=schedule(j.old.filter(x=>by[x]).map(x=>by[x]),L.st,D.depot),m=[];
  if(L.pl.start&&L.sc.late>b.late){const w=Object.fromEntries(b.rows.map(r=>[r.id,r.late])),n=L.list.filter(s=>s.t.late>(w[s.id]||0)).map(s=>s.name);m.push('שים לב, השינוי עלול לחרוג מזמני האספקה של החנות: '+n.slice(0,3).join(', ')+(n.length>3?` ועוד ${n.length-3}`:''))}
  const d=L.sc.travel-b.travel;if(d>=5)m.push(`השינוי מאריך את הנסיעה בכ-${d} דקות`);if(m.length){warn={r:j.r,m,was:j.was};render()}}
function send(){const L=here();warn=null;L.r.plan.sig='local';setPlan(L,{order:L.nodes.map(n=>n.id),sent:stamp(),offer:'',ask:''},{sent:1,ask:undefined,offer:undefined});say(D.role==='m'?'הסידור נשלח למחסן.':'הסידור אושר ונשלח למחסן. הקו מחכה לך כאן ליום החלוקה.')}
document.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset,i=b.id,L=()=>here();
  if('x'in d)shut();else if(i==='mgr'){mgr=!mgr;render()}else if(i==='out'){open('<div><p>לצאת מהחשבון בטלפון הזה?</p><button class="go" id="out2">יציאה</button><button data-x>ביטול</button></div>')}else if(i==='out2'){if(Q.length)return say('יש פעולות שעוד לא נשלחו. מתחברים לרשת ומנסים שוב.');shut();logout()}
  else if(d.v){view=d.v;plan1=null;render();scrollTo(0,0)}
  else if(d.whk){wh.k=d.whk;render()}else if(d.whr){wh.rev=d.whr==='1';render()}
  else if(d.mv){const l=L();reorder(d.id,l.nodes.findIndex(n=>n.id===d.id)+ +d.mv)}
  else if(d.min){const l=L(),s=l.list.find(s=>s.id===d.id),v=Math.max(s.svc||D.svc,s.min+ +d.min);l.r.plan.svc[s.id]=v;push('plan',{...key(l),svc:{id:s.id,min:v}})}
  else if(i==='undo'){const o=warn.was;warn=null;judge=null;setPlan(L(),{order:o})}else if(i==='keep'){warn=null;render()}
  else if(i==='rec'){warn=null;setPlan(L(),{order:[]})}else if(i==='ask'){setPlan(L(),{ask:stamp()},{ask:1});say('הבקשה נשלחה למנהל. כשהקו יסודר הוא יופיע כאן לאישור.')}else if(i==='unask')setPlan(L(),{ask:''},{ask:0})
  else if(i==='reopen')setPlan(L(),{sent:''},{sent:0})
  else if(i==='offer'){const l=L();if(!l.pl.start)return say('חסרה שעת יציאה.');setPlan(l,{order:l.nodes.map(n=>n.id),offer:stamp(),ask:'',sent:''},{offer:1,ask:undefined,sent:undefined});open(`<div><p>הסידור מחכה לאישור של ${esc(l.r.driver)}.</p><a class="btn" target="_blank" rel="noopener" href="${esc(wa(l.d,lineup(l.d,l.r)))}">וואטסאפ לנהג</a><button data-x>סגירה</button></div>`)}
  else if(i==='send'){const l=L();if(!l.pl.start)return say('חסרה שעת יציאה. מקלידים אותה למעלה ואז שולחים.');const n=l.list.filter(s=>s.t.late).length;if(n)open(`<div><p>ב-${n} חנויות ההגעה המשוערת היא אחרי חלון האספקה.</p><button class="go" id="send2">לשלוח בכל זאת</button><button data-x>חזרה לסידור</button></div>`);else send()}
  else if(i==='send2'){shut();send()}
  else if(i==='go'){cur='';setPlan(L(),{go:stamp()},{go:1,at:stamp()});scrollTo(0,0)}else if(i==='ungo')setPlan(L(),{go:''},{go:false})
  else if(i==='end')setPlan(L(),{end:stamp()},{end:1,at:stamp()})
  else if(d.arr)mark(d.arr,{arr:stamp()});else if(d.done){mark(d.done,{st:'done',act:[],note:'',at:stamp()});scrollTo(0,0)}
  else if(d.part)partD(d.part);else if(d.rem)remD(d.rem);else if(d.pt){const{s}=S(d.pt);if(s.m?.st)partD(d.pt);else{cur=d.pt;render();scrollTo(0,0)}}
  else if('none'in d){mark(b.form.dataset.id,{st:'none',act:[],note:$('p-note').value.trim(),at:stamp()});shut();scrollTo(0,0)}else if('unmark'in d){mark(b.form.dataset.id,{st:'',act:[],note:'',at:''});shut()}
  else if(d.st){const x=b.parentNode.querySelector('input');x.value=Math.max(0,(+x.value||0)+ +d.st)}
  else if(d.arrange){plan1={date,id:d.arrange};warn=null;render();scrollTo(0,0)}else if(i==='back'){plan1=null;warn=null;render()}
  else if(i==='mail')act('mail',{date},'המייל נבדק.');else if(i==='up')$('file').click()
  else if(i==='add'){const x=dayOf(date);open(`<form id="fa"><h2>הזמנה נוספת</h2><p class="small dim">${esc(fmt(date))}</p><label>לקוח<input id="a-c" list="cl-all" autocomplete="off" placeholder="שם או מספר לקוח"></label><datalist id="cl-all">${D.custs.map(c=>`<option value="${esc(c.name+' · '+c.id)}">`).join('')}</datalist><label>קו<select id="a-r">${x.routes.map(r=>`<option value="${esc(r.id)}">${esc(r.name)} · ${esc(r.driver)}</option>`).join('')}</select></label><div id="a-l">${line(x)}${line(x)}</div><button type="button" id="a-m">מוצר נוסף</button><p id="a-e" class="t-bad small" role="alert"></p><button class="go">הוספה לקו</button><button type="button" data-x>ביטול</button></form>`)}
  else if(i==='a-m')$('a-l').insertAdjacentHTML('beforeend',line(dayOf(date)))
  else if(d.route){const r=dayOf(date).routes.find(r=>r.id===d.route),n=[...new Set([...D.people.filter(p=>p.role==='d').map(p=>p.he),r.driver])].filter(Boolean);open(`<form id="fr" data-id="${esc(r.id)}"><h2>קו ${esc(r.id)}</h2><label>שם הקו<input id="r-n" value="${esc(r.name)}"></label><label>נהג<select id="r-d">${n.map(x=>`<option ${x===r.driver?'selected':''}>${esc(x)}</option>`).join('')}</select></label><label>רכב<input id="r-c" value="${esc(r.car)}"></label><button class="go">שמירה</button><button type="button" data-x>ביטול</button></form>`)}
  else if(d.cust){const c=custOf(d.cust);open(`<form id="fc" data-c="${esc(c.id)}"><h2>${esc(c.name)}</h2><p class="small dim">לקוח ${esc(c.id)}${c.real?` · זמן פריקה בפועל ${c.real} דק'`:''}</p>${custF(c)}<button class="go">שמירה</button><button type="button" data-x>ביטול</button></form>`)}
  else if(d.stop){const{L,s}=S(d.stop);open(`<form id="fc" data-c="${esc(s.cust)}" data-id="${esc(s.id)}" data-r="${esc(L.r.id)}"><div class="row sp"><h2>${esc(s.name)}</h2><button type="button" data-x>סגירה</button></div><p class="small dim">לקוח ${esc(s.cust)}${s.m?.arr&&s.m?.at?` · ${esc(s.m.arr.slice(11))}–${esc(s.m.at.slice(11))}`:''}</p>${items(L.d,s)}${s.plus?`<button type="button" data-delx="${esc(s.plus.join())}">מחיקת ההזמנה הנוספת</button>`:''}<label>קו<select id="c-r">${L.d.routes.map(r=>`<option value="${esc(r.id)}" ${r.id===L.r.id?'selected':''}>${esc(r.name)} · ${esc(r.driver)}</option>`).join('')}</select></label>${custF(custOf(s.cust))}<button class="go">שמירה</button></form>`)}
  else if(d.delx){shut();act('extra',{date,del:d.delx.split(',')})}
  else if(d.copyload){const x=D.days.find(x=>x.routes.some(r=>r.id===d.copyload)&&(D.role!=='m'||x.date===date)),l=lineup(x,x.routes.find(r=>r.id===d.copyload));let a=l.list.map((s,i)=>({s,i:i+1,it:s.items.filter(y=>P(x,y[0]).k===wh.k)})).filter(y=>y.it.length);if(wh.rev)a.reverse();copy(`העמסת ${wh.k==='E'?'ביצים':'מחלבה'} · ${l.r.name} · ${l.r.driver} · ${fmt(x.date)}\n\n${a.map(y=>`${y.i}. ${y.s.name}\n${y.it.map(([c,n])=>'- '+P(x,c).n+': '+n).join('\n')}`).join('\n\n')}`,'הטבלה הועתקה.')}
  else if(i==='tsv'){const x=dayOf(date),c=v=>/^[=+@-]/.test(v)?"'"+v:String(v).replace(/[\t\n]/g,' ');copy([['תאריך','קו','נהג','מפתח לקוח','שם לקוח','קוד פריט','פריט','הוזמן','נמסר','מצב','פירוט','הערה'],...x.routes.flatMap(r=>lineup(x,r).list.flatMap(s=>{const g=got(s),a=g&&Object.fromEntries(g);return s.items.map(([k,n])=>[x.date,r.id,r.driver,s.cust,s.name,k.split('-')[0],P(x,k).n,n,a?a[k]??0:'',s.m?.st?ST[s.m.st][0]:'פתוח',s.m?.note||'',s.m?.rem||''])}))].map(r=>r.map(c).join('\t')).join('\n'),'הפירוט הועתק. אפשר להדביק באקסל.')}
  else if(i==='s-save'){const l=loc($('s-loc').value);if(!l)return say('לא זוהה מיקום. מדביקים קואורדינטות כמו 32.1730, 35.3070 או קישור מלא מהמפה.');act('set',{date,...l,svc:+$('s-svc').value||10},'ההגדרות נשמרו.')}
});
document.addEventListener('submit',async e=>{e.preventDefault();const f=e.target,id=f.dataset.id;
  if(f.id==='f-login'){const b=f.querySelector('.go');b.disabled=true;try{T=(await call('login',{m:mgr?1:0,n:$('l-n')?.value.trim(),code:$('l-c').value})).t;mem.set('t',T);document.activeElement.blur();render();refresh()}catch(x){T=null;b.disabled=false;$('l-e').textContent=x.message}}
  if(f.id==='fp'){const{s}=S(id),a=[...f.querySelectorAll('[data-c]')].map(i=>[i.dataset.c,Math.max(0,+i.value||0)]),m=Object.fromEntries(a);mark(id,{st:s.items.every(([c,n])=>m[c]===n)?'done':a.every(x=>!x[1])?'none':'part',act:a,note:$('p-note').value.trim(),at:s.m?.st?s.m.at:stamp()});shut();scrollTo(0,0)}
  if(f.id==='fn'){mark(id,{rem:$('n-t').value.trim(),kind:$('n-k').value});shut()}
  if(f.id==='fr'){const q={date,route:id,name:$('r-n').value.trim(),driver:$('r-d').value,car:$('r-c').value.trim()};shut();act('route',q)}
  if(f.id==='fc'){const t=$('c-loc').value.trim(),l=loc(t);if(t&&!l){$('c-loc').setCustomValidity('לא זוהה מיקום');$('c-loc').reportValidity();return}
    const c=custOf(f.dataset.c),q={date,cust:c.id,addr:$('c-addr').value.trim(),city:$('c-city').value.trim(),from:$('c-from').value,to:$('c-to').value,svc:$('c-svc').value,tel:$('c-tel').value.trim(),lat:l?.lat||0,lng:l?.lng||0},r=$('c-r')?.value;shut();
    if(r&&r!==f.dataset.r&&!await act('move',{date,stop:id,route:r}))return;
    if(['addr','city','from','to','tel'].some(k=>q[k]!==(c[k]||''))||+q.svc!==+(c.svc||0)||q.lat!==(c.lat||0)||q.lng!==(c.lng||0)||(q.addr&&!c.ok))act('cust',q)}
  if(f.id==='fa'){const v=$('a-c').value.trim(),c=D.custs.find(c=>v===c.name+' · '+c.id||v===c.id||v===c.name),m={};f.querySelectorAll('.ln').forEach(l=>{const p=l.querySelector('[data-pc]').value,n=+l.querySelector('[data-pq]').value;if(p&&n>0)m[p]=(m[p]||0)+n});
    if(!c)return $('a-e').textContent='בוחרים לקוח מהרשימה הקבועה';if(!Object.keys(m).length)return $('a-e').textContent='מוסיפים לפחות מוצר אחד עם כמות';const r=$('a-r').value;shut();
    if(await act('extra',{date,id:'x'+Date.now().toString(36),cust:c.id,route:r,items:Object.entries(m)})){const x=dayOf(date),L=lineup(x,x.routes.find(y=>y.id===r));open(`<div><p>ההזמנה של ${esc(c.name)} נוספה לקו ${esc(L.r.name)}.${L.state==='chg'?' הנהג כבר שלח סידור, ולכן צריך להודיע לו.':''}</p><a class="btn" target="_blank" rel="noopener" href="${esc(wa(x,L))}">וואטסאפ לנהג</a><button data-x>סגירה</button></div>`)}}
});
document.addEventListener('input',e=>{const t=e.target;if(t.id==='q'){find=t.value.trim();$('cl').innerHTML=custL()}if(t.id==='c-loc')t.setCustomValidity('');if(t.id==='a-c'){const c=D.custs.find(c=>t.value===c.name+' · '+c.id),r=c&&dayOf(date).routes.find(r=>r.stops.some(s=>s.cust===c.id));if(r)$('a-r').value=r.id}});
document.addEventListener('change',e=>{const t=e.target;
  if(t.id==='day'){date=t.value;plan1=null;t.blur();act('data',{date})}
  if(t.id==='pickr'){rid=t.value;cur='';warn=null;t.blur();render()}
  if(t.dataset.pos){const v=+t.value-1;t.blur();reorder(t.dataset.pos,v)}
  if(t.dataset.ready){const d=D.days.find(d=>d.routes.some(r=>r.id===t.dataset.ready)&&(D.role!=='m'||d.date===date)),r=d.routes.find(r=>r.id===t.dataset.ready),k=t.dataset.k;r.plan.ready=(r.plan.ready||[]).filter(x=>x!==k);if(t.checked)r.plan.ready.push(k);push('ready',{date:d.date,route:r.id,k,on:t.checked?1:0})}
  if(t.id==='file'&&t.files[0]){const R=new FileReader();R.onload=()=>act('file',{b:R.result.split(',')[1]},'הקובץ נטען.');R.readAsDataURL(t.files[0]);t.value=''}});
// השעה נשמרת כשיוצאים מהשדה, כדי לא לשמור שעה חלקית
document.addEventListener('focusout',e=>{if(e.target.id==='start'&&e.target.value){const L=here(),v=e.target.value;if(L&&v!==L.pl.start)setTimeout(()=>setPlan(L,{start:v}),0)}});
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
if(D?.role==='m'&&D.days[0])date=D.days[0].date;render();if(T)refresh();
}
