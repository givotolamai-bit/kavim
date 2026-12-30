// קווי חלוקה – שרת. קודי הכניסה לא נשמרים כאן ולא בגיליון: נשמרת רק טביעת אצבע שלהם (hash).
var SHEET = '1FPF3KMCL9KRhwcs1N1Q-v1tGpMWmxlnAuQgH9G5YWEk', BOOK = null;
var TZ = 'Asia/Jerusalem', OUT = 'צריך להיכנס מחדש.';
var CODE = 'קוד מנהל', CODE_CELL = 'B3', STATUS_CELL = 'B4', NAME_CELL = 'B5', PEOPLE = 'עובדים';
var APP = 'https://givotolamai-bit.github.io/kavim/', SENDER = 'givotolam@outlook.co.il';

function doGet() {
  return HtmlService.createHtmlOutput('<p dir="rtl" style="font:20px sans-serif;text-align:center;margin-top:40px"><a target="_top" href="' + APP + '">לאפליקציית קווי החלוקה</a></p>')
    .setTitle('קווי חלוקה').addMetaTag('viewport', 'width=device-width,initial-scale=1');
}
function doPost(e) {
  var out;
  try {
    var r = JSON.parse(e.postData.contents), q = r.q || {};
    var F = {data: apiData, plan: apiPlan, mark: apiMark, ready: apiReady, extra: apiExtra, order: apiOrder, move: apiMove, route: apiRoute, cust: apiCust, set: apiSet, file: apiFile, mail: apiMail, map: apiMap, home: apiHome};
    if (r.f === 'login') out = {ok: apiLogin(q)};
    else if (F.hasOwnProperty(r.f)) out = {ok: F[r.f](who(r.t), q)};
    else throw new Error('בקשה לא מוכרת.');
  } catch (x) { out = {err: x.message, out: x.message === OUT}; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- גיליון
function tab(n) { BOOK = BOOK || SpreadsheetApp.openById(SHEET); return BOOK.getSheetByName(n); }
function rows(n) {
  var v = tab(n).getDataRange().getValues(), h = v.shift();
  return v.map(function (r, i) { var o = {row: i + 2}; h.forEach(function (k, j) { if (k) o[k] = r[j]; }); return o; });
}
function str(v) { return v instanceof Date ? Utilities.formatDate(v, TZ, v.getFullYear() < 1950 ? 'HH:mm' : 'yyyy-MM-dd') : String(v === null || v === undefined ? '' : v).trim(); }
function safe(v) { v = String(v === null || v === undefined ? '' : v); return v ? "'" + v : ''; } // תמיד טקסט: אף פעם לא נוסחה או תאריך
function now() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'); }
function today() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function heads(s) { return s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0]; }
function put(name, rec) { var s = tab(name), h = heads(s); s.getRange(s.getLastRow() + 1, 1, 1, h.length).setValues([h.map(function (k) { return k in rec ? safe(rec[k]) : ''; })]); }
function fill(name, row, rec) { var s = tab(name), h = heads(s), g = s.getRange(row, 1, 1, h.length), v = g.getValues()[0]; g.setValues([h.map(function (k, i) { return k in rec ? safe(rec[k]) : v[i] instanceof Date || typeof v[i] === 'number' ? v[i] : safe(v[i]); })]); }
function upsert(name, key, id, rec) { var r = rows(name).filter(function (x) { return str(x[key]) === id; })[0]; rec[key] = id; if (r) fill(name, r.row, rec); else put(name, rec); }
function locked(f) { var L = LockService.getScriptLock(); L.waitLock(25000); try { return f(); } finally { SpreadsheetApp.flush(); L.releaseLock(); } }
function parse(s, d) { try { return JSON.parse(s) || d; } catch (e) { return d; } }
function txt(v, n) { return String(v === null || v === undefined ? '' : v).trim().slice(0, n || 200); }
function hhmm(v) { v = txt(v, 5); if (v && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw new Error('שעה לא תקינה.'); return v; }
function isDate(d) { if (!/^\d{4}-\d\d-\d\d$/.test(String(d))) throw new Error('תאריך לא תקין.'); return String(d); }

// ---------- קודי כניסה
function props() { return PropertiesService.getScriptProperties(); }
function secret() {
  var p = props(), s = p.getProperty('secret');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); p.setProperty('secret', s); }
  return s;
}
function sign(x) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(x, secret(), Utilities.Charset.UTF_8)).slice(0, 32); }
function setup() { // מריצים פעם אחת מהעורך: מאשר גישה ומפעיל את הקליטה האוטומטית
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('codeTyped').forSpreadsheet(SHEET).onEdit().create();
  ScriptApp.newTrigger('auto').timeBased().everyMinutes(15).create();
  secret(); locked(absorb);
  if (!props().getProperty('code')) tab(CODE).getRange(STATUS_CELL).setValue('מוכן. אפשר לכתוב קוד במשבצת הצהובה');
  auto(true);
}
function codeTyped(e) { var n = e && e.range && e.range.getSheet().getName(); if (n === CODE || n === PEOPLE) locked(absorb); }
function absorb() { // מוציא את הקודים מהגיליון ושומר רק את טביעת האצבע
  var s = tab(CODE), c = s.getRange(CODE_CELL), k = String(c.getValue()).trim();
  if (k) {
    c.setNumberFormat('@').clearContent();
    if (k.length < 4) s.getRange(STATUS_CELL).setValue('✗ הקוד קצר מדי. צריך לפחות 4 תווים');
    else { props().setProperty('code', sign('code|' + k)); CacheService.getScriptCache().remove('bad|m'); s.getRange(STATUS_CELL).setValue('✓ הקוד נשמר ונמחק מהגיליון, ' + now()); }
  }
  var p = tab(PEOPLE), h = heads(p), ci = h.indexOf('קוד חדש') + 1, si = h.indexOf('מצב הקוד') + 1;
  rows(PEOPLE).forEach(function (r) {
    var x = String(r['קוד חדש']).trim(), n = +r['מספר']; if (!x || !n) return;
    p.getRange(r.row, ci).setNumberFormat('@').clearContent();
    if (x.length < 4) { p.getRange(r.row, si).setValue('✗ קצר מדי, לפחות 4 תווים'); return; }
    props().setProperty('w|' + n, sign('w|' + n + '|' + x)); CacheService.getScriptCache().remove('bad|' + n);
    p.getRange(r.row, si).setValue('✓ נשמר ' + now());
  });
  SpreadsheetApp.flush();
}
function guess(id, ok) { // עד 8 ניסיונות ב-10 דקות
  var c = CacheService.getScriptCache(), k = 'bad|' + id, n = +c.get(k) || 0;
  if (n >= 8) throw new Error('יותר מדי ניסיונות. נסו שוב בעוד 10 דקות.');
  if (!ok) { c.put(k, String(n + 1), 600); throw new Error('המספר או הקוד לא נכונים.'); }
}
function people() {
  return rows(PEOPLE).filter(function (r) { return +r['מספר'] && str(r['פעיל']) !== 'לא'; })
    .map(function (r) { return {n: +r['מספר'], he: str(r['שם']), role: str(r['תפקיד']) === 'מחסן' ? 'w' : 'd', tel: str(r['טלפון']), row: r.row, home: +r['בית קו רוחב'] ? {addr: str(r['כתובת בית']), lat: +r['בית קו רוחב'], lng: +r['בית קו אורך'], back: str(r['חזרה הביתה']) === 'כן'} : null}; });
}
function token(id) { var k = props().getProperty(id === 'm' ? 'code' : 'w|' + id); return k ? id + '.' + sign('t|' + id + '|' + k) : null; }
function apiLogin(q) {
  locked(absorb);
  var code = String(q.code || '').trim();
  if (q.m) {
    var k = props().getProperty('code'); if (!k) throw new Error('עוד לא הוגדר קוד מנהל בגיליון.');
    guess('m', sign('code|' + code) === k); return {t: token('m')};
  }
  var n = +q.n, p = people().filter(function (x) { return x.n === n; })[0], w = props().getProperty('w|' + n);
  guess(String(n || 0), p && w && sign('w|' + n + '|' + code) === w);
  return {t: token(String(n))};
}
function who(t) {
  t = String(t || ''); var id = t.split('.')[0], want = /^(m|\d{1,9})$/.test(id) && token(id);
  if (!want || want !== t) throw new Error(OUT);
  if (id === 'm') return {m: true, role: 'm', n: 0, he: str(tab(CODE).getRange(NAME_CELL).getValue()) || 'מנהל'};
  var p = people().filter(function (x) { return x.n === +id; })[0];
  if (!p) throw new Error(OUT);
  return p;
}
function need(u, roles) { if (roles.indexOf(u.role) < 0) throw new Error('אין הרשאה לפעולה הזאת.'); }

