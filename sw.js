// שומר את דפי האפליקציה בטלפון כדי שתיפתח גם בלי קליטה. הנתונים מגיעים מהגיליון.
// תמיד בודק מול האתר אם יש גרסה חדשה, כדי שעיצוב וקוד לא יתערבבו בין גרסאות.
const V='kav-5',F=['./','app.js?v=5','plan.js?v=5','manifest.json','icon-192.png'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('kav-')&&x!==V).map(x=>caches.delete(x)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
e.respondWith(fetch(e.request.url,{cache:'no-cache',credentials:'same-origin'}).then(n=>{if(n.ok){const k=n.clone();caches.open(V).then(c=>c.put(e.request,k))}return n}).catch(()=>caches.match(e.request).then(r=>r||caches.match(e.request,{ignoreSearch:true})).then(r=>r||caches.match('./'))))});
