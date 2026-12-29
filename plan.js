// חישוב זמני קו והמלצת סדר. זמני נסיעה מגוגל כשיש, אחרת הערכה לפי מרחק. בלי פקקים.
let LEGS={},REAL=true,END=null; // END: הבית, כשהקו מסתיים בו
const pkey=p=>p[0].toFixed(5)+','+p[1].toFixed(5);
const CITY={'איתמר':[32.173,35.307],'רחובות':[31.894,34.812],'נס ציונה':[31.93,34.80],'ראשון לציון':[31.973,34.79],'כפר הנגיד':[31.888,34.755],'יבנה':[31.878,34.739],'גדרה':[31.813,34.779],'אשדוד':[31.804,34.655],'אשקלון':[31.669,34.574],'קרית גת':[31.61,34.765],'כרמי גת':[31.63,34.775],'קסטינה':[31.735,34.755],'שדרות':[31.525,34.597],'נתיבות':[31.42,34.59],'באר שבע':[31.252,34.791],'אופקים':[31.314,34.62],'דימונה':[31.07,35.033],'ערד':[31.256,35.213],'אילת':[29.558,34.948],'תל אביב':[32.075,34.782],'תל-אביב':[32.075,34.782],'ת"א':[32.075,34.782],'רמת גן':[32.07,34.823],'גבעתיים':[32.072,34.811],'בני ברק':[32.084,34.835],'חולון':[32.016,34.78],'בת ים':[32.02,34.75],'אור יהודה':[32.03,34.855],'רמת השרון':[32.146,34.84],'הרצליה':[32.165,34.844],'פתח תקווה':[32.088,34.887],'פתח תקוה':[32.088,34.887],'ראש העין':[32.096,34.957],'הוד השרון':[32.15,34.888],'כפר סבא':[32.175,34.907],'רעננה':[32.184,34.871],'נתניה':[32.321,34.853],'חדרה':[32.434,34.919],'פרדס חנה':[32.473,34.97],'כרכור':[32.47,34.98],'זכרון יעקב':[32.571,34.952],'בנימינה':[32.52,34.945],'חיפה':[32.794,34.99],'כורדני':[32.835,35.09],'קרית אתא':[32.81,35.11],'קרית ביאליק':[32.83,35.085],'קרית מוצקין':[32.837,35.077],'נשר':[32.77,35.04],'טירת כרמל':[32.76,34.97],'עכו':[32.927,35.083],'נהריה':[33.006,35.098],'מעלות':[33.017,35.27],'כפר ורדים':[32.995,35.27],'כרמיאל':[32.914,35.296],'טבעון':[32.717,35.127],'אלונים':[32.722,35.147],'רמת ישי':[32.704,35.17],'יוקנעם':[32.659,35.11],'יקנעם':[32.659,35.11],'עפולה':[32.607,35.289],'נצרת':[32.70,35.30],'נוף הגליל':[32.71,35.325],'מגדל העמק':[32.678,35.24],'כפר תבור':[32.687,35.42],'טבריה':[32.792,35.531],'בית שאן':[32.497,35.497],'צפת':[32.965,35.496],'ראש פינה':[32.969,35.543],'קצרין':[32.992,35.69],'קרית שמונה':[33.207,35.571],'ירושלים':[31.778,35.21],'מבשרת':[31.80,35.15],'בית שמש':[31.747,34.988],'ביתר':[31.697,35.116],'אפרת':[31.654,35.153],'כפר עציון':[31.649,35.117],'גבעת זאב':[31.86,35.17],'מעלה אדומים':[31.777,35.30],'מודיעין':[31.899,35.007],'שוהם':[31.998,34.947],'לוד':[31.951,34.888],'רמלה':[31.929,34.866],'טלז סטון':[31.803,35.10],'קרית יערים':[31.803,35.10],'אריאל':[32.104,35.171],'קדומים':[32.213,35.16],'קרני שומרון':[32.172,35.095],'אלקנה':[32.11,35.034]};
const KEYS=Object.keys(CITY).sort((a,b)=>b.length-a.length);
// העיר שמופיעה ראשונה בטקסט, כדי ש"אשקלון שדרות ירושלים" לא ייחשב ירושלים
const inText=t=>{t=' '+String(t||'').replace(/קריית/g,'קרית').replace(/[(),.–]/g,' ').replace(/\s+/g,' ')+' ';let b=null;for(const k of KEYS){const m=new RegExp('(^|[\\s-])ב?'+k+'(?=[\\s-]|$)'+(k==='שדרות'?'(?! [א-ת])':'')).exec(t);if(m&&(!b||m.index<b.i))b={i:m.index,k}}return b?CITY[b.k]:null};
// q: exact = נקודה מדויקת, city = מרכז העיר, null = לא ידוע
function locate(s,routeName){
  if(s.lat&&s.lng)return{p:[+s.lat,+s.lng],q:'exact'};
  const p=inText(s.city)||inText(s.addr)||inText(s.name)||inText(routeName);
  return p?{p:[p[0],p[1],'city'],q:'city'}:{p:null,q:null};
}
const km=(a,b)=>{const r=Math.PI/180,x=(b[1]-a[1])*r*Math.cos((a[0]+b[0])/2*r),y=(b[0]-a[0])*r;return Math.hypot(x,y)*6371*1.3};
function leg(a,b){
  if(!a||!b)return 12;                       // מיקום לא ידוע
  const g=REAL&&!a[2]&&!b[2]&&LEGS[pkey(a)+'>'+pkey(b)];if(g)return g;
  const d=km(a,b);if(d<.05)return a[2]||b[2]?8:2;         // אותה עיר, בלי כתובת מדויקת
  return Math.round(3+(d<5?d/22:d<20?5/22+(d-5)/45:5/22+15/45+(d-20)/75)*60);
}
const toMin=t=>{const m=/^(\d{1,2}):(\d{2})/.exec(t||'');return m?+m[1]*60+ +m[2]:null};
const toHM=m=>String(Math.floor(m/60)%24).padStart(2,0)+':'+String(m%60).padStart(2,0);
// list: [{id,p,from,to,svc}] לפי סדר
function schedule(list,start,depot){
  let t=start,at=depot||null,travel=0,late=0,wait=0;const rows=[];
  list.forEach((s,i)=>{const l=i||depot?leg(at,s.p):0;t+=l;travel+=l;const w=s.from!=null&&t<s.from?s.from-t:0;t+=w;wait+=w;
    const over=s.to!=null&&t>s.to?t-s.to:0;late+=over;rows.push({id:s.id,leg:l,arr:t,wait:w,late:over});t+=s.svc;if(s.p)at=s.p});
  const last=t,back=END&&at?leg(at,END):0;return{rows,travel:travel+back,late,wait,last,end:last+back};
}
const cost=(l,s,d)=>{const r=schedule(l,s,d);return r.travel+r.late*20+r.wait*.3};
function improve(l,s,d){
  let best=cost(l,s,d),go=true,n=l.length;
  for(let k=0;go&&k<60;k++){go=false;
    for(let len=1;len<4;len++)for(let i=0;i+len<=n;i++)for(let j=0;j<=n-len;j++){if(i===j)continue;const c=[...l],b=c.splice(i,len);c.splice(j,0,...b);const v=cost(c,s,d);if(v<best-.5){best=v;l=c;go=true}}
    for(let i=0;i<n-1;i++)for(let j=i+1;j<n;j++){const c=[...l.slice(0,i),...l.slice(i,j+1).reverse(),...l.slice(j+1)],v=cost(c,s,d);if(v<best-.5){best=v;l=c;go=true}}}
  return{l,best};
}
function suggest(list,start,depot){
  REAL=false;try{return suggest0(list,start,depot)}finally{REAL=true}
}
function suggest0(list,start,depot){
  const nn=[],left=[...list];let at=depot||left[0]?.p;
  while(left.length){let b=0;left.forEach((x,i)=>{if(leg(at,x.p)<leg(at,left[b].p))b=i});const x=left.splice(b,1)[0];nn.push(x);if(x.p)at=x.p}
  const a=improve(list,start,depot),b=improve(nn,start,depot);return(b.best<a.best-.5?b:a).l;
}
function insertBest(list,s,start,depot){let b=null,v=1/0;for(let i=0;i<=list.length;i++){const c=[...list.slice(0,i),s,...list.slice(i)],x=cost(c,start,depot);if(x<v-.01){v=x;b=c}}return b}
if(typeof module!=='undefined')module.exports={locate,schedule,suggest,insertBest,toMin,toHM,leg,CITY};