// ---------- ימים: הקובץ היומי + שינויי המנהל
var CUT = 45000;
function days() { return rows('ימים').filter(function (r) { return r['תאריך']; }).map(function (r) { return {row: r.row, d: str(r['תאריך']), no: str(r['מספר קובץ']), at: str(r['עודכן']), js: str(r['נתונים 1']) + str(r['נתונים 2']) + str(r['נתונים 3']), ed: str(r['שינויים'])}; }); }
function day(date, all) { var r = (all || days()).filter(function (x) { return x.d === date; })[0]; if (!r) return null; var d = parse(r.js, null); if (!d) return null; d.edits = parse(r.ed, {}); d.at = r.at; return d; }
function saveDay(d) {
  var j = JSON.stringify(d); if (j.length > CUT * 3) throw new Error('הקובץ גדול מדי.');
  upsert('ימים', 'תאריך', d.date, {'מספר קובץ': d.no, 'עודכן': now(), 'נתונים 1': j.slice(0, CUT), 'נתונים 2': j.slice(CUT, CUT * 2), 'נתונים 3': j.slice(CUT * 2)});
}
function editDay(date, f) { locked(function () { var r = days().filter(function (x) { return x.d === date; })[0]; if (!r) throw new Error('היום לא נמצא.'); var e = parse(r.ed, {}); f(e, parse(r.js, {})); fill('ימים', r.row, {'שינויים': JSON.stringify(e)}); }); }
function routesOf(d) { var o = d.edits.route || {}; return d.routes.map(function (r) { var x = o[r.id] || {}; return {id: r.id, name: x.name || r.name || 'קו ' + r.id, driver: x.driver || r.driver, car: x.car === undefined ? r.car : x.car}; }); }
function stopsOf(d, all) { // הקובץ, מעליו שינויי המנהל, ומעליהם ההזמנות הנוספות. הזמנה שבוטלה לא מוצגת
  var mv = d.edits.move || {}, fx = d.edits.fix || {}, out = d.stops.map(function (s) {
    var o = {id: s.id, route: mv[s.id] || s.route, seq: s.seq, cust: s.cust, name: s.name, items: s.items.map(function (i) { return i.slice(); })}, f = fx[s.id] || {};
    Object.keys(f).forEach(function (c) { // שינוי תקף כל עוד הכמות בקובץ לא השתנתה מאז
      var h = o.items.filter(function (i) { return i[0] === c; })[0], q = h ? h[1] : 0; if (q !== f[c][0] || q === f[c][1]) return;
      if (h) h[1] = f[c][1]; else o.items.push([c, f[c][1]]); (o.was = o.was || {})[c] = q;
    });
    o.items = o.items.filter(function (i) { return i[1]; }); return o;
  });
  (d.edits.extra || []).forEach(function (x) {
    var o = out.filter(function (s) { return s.cust === x.cust && s.route === x.route; })[0];
    if (o) { x.items.forEach(function (i) { var h = o.items.filter(function (y) { return y[0] === i[0]; })[0]; if (h) h[1] += i[1]; else o.items.push(i.slice()); if (o.was && o.was[i[0]] !== undefined) o.was[i[0]] += i[1]; }); o.plus = (o.plus || []).concat(x.id); }
    else out.push({id: x.id, route: x.route, seq: 900, cust: x.cust, name: x.name, items: x.items.map(function (i) { return i.slice(); }), plus: [x.id], own: 1});
  });
  return all ? out : out.filter(function (s) { return s.items.length; });
}
function sig(ss) { var h = 7, t = ss.map(function (s) { return s.id + ':' + s.items.map(function (i) { return i.join('x'); }).join(); }).sort().join('|'); for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return String(h); }

// ---------- לקוחות
function custs() {
  var o = {};
  rows('לקוחות').forEach(function (r) {
    var c = str(r['מספר לקוח']); if (!c) return;
    o[c] = {row: r.row, name: str(r['שם']), addr: str(r['כתובת']), city: str(r['עיר']), ok: str(r['כתובת מאומתת']) === 'כן', from: str(r['אספקה משעה']), to: str(r['אספקה עד שעה']), svc: +r['דקות פריקה'] || 0, lat: +r['קו רוחב'] || 0, lng: +r['קו אורך'] || 0, src: str(r['מקור המיקום']), tel: str(r['טלפון'])};
  });
  return o;
}
function newCusts(d) { // לקוח שמופיע בקובץ ועוד לא ברשימה נוסף אליה
  var have = custs(), add = Object.keys(d.cards || {}).filter(function (c) { return !have[c]; }); if (!add.length) return;
  var s = tab('לקוחות'), h = heads(s), nm = {}; d.stops.forEach(function (x) { nm[x.cust] = x.name; });
  s.getRange(s.getLastRow() + 1, 1, add.length, h.length).setValues(add.map(function (c) {
    var k = d.cards[c], r = {'מספר לקוח': c, 'שם': nm[c], 'כתובת': k.addr, 'עיר': k.city, 'כתובת מאומתת': k.ok ? 'כן' : 'לא'};
    return h.map(function (x) { return safe(r[x]); });
  }));
}
function locateAll(until) { // ממיר כתובות מאומתות למיקום על המפה, פעם אחת לכל כתובת
  var g = null, C = custs();
  Object.keys(C).forEach(function (c) {
    var x = C[c], a = [x.addr, x.city].filter(String).join(', ');
    if (!x.ok || !x.addr || Date.now() > until || (x.lat && (x.src === 'ידני' || x.src === a)) || x.src === 'לא נמצא: ' + a) return;
    var p = null;
    try {
      g = g || Maps.newGeocoder().setRegion('il').setLanguage('iw');
      var street = /^[^\d,]+\d+/.exec(x.addr), short = street ? street[0] + ', ' + x.city.replace(/^ביג\s+/, '') : a; // בלי "מתחם", "מרכז מסחרי" וכדומה
      var ask = short === a ? [a] : [a, short];
      for (var i = 0; i < ask.length && !p; i++) {
        var r = g.geocode(ask[i] + ', ישראל'), z = r.status === 'OK' && r.results[0];
        if (z && /ROOFTOP|RANGE|GEOMETRIC/.test(z.geometry.location_type) && !z.partial_match) p = z.geometry.location;
        if (r.status !== 'OK' && r.status !== 'ZERO_RESULTS') return;
      }
    } catch (e) { return; }
    if (p && (p.lat < 29.3 || p.lat > 33.5 || p.lng < 34 || p.lng > 35.95)) p = null;
    fill('לקוחות', x.row, p ? {'קו רוחב': p.lat.toFixed(6), 'קו אורך': p.lng.toFixed(6), 'מקור המיקום': a} : {'קו רוחב': '', 'קו אורך': '', 'מקור המיקום': 'לא נמצא: ' + a});
  });
}

