'use strict';
// ===================== CŒUR : OUTILS, ÉTAT, ARGENT, SAUVEGARDES =====================
let S = null;          // la partie en cours
let SLOT = 1;          // emplacement de sauvegarde actif
let Q = [];            // file des fenêtres (événements, menus)
let NOTES = [];        // messages courts à afficher
let VIEW = 'start';    // écran affiché : start ou game

const rnd = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rnd(a, b + 1));
const chance = p => Math.random() < p;
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
const sum = (a, f) => a.reduce((s, x) => s + (f ? f(x) : x), 0);
const uid = () => Math.random().toString(36).slice(2, 9);
const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])); }
function hsh(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h; }
// hasard rejouable : la même graine donne toujours le même son, le même visage, la même pochette
function rng(seed) { let a = hsh(seed) || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const NF0 = new Intl.NumberFormat('fr-FR', {maximumFractionDigits: 0});
const NF1 = new Intl.NumberFormat('fr-FR', {maximumFractionDigits: 1});
const NF2 = new Intl.NumberFormat('fr-FR', {maximumFractionDigits: 2});
function fmt(n) {
  n = +n || 0; const a = Math.abs(n), s = n <= -0.5 ? '−' : '';
  if (a >= 1e9) return s + NF2.format(a / 1e9) + ' Md€';
  if (a >= 1e6) return s + NF2.format(a / 1e6) + ' M€';
  return s + NF0.format(Math.round(a)) + ' €';
}
const sfmt = n => (n >= 0.5 ? '+' : '') + fmt(n);
const nb = n => NF0.format(Math.round(n || 0));
// grands nombres : 12 400, 340 k, 2,4 M
function big(n) { n = +n || 0; const a = Math.abs(n); if (a >= 1e9) return NF2.format(n / 1e9) + ' Md'; if (a >= 1e6) return NF1.format(n / 1e6) + ' M'; if (a >= 1e5) return NF0.format(n / 1e3) + ' k'; return NF0.format(Math.round(n)); }
const cap1 = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
// « de Lyon », « d’Olympe », « du Comptable », « des Zéro », « aux Zéro »
const de = s => /^Les /.test(s) ? 'des ' + s.slice(4) : /^Le /.test(s) ? 'du ' + s.slice(3) : /^[aeiouhéèêâîïôûAEIOUHÉÈÊÂÎÏÔÛ]/.test(s) ? 'd’' + s : 'de ' + s;
const aL = s => /^Les /.test(s) ? 'aux ' + s.slice(4) : /^Le /.test(s) ? 'au ' + s.slice(3) : 'à ' + s;
const aLb = s => aL(esc(s)).replace(/^(aux|au|à) (.*)$/, '$1 <b>$2</b>'), deB = s => de(esc(s)).replace(/^(des |du |de |d’)(.*)$/, '$1<b>$2</b>');
const plur = (n, a, b) => (n >= 1000 ? nb(n) : n) + ' ' + (n > 1 ? b || a + 's' : a);
// accords : {il|elle} selon la personne, {il|elle|ils} pour un duo
const DUO1 = {Il: 'L’un des deux', il: 'l’un des deux', lui: 'eux', Lui: 'Eux', le: 'les', son: 'leur', sa: 'leur', ses: 'leurs', Son: 'Leur', Sa: 'Leur', Ses: 'Leurs'};
const gx = (p, s) => String(s).replace(/\{([^{}|]*)\|([^{}|]*)(?:\|([^{}|]*))?\}/g, (m, a, b, c) => p && p.duo ? (c != null ? c : DUO1[a] || a) : p && p.g === 'f' ? b : a);
const me = s => gx({g: S ? S.g : 'h'}, s);

function dateStr() { return cap1(MOIS[S.m]) + ' ' + S.y; }
function note(t) { if (t) NOTES.push(t); }
function logm(t) { S.log.unshift({d: dateStr(), t}); if (S.log.length > 140) S.log.pop(); }
function ach(k) { if (!S || S.ach[k]) return; const a = ACH.find(x => x[0] === k); if (!a) return; S.ach[k] = S.t + 1; note('Succès : ' + a[1]); logm('Succès : ' + a[1]); }
function pushModal(m) { if (m) Q.push(m); }
const stat = (k, n) => { S.stat[k] = (S.stat[k] || 0) + (n == null ? 1 : n); return S.stat[k]; };
const since = k => S.t - (S.seen[k] == null ? -99 : S.seen[k]);

// ---------- L'argent ----------
const poor = a => S.cash >= a ? false : 'Il te manque ' + fmt(a - S.cash);
function pay(a, k) { a = Math.round(a); S.cash -= a; k = k || 'perso'; S.mon[k] = (S.mon[k] || 0) - a; }
function earn(a, k) { a = Math.round(a); S.cash += a; if (k) S.mon[k] = (S.mon[k] || 0) + a; return a; }
const spend = (a, k) => { a = Math.round(a); S.cash -= a; if (k) S.mon[k] = (S.mon[k] || 0) - a; return a; };
const topShop = () => S.shops.length ? Math.max(...S.shops.map(s => s.k)) : -1;
// un prix qui suit la taille de ce que tu as construit
const inf2 = a => rd2(a * (1 + S.hype / 100 + [0, 0.1, 0.5, 1.6, 5, 16][topShop() + 1] + S.shops.length * 0.12));
const rd2 = v => { const r = v > 200000 ? 10000 : v > 20000 ? 1000 : v > 2000 ? 100 : v > 200 ? 10 : 5; return Math.round(v / r) * r; };

// ---------- Effets : applique et renvoie un petit résumé lisible ----------
const FXN = {hype: 'buzz', resp: 'réputation', happy: 'moral', stress: 'stress', health: 'santé', pate: 'main', gout: 'goût', gestion: 'gestion', route: 'route'}, SKP = ['pate', 'gout', 'gestion', 'route'];
const softG = (k, b, v) => k === 'hype' && v > 0 ? v * Math.max(0.22, 1 - b / 125) : k === 'resp' && v > 0 ? v * Math.max(0.16, 0.95 - b / 118) : k === 'happy' && v > 0 ? v * Math.max(0.16, 1 - Math.max(0, b - 38) / 72) : k === 'stress' && v < 0 ? v * clamp(b / 52, 0.3, 1) : SKP.includes(k) && v > 0 ? v * Math.max(0.09, 1 - b / 104) : v;
function fx(o) {
  const c = []; if (!o) return '';
  if (o.cash) { S.cash += Math.round(o.cash); S.mon.div = (S.mon.div || 0) + Math.round(o.cash); c.push(sfmt(o.cash)); }
  for (const k in FXN) if (o[k]) { const T = SKP.includes(k) ? S.sk : S, b = T[k]; T[k] = clamp(T[k] + softG(k, b, o[k])); const d = Math.round(T[k] - b); if (d) c.push(FXN[k] + ' ' + (d > 0 ? '+' : '−') + Math.abs(d)); }
  if (o.prop) { for (const s of S.shops) s.prop = clamp(s.prop + o.prop); if (S.shops.length) c.push('propreté ' + (o.prop > 0 ? '+' : '−') + Math.abs(Math.round(o.prop))); }
  if (o.louche) { const b = S.louche; S.louche = clamp(S.louche + o.louche * (o.louche > 0 ? df().lo : 1)); if (o.louche > 0) S.flags.sale = S.t; const d = Math.round(S.louche - b); if (d) c.push('soupçons ' + (d > 0 ? '+' : '−') + Math.abs(d)); }
  if (o.maf) { const b = S.maf.rel; S.maf.rel = clamp(b + o.maf, -100, 100); const d = Math.round(S.maf.rel - b); if (d) c.push('les Quattrocchi ' + (d > 0 ? '+' : '−') + Math.abs(d)); }
  if (o.zone) { let n = 0; for (const z of S.zones) { const b = z.me; z.me = clamp(z.me + o.zone); n += z.me - b; } if (Math.round(n)) c.push('quartiers ' + (n > 0 ? '+' : '−') + Math.abs(Math.round(n / 6)) + ' %'); }
  if (o.perf && S.job) { S.job.p = clamp(S.job.p + o.perf, 0, 100); c.push('boulot ' + (o.perf > 0 ? '+' : '−') + Math.abs(Math.round(o.perf))); }
  return c.length ? ' (' + c.map(x => x.replace(/ /g, '\u00a0')).join(', ') + ')' : '';
}
const ok = (t, o) => me(t) + fx(o);
const chipT = x => String(x || '').replace(/^\s*\(|\)\s*$/g, '').replace(/\)\s*\(/g, ' · ');
function touch(p, o, mem, v) {
  if (!p) return ''; const c = []; for (const k of ['rel', 'mood', 'sk']) if (o && o[k]) { const b = p[k] || 0; let d = o[k]; if (k === 'sk') d *= Math.max(0.2, 1 - b / 115); p[k] = clamp(b + d); const r = Math.round(p[k] - b); if (r) c.push({rel: 'lien', mood: 'humeur', sk: 'talent'}[k] + ' ' + (r > 0 ? '+' : '−') + Math.abs(r)); }
  if (mem) { p.mem = p.mem || []; p.mem.unshift({t: S.t, x: mem, v: v || 0}); if (p.mem.length > 7) p.mem.pop(); } return c.length ? ' (' + esc(nm(p)) + '\u00a0: ' + c.map(x => x.replace(/ /g, '\u00a0')).join(', ') + ')' : '';
}
const mkDebt = (a, r, m, who) => { const q = r / 12; S.debt = {a, r, pay: Math.round(a * q / (1 - Math.pow(1 + q, -m))), who}; };

// ---------- Nouvelle partie ----------
function baseState(o) {
  S = {v: VERSION, gid: Math.random().toString(36).slice(2, 10) + Date.now().toString(36), name: o.name || 'Lucas', sur: o.sur || 'Royer', g: o.g || 'h', look: o.look || 0, start: o.start, city: o.city || 'romans', nm: o.nm || 'Chez Royer',
    y: START_YEAR, m: 0, t: 0, age: 20, cash: 400, debt: null, hype: 4, resp: 8, happy: 64, stress: 16, health: 88, louche: 0, sk: {pate: 14, gout: 16, gestion: 12, route: 14}, wk: 4, used: {},
    job: null, shops: [], menu: [], voie: {far: 1, tom: 1}, zones: ZOK.map(k => ({k, me: 0, sc: 0, pr: 0})), liv: {sc: 0, app: {}, gar: 0}, lou: {bl: 0, faux: 0, noir: 0}, maf: {rel: 0, st: 0}, riv: {pow: 34, rel: -8, st: 0}, conc: {lv: 0, w: 0, last: -9}, fr: {n: 0, q: 70, on: 0}, rch: [], rec: [], sec: [], gre: null, lbo: null,
    crew: [], pros: [], links: {}, sms: [], log: [], ach: {}, flags: {}, seen: {}, stat: {}, mon: {}, last: null, hist: {cash: [], ca: []}, goal: 0, news: null,
    mum: 70, nonna: 60, love: null, kids: [], house: 0, car: 0, over: false, savedAt: 0, tab: 'home', diff: o.diff == null ? 1 : +o.diff};
  return S;
}
function newGame(o) {
  baseState(o); const c = CITIES[S.city].n;
  if (o.start === 'l') { S.age = 19; S.cash = 420; S.car = 1; S.sk.route = 30; S.job = {b: o.ens || 'domi', tr: 'l', g: 0, p: 20, t: 0, v2: 1, sus: 0}; S.flags.b0 = S.job.b; logm('Un casque trop grand, un scooter qui tousse. Premier soir chez ' + ENS[S.job.b].n + ', ' + aV(S.city) + '.'); }
  else if (o.start === 'a') { S.age = 18; S.cash = 260; S.sk.pate = 24; S.sk.gout = 26; S.job = {b: 'gen', tr: 'a', g: 0, p: 20, t: 0}; logm(me('Gennaro t’a tendu un tablier. Il t’a {regardé|regardée} pétrir. Il a dit : « Bon. » C’était soit très bien, soit très mal.')); }
  else if (o.start === 'c') { S.age = 24; S.cash = 1500; S.sk.pate = 30; S.sk.gout = 26; S.shops.push(mkShop(0, S.city, {nm: S.nm, four: 1, prop: 60})); S.menu = [mkP({n: 'Margherita'}), mkP({n: 'Reine', ga: ['jamb', 'cham']})]; logm('Un camion rouge, deux recettes, un four qui chauffe trop à gauche. La place t’attend.'); }
  else { S.age = 27; S.cash = 5200; S.resp = 20; S.nonna = 78; S.sk.pate = 26; S.sk.gout = 32; S.sk.gestion = 20; S.shops.push(mkShop(1, S.city, {nm: S.nm, four: 2, prop: 38})); mkDebt(23800, 0.041, 72, 'la banque de Nonna'); S.menu = [mkP({n: 'Margherita', pa: 'napo', fr: 'fior'}), mkP({n: 'Napolitaine', ga: ['anch', 'oliv']}), mkP({n: 'La Reine fatiguée', pa: 'surg', ga: ['jamb', 'cham', 'mais', 'oliv', 'oeuf']})]; logm('Nonna Assunta a posé les clés sur la table. Puis la dette. Puis des biscuits.'); }
  for (const p of S.menu) p.px = pxAuto(p); if (S.job && S.job.tr === 'a') S.menu = []; S.pros = [mkGen({}), mkGen({})]; S.wk = S.job ? 2 : 4; S.cashStart = S.cash; S.news = {t: pick(NEWS0)}; S.hist.cash.push(Math.round(S.cash)); newSms(); lienInit(); return S;
}

// ---------- Trois niveaux, à changer quand on veut ----------
const DIF = [{n: 'Tranquille', d: 'Des clients gentils, des loyers doux, un rival qui fait la sieste', cl: 1.16, ct: 0.88, rv: 0.6, lo: 0.7, rx: 0.8}, {n: 'Normal', d: 'La vraie vie, avec du fromage dessus', cl: 1, ct: 1, rv: 1, lo: 1, rx: 1}, {n: 'Sans pitié', d: 'Loyers salés, quartiers disputés, et des inspecteurs qui ont tout leur temps', cl: 0.88, ct: 1.17, rv: 1.5, lo: 1.35, rx: 1.4}];
const df = () => DIF[S && S.diff != null ? S.diff : 1], rchP = r => Math.round(r.p * df().rx / 1e5) * 1e5;

// ---------- Compatibilité des sauvegardes ----------
function ensure(o) {
  if (!o || typeof o !== 'object' || !o.name || !Array.isArray(o.menu) || !Array.isArray(o.shops) || !Array.isArray(o.zones) || !o.sk || o.sk.pate == null) return null;
  const d = {links: {}, sms: [], log: [], ach: {}, flags: {}, seen: {}, stat: {}, mon: {}, used: {}, hist: {cash: [], ca: []}, crew: [], pros: [], rch: [], rec: [], sec: [], kids: [], voie: {far: 1, tom: 1}, liv: {sc: 0, app: {}, gar: 0}, lou: {bl: 0, faux: 0, noir: 0}, maf: {rel: 0, st: 0}, riv: {pow: 34, rel: -8, st: 0}, conc: {lv: 0, w: 0, last: -9}, fr: {n: 0, q: 70, on: 0}};
  for (const k in d) { if (o[k] == null) o[k] = d[k]; else if (typeof d[k] === 'object' && !Array.isArray(d[k])) o[k] = Object.assign({}, d[k], o[k]); }
  o.menu = o.menu.filter(p => p && BAS[p.ba] && PAT[p.pa] && FRO[p.fr] && Array.isArray(p.ga)); for (const p of o.menu) p.ga = p.ga.filter(k => GA[k]); o.shops = o.shops.filter(s => SH[s.k] && CITIES[s.c] && (!s.en || ENS[s.en]));
  // les anciennes carrières : à partir de manager, on travaillait déjà en magasin
  if (o.job && !GRT[o.job.tr] || o.job && o.job.b !== 'gen' && !ENS[o.job.b]) o.job = null; if (o.job && o.job.tr === 'l' && o.job.g > 2 && !o.job.v2) o.job.tr = 'm'; if (o.job) { o.job.v2 = 1; o.job.g = clamp(+o.job.g || 0, 0, GRT[o.job.tr].length - 1); } if (!o.gid) o.gid = 'p' + hsh(o.name + o.sur + o.start); return o;
}

// ---------- Sauvegardes (navigateur + compte) ----------
const SKEY = n => 'empire-pizza-slot-' + n, SLOTKEY = 'empire-pizza-slot';
// En ligne : une copie par emplacement, jamais écrite tant qu'on n'a pas réussi à lire ce qui s'y trouve déjà.
const CLOUD = {db: null, id: null, state: 'off', timer: null, tslot: 0, saves: {}, ok: {}, busy: {}, next: {}, last: {}, wiped: {}, s0: 0};
try { SLOT = Math.min(NSLOT, Math.max(1, +localStorage.getItem(SLOTKEY) || 1)); } catch (e) {}
function statusOf(o) { const T = o.shops.length ? Math.max(...o.shops.map(s => s.k)) : -1; return o.shops.length > 1 ? o.nm + ', ' + plur(o.shops.length, 'adresse') : o.shops.length ? o.nm + ', ' + SH[T].s.toLowerCase() : o.job ? grN(o.job, o.g) + (o.job.b === 'gen' ? ' chez Gennaro' : ' chez ' + ENS[o.job.b].n) : (o.rch || []).length ? 'À la tête ' + de(RCH.find(r => r.k === o.rch[o.rch.length - 1]).n) : 'Entre deux fournées'; }
function summary(o) { if (!o) return null; return {name: o.name + ' ' + o.sur, age: o.age, date: cap1(MOIS[o.m]) + ' ' + o.y, cash: o.cash, st: statusOf(o), savedAt: o.savedAt || 0, over: !!o.over}; }
function localRead(n) { try { const t = localStorage.getItem(SKEY(n)); return t ? ensure(JSON.parse(t)) : null; } catch (e) { return null; } }
function readSlot(n) { const a = localRead(n), b = CLOUD.saves[n] || null; if (a && b) return (b.savedAt || 0) > (a.savedAt || 0) ? b : a; return a || b; }
let SAVKO = 0;   // sauvegardes refusées d'affilée : on prévient, puis on le redit de temps en temps
function save() {
  if (!S) return; S.savedAt = Date.now(); const json = JSON.stringify(S);
  try { localStorage.setItem(SKEY(SLOT), json); localStorage.setItem(SLOTKEY, String(SLOT)); SAVKO = 0; } catch (e) { if (!CLOUD.ok[SLOT] && SAVKO++ % 8 === 0) toast('Mémoire du navigateur pleine ou bloquée : va dans « Moi » et copie un code de sauvegarde'); }
  CLOUD.saves[SLOT] = null;
  if (CLOUD.ok[SLOT]) { CLOUD.wiped[SLOT] = null; clearTimeout(CLOUD.timer); const slot = CLOUD.tslot = SLOT; CLOUD.timer = setTimeout(() => { CLOUD.tslot = 0; cloudWrite(slot, json); }, 1200); }
}
const cdoc = n => CLOUD.db.doc('data/users/' + CLOUD.id + '/slot' + n);
const cdel = n => { CLOUD.last[n] = null; try { cdoc(n).delete().catch(() => {}); } catch (e) {} };
// une seule écriture à la fois par emplacement ; la dernière version demandée passe ensuite
function cloudWrite(n, json, again) {
  if (!CLOUD.db || !CLOUD.ok[n] || CLOUD.last[n] === json) return;
  if (CLOUD.busy[n]) { CLOUD.next[n] = json; return; }
  CLOUD.busy[n] = 1;
  pack(json).then(b => cdoc(n).set(b)).then(() => { CLOUD.last[n] = json; CLOUD.state = 'on'; }, e => {
    CLOUD.state = 'err'; if (!again && !CLOUD.next[n] && !(e && /invalid|quota/.test(e.code))) setTimeout(() => { if (!CLOUD.busy[n] && !CLOUD.next[n] && !CLOUD.wiped[n]) cloudWrite(n, json, 1); }, 2500 + Math.random() * 2500);
  }).then(() => { CLOUD.busy[n] = 0; const x = CLOUD.next[n]; CLOUD.next[n] = null; if (x === 'DEL') cdel(n); else if (x) cloudWrite(n, x); });
}
function wipeSlot(n) {
  const o = readSlot(n); try { localStorage.removeItem(SKEY(n)); } catch (e) {}
  CLOUD.saves[n] = null; CLOUD.next[n] = null; if (o) CLOUD.wiped[n] = o.gid; if (CLOUD.tslot === n) clearTimeout(CLOUD.timer);
  if (CLOUD.ok[n]) { if (CLOUD.busy[n]) CLOUD.next[n] = 'DEL'; else cdel(n); }
}
// compressé quand le navigateur sait faire : une longue partie prend trois fois moins de place
async function pack(json) {
  const t = Date.now(); if (typeof CompressionStream === 'undefined' || typeof DecompressionStream === 'undefined') return {json, t};
  try {
    const b = new Uint8Array(await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); let x = '';
    for (let i = 0; i < b.length; i += 8192) x += String.fromCharCode.apply(null, b.subarray(i, i + 8192));
    return {z: btoa(x), t};
  } catch (e) { return {json, t}; }
}
async function unpack(d) {
  if (d.json) return ensure(JSON.parse(d.json));
  const x = atob(d.z), b = new Uint8Array(x.length); for (let i = 0; i < x.length; i++) b[i] = x.charCodeAt(i);
  return ensure(JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text()));
}
const enc64 = o => btoa(unescape(encodeURIComponent(JSON.stringify(o))));
function dec64(c) { try { return JSON.parse(decodeURIComponent(escape(atob(String(c).replace(/\s+/g, ''))))); } catch (e) { return null; } }
const exportCode = () => enc64(S), importCode = c => ensure(dec64(c));