// ---------- זמני נסיעה (גוגל מפות, נשמרים 30 יום)
function legKey(a, b) { return a + '>' + b; }
function legs() {
  var o = {}, old = Date.now() - 30 * 864e5;
  rows('זמני נסיעה').forEach(function (r) { var k = str(r['מקטע']), t = Date.parse(str(r['עודכן'])); if (k && t > old) o[k] = +r['דקות']; });
  return o;
}
function pt(p) { return (+p[0]).toFixed(5) + ',' + (+p[1]).toFixed(5); }
function measure(points) { // points: [[lat,lng],...] לפי סדר הנסיעה. שאילתה אחת לכל 20 מקטעים חסרים ברצף
  var have = legs(), P = points.map(pt), add = {}, i = 0;
  while (i < P.length - 1) {
    if (P[i] === P[i + 1] || have[legKey(P[i], P[i + 1])] !== undefined) { i++; continue; }
    var j = i + 1; while (j < P.length - 1 && j - i < 20 && P[j] !== P[j + 1]) j++;
    try {
      var f = Maps.newDirectionFinder().setOrigin(P[i]).setDestination(P[j]).setMode(Maps.DirectionFinder.Mode.DRIVING);
      for (var k = i + 1; k < j; k++) f.addWaypoint(P[k]);
      var r = f.getDirections(), L = r.routes && r.routes[0] && r.routes[0].legs;
      if (L && L.length === j - i) L.forEach(function (l, n) { add[legKey(P[i + n], P[i + n + 1])] = Math.max(1, Math.round(l.duration.value / 60)); });
    } catch (e) { console.warn('directions ' + e.message); }
    i = j;
  }
  var ks = Object.keys(add); if (!ks.length) return;
  locked(function () {
    var s = tab('זמני נסיעה'), at = today(), idx = {}; rows('זמני נסיעה').forEach(function (r) { idx[str(r['מקטע'])] = r.row; });
    var fresh = ks.filter(function (k) { if (idx[k]) s.getRange(idx[k], 1, 1, 3).setValues([[k, add[k], "'" + at]]); return !idx[k]; });
    if (fresh.length) s.getRange(s.getLastRow() + 1, 1, fresh.length, 3).setValues(fresh.map(function (k) { return [k, add[k], "'" + at]; }));
  });
}

// ---------- מפה: תמונת גוגל עם קו המסלול. את הסימונים הממוספרים האפליקציה מציירת מעליה
function decode(e) { var o = [], i = 0, a = 0, b = 0; while (i < e.length) { for (var k = 0; k < 2; k++) { var r = 0, h = 0, c; do { c = e.charCodeAt(i++) - 63; r |= (c & 31) << h; h += 5; } while (c >= 32); var d = r & 1 ? ~(r >> 1) : r >> 1; if (k) b += d; else a += d; } o.push([a / 1e5, b / 1e5]); } return o; }
function encode(P) { var o = '', a = 0, b = 0, f = function (v) { v = v < 0 ? ~(v << 1) : v << 1; while (v >= 32) { o += String.fromCharCode((32 | v & 31) + 63); v >>= 5; } o += String.fromCharCode(v + 63); }; P.forEach(function (p) { var x = Math.round(p[0] * 1e5), y = Math.round(p[1] * 1e5); f(x - a); f(y - b); a = x; b = y; }); return o; }
function roads(P) { // הכבישים המדויקים של כל מקטע, נשמרים 6 שעות
  var c = CacheService.getScriptCache(), K = P.slice(1).map(function (p, i) { return 'seg|' + P[i] + '>' + p; }), have = c.getAll(K), i = 0;
  while (i < K.length) {
    if (have[K[i]]) { i++; continue; }
    var j = i; while (j < K.length && j - i < 20 && !have[K[j]]) j++;
    var f = Maps.newDirectionFinder().setOrigin(P[i]).setDestination(P[j]).setMode(Maps.DirectionFinder.Mode.DRIVING); for (var n = i + 1; n < j; n++) f.addWaypoint(P[n]);
    var r = f.getDirections().routes, L = r && r[0] && r[0].legs; if (!L || L.length !== j - i) break;
    var add = {}; L.forEach(function (l, n) { var e = encode([].concat.apply([], (l.steps || []).map(function (x) { return decode(x.polyline.points); }))); have[K[i + n]] = e; if (e.length < 90000) add[K[i + n]] = e; });
    c.putAll(add, 21600); i = j;
  }
  return K.map(function (k) { return have[k] ? decode(have[k]) : []; });
}
function clip(R, lat, lng, z, w, h) { // רק מה שנראה במסך, בדיוק שמתאים להגדלה
  var W = 256 * Math.pow(2, z), X = function (p) { return (p[1] + 180) / 360 * W; }, Y = function (p) { var s = Math.sin(p[0] * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * W; };
  var cx = X([lat, lng]), cy = Y([lat, lng]), out;
  for (var tol = 1.5; tol < 60; tol *= 1.7) {
    out = []; R.forEach(function (P) {
      var run = [], lx, ly, prev = null, flush = function () { if (run.length > 1) out.push(encode(run)); run = []; };
      P.forEach(function (p, i) {
        var x = X(p), y = Y(p), inside = Math.abs(x - cx) < w * 0.75 && Math.abs(y - cy) < h * 0.75;
        if (!inside) { if (run.length) { run.push(p); flush(); } prev = p; return; }
        if (!run.length && prev) { run.push(prev); lx = X(prev); ly = Y(prev); }
        if (!run.length || Math.abs(x - lx) + Math.abs(y - ly) >= tol || i === P.length - 1) { run.push(p); lx = x; ly = y; }
        prev = p;
      }); flush();
    });
    if (out.join('').length + out.length * 12 < 6500) return out;
  }
  return out.slice(0, 40);
}
function apiMap(u, q) {
  need(u, 'md'); var f = find(u, q), lat = +q.lat, lng = +q.lng, z = Math.round(+q.z), S = settings(), C = custs(), by = {}, w = Math.min(640, Math.max(200, Math.round(+q.w) || 640)), h = Math.min(640, Math.max(200, Math.round(+q.h) || 640));
  if (!(lat > 29 && lat < 34 && lng > 33.5 && lng < 36.5 && z >= 6 && z <= 19)) throw new Error('המפה מחוץ לתחום.');
  f.ss.forEach(function (s) { var c = C[s.cust]; if (c && c.lat && (c.ok || c.src === 'ידני')) by[s.id] = pt([c.lat, c.lng]); });
  var o = homeOf(f.r.driver), H = o ? [pt([o.lat, o.lng])] : [];
  var P = H.concat([pt([S.lat, S.lng])], (Array.isArray(q.order) ? q.order : []).map(String).map(function (i) { return by[i]; }).filter(Boolean), o && o.back ? H : []).filter(function (x, i, a) { return x !== a[i - 1]; });
  var m = Maps.newStaticMap().setSize(w, h).setCenter(lat, lng).setZoom(z).setLanguage('iw').setFormat(Maps.StaticMap.Format.JPG), line = [];
  try { line = P.length > 1 ? clip(roads(P), lat, lng, z, w, h) : []; } catch (e) { console.warn('roads ' + e.message); }
  if (line.length) { m.setPathStyle(z > 14 ? 7 : 5, '0x1746d1b0', null); line.forEach(function (l) { m.addPath(l); }); }
  return {b: Utilities.base64Encode(m.getBlob().getBytes()), road: line.length};
}

// ---------- סידורים ומסירות
function plans() { var o = {}; rows('סידורים').forEach(function (r) { var k = str(r['מפתח']); if (k) { o[k] = parse(str(r['נתונים']), {}); o[k].row = r.row; } }); return o; }
function savePlan(key, date, r, p) {
  upsert('סידורים', 'מפתח', key, {'תאריך': date, 'קו': r.id, 'שם הקו': r.name, 'נהג': r.driver, 'שעת יציאה': p.start || '', 'נשלח למחסן': p.sent || '', 'סידר': p.by || '', 'יצא לדרך': p.go || '', 'סיים': p.end || '', 'נתונים': JSON.stringify(p)});
}
function marks(date) {
  var o = {};
  rows('מסירות').forEach(function (r) { if (str(r['תאריך']) === date) o[str(r['עצירה'])] = {row: r.row, st: {'נמסר': 'done', 'חלקי': 'part', 'לא נמסר': 'none'}[str(r['מצב'])] || '', arr: str(r['הגעה']), at: str(r['סיום']), act: parse(str(r['נמסר בפועל']), []), note: str(r['חוסר או החזרה']), rem: str(r['הערה לנקודה']), kind: str(r['סוג ההערה'])}; });
  return o;
}
function unload() { // חציון זמן הפריקה בפועל לכל לקוח, מ-5 מדידות ומעלה
  var m = {}, o = {};
  rows('מסירות').forEach(function (r) { var n = +r['דקות פריקה'], c = str(r['מספר לקוח']); if (n >= 1 && n <= 180) (m[c] = m[c] || []).push(n); });
  Object.keys(m).forEach(function (c) { var a = m[c].slice(-20).sort(function (x, y) { return x - y; }); if (a.length >= 5) o[c] = a[Math.floor(a.length / 2)]; });
  return o;
}
function settings() { var o = {}; rows('הגדרות').forEach(function (r) { o[str(r['הגדרה'])] = str(r['ערך']); }); return {lat: +o['מחסן קו רוחב'] || 32.173, lng: +o['מחסן קו אורך'] || 35.307, svc: +o['דקות פריקה'] || 10, load: +o['דקות העמסה'] || 30}; }
function homeOf(name, all) { var p = (all || people()).filter(function (x) { return x.role === 'd' && x.he === name; })[0]; return p ? p.home : null; }
function mine(u, r) { return u.m || u.role === 'd' && r.driver === u.he; }

function pack(u, d, X) { // מה שהמשתמש הזה רשאי לראות מהיום הזה
  var ss = stopsOf(d), M = marks(d.date), used = {}, S = X.S;
  var R = routesOf(d).filter(function (r) { return u.role === 'w' || mine(u, r); }).map(function (r) {
    var l = ss.filter(function (s) { return s.route === r.id; }).sort(function (a, b) { return a.seq - b.seq; }), p = X.P[d.date + '_' + r.id] || {}, g = sig(l);
    var o = {id: r.id, name: r.name, driver: r.driver, car: r.car, sig: g, plan: {start: p.start || '', order: p.order || [], svc: p.svc || {}, sent: p.sent || '', sig: p.sig || '', by: p.by || '', ask: p.ask || '', offer: p.offer || '', go: p.go || '', dep: p.dep || '', load: p.load || 0, end: p.end || '', ready: p.ready || []}};
    if (u.role === 'w' && p.sent && p.sig !== g) o.changed = true;
    o.stops = l.map(function (s) {
      s.items.forEach(function (i) { used[i[0]] = 1; });
      if (u.role === 'w') return {id: s.id, name: s.name, items: s.items, plus: s.plus, was: s.was};
      var c = X.C[s.cust] || {}, h = X.H[s.cust], m = M[s.id]; if (m) delete m.row;
      return {id: s.id, cust: s.cust, name: s.name, items: s.items, plus: s.plus, was: s.was, own: s.own, addr: c.ok ? c.addr : '', city: c.ok ? c.city : '', lat: c.ok || c.src === 'ידני' ? c.lat || 0 : 0, lng: c.ok || c.src === 'ידני' ? c.lng || 0 : 0, from: c.from || '', to: c.to || '', svc: c.svc || h || S.svc, tel: c.tel || '', m: m};
    });
    if (u.m) o.off = stopsOf(d, true).filter(function (s) { return s.route === r.id && !s.items.length; }).map(function (s) { return {id: s.id, name: s.name}; });
    if (u.role !== 'w') { // רק מקטעים בין נקודות של הקו הזה
      o.home = homeOf(r.driver, X.W); var pts = {}; pts[pt([S.lat, S.lng])] = 1; if (o.home) pts[pt([o.home.lat, o.home.lng])] = 1; o.stops.forEach(function (s) { if (s.lat) pts[pt([s.lat, s.lng])] = 1; });
      o.legs = {}; Object.keys(X.L).forEach(function (k) { var a = k.split('>'); if (pts[a[0]] && pts[a[1]]) o.legs[k] = X.L[k]; });
    }
    return o;
  });
  var all = d.all || d.products;
  return {date: d.date, no: u.m ? d.no : '', at: d.at, routes: R, products: u.m ? all : all.filter(function (p) { return used[p.c]; })};
}
function apiData(u, q) {
  q = q || {}; var A = days(), S = settings(), W = u.role === 'w', X = {P: plans(), C: W ? {} : custs(), H: W ? {} : unload(), L: W ? {} : legs(), S: S, W: W ? [] : people()};
  var o = {role: u.role, n: u.n, he: u.he, now: now(), today: today(), svc: S.svc, load: S.load}, list = A.map(function (r) { return r.d; }).sort();
  if (!W) o.depot = [S.lat, S.lng];
  var want = u.m ? [q.date && list.indexOf(q.date) >= 0 ? q.date : list[list.length - 1]] : list.filter(function (d) { return d >= today(); });
  o.days = want.filter(String).map(function (x) { return x && day(x, A); }).filter(Boolean).map(function (d) { return pack(u, d, X); }).filter(function (d) { return u.m || d.routes.length; });
  if (u.m) {
    o.list = list; o.people = X.W.map(function (p) { return {n: p.n, he: p.he, role: p.role, tel: p.tel}; });
    o.custs = Object.keys(X.C).map(function (c) { var k = X.C[c]; return {id: c, name: k.name, addr: k.addr, city: k.city, ok: k.ok, from: k.from, to: k.to, svc: k.svc, lat: k.lat, lng: k.lng, src: k.src, tel: k.tel, real: X.H[c] || 0}; });
    o.files = rows('קבצים').slice(-3).map(function (r) { return {at: str(r['התקבל']), no: str(r['מספר קובץ']), st: str(r['מצב'])}; });
  }
  return o;
}
function find(u, q) {
  var d = day(isDate(q.date)); if (!d) throw new Error('היום לא נמצא.');
  var r = routesOf(d).filter(function (x) { return x.id === String(q.route); })[0];
  if (!r || !mine(u, r)) throw new Error('הקו לא נמצא.');
  return {d: d, r: r, ss: stopsOf(d).filter(function (s) { return s.route === r.id; })};
}
function apiPlan(u, q) { // סידור הקו. נקודה שחסרה בסדר תמיד מוחזרת אליו
  need(u, 'md'); var f = find(u, q), ids = f.ss.map(function (s) { return s.id; }), key = q.date + '_' + f.r.id;
  locked(function () {
    var p = plans()[key] || {}; delete p.row;
    if (q.start !== undefined) p.start = hhmm(q.start);
    if (Array.isArray(q.order)) { var was = (p.order || []).join(); p.order = q.order.map(String).filter(function (x, i, a) { return ids.indexOf(x) >= 0 && a.indexOf(x) === i; }); if (p.order.length) ids.forEach(function (x) { if (p.order.indexOf(x) < 0) p.order.push(x); }); if (p.order.join() !== was) p.by = u.he; }
    if (q.svc && ids.indexOf(String(q.svc.id)) >= 0) { p.svc = p.svc || {}; p.svc[q.svc.id] = Math.min(240, Math.max(1, Math.round(+q.svc.min) || 10)); }
    if (q.ask !== undefined) { p.ask = q.ask ? now() : ''; if (q.ask) p.offer = ''; }
    if (q.offer && u.m) { p.offer = now(); p.ask = ''; p.sent = ''; }
    if (q.sent !== undefined) {
      if (p.go && !u.m) throw new Error('הקו כבר יצא לדרך.');
      if (q.sent) { if (!p.start) throw new Error('חסרה שעת יציאה.'); if (!p.order || p.order.length !== ids.length) throw new Error('הקו השתנה. רעננו ונסו שוב.'); p.sent = now(); p.sig = sig(f.ss); p.ask = ''; p.offer = ''; } else p.sent = '';
    }
    if (+q.load > 0) p.load = Math.min(240, Math.round(+q.load));
    if (q.go) p.go = p.go || txt(q.at, 16) || now();
    if (q.go === false) { p.go = ''; p.dep = ''; }
    if (q.dep) p.dep = p.dep || txt(q.at, 16) || now();
    if (q.end) p.end = p.end || txt(q.at, 16) || now();
    savePlan(key, q.date, f.r, p);
  });
  if (q.measure) { // נקודות לפי הסדר, רק כאלה ששייכות לקו
    var C = custs(), S = settings(), by = {}; f.ss.forEach(function (s) { var c = C[s.cust]; if (c && c.lat && (c.ok || c.src === 'ידני')) by[s.id] = [c.lat, c.lng]; });
    var h = homeOf(f.r.driver), H = h ? [[h.lat, h.lng]] : [], pts = H.concat([[S.lat, S.lng]], q.measure.map(String).map(function (i) { return by[i]; }).filter(Boolean), h && h.back ? H : []); if (pts.length > 1) measure(pts);
  }
  return apiData(u, q);
}
function span(a, b) { var x = Date.parse(a.replace(' ', 'T')), y = Date.parse(b.replace(' ', 'T')), n = Math.round((y - x) / 6e4); return n >= 0 && n < 600 ? n : ''; }
function apiMark(u, q) { // הגעה, מסירה, חוסר והערה. שליחה כפולה לא מזיקה
  need(u, 'md'); var f = find(u, q), s = f.ss.filter(function (x) { return x.id === String(q.stop); })[0]; if (!s) throw new Error('הנקודה לא נמצאה.');
  var when = function (v) { v = txt(v, 16); if (v && !/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(v)) throw new Error('שעה לא תקינה.'); return v; };
  locked(function () {
    var m = marks(q.date)[s.id], rec = {'תאריך': q.date, 'קו': f.r.id, 'נהג': f.r.driver, 'מספר לקוח': s.cust, 'שם הלקוח': s.name, 'עצירה': s.id, 'עודכן': now()};
    if (q.arr !== undefined) rec['הגעה'] = when(q.arr);
    if (q.st !== undefined) {
      rec['מצב'] = {done: 'נמסר', part: 'חלקי', none: 'לא נמסר'}[q.st] || ''; rec['סיום'] = q.st ? when(q.at) || now() : '';
      var act = (Array.isArray(q.act) ? q.act : []).slice(0, 80).map(function (a) { return [txt(a[0], 12), Math.max(0, +a[1] || 0)]; }); rec['נמסר בפועל'] = act.length ? JSON.stringify(act) : ''; rec['חוסר או החזרה'] = txt(q.note, 800);
    }
    if (q.rem !== undefined) { rec['הערה לנקודה'] = txt(q.rem, 800); rec['סוג ההערה'] = txt(q.kind, 40); }
    var a = rec['הגעה'] !== undefined ? rec['הגעה'] : m ? m.arr : '', b = rec['סיום'] !== undefined ? rec['סיום'] : m ? m.at : ''; rec['דקות פריקה'] = a && b ? span(a, b) : '';
    if (m) fill('מסירות', m.row, rec); else put('מסירות', rec);
  });
  return {ok: 1};
}
function apiReady(u, q) { // המחסן מסמן מה הוכן
  need(u, 'mw'); var d = day(isDate(q.date)), r = d && routesOf(d).filter(function (x) { return x.id === String(q.route); })[0]; if (!r) throw new Error('הקו לא נמצא.');
  locked(function () { var k = q.date + '_' + r.id, p = plans()[k] || {}, x = txt(q.k, 400); delete p.row; p.ready = (p.ready || []).filter(function (y) { return y !== x; }); if (q.on) p.ready.push(x); if (p.ready.length > 200) p.ready = p.ready.slice(-200); savePlan(k, q.date, r, p); });
  return {ok: 1};
}

function apiHome(u, q) { // הנהג שומר פעם אחת את הבית שלו כנקודת מוצא
  need(u, 'd'); var rec = {};
  if (q.addr !== undefined || q.lat) {
    var p = null, a = txt(q.addr);
    if (+q.lat && +q.lng) p = {lat: +q.lat, lng: +q.lng};
    else {
      if (!a) throw new Error('חסרה כתובת.');
      var r = Maps.newGeocoder().setRegion('il').setLanguage('iw').geocode(a + ', ישראל'), z = r.status === 'OK' && r.results[0];
      if (z && z.geometry.location_type !== 'APPROXIMATE') p = z.geometry.location;
      if (z && !p && !/\d/.test(a)) p = z.geometry.location; // יישוב בלי שמות רחובות
      if (!p) throw new Error('הכתובת לא נמצאה במפה. כתבו רחוב, מספר ועיר, או לחצו "אני בבית עכשיו".');
    }
    if (!(p.lat > 29.3 && p.lat < 33.5 && p.lng > 34 && p.lng < 35.95)) throw new Error('המיקום מחוץ לישראל.');
    rec = {'כתובת בית': a || 'לפי מיקום הטלפון', 'בית קו רוחב': p.lat.toFixed(6), 'בית קו אורך': p.lng.toFixed(6)};
  }
  if (q.back !== undefined) rec['חזרה הביתה'] = q.back ? 'כן' : 'לא';
  locked(function () { fill(PEOPLE, u.row, rec); });
  return apiData(u, q);
}

// ---------- פעולות מנהל
function apiExtra(u, q) {
  need(u, 'm'); var C = custs();
  editDay(isDate(q.date), function (e, d) {
    e.extra = e.extra || [];
    if (q.del) { var x = [].concat(q.del); e.extra = e.extra.filter(function (y) { return x.indexOf(y.id) < 0; }); return; }
    var c = String(q.cust), id = String(q.id), ok = {}; (d.all || d.products).forEach(function (p) { ok[p.c] = 1; });
    if (!C[c]) throw new Error('הלקוח לא נמצא ברשימה הקבועה.');
    if (!/^x[a-z0-9]{6,20}$/.test(id) || !d.routes.some(function (r) { return r.id === String(q.route); })) throw new Error('בקשה לא תקינה.');
    if (e.extra.some(function (y) { return y.id === id; })) return; // נשלח פעמיים
    var it = (q.items || []).filter(function (i) { return ok[i[0]] && +i[1] > 0; }).map(function (i) { return [String(i[0]), +i[1]]; }); if (!it.length) throw new Error('חסר מוצר עם כמות.');
    e.extra.push({id: id, cust: c, name: C[c].name, route: String(q.route), items: it, at: now()});
  });
  return apiData(u, q);
}
function apiOrder(u, q) { // שינוי כמויות בהזמנה אחת. items: [מוצר, כמות חדשה, הכמות שהוצגה למנהל]
  need(u, 'm'); var id = String(q.stop), m = marks(isDate(q.date))[id]; if (m && m.st) throw new Error('הנקודה הזאת כבר טופלה, ולכן אי אפשר לשנות את ההזמנה.');
  editDay(q.date, function (e, d) {
    d.edits = e; var s = stopsOf(d, true).filter(function (x) { return x.id === id; })[0]; if (!s) throw new Error('ההזמנה לא נמצאה. רעננו ונסו שוב.');
    if (q.reset) { if (e.fix) delete e.fix[id]; return; }
    var ok = {}, now1 = {}, want = {}; (d.all || d.products).forEach(function (p) { ok[p.c] = 1; }); s.items.forEach(function (i) { now1[i[0]] = want[i[0]] = i[1]; });
    (Array.isArray(q.items) ? q.items : []).forEach(function (i) {
      var c = String(i[0]), n = Math.round(+i[1] * 100) / 100; if (!ok[c] || !(n >= 0 && n < 100000)) throw new Error('כמות או מוצר לא תקינים.');
      if ((now1[c] || 0) !== (+i[2] || 0)) throw new Error('ההזמנה השתנתה בינתיים. סוגרים ופותחים אותה שוב.');
      want[c] = n;
    });
    e.extra = e.extra || []; var mine = s.plus || [];
    if (s.own) { // הזמנה שכולה תוספת של המנהל: מעדכנים אותה עצמה
      var it = Object.keys(want).filter(function (c) { return want[c]; }).map(function (c) { return [c, want[c]]; });
      e.extra = e.extra.filter(function (x) { if (mine.indexOf(x.id) < 0) return true; if (x.id !== id || !it.length) return false; x.items = it; return true; }); return;
    }
    var file = {}; d.stops.filter(function (x) { return x.id === id; })[0].items.forEach(function (i) { file[i[0]] = i[1]; });
    var fix = (e.fix = e.fix || {})[id] || {};
    Object.keys(want).forEach(function (c) {
      if (want[c] === (now1[c] || 0)) return; var left = want[c]; // קודם מהתוספות, והיתר על כמות הקובץ
      e.extra.forEach(function (x) { if (mine.indexOf(x.id) >= 0) x.items.forEach(function (i) { if (i[0] === c) { i[1] = Math.min(i[1], left); left = Math.round((left - i[1]) * 100) / 100; } }); });
      if (left === (file[c] || 0)) delete fix[c]; else fix[c] = [file[c] || 0, left];
    });
    e.extra = e.extra.filter(function (x) { if (mine.indexOf(x.id) < 0) return true; x.items = x.items.filter(function (i) { return i[1]; }); return x.items.length; });
    if (Object.keys(fix).length) e.fix[id] = fix; else delete e.fix[id];
  });
  return apiData(u, q);
}
function apiMove(u, q) { need(u, 'm'); editDay(isDate(q.date), function (e, d) { if (!d.routes.some(function (r) { return r.id === String(q.route); })) throw new Error('הקו לא נמצא.'); var x = (e.extra || []).filter(function (y) { return y.id === String(q.stop); })[0]; if (x) x.route = String(q.route); else { e.move = e.move || {}; e.move[String(q.stop)] = String(q.route); } }); return apiData(u, q); }
function apiRoute(u, q) { need(u, 'm'); editDay(isDate(q.date), function (e) { e.route = e.route || {}; e.route[String(q.route)] = {name: txt(q.name, 60), driver: txt(q.driver, 60), car: txt(q.car, 60)}; }); return apiData(u, q); }
function apiCust(u, q) {
  need(u, 'm'); var c = txt(q.cust, 9), lat = +q.lat || 0, lng = +q.lng || 0; if (!/^\d{3,9}$/.test(c)) throw new Error('מספר לקוח לא תקין.');
  locked(function () {
    var o = custs()[c] || {}, a = txt(q.addr), t = txt(q.city, 80), rec = {'כתובת': a, 'עיר': t, 'כתובת מאומתת': a ? 'כן' : 'לא', 'אספקה משעה': hhmm(q.from), 'אספקה עד שעה': hhmm(q.to), 'דקות פריקה': +q.svc > 0 ? Math.round(+q.svc) : '', 'טלפון': txt(q.tel, 30)};
    if (q.name) rec['שם'] = txt(q.name);
    if (lat && lng) { rec['קו רוחב'] = lat; rec['קו אורך'] = lng; if (lat !== o.lat || lng !== o.lng) rec['מקור המיקום'] = 'ידני'; } else { rec['קו רוחב'] = ''; rec['קו אורך'] = ''; rec['מקור המיקום'] = ''; }
    if ((a !== o.addr || t !== o.city) && lat === o.lat && lng === o.lng && o.src !== 'ידני') { rec['קו רוחב'] = ''; rec['קו אורך'] = ''; rec['מקור המיקום'] = ''; }
    upsert('לקוחות', 'מספר לקוח', c, rec);
  });
  locked(function () { locateAll(Date.now() + 8000); });
  return apiData(u, q);
}
function apiSet(u, q) { need(u, 'm'); locked(function () { if (q.lat && q.lng) { upsert('הגדרות', 'הגדרה', 'מחסן קו רוחב', {'ערך': +q.lat}); upsert('הגדרות', 'הגדרה', 'מחסן קו אורך', {'ערך': +q.lng}); } if (+q.svc > 0) upsert('הגדרות', 'הגדרה', 'דקות פריקה', {'ערך': Math.round(+q.svc)}); if (+q.load > 0) upsert('הגדרות', 'הגדרה', 'דקות העמסה', {'ערך': Math.round(+q.load)}); }); return apiData(u, q); }
function apiFile(u, q) { need(u, 'm'); var d = load(Utilities.base64Decode(String(q.b)), 'ידני'); if (d.draft) throw new Error('זו טיוטה: עדיין לא שובצו נהגים בקובץ.'); q.date = d.date; return apiData(u, q); }
function apiMail(u, q) { need(u, 'm'); auto(true); return apiData(u, q); }

// ---------- קליטת הקובץ היומי
function auto(force) { // כל 15 דקות. בין 7 ל-21, חוץ משבת
  var h = +Utilities.formatDate(new Date(), TZ, 'H'), w = +Utilities.formatDate(new Date(), TZ, 'u');
  if (force !== true && (h < 7 || h > 20 || w === 6)) return;
  var seen = {}; rows('קבצים').forEach(function (r) { seen[str(r['מזהה מייל'])] = 1; });
  var l = Gmail.Users.Messages.list('me', {q: 'from:' + SENDER + ' has:attachment filename:xlsm newer_than:4d', maxResults: 20}).messages || [];
  l.filter(function (m) { return !seen[m.id]; }).reverse().forEach(function (m) {
    var st, no = '', dt = '', at = now();
    try {
      var msg = Gmail.Users.Messages.get('me', m.id), H = {}; msg.payload.headers.forEach(function (x) { H[x.name.toLowerCase()] = x.value; });
      at = Utilities.formatDate(new Date(+msg.internalDate), TZ, 'yyyy-MM-dd HH:mm');
      var from = (/<([^>]+)>/.exec(H.from) || [0, H.from])[1].toLowerCase(); if (from !== SENDER) return;
      var part = files(msg.payload).filter(function (p) { return /\.xls[mx]$/i.test(p.filename); })[0]; if (!part) return;
      var data = part.body.data || Gmail.Users.Messages.Attachments.get('me', m.id, part.body.attachmentId).data;
      var d = load(typeof data === 'string' ? Utilities.base64DecodeWebSafe(data) : data, m.id, true); no = d.no; dt = d.date || '';
      st = d.draft ? 'טיוטה, לא נטען' : d.old ? 'תאריך שעבר, לא נטען' : 'נטען';
    } catch (e) { st = 'שגיאה: ' + txt(e.message, 150); }
    locked(function () { put('קבצים', {'מזהה מייל': m.id, 'התקבל': at, 'מספר קובץ': no, 'תאריך חלוקה': dt, 'מצב': st}); });
  });
  locked(function () { locateAll(Date.now() + 90000); });
}
function files(p) { return (p.filename ? [p] : []).concat.apply(p.filename ? [p] : [], (p.parts || []).map(files)); }
function load(bytes, src, skipOld) {
  var d = readOrders(xlsx(bytes)); if (d.draft) return d;
  if (skipOld && d.date < today()) { d.old = true; return d; }
  var gap = (Date.parse(d.date) - Date.now()) / 864e5; if (gap > 14) throw new Error('תאריך החלוקה בקובץ רחוק מדי: ' + d.date);
  locked(function () { newCusts(d); saveDay(mergeDay(day(d.date), d)); });
  return d;
}
// קורא xlsx בלי ספרייה: רק הגיליונות שצריך, כטבלה של ערכים
function xlsx(bytes) {
  var Z = {}; Utilities.unzip(Utilities.newBlob(bytes, 'application/zip')).forEach(function (b) { if (/\.(xml|rels)$/.test(b.getName())) Z[b.getName()] = b; });
  var get = function (n) { if (!Z[n]) throw new Error('הקובץ לא נראה כמו קובץ ההזמנות.'); return Z[n].getDataAsString('UTF-8'); };
  var un = function (s) { return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(+n); }).replace(/&#x([0-9a-f]+);/gi, function (m, n) { return String.fromCharCode(parseInt(n, 16)); }).replace(/_x000D_/g, '').replace(/&amp;/g, '&'); };
  var ts = function (x) { var o = '', re = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g, m; x = x.replace(/<rPh[\s\S]*?<\/rPh>/g, ''); while ((m = re.exec(x))) o += m[1]; return un(o); };
  var SS = [], m, re = /<si>([\s\S]*?)<\/si>|<si\/>/g, sx = get('xl/sharedStrings.xml'); while ((m = re.exec(sx))) SS.push(m[1] ? ts(m[1]) : '');
  var rel = {}; re = /<Relationship\s[^>]*>/g; var rx = get('xl/_rels/workbook.xml.rels'); while ((m = re.exec(rx))) rel[/\sId="([^"]+)"/.exec(m[0])[1]] = /Target="([^"]+)"/.exec(m[0])[1].replace(/^\/?(xl\/)?/, 'xl/');
  var path = {}; re = /<sheet\s[^>]*>/g; var wx = get('xl/workbook.xml'); while ((m = re.exec(wx))) path[un(/name="([^"]*)"/.exec(m[0])[1])] = rel[/r:id="([^"]+)"/.exec(m[0])[1]];
  var col = function (s) { var n = 0; for (var i = 0; i < s.length; i++) n = n * 26 + s.charCodeAt(i) - 64; return n - 1; };
  return function (name, max) {
    if (!path[name]) throw new Error('חסר בקובץ הגיליון "' + name + '"');
    var x = get(path[name]), out = [], rr = /<row\s([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g, r;
    while ((r = rr.exec(x))) {
      var n = +/(?:^|\s)r="(\d+)"/.exec(r[1])[1] - 1; if (n >= max) break;
      var a = out[n] = [], cr = /<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, c;
      while (r[2] && (c = cr.exec(r[2]))) {
        if (!c[2]) continue; var t = (/(?:^|\s)t="(\w+)"/.exec(c[1]) || [])[1], v = /<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/.exec(c[2]);
        a[col(/(?:^|\s)r="([A-Z]+)/.exec(c[1])[1])] = t === 'inlineStr' ? ts(c[2]) : !v ? undefined : t === 's' ? SS[+v[1]] : t === 'str' || t === 'e' ? un(v[1]) : +v[1];
      }
    }
    for (var i = 0; i < out.length; i++) out[i] = out[i] || [];
    return out;
  };
}
var GENERIC = /^(בע"מ|בעמ|סניף|מרכז|מוצרי|שיווק|אקספרס|דיל|שלי|שופרסל|ניצת)$/, OLD = /(^|\s)(אביחי|אביתר|דניאל|משה)(?=\s|$)/g;
function words(s) { return String(s || '').replace(/\d+/g, ' ').split(/[\s\-–,()]+/).filter(function (w) { return w.length > 2 && !GENERIC.test(w); }); }
function one(s) { return String(s === null || s === undefined ? '' : s).replace(/\s+/g, ' ').trim(); }
function addressFor(raw, card) { // כתובת מסומנת לבדיקה כשהשם בכרטיס לא דומה לשם בהזמנה
  var l = String(raw).split('\n').map(one), inName = l.slice(1).filter(function (x) { return /\d/.test(x) && x.length > 5; })[0];
  if (inName) return {addr: inName, city: '', ok: true};
  if (!card || !card.addr) return {addr: '', city: '', ok: false};
  var hay = one(card.name + ' ' + card.addr + ' ' + card.city);
  return {addr: card.addr, city: card.city, ok: words(l[0]).some(function (w) { return hay.indexOf(w) >= 0; }) && !/ת\.?\s?ד/.test(card.addr)};
}
function readOrders(g) {
  var D = g('DATA', 400), K = g('קליטה', 80), L = g('לקוחות', 5000), C = g('C', 5), no = one((C[2] || [])[1]);
  if ((D[3] || [])[2] !== 'KOD') throw new Error('המבנה של גיליון DATA השתנה.');
  var products = [], seen = {}, group = '';
  for (var c = 4; c < D[3].length; c++) {
    if (D[1][c]) group = one(D[1][c]); var code = D[3][c]; if (typeof code !== 'number') continue;
    var n = one(D[5][c]), k = one(D[2][c]); if (k === 'E' && n.indexOf(group) < 0 && n.indexOf('תבני') < 0) n = group + ' ' + n;
    products.push({c: seen[code] ? code + '-2' : String(code), n: n, g: group, k: k, p: +D[4][c] || 0, col: c, total: +D[0][c] || 0, sum: 0}); seen[code] = 1;
  }
  var h = -1, routes = [], date = ''; K.forEach(function (r, i) { if (h < 0 && one(r[1]) === 'מספר') h = i; });
  (h < 0 ? [] : K.slice(h + 1)).forEach(function (r) {
    if (typeof r[1] !== 'number' || routes.some(function (x) { return x.id === String(r[1]); })) return;
    if (typeof r[4] === 'number' && r[4] > 40000 && !date) date = new Date(Math.round((r[4] - 25569) * 864e5)).toISOString().slice(0, 10);
    routes.push({id: String(r[1]), name: one(one(r[2]).replace(String(r[1]), '').replace(OLD, ' ')), driver: one(r[3]), car: one(r[5])});
  });
  if (!routes.some(function (r) { return r.driver; })) return {draft: true, no: no}; // קובץ בלי נהגים הוא טיוטה
  if (!date) throw new Error('לא נמצא תאריך חלוקה בגיליון קליטה.');
  var cards = {}; L.slice(1).forEach(function (r) { if (r[0]) cards[one(r[0])] = {name: one(r[1]), addr: one(r[2]), city: one(r[3])}; });
  var stops = [], mineC = {}, used = {};
  D.slice(6).forEach(function (r) {
    if (typeof r[0] !== 'number' || typeof r[2] !== 'number' || r[2] < 100000 || r[2] > 999999) return;
    var items = []; products.forEach(function (p) { var q = r[p.col]; if (typeof q === 'number' && q) { items.push([p.c, q]); p.sum += q; } }); if (!items.length) return;
    var cu = String(r[2]), rt = String(r[0]); used[cu] = (used[cu] || 0) + 1;
    if (!routes.some(function (x) { return x.id === rt; })) routes.push({id: rt, name: '', driver: '', car: ''});
    stops.push({id: 's' + cu + (used[cu] > 1 ? '-' + used[cu] : ''), route: rt, seq: +r[1] || stops.length + 1, cust: cu, name: one(String(r[3]).split('\n')[0]), items: items});
    mineC[cu] = addressFor(r[3], cards[cu]);
  });
  if (!stops.length) throw new Error('לא נמצאו הזמנות בקובץ.');
  var slim = function (p) { return {c: p.c, n: p.n, g: p.g, k: p.k, p: p.p}; }, bad = products.filter(function (p) { return p.sum !== p.total; }).map(function (p) { return p.n; });
  if (bad.length) throw new Error('הסיכומים בקובץ לא תואמים לשורות: ' + bad.slice(0, 5).join(', '));
  return {date: date, no: no, cards: mineC, stops: stops, all: products.map(slim), routes: routes.filter(function (r) { return stops.some(function (s) { return s.route === r.id; }); }), products: products.filter(function (p) { return p.sum; }).map(slim)};
}
function mergeDay(old, neu) { // אותו תאריך פעמיים: גרסה מתוקנת מחליפה, תוספת מצטרפת
  if (!old || !old.stops || old.no === neu.no) return neu;
  var have = {}; neu.stops.forEach(function (s) { have[s.cust] = 1; });
  if (old.stops.filter(function (s) { return have[s.cust]; }).length >= old.stops.length / 2) return neu;
  var ids = {}; old.stops.forEach(function (s) { ids[s.id] = 1; });
  var by = function (a, b, k) { return a.concat(b.filter(function (x) { return !a.some(function (y) { return y[k] === x[k]; }); })); };
  neu.no = old.no + '+' + neu.no; neu.stops = old.stops.concat(neu.stops.map(function (s) { if (ids[s.id]) s.id += '-' + neu.no.split('+').pop(); return s; }));
  neu.routes = by(old.routes, neu.routes, 'id'); neu.products = by(old.products, neu.products, 'c'); Object.keys(old.cards || {}).forEach(function (c) { neu.cards[c] = old.cards[c]; });
  return neu;
}

// ---------- בדיקה עצמית מהעורך, בלי קוד כניסה: מדידת קו אמיתי בגוגל ומה כל תפקיד מקבל
function selfTest() {
  var t = Date.now(), m = {m: true, role: 'm', n: 0, he: 'בדיקה'}, a = apiData(m, {}), d = a.days[0], out = ['מנהל: ' + d.date + ', ' + d.routes.length + ' קווים, ' + (Date.now() - t) + 'ms'];
  var r = d.routes[0], pts = [a.depot].concat(r.stops.filter(function (s) { return s.lat; }).map(function (s) { return [s.lat, s.lng]; })); t = Date.now(); measure(pts);
  var L = legs(), got = pts.slice(1).map(function (p, i) { return L[legKey(pt(pts[i]), pt(p))]; }); out.push('נסיעה בקו ' + r.name + ': ' + got.join(', ') + ' דק׳, ' + (Date.now() - t) + 'ms');
  people().forEach(function (p) { t = Date.now(); var x = apiData(p, {}); out.push(p.n + ' ' + p.he + ' (' + p.role + '): ' + x.days.map(function (y) { return y.date + ' [' + y.routes.map(function (z) { return z.name + '/' + z.driver + ' ' + z.stops.length; }).join(' · ') + ']'; }).join(' ') + ', ' + (Date.now() - t) + 'ms'); });
  t = Date.now(); var g = apiMap(m, {date: d.date, route: r.id, order: r.stops.map(function (s) { return s.id; }), lat: 31.85, lng: 34.75, z: 11}); out.push('מפה: ' + g.b.length + ' תווים, מתחילה ב-' + g.b.slice(0, 8) + ', מסלול: ' + g.road + ', ' + (Date.now() - t) + 'ms');
  var w = r.stops.filter(function (s) { return s.lat; })[0]; t = Date.now(); g = apiMap(m, {date: d.date, route: r.id, order: r.stops.map(function (s) { return s.id; }), lat: w.lat, lng: w.lng, z: 17, w: 360, h: 640}); out.push('רחוב: ' + g.b.length + ' תווים, קטעים: ' + g.road + ', ' + (Date.now() - t) + 'ms');
  console.log(out.join('\n'));
}
