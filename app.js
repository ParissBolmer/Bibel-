'use strict';
/* Bibel – offlinefähige Lese-App. Daten: ./data, Zustand: localStorage 'bibel.v1' */

const APP_VERSION = '2';
const KEY = 'bibel.v1';           // Datenformat nur erweitern, nie umbauen (alte Sicherungen müssen importierbar bleiben)
const DATA_CACHE = 'bibel-data-v2'; // muss zu DATA in sw.js passen
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const isoOf = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const today = () => isoOf(new Date());
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const fmtDate = s => { try { return new Date(s + 'T12:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return s; } };

const HL_NAMES = ['Gelb', 'Grün', 'Blau', 'Rosa', 'Violett'];
const HL_SOLID = ['#D9B92A', '#4E9E5A', '#4D7FD0', '#D45B67', '#8B66CF'];
const TAG_COLORS = ['#2D4A8C', '#A7701A', '#2D7468', '#B4432F', '#7B4FB0', '#3E7FB8', '#6B7F2A', '#B04F87'];
const FAV_COLORS = ['#D9A21B', '#D45B67', '#4E9E5A', '#4D7FD0', '#8B66CF', '#D07AA8'];
const FAV_NAMES = ['Gold', 'Rot', 'Grün', 'Blau', 'Violett', 'Rosa'];

const I = {
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  aa: '<svg viewBox="0 0 24 24"><path d="M3 18l5-12 5 12M4.8 14h6.4"/><path d="M15 18v-1.2m0-4.8a3 3 0 1 1 6 0V18m0-3h-4.5a1.5 1.5 0 0 0 0 3H21"/></svg>',
  tag: '<svg viewBox="0 0 24 24"><path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/></svg>',
  note: '<svg viewBox="0 0 24 24"><path d="M5 4h14v12l-4 4H5z"/><path d="M15 20v-4h4M8.5 9h7M8.5 12.5h5"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/></svg>',
  cmp: '<svg viewBox="0 0 24 24"><path d="M4 6h7M4 10h7M4 14h7M4 18h7M14 6h6M14 10h6M14 14h6M14 18h6"/></svg>',
  grid: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg>',
  info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.1"/></svg>',
  fn: '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H11l-5 4v-4H4z"/><path d="M8 9.5h8M8 12.5h5"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  jump: '<svg viewBox="0 0 24 24"><path d="M4 12h12M12 7l5 5-5 5"/><path d="M20 5v14"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="4" y="5.5" width="16" height="14" rx="2.5"/><path d="M4 10h16M9 3.5v4M15 3.5v4"/></svg>',
  pray: '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.3-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.7-7 10-7 10z"/></svg>',
  cards: '<svg viewBox="0 0 24 24"><rect x="6.5" y="3" width="13" height="16" rx="2"/><path d="M4 7v12.5A1.5 1.5 0 0 0 5.5 21H15"/><path d="M10 8h6M10 11.5h6M10 15h3.5"/></svg>',
  path: '<svg viewBox="0 0 24 24"><circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h6.5a3.5 3.5 0 0 0 0-7h-5a3.5 3.5 0 0 1 0-7H16"/></svg>',
  time: '<svg viewBox="0 0 24 24"><path d="M12 3v18"/><circle cx="12" cy="7" r="2"/><circle cx="12" cy="17" r="2"/><path d="M14 7h6M4 17h6"/></svg>',
  people: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.4-3.2 2.6-5 5.5-5s5.1 1.8 5.5 5"/><path d="M16 5.2a3 3 0 0 1 0 5.6M17.5 14.3c2 .5 3.2 2.2 3.5 4.7"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M5 4.5h9.5A2.5 2.5 0 0 1 17 7v13H7.5A2.5 2.5 0 0 1 5 17.5z"/><path d="M5 17.5A2.5 2.5 0 0 1 7.5 15H17M17 7h2v13h-2"/></svg>',
  speak: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13M16 5.5v13"/></svg>',
  prev: '<svg viewBox="0 0 24 24"><path d="M6 5.5v13M18 5.5L9 12l9 6.5z"/></svg>',
  skip: '<svg viewBox="0 0 24 24"><path d="M18 5.5v13M6 5.5L15 12l-9 6.5z"/></svg>',
  hist: '<svg viewBox="0 0 24 24"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9"/><path d="M4.5 4.5V9H9M12 8v4.5l3 2"/></svg>',
};

/* ---------------- Zustand ---------------- */
// V2 erweitert das Format nur: fav (Lieblingskapitel), plans (Lesepläne), prayers (Gebetsliste), set.weekGoal;
// Sitzung 2: cards (Verskarten), paths (Fortschritt Themen-Lesewege), set.newPerDay, set.cmp (Vergleich).
// Sitzung 3: set.ents (Namen im Luthertext antippbar), set.xde (deutsche KI-Übertragung bei Extra-Texten, falls vorhanden). Zeitleiste und Register sind reine Nachschlagedaten und legen nichts im Zustand ab.
// Version 3: hist (Verlauf zuletzt geöffneter Kapitel), set.bkEvery/bkDate/bkSnooze (Sicherungs-Erinnerung),
// set.autoread (automatisch abhaken), set.wake (Bildschirm an), set.hidebars (Leisten ausblenden), set.tts* (Vorlesen).
// days: erneut gelesene Kapitel je Tag ({ 'JJJJ-MM-TT': ['GEN.1', …] }) – zählen für Lesestreifen und Lesetage, ändern aber nicht das „gelesen am“-Datum
const DEFAULT = () => ({ v: 1, read: {}, marks: {}, notes: {}, stars: {}, tags: {}, fav: {}, plans: [], prayers: [], cards: [], paths: {}, hist: [], days: {},
  set: { tr: 'lut', size: 19, lh: 1.72, theme: 'auto', seg: 'AT', oneper: false, vnum: 'dezent', just: false, wide: false, weekGoal: 5, newPerDay: 1, ents: false, xde: false,
    bkEvery: 14, bkDate: '', bkSnooze: '', autoread: true, wake: true, hidebars: true, ttsRate: 1, ttsVoice: '', ttsNext: true }, last: null });
// Älteres oder importiertes Format auf den aktuellen Stand bringen (fehlende Felder ergänzen, falsche Typen glätten)
function normalizeState(d) {
  const o = Object.assign(DEFAULT(), d || {});
  o.set = Object.assign(DEFAULT().set, o.set || {});
  o.set.ents = o.set.ents === true; o.set.xde = o.set.xde === true;
  ['read', 'marks', 'notes', 'stars', 'tags', 'fav', 'paths', 'days'].forEach(k => { if (!o[k] || typeof o[k] !== 'object' || Array.isArray(o[k])) o[k] = {}; });
  Object.keys(o.days).forEach(d => { if (!Array.isArray(o.days[d]) || !/^\d{4}-\d\d-\d\d$/.test(d)) delete o.days[d]; });
  ['plans', 'prayers', 'cards', 'hist'].forEach(k => { if (!Array.isArray(o[k])) o[k] = []; });
  o.hist = o.hist.filter(h => h && h.bk && h.ch).slice(0, 30);
  o.cards = o.cards.filter(c => c && c.id && Array.isArray(c.t));
  o.cards.forEach(c => { c.hard = c.hard || {}; c.hist = c.hist || []; c.st = c.st || 0; c.lv = c.lv || 0; });
  o.plans.forEach(p => { p.done = p.done || {}; p.skip = p.skip || {}; p.since = p.since || p.start; });
  return o;
}
let S, hadState = false;
try { const raw = localStorage.getItem(KEY); hadState = !!raw; S = normalizeState(JSON.parse(raw || 'null')); }
catch (e) { S = DEFAULT(); }
let saveTimer;
function saveNow() { clearTimeout(saveTimer); try { localStorage.setItem(KEY, JSON.stringify(S)); Safe.daily(S); } catch (e) { toast('Speichern fehlgeschlagen – Speicher voll? Bitte unter „Mehr → Sichern“ eine Sicherung exportieren.'); } }
function save() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 120); }
addEventListener('pagehide', saveNow);   // beim Schließen nichts verlieren
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow(); });
function applySettings() {
  const r = document.documentElement;
  if (S.set.theme === 'auto') delete r.dataset.theme; else r.dataset.theme = S.set.theme;
  r.style.setProperty('--size', S.set.size + 'px');
  r.style.setProperty('--lh', S.set.lh);
}

/* ---------------- Katalog & Daten ---------------- */
let CAT, ORDER = {}, BOOK = {};
const fileCache = new Map();
// Deutsche KI-Übertragungen außerkanonischer Schriften; die Datei ext-de.json ist optional (Stichprobe: Didache)
let EXTDE = null, extdeGone = false;
async function loadExtDe() {
  if (EXTDE || extdeGone) return EXTDE;
  try { EXTDE = await loadJSON('ext-de.json'); } catch (e) { if (String(e.message) === '404') extdeGone = true; EXTDE = null; }
  return EXTDE;
}
const deOf = (book, ch) => (EXTDE && EXTDE.books[book.id] && EXTDE.books[book.id].ch[ch - 1]) || null;
async function loadJSON(url) {
  if (fileCache.has(url)) return fileCache.get(url);
  if (url === EU.URL) { const p = EU.load(); fileCache.set(url, p); try { return await p; } catch (e) { fileCache.delete(url); throw e; } }
  const p = fetch(url).then(r => {
    if (!r.ok) throw new Error(r.status);
    // Solange der Service Worker die Seite noch nicht steuert (erster Besuch), selbst in den Offline-Speicher legen
    if (/^(lut|elb|sch|men|ext|ext-de)\.json$/.test(url) && 'caches' in window && !(navigator.serviceWorker && navigator.serviceWorker.controller))
      { const copy = r.clone(); caches.open(DATA_CACHE).then(c => c.put(new URL(url, location.href).href, copy)).catch(() => {}); }
    return r.json();
  });
  fileCache.set(url, p);
  try { return await p; } catch (e) { fileCache.delete(url); throw e; }
}
function indexCatalog() {
  CAT.canon.forEach((b, i) => { b.kind = 'c'; b.key = b.id; ORDER[b.key] = i; BOOK[b.key] = b; });
  CAT.apo.forEach((b, i) => { b.kind = 'a'; b.key = b.id; b.group = 'Spätschriften des AT'; ORDER[b.key] = 100 + i; BOOK[b.key] = b; });
  CAT.extra.forEach((b, i) => { b.kind = 'x'; b.key = 'x:' + b.id; ORDER[b.key] = 200 + i; BOOK[b.key] = b; });
  Refs.init([...CAT.canon, ...CAT.apo, ...CAT.extra]);
}
const trName = code => (CAT.translations.find(t => t.code === code) || {}).name || code;
// Eigene Übersetzung (EÜ): nur verfügbar, wenn auf diesem Gerät importiert. Sonst gilt Luther.
const euMeta = () => EU.meta();
const trList = () => CAT.translations.filter(t => !t.own || euMeta());
const trEff = tr => (tr === 'eu' && !euMeta()) ? 'lut' : tr;
// Sprachstand einer Textquelle: 'neu' = heutige Übersetzung (EÜ 2016), 'alt' = 1905–1951 (schwerer zu lesen), 'en' = Englisch
const trAge = code => code === 'eu' ? 'neu' : code === 'ext' ? 'en' : 'alt';
const AGE_TXT = { neu: 'heutige Übersetzung', alt: 'ältere Übersetzung, schwerer zu lesen', en: 'Englisch' };
const ageDot = code => `<i class="age age-${trAge(code)}" title="${AGE_TXT[trAge(code)]}" aria-label="${AGE_TXT[trAge(code)]}"></i>`;
function srcOf(book, tr = S.set.tr) {
  tr = trEff(tr);
  if (book.kind === 'c') return { url: `${tr}.json`, tr };
  if (book.kind === 'a') { const m = tr === 'eu' && euMeta(); return m && m.books.includes(book.id) ? { url: EU.URL, tr: 'eu' } : { url: 'men.json', tr: 'men' }; }
  return { url: 'ext.json', tr: 'ext' };
}
async function chaptersOf(book, tr) {
  const d = (await loadJSON(srcOf(book, tr).url))[book.id];
  if (!d) throw new Error('Buch fehlt');
  return d.map((c, i) => Array.isArray(c) ? { v: c, l: String(i + 1) } : c);
}
const chLabel = (book, ch) => book.kind === 'x' ? (book.labels[ch - 1] || String(ch)) : String(ch);
function refText(book, ch, v1, v2) {
  let s = book.short + ' ' + chLabel(book, ch);
  if (v1) s += ',' + v1 + (v2 && v2 !== v1 ? '–' + v2 : '');
  return s;
}
const vkey = (book, ch, v) => `${book.key}.${ch}.${v}`;
const ckey = (book, ch) => `${book.key}.${ch}`;
function parseVKey(k) { const m = k.match(/^(.+)\.(\d+)\.(\d+)$/); return m ? { bk: m[1], ch: +m[2], v: +m[3] } : null; }
// v/v2: Versbereich (optional), ctx: Plankontext "planId~Tag" (optional)
const readerHref = (book, ch, v, v2, ctx) => `#/r/${encodeURIComponent(book.key)}/${ch}${v ? '/' + v + (v2 && v2 > v ? '-' + v2 : '') : (ctx ? '/0' : '')}${ctx ? '/' + ctx : ''}`;
const bookHref = book => `#/b/${encodeURIComponent(book.key)}`;
function readCount(book) { let n = 0; for (let c = 1; c <= book.chapters; c++) if (S.read[ckey(book, c)]) n++; return n; }

/* ---------------- UI-Helfer ---------------- */
const topEl = $("#top"), view = $('#view'), sheet = $('#sheet'), dlg = $('#dlg');
// Hinweis oben; act = { label, fn } zeigt eine Schaltfläche (z. B. „Rückgängig“) und bleibt länger stehen
function toast(msg, act) {
  const t = $('#toast'); t.textContent = msg; t.classList.toggle('act', !!act);
  if (act) { const b = document.createElement('button'); b.className = 'tact'; b.textContent = act.label; b.onclick = () => { t.classList.remove('show', 'act'); clearTimeout(t._t); act.fn(); }; t.append(b); }
  t.classList.add('show'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show', 'act'), act ? 6000 : 2200);
}
function setTop(html) { topEl.innerHTML = html; }
function setTab(tab) { $$('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === tab)); }
function setBodyKind(kind) { document.body.classList.toggle('apo', kind === 'a'); document.body.classList.toggle('ext', kind === 'x'); }
window.addEventListener('scroll', () => topEl.classList.toggle('scrolled', scrollY > 4), { passive: true });
function openDlg(html, bind) {
  dlg.innerHTML = `<div class="dlg">${html}</div>`;
  if (!dlg.open) dlg.showModal();
  bind && bind(dlg);
  $$('[data-close]', dlg).forEach(b => b.onclick = () => dlg.close());
}
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

/* ---------------- Router ---------------- */
function route() {
  closeSheet();
  if (dlg.open) dlg.close();
  // Zurück erkennen: jeder Verlaufseintrag bekommt eine laufende Nummer
  const st = history.state; let back = false;
  if (st && typeof st.i === 'number') { back = st.i < navIdx; navIdx = st.i; } else { navIdx++; history.replaceState({ i: navIdx }, ''); }
  curHash = location.hash;
  const quiet = quietRoute; quietRoute = false;
  const dir = back ? 'fade' : (navDir || 'fade'); navDir = '';
  const y = back ? (scrollMemo.get(curHash) || 0) : 0;
  if (!quiet) window.scrollTo(0, 0);
  stopAutoRead(); Calm.route(); Speak.onRoute();
  const res = dispatch();
  Promise.resolve(res).then(() => { if (y) scrollTo(0, y); if (!quiet) playIn(dir); }).catch(() => {});
}
function dispatch() {
  const h = decodeURIComponent(location.hash.slice(1) || '/');
  const p = h.split('/').filter(Boolean);
  if (p[0] === 'b' && BOOK[p[1]]) return viewBook(BOOK[p[1]]);
  if (p[0] === 'r' && BOOK[p[1]]) { const vs = (p[3] || '').split('-'); return viewReader(BOOK[p[1]], +p[2] || 1, +vs[0] || 0, +vs[1] || 0, p[4] || ''); }
  if (p[0] === 'plaene') return viewPlans();
  if (p[0] === 'plan') return viewPlan(p[1]);
  if (p[0] === 'gebet') return viewPrayers();
  if (p[0] === 'lieblinge') return viewFavs();
  if (p[0] === 'karten') return viewCards();
  if (p[0] === 'karte') return viewCard(p[1]);
  if (p[0] === 'lernen') return viewLearn();
  if (p[0] === 'vgl' && BOOK[p[1]]) return viewCompare(p[1], +p[2] || 1, p[3] || '');
  if (p[0] === 'wege') return viewPaths();
  if (p[0] === 'weg' && p[1]) return p[2] ? viewStation(p[1], +p[2]) : viewPath(p[1]);
  if (p[0] === 'zeit') return p[1] ? viewEpoch(p[1]) : viewZeit();
  if (p[0] === 'register') return viewRegister();
  if (p[0] === 'reg' && p[1]) return viewRegEntry(p[1]);
  if (p[0] === 'einf' && BOOK[p[1]]) return viewIntro(p[1]);
  if (p[0] === 'lesen') { const l = S.last && BOOK[S.last.bk] ? S.last : { bk: 'GEN', ch: 1 }; location.replace(readerHref(BOOK[l.bk], l.ch)); return; }
  if (p[0] === 'markierungen') return viewMarks();
  if (p[0] === 'suche') return viewSearch();
  if (p[0] === 'mehr') return viewMore();
  if (p[0] === 'quellen') return viewSources();
  return viewHome();
}
window.addEventListener('hashchange', route);

/* ---------------- Übersicht ---------------- */
const SEGS = [['AT', 'Altes Testament'], ['NT', 'Neues Testament'], ['APO', 'Apokryphen'], ['EXT', 'Außerkanonisch']];
function segBooks(seg) {
  if (seg === 'AT') return CAT.canon.filter(b => b.t === 'AT');
  if (seg === 'NT') return CAT.canon.filter(b => b.t === 'NT');
  if (seg === 'APO') return CAT.apo;
  return CAT.extra;
}
const favColor = (book, ch) => { const v = S.fav[ckey(book, ch)]; return v === undefined ? null : FAV_COLORS[v] || FAV_COLORS[0]; };
function favCount(book) { let n = 0; for (let c = 1; c <= book.chapters; c++) if (S.fav[ckey(book, c)] !== undefined) n++; return n; }
function mosaic(book) {
  let s = '';
  for (let c = 1; c <= book.chapters; c++) { const fc = favColor(book, c); s += `<i class="${S.read[ckey(book, c)] ? 'r' : ''}${fc ? ' f' : ''}"${fc ? ` style="--fc:${fc}"` : ''}></i>`; }
  return `<span class="mosaic" aria-hidden="true">${s}</span>`;
}
function bookRow(b) {
  const n = readCount(b);
  const badge = b.kind === 'x' ? (b.chapters ? '<span class="tag-en">EN</span>' : '<span class="tag-miss">nur Einführung</span>') : '';
  const fn = b.chapters ? favCount(b) : 0;
  const ct = b.chapters ? `${fn ? `<span class="bfav" title="Lieblingskapitel">${I.star}${fn}</span>` : ''}${n}/${b.chapters}` : '';
  return `<a class="book ${b.chapters && n === b.chapters ? 'done' : ''}" href="${bookHref(b)}">
    <span class="nm">${b.kind !== 'x' ? ageDot(srcOf(b).tr) : ''}${esc(b.name)}${b.sub && b.kind !== 'x' ? `<em>${esc(b.sub)}</em>` : ''}${badge}</span>
    <span class="ct">${ct}</span>${b.chapters ? mosaic(b) : ''}</a>`;
}
function viewHome() {
  setTab('home'); setBodyKind(S.set.seg === 'APO' ? 'a' : S.set.seg === 'EXT' ? 'x' : 'c');
  setTop(`<h1>Bibel</h1><button class="iconbtn" id="jumpbtn" aria-label="Gehe zu Buch und Kapitel">${I.jump}</button>`);
  if (S.plans.length && !PLANS) loadPlans().then(() => { if (!location.hash || location.hash === '#/') viewHome(); }).catch(() => {});
  if (Object.keys(S.paths).length && !PATHS) loadPaths().then(() => { if (!location.hash || location.hash === '#/') viewHome(); }).catch(() => {});
  const seg = S.set.seg;
  const books = segBooks(seg);
  const tot = books.reduce((a, b) => a + b.chapters, 0), rd = books.reduce((a, b) => a + readCount(b), 0);
  let html = '';
  if (S.last && BOOK[S.last.bk]) {
    const b = BOOK[S.last.bk];
    html += `<a class="resume" href="${readerHref(b, S.last.ch)}"><div><b>${esc(b.name)} ${esc(chLabel(b, S.last.ch))}</b><span>Weiterlesen</span></div>${I.next}</a>`;
  }
  html += backupBanner() + histHtml() + rhythmHtml() + plansHomeHtml() + cardsHomeHtml() + pathsHomeHtml() + `<div class="shortcuts"><a href="#/plaene">${I.cal}Pläne${S.plans.length ? ' · ' + S.plans.length : ''}</a><a href="#/karten">${I.cards}Verse${S.cards.length ? ' · ' + activeCards().length : ''}</a><a href="#/wege">${I.path}Lesewege</a><a href="#/zeit">${I.time}Zeitleiste</a><a href="#/register">${I.people}Personen und Orte</a><a href="#/lieblinge">${I.star}Lieblinge${Object.keys(S.fav).length ? ' · ' + Object.keys(S.fav).length : ''}</a><a href="#/gebet">${I.pray}Gebete${openPrayers().length ? ' · ' + openPrayers().length : ''}</a></div>`;
  html += `<div class="seg" role="tablist">${SEGS.map(([k, n]) => `<button class="chip ${k === seg ? 'on' : ''}" data-seg="${k}" role="tab" aria-selected="${k === seg}">${n}</button>`).join('')}</div>`;
  html += `<div class="tally"><strong>${rd}</strong> von ${tot} Kapiteln gelesen</div><div class="bar"><i style="width:${tot ? (100 * rd / tot).toFixed(1) : 0}%"></i></div>`;
  if (seg !== 'EXT') html += `<p class="agelegend">${ageDot('eu')}heutige Übersetzung (EÜ 2016)<br>${ageDot('lut')}ältere Übersetzung (1905–1951), schwerer zu lesen${euMeta() ? '' : '<br><span class="muted">Mit der Einheitsübersetzung (Mehr → Einheitsübersetzung) werden die Bücher grün.</span>'}</p>`;
  if (seg === 'APO') {
    const apoTxt = euMeta() ? CAT.apoIntro.replace(/Text hier: Menge-Bibel 1939\.?/, 'Text hier: Einheitsübersetzung (Gebet Manasses: Menge-Bibel 1939).') : CAT.apoIntro;
    html += `<p class="grpdesc">${esc(apoTxt)}</p>` + books.map(bookRow).join('');
  } else if (seg === 'EXT') {
    html += `<p class="grpdesc">Schriften aus dem Umfeld der Bibel, die aus unterschiedlichen Gründen nicht in den Kanon aufgenommen wurden. Jede Schrift hat eine kurze Einführung: worum es geht, wann sie entstand und warum sie draußen blieb. Die Texte liegen in gemeinfreien <b>englischen</b> Übersetzungen vor – gemeinfreie deutsche waren nicht greifbar.</p>`;
    CAT.extraGroups.forEach((g, gi) => {
      const bs = books.filter(b => b.group === gi);
      html += `<div class="grp"><h2>${esc(g.name)}</h2></div><p class="grpdesc">${esc(g.desc)}</p>` + bs.map(bookRow).join('');
    });
  } else {
    let cur = null;
    books.forEach(b => {
      if (b.group !== cur) {
        cur = b.group;
        const gb = books.filter(x => x.group === cur);
        html += `<div class="grp"><h2>${esc(cur)}</h2><span>${gb.reduce((a, x) => a + readCount(x), 0)}/${gb.reduce((a, x) => a + x.chapters, 0)}</span></div>`;
      }
      html += bookRow(b);
    });
  }
  view.innerHTML = html;
  $$('[data-seg]', view).forEach(b => b.onclick = () => { S.set.seg = b.dataset.seg; save(); viewHome(); });
  $('#jumpbtn').onclick = jumpDialog;
  const rh = $('#rhythm'); if (rh) rh.onclick = goalDialog;
  bindPlansHome(view);
  bindBackupBanner(view);
  bindHist(view);
}

/* ---------------- Buchseite ---------------- */
let editMode = false;
function viewBook(book) {
  setTab('home'); setBodyKind(book.kind);
  setTop(`<button class="iconbtn" onclick="history.length>1?history.back():location.hash='#/'" aria-label="Zurück">${I.back}</button><h1>${esc(book.name)}</h1>`);
  let html = '';
  const sub = book.kind === 'c' ? [book.sub, book.t === 'AT' ? 'Altes Testament' : 'Neues Testament', book.group].filter(Boolean).join(', ')
    : book.kind === 'a' ? [book.sub, 'Apokryphen (Text: Menge 1939)'].filter(Boolean).join(', ') : book.sub;
  if (sub) html += `<p class="booksub">${esc(sub)}</p>`;
  if (!INTRO) loadIntro().then(() => { if (location.hash === bookHref(book)) viewBook(book); }).catch(() => {});
  html += introTeaser(book);
  if (book.kind === 'x') {
    html += `<div class="introcard"><h3>Worum es geht</h3><p>${esc(book.intro)}</p><h3>Warum nicht in der Bibel?</h3><p>${esc(book.canon)}</p>
      ${book.note ? `<p class="src"><b>${esc(book.note)}</b></p>` : `<p class="src">Textgrundlage: ${esc(book.tr)}</p>`}</div>`;
  }
  if (book.chapters) {
    const n = readCount(book);
    html += `<div class="toggle-row"><button class="btn ${editMode ? 'pri' : ''}" id="edit">${I.check}${editMode ? 'Fertig' : 'Abhaken'}</button>
      ${editMode ? `<button class="btn" id="all">Alle gelesen</button><button class="btn warn" id="none">Zurücksetzen</button>` : `<span class="muted">${n} von ${book.chapters} gelesen</span>`}</div>`;
    if (editMode) html += `<p class="edit-hint">Tippe Kapitel an, um sie als gelesen oder ungelesen zu markieren.</p>`;
    html += `<div class="chgrid">`;
    for (let c = 1; c <= book.chapters; c++) {
      const r = S.read[ckey(book, c)] ? 'r' : '', cur = S.last && S.last.bk === book.key && S.last.ch === c ? 'cur' : '';
      const lab = chLabel(book, c), long = lab.length > 4;
      const fc = favColor(book, c), fa = fc ? ` fav" style="--fc:${fc}` : '';
      const fs = fc ? `<i class="fs" aria-hidden="true">${I.star}</i>` : '';
      html += editMode ? `<button class="${r}${fa}" data-ch="${c}"><span class="${long ? 'lab' : ''}">${esc(lab)}</span>${fs}</button>`
        : `<a class="${r} ${cur}${fa}" href="${readerHref(book, c)}" aria-label="Kapitel ${esc(lab)}${r ? ', gelesen' : ''}${fc ? ', Lieblingskapitel' : ''}"><span class="${long ? 'lab' : ''}">${esc(lab)}</span>${fs}</a>`;
    }
    html += `</div>`;
  }
  view.innerHTML = html;
  const e = $('#edit'); if (e) e.onclick = () => { editMode = !editMode; viewBook(book); };
  const all = $('#all'); if (all) all.onclick = () => { for (let c = 1; c <= book.chapters; c++) S.read[ckey(book, c)] ||= today(); save(); afterReadChange(); viewBook(book); };
  const none = $('#none'); if (none) none.onclick = () => { undoable(`Gelesen-Markierungen in ${book.name} entfernt`, () => { for (let c = 1; c <= book.chapters; c++) delete S.read[ckey(book, c)]; }); refreshView(); };
  $$('[data-ch]', view).forEach(b => b.onclick = () => {
    const k = ckey(book, +b.dataset.ch);
    if (S.read[k]) delete S.read[k]; else S.read[k] = today();
    b.classList.toggle('r', !!S.read[k]); save(); afterReadChange();
  });
}

/* ---------------- Leser ---------------- */
let R = null; // aktueller Lesezustand
function verseHtml(book, ch, i, text) {
  const v = i + 1, k = vkey(book, ch, v), m = S.marks[k] || {};
  // Worterklärungen {…} werden zum Symbol, HERR wird zu Herr in Kapitälchen
  const parts = text.split(/(\{[^}]*\})/);
  const plain = s => esc(s).replace(/\bHERR(N?)\b/g, (m, n) => `H<span class="sc">err${n ? 'n' : ''}</span>`);
  const eids = entIds(book, ch, v);   // antippbare Namen (Einstellung „Namen im Text“, Luther 1912 und EÜ)
  const t = parts.map((seg, i) => {
    if (seg.startsWith('{') && seg.endsWith('}')) return `<button class="fnm" data-fn="${esc(seg.slice(1, -1))}" aria-label="Worterklärung">${I.fn}</button>`;
    const s2 = parts[i + 1] && parts[i + 1].startsWith('{') ? seg.replace(/\s+$/, '') : seg;
    const pcs = eids ? entSplit(s2, eids) : null;
    return pcs ? pcs.map(c => c.id ? `<span class="ent" data-e="${esc(c.id)}" role="button" tabindex="0">${plain(c.t)}</span>` : plain(c.t)).join('') : plain(s2);
  }).join('');
  const hideNum = S.set.vnum === 'aus' || (v === 1 && book.kind !== 'x');
  let extra = '';
  let tags = (m.t || []).filter(id => S.tags[id]);
  // Themen-Etikett nur am Ende einer zusammenhängenden Gruppe anzeigen
  const nx = (S.marks[vkey(book, ch, v + 1)] || {}).t || [];
  if (tags.length && tags.every(id => nx.includes(id))) tags = [];
  if (tags.length || S.notes[k] || S.stars[k]) {
    extra = `<span class="vm">${S.stars[k] ? `<span class="star" title="Gemerkt">${I.star}</span>` : ''}${S.notes[k] ? `<span title="Notiz">${I.note}</span>` : ''}${tags.map(id => `<b style="background:${TAG_COLORS[S.tags[id].c] || TAG_COLORS[0]}">${esc(S.tags[id].n)}</b>`).join('')}</span>`;
  }
  const C = R && R.book === book && R.ch === ch ? R.chapters[ch - 1] : null;
  const eun = C && ((C.n && C.n[i]) || (C.x && C.x[i])) ? `<button class="fnm eunb" data-eun="${i}" aria-label="Anmerkung und Verweise der Einheitsübersetzung">${I.fn}</button>` : '';
  return `<span class="v ${m.c ? 'c' + m.c : ''}" data-v="${v}" id="v${v}">${hideNum ? '' : `<sup>${v}</sup>`}${t}${eun}</span>${extra} `;
}
async function viewReader(book, ch, focusV, focusV2, ctx) {
  setTab('read'); setBodyKind(book.kind); editMode = false;
  if (!book.chapters) { location.replace(bookHref(book)); return; }
  const src = srcOf(book);
  if (book.kind === 'x') await loadExtDe();
  const deBook = book.kind === 'x' && EXTDE && EXTDE.books[book.id] || null;
  const trShort = code => code === 'eu' ? 'EÜ' : trName(code);   // oben im Leser knapp, damit der Titel Platz hat
  const trBtn = book.kind === 'c' ? `<button class="chip" id="trbtn" aria-label="Übersetzung wechseln: ${esc(trName(src.tr))}">${ageDot(src.tr)}${esc(trShort(src.tr))}</button>`
    : book.kind === 'a' ? `<span class="chip" title="${esc(trName(src.tr))}">${ageDot(src.tr)}${esc(trShort(src.tr))}</span>`
    : deBook ? `<button class="chip" id="xdebtn" aria-label="Sprache wechseln: ${S.set.xde ? 'Deutsch (KI-Übertragung)' : 'Englisch'}">${S.set.xde ? 'Deutsch (KI)' : 'English'}</button>` : '';
  setTop(`<a class="iconbtn" href="${bookHref(book)}" aria-label="Kapitelübersicht">${I.grid}</a>
    <h1><button id="chpick" aria-label="Kapitel wählen">${esc(book.name)}${/^\d+$/.test(chLabel(book, ch)) ? ' ' + ch : ''}</button></h1>${trBtn}
    ${Speak.ok ? `<button class="iconbtn" id="ttsbtn" aria-label="Vorlesen">${I.speak}</button>` : ''}<button class="iconbtn" id="aa" aria-label="Darstellung">${I.aa}</button>`);
  view.innerHTML = `<div class="reader"><p class="muted">${fileCache.has(src.url) ? 'Lädt …' : 'Lädt ' + esc(book.kind === 'x' ? 'die außerkanonischen Schriften' : trName(src.tr)) + ' (beim ersten Mal einige MB, danach offline) …'}</p></div>`;
  let chapters;
  try { chapters = await chaptersOf(book); }
  catch (e) { view.innerHTML = `<div class="missing">Der Text konnte nicht geladen werden. Bist du offline? Lade die Übersetzung unter „Mehr → Offline speichern“, solange du online bist.</div>`; return; }
  const nCh = chapters.length;
  const entOK = book.kind === 'c' && (src.tr === 'lut' || src.tr === 'eu');   // Register: kanonische Bücher in Luther-1912-Zählung (EÜ ist darauf umgerechnet)
  if (entOK && S.set.ents) { try { await loadReg(); } catch (e) { /* ohne Register einfach ohne Namenslinks */ } }
  if (ch > nCh) ch = nCh;
  let C = chapters[ch - 1];
  const DE = deBook && S.set.xde ? deOf(book, ch) : null;
  if (DE) C = Object.assign({}, C, { v: C.v.map((t, i) => DE.v[i] || t), h: DE.h || C.h });
  if (ctx && !PLANS) { try { await loadPlans(); } catch (e) {} }
  const PC = planCtx(ctx, book, ch);
  R = { book, ch, nCh, chapters: DE ? chapters.map((c, i) => i === ch - 1 ? C : c) : chapters, sel: new Set(), ctx: PC ? ctx : '' };
  S.last = { bk: book.key, ch }; recordHist(book, ch); save();
  const isRead = !!S.read[ckey(book, ch)];
  const lab = chLabel(book, ch);
  const dc = book.kind !== 'x', num = /^\d+$/.test(lab) ? lab : lab.replace(/^(\D+)\s(\d+)$/, '$2');
  let html = `<div class="reader vn-${S.set.vnum || 'dezent'} ${dc ? 'dc' : ''} ${dc && num.length > 2 ? 'dcw' : ''} ${S.set.just ? 'just' : ''} ${S.set.wide ? 'wide' : ''} ${S.set.oneper || book.kind === 'x' ? 'oneper' : ''} ${book.kind === 'x' ? 'pre' : ''}" lang="${book.kind === 'x' && !DE ? 'en' : 'de'}">`;
  const fv = S.fav[ckey(book, ch)];
  html += `<button class="favstar ${fv !== undefined ? 'on' : ''}" id="favtop" aria-label="Lieblingskapitel" aria-pressed="${fv !== undefined}" ${fv !== undefined ? `style="--fc:${FAV_COLORS[fv] || FAV_COLORS[0]}"` : ''}>${I.star}</button>`;
  if (PC) html += `<a class="planbar" href="#/plan/${esc(PC.plan.id)}"><b>${esc(PC.plan.name)}</b> · Tag ${PC.d} · Kapitel ${PC.i + 1} von ${PC.chs.length}</a>`;
  if (ch === 1 && !PC) { if (!INTRO) loadIntro().then(() => { const h = $('.chhead', view); if (h && R && R.book === book && R.ch === 1 && !$('.introlink', view)) h.insertAdjacentHTML('beforebegin', introReaderLink(book)); }).catch(() => {}); else html += introReaderLink(book); }
  html += `<div class="chhead" aria-hidden="true">${esc(num)}</div>`;
  if (/^\D+\s\d+$/.test(lab)) html += `<div class="sect">${esc(lab.replace(/\s\d+$/, ''))}</div>`;
  if (C.h) html += `<div class="sect">${esc(C.h)}</div>`;
  if (DE) html += `<div class="kinote" role="note"><b>KI-Übertragung aus dem Englischen</b> – keine geprüfte Übersetzung. Grundlage ist die englische Fassung (${esc(deBook.base)}), nicht der Urtext. Fehler sind möglich. <a href="#/quellen">Mehr dazu</a></div>`;
  else if (book.kind === 'x') html += `<p class="trnote">Englischer Text · ${esc(book.tr)}${deBook && S.set.xde ? ' · für dieses Kapitel gibt es keine deutsche Übertragung' : ''}</p>`;
  if (book.kind === 'a') html += '';
  html += C.v.map((t, i) => {
    let pre = '';
    if (C.hs && C.hs[i]) pre += `<span class="peri">${esc(C.hs[i])}</span>`;
    else if (C.p && i && C.p.includes(i)) pre += '<span class="pbr"></span>';
    if (!t) return C.e ? pre + `<span class="v vgap" data-v="${i + 1}" id="v${i + 1}"><sup>${i + 1}</sup><span class="muted">${C.e[i] === '↑' ? '(im Vers davor enthalten)' : '(in der EÜ nicht enthalten)'}</span></span> ` : '';
    return pre + verseHtml(book, ch, i, t);
  }).join('');
  const euDiff = C.e ? C.e.map((e, i) => e && e !== '↑' && e !== `${ch},${i + 1}` ? `V. ${i + 1} = ${e}` : '').filter(Boolean) : [];
  html += `<div class="chend">${book.kind === 'a' ? `<p class="trnote" style="margin:0">Text: ${ageDot(src.tr)}${esc(trName(src.tr))}</p>` : ''}
    ${euDiff.length ? `<p class="trnote" style="margin:0">Verszahlen wie Luther 1912, damit Markierungen passen. In der Einheitsübersetzung: ${esc(euDiff.slice(0, 6).join(' · '))}${euDiff.length > 6 ? ` … (${euDiff.length} Verse)` : ''}</p>` : ''}
    <button class="btn hidden" id="chreg"></button>
    <button class="btn ${isRead ? 'done' : 'pri'}" id="markread">${I.check}${isRead ? 'Gelesen – rückgängig machen' : PC ? (PC.i < PC.chs.length - 1 ? 'Gelesen – weiter im Plan' : 'Gelesen – Tag abschließen') : 'Kapitel als gelesen markieren'}</button>
    <div class="toggle-row" style="justify-content:space-between">
      ${ch > 1 ? `<a class="btn" data-dir="prev" href="${readerHref(book, ch - 1)}">${I.back}${esc(chLabel(book, ch - 1))}</a>` : '<span></span>'}
      ${ch < nCh ? `<a class="btn" data-dir="next" href="${readerHref(book, ch + 1)}">${esc(chLabel(book, ch + 1))}${I.next}</a>` : nextBookLink(book)}
    </div></div></div>`;
  view.innerHTML = html;
  // im Plan: nächstes Kapitel des Tages, nach dem letzten zurück zum Plan
  const planNext = b4 => {
    const say = m => b4 ? undoToast(m, b4) : toast(m);
    if (PC.i < PC.chs.length - 1) { const nx = PC.chs[PC.i + 1]; say(`${book.short} ${lab} gelesen`); goChapter('next', readerHref(BOOK[nx.bk], nx.ch, 0, 0, R.ctx)); }
    else { say(PC.inst.done[PC.d] ? `Tag ${PC.d} fertig` : `${book.short} ${lab} gelesen`); location.hash = `#/plan/${PC.plan.id}`; }
  };
  $('#markread').onclick = async () => {
    const k = ckey(book, ch), btn = $('#markread');
    if (S.read[k] && PC && btn.classList.contains('pop')) { planNext(); return; }   // gerade automatisch abgehakt: weiter im Plan
    const b4 = snapS();
    if (S.read[k]) { delete S.read[k]; save(); await viewReader(book, ch, 0, 0, R.ctx); undoToast('Gelesen-Markierung entfernt', b4); return; }
    S.read[k] = today(); save(); stopAutoRead();
    const fresh = await afterReadChange(true);
    if (PC) { planNext(b4); return; }
    const msg = fresh.length === 1 ? `${book.short} ${lab} gelesen · Plan „${fresh[0].plan.name}“: Tag ${fresh[0].day} fertig` : fresh.length ? `${book.short} ${lab} gelesen · ${fresh.length} Plantage fertig` : `${ch < nCh ? book.short : book.name} ${lab} gelesen`;
    undoToast(msg, b4);
    if (ch < nCh) goChapter('next', readerHref(book, ch + 1)); else viewReader(book, ch);
  };
  $$('[data-dir]', view).forEach(a => a.onclick = () => { navDir = a.dataset.dir; });
  const tts = $('#ttsbtn'); if (tts) tts.onclick = () => Speak.topButton();
  $('#favtop').onclick = () => favTap(book, ch);
  $('#chpick').onclick = () => chapterPicker(book);
  $('#aa').onclick = displayDialog;
  const tb = $('#trbtn'); if (tb) tb.onclick = () => trDialog(() => viewReader(book, ch));
  const xb = $('#xdebtn'); if (xb) xb.onclick = () => { S.set.xde = !S.set.xde; save(); viewReader(book, ch, 0, 0, R.ctx); };
  $$('.v', view).forEach(el => el.onclick = () => toggleSel(+el.dataset.v));
  $$('.ent', view).forEach(el => {
    const open = e => { e.stopPropagation(); e.preventDefault(); entDialog(el.dataset.e); };
    el.onclick = open;
    el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') open(e); };
  });
  if (entOK) loadReg().then(() => {
    const n = chRegCount(book, ch), b = $('#chreg');
    if (R && R.book === book && R.ch === ch && n && b) { b.textContent = `Personen und Orte in diesem Kapitel (${n})`; b.classList.remove('hidden'); b.onclick = () => chRegDialog(book, ch); }
  }).catch(() => {});
  $$('.eunb', view).forEach(b => b.onclick = e => { e.stopPropagation(); euNoteDialog(book, ch, +b.dataset.eun); });
  $$('.fnm:not(.eunb)', view).forEach(b => b.onclick = e => {
    e.stopPropagation();
    const v = +b.closest('.v').dataset.v;
    openDlg(`<h3>Worterklärung zu ${esc(refText(book, ch, v))}</h3><p class="fnt">${esc(b.dataset.fn)}</p><div class="row"><button class="btn" data-close>Schließen</button></div>`);
  });
  setupAutoRead(book, ch, C, PC);
  Speak.onReader();
  if (focusV) {
    const el = $('#v' + focusV);
    if (el) { el.scrollIntoView({ block: 'center' }); for (let v = focusV; v <= (focusV2 || focusV); v++) { const e = $('#v' + v); if (e) e.classList.add('flash'); } }
  }
}
// Lieblingskapitel: ein Tippen markiert, ein weiteres Tippen öffnet Farbwahl und Entfernen
function favTap(book, ch) {
  const k = ckey(book, ch);
  if (S.fav[k] === undefined) { S.fav[k] = S.set.favc || 0; save(); paintFav(book, ch); toast('Lieblingskapitel – zum Ändern der Farbe den Stern nochmal antippen'); }
  else favDialog(book, ch);
}
function paintFav(book, ch) {
  const b = $('#favtop'); if (!b) return; const v = S.fav[ckey(book, ch)];
  b.classList.toggle('on', v !== undefined); b.setAttribute('aria-pressed', v !== undefined);
  if (v !== undefined) b.style.setProperty('--fc', FAV_COLORS[v] || FAV_COLORS[0]); else b.style.removeProperty('--fc');
}
function favDialog(book, ch) {
  const k = ckey(book, ch);
  openDlg(`<h3>Lieblingskapitel</h3><p class="muted">${esc(book.name)} ${esc(chLabel(book, ch))}</p>
    <div class="colors">${FAV_COLORS.map((c, i) => `<button style="background:${c}" class="${S.fav[k] === i ? 'on' : ''}" data-col="${i}" aria-label="${FAV_NAMES[i]}"></button>`).join('')}</div>
    <div class="row"><button class="btn warn" id="funfav">Entfernen</button><button class="btn pri" data-close>Fertig</button></div>`, d => {
    $$('[data-col]', d).forEach(b => b.onclick = () => {
      S.fav[k] = +b.dataset.col; S.set.favc = S.fav[k]; save(); paintFav(book, ch);
      $$('[data-col]', d).forEach(x => x.classList.toggle('on', x === b));
    });
    $('#funfav', d).onclick = () => { dlg.close(); undoable('Aus den Lieblingen entfernt', () => { delete S.fav[k]; }); paintFav(book, ch); if (location.hash === '#/lieblinge') refreshView(); };
  });
}
function nextBookLink(book) {
  const list = book.kind === 'c' ? CAT.canon : book.kind === 'a' ? CAT.apo : CAT.extra.filter(b => b.chapters);
  const i = list.indexOf(book), nb = list[i + 1];
  return nb ? `<a class="btn" href="${readerHref(nb, 1)}">${esc(nb.name)}${I.next}</a>` : '<span></span>';
}
/* ---------------- Komfort: Rückgängig, Verlauf, automatisch abhaken, ruhiger Lesemodus, Übergänge ---------------- */
// Rückgängig: Zustand vor einer Änderung merken, im Hinweis „Rückgängig“ anbieten
const snapS = () => JSON.stringify(S);
function undoToast(msg, before) {
  toast(msg, { label: 'Rückgängig', fn: () => { S = normalizeState(JSON.parse(before)); saveNow(); applySettings(); refreshView(); toast('Rückgängig gemacht'); } });
}
function undoable(msg, fn) { const b = snapS(); fn(); save(); undoToast(msg, b); }
// Aktuelle Seite neu zeichnen, ohne Sprung nach oben und ohne Einblend-Animation
function refreshView() {
  const y = scrollY;
  if (R && location.hash.startsWith('#/r/')) { viewReader(R.book, R.ch, 0, 0, R.ctx).then(() => scrollTo(0, y)); return; }
  quietRoute = true; route(); scrollTo(0, y);
}

// Verlauf der zuletzt geöffneten Kapitel
function recordHist(book, ch) {
  const h = S.hist.filter(x => !(x.bk === book.key && x.ch === ch));
  h.unshift({ bk: book.key, ch, t: Date.now() });
  S.hist = h.slice(0, 30);
}
const histLabel = x => `${BOOK[x.bk].short} ${chLabel(BOOK[x.bk], x.ch)}`;
function histHtml() {
  const h = S.hist.filter(x => BOOK[x.bk]).slice(1, 9);
  if (!h.length) return '';
  return `<div class="hist"><span class="hlab">Zuletzt</span><div class="hrow">${h.map(x => `<a class="chip ${S.read[`${x.bk}.${x.ch}`] ? 'hr' : ''}" href="${readerHref(BOOK[x.bk], x.ch)}">${esc(histLabel(x))}</a>`).join('')}${S.hist.length > 9 ? '<button class="chip" id="histall">Alle</button>' : ''}</div></div>`;
}
function relTime(t) {
  const m = Math.round((Date.now() - t) / 6e4);
  if (m < 2) return 'gerade eben'; if (m < 60) return `vor ${m} Min.`;
  const h = Math.round(m / 60); if (h < 24) return `vor ${h} Std.`;
  const d = Math.round(h / 24); return d === 1 ? 'gestern' : `vor ${d} Tagen`;
}
function histDialog() {
  const h = S.hist.filter(x => BOOK[x.bk]);
  openDlg(`<h3>Verlauf</h3><div class="histlist">${h.map(x => `<a href="${readerHref(BOOK[x.bk], x.ch)}"><b>${esc(BOOK[x.bk].name)} ${esc(chLabel(BOOK[x.bk], x.ch))}</b><span>${S.read[`${x.bk}.${x.ch}`] ? I.check : ''}${esc(relTime(x.t))}</span></a>`).join('')}</div>
    <div class="row"><button class="btn" id="histclr">Verlauf leeren</button><button class="btn" data-close>Schließen</button></div>`, d => {
    $$('.histlist a', d).forEach(a => a.onclick = () => dlg.close());
    $('#histclr', d).onclick = () => { dlg.close(); undoable('Verlauf geleert', () => { S.hist = S.hist.slice(0, 1); }); refreshView(); };
  });
}
function bindHist(root) { const b = $('#histall', root); if (b) b.onclick = histDialog; }

// Automatisch abhaken: Kapitelende ist sichtbar und du warst lange genug im Kapitel (ein Viertel der geschätzten Lesezeit, 8–90 s)
let autoObs = null, autoTimer = null;
function stopAutoRead() { if (autoObs) { autoObs.disconnect(); autoObs = null; } clearInterval(autoTimer); autoTimer = null; }
// Erst wenn das Kapitelende in die obere Bildschirmhälfte gescrollt ist (oder die Seite ganz unten ist) und
// danach genug Zeit für den noch sichtbaren Text vergangen ist (halbe Lesezeit bei 250 Wörtern/Min., 3–25 s).
function setupAutoRead(book, ch, C, PC) {
  stopAutoRead();
  // schon gelesen: bis zum Ende lesen zählt für den Lesestreifen (unabhängig von „Automatisch abhaken“)
  const again = !!S.read[ckey(book, ch)];
  if (!again && !S.set.autoread) return;
  const end = $('#markread'); if (!end) return;
  const words = C.v.join(' ').split(/\s+/).length, need = Math.min(90, Math.max(8, words / 250 * 60 * 0.25)) * 1000, t0 = Date.now();
  let since = 0, wait = 0;
  const check = () => {
    if (!R || R.book !== book || R.ch !== ch || !end.isConnected || document.visibilityState !== 'visible') { if (!end.isConnected) stopAutoRead(); return; }
    const H = innerHeight, r = end.getBoundingClientRect();
    const atBottom = scrollY + H >= document.documentElement.scrollHeight - 30;
    if (!(r.top < H * 0.55 || (atBottom && r.top < H))) { since = 0; return; }
    if (!since) {   // jetzt am Ende: so lange warten, wie der noch sichtbare Text etwa braucht
      since = Date.now(); let w = 0;
      $$('.v', view).forEach(v => { const b = v.getBoundingClientRect(); if (b.bottom > 0 && b.top < H) w += v.textContent.split(/\s+/).length; });
      wait = Math.min(25000, Math.max(3000, w / 250 * 60000 * 0.5));
    }
    if (Date.now() - since < wait || Date.now() - t0 < need) return;
    stopAutoRead();
    if (again) { if (S.read[ckey(book, ch)]) recordReread(book, ch); }
    else if (!S.read[ckey(book, ch)]) autoMark(book, ch, PC);
  };
  autoTimer = setInterval(check, 600);
}
async function autoMark(book, ch, PC, how) {
  stopAutoRead();
  const before = snapS();
  S.read[ckey(book, ch)] = today(); save();
  const b = $('#markread');
  if (b) { b.className = 'btn done pop'; b.innerHTML = I.check + (PC ? (PC.i < PC.chs.length - 1 ? 'Gelesen – weiter im Plan' : 'Gelesen – zurück zum Plan') : 'Gelesen – rückgängig machen'); }
  const fresh = await afterReadChange(true);
  const lab = chLabel(book, ch);
  undoToast(fresh.length === 1 ? `${book.short} ${lab} abgehakt · Plan „${fresh[0].plan.name}“: Tag ${fresh[0].day} fertig` : fresh.length ? `${book.short} ${lab} abgehakt · ${fresh.length} Plantage fertig` : `${book.short} ${lab} ${how || 'automatisch abgehakt'}`, before);
}

// Ruhiger Lesemodus: Bildschirm bleibt an (bis 15 Min. ohne Berührung), Leisten weichen beim Runterscrollen
const Calm = (() => {
  let lock = null, idle = null, lastY = scrollY, acc = 0;
  const reading = () => location.hash.startsWith('#/r/');
  async function want() {
    clearTimeout(idle);
    if (!S.set.wake || !reading() || document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return release();
    idle = setTimeout(release, 15 * 60e3);
    if (lock) return;
    try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch (e) { lock = null; }
  }
  function release() { clearTimeout(idle); if (lock) { lock.release().catch(() => {}); lock = null; } }
  function bars(show) { document.body.classList.toggle('immersive', !show); }
  function onScroll() {
    const y = scrollY, dy = y - lastY; lastY = y;
    if (!S.set.hidebars || !reading() || sheet.classList.contains('open')) { bars(true); return; }
    acc = Math.sign(dy) === Math.sign(acc) ? acc + dy : dy;
    const nearEnd = y + innerHeight >= document.documentElement.scrollHeight - 80;
    if (y < 60 || nearEnd || acc < -24) bars(true);
    else if (acc > 24) bars(false);
  }
  addEventListener('scroll', onScroll, { passive: true });
  ['touchstart', 'pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => { if (lock || S.set.wake) want(); }, { passive: true }));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') want(); });
  return { route() { bars(true); lastY = scrollY; acc = 0; want(); }, release, bars };
})();

// Übergänge: Richtung der nächsten Navigation (Kapitel vor/zurück), Scrollposition beim Zurückgehen wiederherstellen
let navDir = '', quietRoute = false;
const scrollMemo = new Map();
let navIdx = (history.state && history.state.i) || 0, curHash = location.hash;
addEventListener('scroll', () => { scrollMemo.set(curHash, scrollY); }, { passive: true });
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function goChapter(dir, href) { navDir = dir; location.hash = href; }
function playIn(dir) {
  if (reduceMotion()) return;
  view.classList.remove('anim-f', 'anim-l', 'anim-r'); void view.offsetWidth;
  view.classList.add(dir === 'next' ? 'anim-l' : dir === 'prev' ? 'anim-r' : 'anim-f');   // eigene Namen: „in-l“ ist schon die Beschriftung der Einführungsseite
}
// Wischen mit Mitziehen: der Text folgt dem Finger, ab 80 px blättert er um
let tx = 0, ty = 0, swiping = false;
view.addEventListener('touchstart', e => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; swiping = false; }, { passive: true });
view.addEventListener('touchmove', e => {
  if (!R || !location.hash.startsWith('#/r/') || sheet.classList.contains('open') || reduceMotion()) return;
  const dx = e.touches[0].clientX - tx, dy = e.touches[0].clientY - ty;
  if (!swiping && Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.6) swiping = true;
  if (!swiping) return;
  const blocked = (dx < 0 && R.ch >= R.nCh) || (dx > 0 && R.ch <= 1);
  const r = $('.reader', view); if (r) { r.style.transition = 'none'; r.style.transform = `translateX(${dx * (blocked ? 0.12 : 0.45)}px)`; r.style.opacity = String(1 - Math.min(0.35, Math.abs(dx) / 900)); }
}, { passive: true });
view.addEventListener('touchend', e => {
  const r = $('.reader', view);
  const reset = () => { if (r) { r.style.transition = 'transform .22s ease, opacity .22s ease'; r.style.transform = ''; r.style.opacity = ''; } };
  if (!R || !location.hash.startsWith('#/r/') || sheet.classList.contains('open')) { reset(); return; }
  const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
  const go = Math.abs(dx) > 80 && Math.abs(dy) < 60 && (swiping || Math.abs(dx) > Math.abs(dy) * 1.6);
  if (go && dx < 0 && R.ch < R.nCh) { if (r && !reduceMotion()) { r.style.transition = 'transform .14s ease-in, opacity .14s'; r.style.transform = 'translateX(-38%)'; r.style.opacity = '0'; } setTimeout(() => goChapter('next', readerHref(R.book, R.ch + 1, 0, 0, R.ctx && planCtx(R.ctx, R.book, R.ch + 1) ? R.ctx : '')), reduceMotion() ? 0 : 120); }
  else if (go && dx > 0 && R.ch > 1) { if (r && !reduceMotion()) { r.style.transition = 'transform .14s ease-in, opacity .14s'; r.style.transform = 'translateX(38%)'; r.style.opacity = '0'; } setTimeout(() => goChapter('prev', readerHref(R.book, R.ch - 1, 0, 0, R.ctx && planCtx(R.ctx, R.book, R.ch - 1) ? R.ctx : '')), reduceMotion() ? 0 : 120); }
  else reset();
  swiping = false;
}, { passive: true });

function chapterPicker(book) {
  let s = '';
  for (let c = 1; c <= (R ? R.nCh : book.chapters); c++) { const l = chLabel(book, c), fc = favColor(book, c); s += `<button class="${S.read[ckey(book, c)] ? 'r' : ''} ${l.length > 4 ? 'lab' : ''}${fc ? ' fav' : ''}" ${fc ? `style="--fc:${fc}"` : ''} data-c="${c}">${esc(l)}</button>`; }
  openDlg(`<h3>${esc(book.name)}</h3><div class="picker">${s}</div><div class="row"><button class="btn" id="gojump">${I.jump}Gehe zu …</button><a class="btn" href="${bookHref(book)}">Buchübersicht</a><button class="btn" data-close>Schließen</button></div>`, d => {
    $('#gojump', d).onclick = () => { dlg.close(); jumpDialog(); };
    $$('[data-c]', d).forEach(b => b.onclick = () => { dlg.close(); location.hash = readerHref(book, +b.dataset.c); });
  });
}
function trDialog(after) {
  openDlg(`<h3>Übersetzung</h3><div class="taglist">${trList().map(t => `<label><input type="radio" name="tr" value="${t.code}" ${t.code === S.set.tr ? 'checked' : ''}><span>${ageDot(t.code)}${esc(t.name)}<br><small class="muted">${esc(t.long)}</small></span></label>`).join('')}</div><p class="muted">Markierungen und Notizen hängen am Vers, nicht an der Übersetzung. Die Elberfelder zählt einige Verse anders (z. B. Maleachi 4).</p><div class="row"><button class="btn" data-close>Fertig</button></div>`, d => {
    $$('input[name=tr]', d).forEach(i => i.onchange = () => { S.set.tr = i.value; save(); dlg.close(); after && after(); });
  });
}
function displayDialog() {
  openDlg(`<h3>Darstellung</h3>
    <div class="set" style="border:0;padding:0"><h3>Schriftgröße</h3><div class="opts">${[16, 17, 19, 21, 23, 26].map(s => `<button class="chip ${S.set.size === s ? 'on' : ''}" data-size="${s}">${s}</button>`).join('')}</div></div>
    <div class="set"><h3>Zeilenabstand</h3><div class="opts">${[[1.5, 'Eng'], [1.72, 'Normal'], [1.95, 'Weit']].map(([v, n]) => `<button class="chip ${S.set.lh === v ? 'on' : ''}" data-lh="${v}">${n}</button>`).join('')}</div></div>
    <div class="set"><h3>Verse</h3><div class="opts"><button class="chip ${!S.set.oneper ? 'on' : ''}" data-op="0">Fließtext</button><button class="chip ${S.set.oneper ? 'on' : ''}" data-op="1">Jeder Vers neue Zeile</button></div></div>
    <div class="set"><h3>Versnummern</h3><div class="opts">${[['dezent', 'Dezent'], ['normal', 'Kräftig'], ['aus', 'Aus']].map(([v, n]) => `<button class="chip ${(S.set.vnum || 'dezent') === v ? 'on' : ''}" data-vn="${v}">${n}</button>`).join('')}</div></div>
    <div class="set"><h3>Satz</h3><div class="opts"><button class="chip ${!S.set.just ? 'on' : ''}" data-ju="0">Linksbündig</button><button class="chip ${S.set.just ? 'on' : ''}" data-ju="1">Blocksatz</button><button class="chip ${S.set.wide ? 'on' : ''}" data-wi="${S.set.wide ? 0 : 1}">Breite Ränder</button></div></div>
    <div class="set"><h3>Namen im Text</h3><div class="opts"><button class="chip ${!S.set.ents ? 'on' : ''}" data-en="0">Aus</button><button class="chip ${S.set.ents ? 'on' : ''}" data-en="1">Antippbar</button></div><p class="muted" style="font-size:12.5px;margin:6px 0 0">Personen und Orte werden dezent unterstrichen; ein Tippen zeigt eine Kurzbeschreibung. In Luther 1912 und der Einheitsübersetzung – dort nur, wo der Name gleich geschrieben ist (also z. B. nicht bei „Hesekiel“/„Ezechiel“).</p></div>
    <div class="set"><h3>Lesen</h3><div class="opts">
      <button class="chip ${S.set.autoread ? 'on' : ''}" data-tg="autoread" aria-pressed="${S.set.autoread}">Automatisch abhaken</button>
      <button class="chip ${S.set.wake ? 'on' : ''}" data-tg="wake" aria-pressed="${S.set.wake}">Bildschirm bleibt an</button>
      <button class="chip ${S.set.hidebars ? 'on' : ''}" data-tg="hidebars" aria-pressed="${S.set.hidebars}">Leisten ausblenden</button></div>
      <p class="muted" style="font-size:12.5px;margin:6px 0 0">Abhaken: sobald du das Kapitelende erreichst und lange genug im Kapitel warst (mit „Rückgängig“). Bildschirm: bleibt beim Lesen an, nach 15 Minuten ohne Berührung wieder normal. Leisten: weichen beim Runterscrollen, kommen beim Hochscrollen zurück.</p></div>
    <div class="set"><h3>Design</h3><div class="opts">${[['auto', 'Automatisch'], ['light', 'Hell'], ['sepia', 'Sepia'], ['dark', 'Dunkel']].map(([v, n]) => `<button class="chip ${S.set.theme === v ? 'on' : ''}" data-th="${v}">${n}</button>`).join('')}</div></div>
    <div class="row"><button class="btn" data-close>Fertig</button></div>`, d => {
    const re = () => { save(); applySettings(); displayDialog(); if (R && location.hash.startsWith('#/r/')) rerenderReader(); };
    $$('[data-size]', d).forEach(b => b.onclick = () => { S.set.size = +b.dataset.size; re(); });
    $$('[data-lh]', d).forEach(b => b.onclick = () => { S.set.lh = +b.dataset.lh; re(); });
    $$('[data-op]', d).forEach(b => b.onclick = () => { S.set.oneper = b.dataset.op === '1'; re(); });
    $$('[data-th]', d).forEach(b => b.onclick = () => { S.set.theme = b.dataset.th; re(); });
    $$('[data-vn]', d).forEach(b => b.onclick = () => { S.set.vnum = b.dataset.vn; re(); });
    $$('[data-ju]', d).forEach(b => b.onclick = () => { S.set.just = b.dataset.ju === '1'; re(); });
    $$('[data-wi]', d).forEach(b => b.onclick = () => { S.set.wide = b.dataset.wi === '1'; re(); });
    $$('[data-en]', d).forEach(b => b.onclick = () => { S.set.ents = b.dataset.en === '1'; re(); });
    $$('[data-tg]', d).forEach(b => b.onclick = () => { const k = b.dataset.tg; S.set[k] = !S.set[k]; save(); displayDialog(); if (k === 'wake') Calm.route(); if (k === 'hidebars') Calm.bars(true); if (k === 'autoread' && R && location.hash.startsWith('#/r/')) setupAutoRead(R.book, R.ch, R.chapters[R.ch - 1], planCtx(R.ctx, R.book, R.ch)); });
  });
}
function rerenderReader() { if (R) { const y = scrollY; viewReader(R.book, R.ch, 0, 0, R.ctx).then(() => scrollTo(0, y)); } }

/* ---------------- Versauswahl & Aktionen ---------------- */
function toggleSel(v) {
  if (R.sel.has(v)) R.sel.delete(v); else R.sel.add(v);
  $$('.v', view).forEach(el => el.classList.toggle('sel', R.sel.has(+el.dataset.v)));
  R.sel.size ? openSheet() : closeSheet();
}
function selRange() { const a = [...R.sel].sort((x, y) => x - y); return { vs: a, ref: refText(R.book, R.ch, a[0], a[a.length - 1] === a[0] ? 0 : a[a.length - 1]) + (a.length > 1 && a[a.length - 1] - a[0] + 1 !== a.length ? ' (Auswahl)' : '') }; }
function selText() { const C = R.chapters[R.ch - 1]; return selRange().vs.map(v => (C.v[v - 1] || '').replace(/\{[^}]*\}/g, '').replace(/\s+/g, ' ').trim()).join(' '); }
function openSheet() {
  const { vs, ref } = selRange();
  const marks = vs.map(v => S.marks[vkey(R.book, R.ch, v)] || {});
  const c0 = marks.every(m => m.c === marks[0].c) ? marks[0].c : null;
  const starred = vs.every(v => S.stars[vkey(R.book, R.ch, v)]);
  sheet.innerHTML = `<div class="ref"><span>${esc(ref)}</span><button id="selx">Auswahl aufheben</button></div>
    <div class="swatches">${HL_SOLID.map((c, i) => `<button style="background:var(--hl${i + 1})" class="${c0 === i + 1 ? 'on' : ''}" data-c="${i + 1}" aria-label="${HL_NAMES[i]} markieren"></button>`).join('')}
      <button class="none" data-c="0" aria-label="Farbe entfernen">${I.x}</button></div>
    <div class="acts">
      <button id="a-tag">${I.tag}Thema</button>
      <button id="a-note">${I.note}Notiz</button>
      <button id="a-star">${I.star}${starred ? 'Gemerkt' : 'Merken'}</button>
      <button id="a-learn">${I.cards}Lernen</button>
      <button id="a-copy">${I.copy}Kopieren</button>
      <button id="a-pray">${I.pray}Gebet</button>
      ${R.book.kind === 'c' ? `<button id="a-cmp">${I.cmp}Vergleich</button>` : `<button id="a-share">${I.copy}Teilen</button>`}
      ${Speak.ok ? `<button id="a-tts">${I.speak}Vorlesen ab hier</button>` : ''}
    </div>`;
  sheet.classList.add('open');
  $('#selx').onclick = clearSel;
  $$('[data-c]', sheet).forEach(b => b.onclick = () => {
    const c = +b.dataset.c, b4 = snapS();
    vs.forEach(v => { const k = vkey(R.book, R.ch, v); const m = S.marks[k] || {}; m.c = c || undefined; touchMark(k, m, v); });
    save(); afterEdit(c ? 'Markiert' : 'Farbe entfernt', b4);
  });
  $('#a-tag').onclick = tagDialog;
  $('#a-note').onclick = noteDialog;
  $('#a-star').onclick = () => { const b4 = snapS(); vs.forEach(v => { const k = vkey(R.book, R.ch, v); if (starred) delete S.stars[k]; else S.stars[k] = Date.now(); }); save(); afterEdit(starred ? 'Nicht mehr gemerkt' : 'Gemerkt', starred ? b4 : null); };
  const tt = $('#a-tts'); if (tt) tt.onclick = () => { const v0 = vs[0]; clearSel(); Speak.start(v0 - 1); };
  $('#a-copy').onclick = () => copyOut(false);
  $('#a-learn').onclick = addCardFromSel;
  $('#a-pray').onclick = () => prayerDialog(null, { b: R.book.key, c: R.ch, v1: vs[0], v2: vs[vs.length - 1] !== vs[0] ? vs[vs.length - 1] : 0 });
  const cm = $('#a-cmp'); if (cm) cm.onclick = compareDialog;
  const sh = $('#a-share'); if (sh) sh.onclick = () => copyOut(true);
}
function touchMark(k, m, v) {
  const C = R.chapters[R.ch - 1];
  m.x = (C.v[v - 1] || '').replace(/\{[^}]*\}/g, '').replace(/\s+/g, ' ').trim().slice(0, 400);
  m.d = m.d || Date.now();
  if (!m.c && !(m.t && m.t.length)) delete S.marks[k]; else S.marks[k] = m;
}
function afterEdit(msg, before) { if (msg) { if (before) undoToast(msg, before); else toast(msg); } const keep = new Set(R.sel); const y = scrollY; viewReader(R.book, R.ch, 0, 0, R.ctx).then(() => { scrollTo(0, y); R.sel = keep; $$('.v', view).forEach(el => el.classList.toggle('sel', keep.has(+el.dataset.v))); keep.size && openSheet(); }); }
function clearSel() { if (R) R.sel.clear(); $$('.v.sel', view).forEach(el => el.classList.remove('sel')); closeSheet(); }
function closeSheet() { sheet.classList.remove('open'); }
async function copyOut(share) {
  const { ref } = selRange();
  const t = `„${selText()}“ – ${ref} (${R.book.kind === 'x' ? R.book.tr : trName(srcOf(R.book).tr)})`;
  if (share && navigator.share) { try { await navigator.share({ text: t }); } catch (e) {} return; }
  try { await navigator.clipboard.writeText(t); toast('Kopiert'); } catch (e) { openDlg(`<h3>Text</h3><textarea readonly>${esc(t)}</textarea><div class="row"><button class="btn" data-close>Schließen</button></div>`); }
}
function tagDialog() {
  const { vs, ref } = selRange();
  const has = id => vs.every(v => ((S.marks[vkey(R.book, R.ch, v)] || {}).t || []).includes(id));
  const ids = Object.keys(S.tags).sort((a, b) => S.tags[a].n.localeCompare(S.tags[b].n, 'de'));
  openDlg(`<h3>Thema für ${esc(ref)}</h3>
    <div class="taglist">${ids.length ? ids.map(id => `<label><input type="checkbox" data-id="${id}" ${has(id) ? 'checked' : ''}><span class="dot" style="background:${TAG_COLORS[S.tags[id].c]}"></span>${esc(S.tags[id].n)}</label>`).join('') : '<p class="muted">Noch keine Themen. Lege unten eins an, z. B. „Verheißungen“, „Gebet“ oder „Fragen“.</p>'}</div>
    <input type="text" id="newtag" placeholder="Neues Thema" maxlength="40">
    <div class="row"><button class="btn" id="addtag">Thema anlegen</button><button class="btn pri" id="savetags">Fertig</button></div>`, d => {
    $('#addtag', d).onclick = () => {
      const n = $('#newtag', d).value.trim(); if (!n) return;
      const id = 't' + Date.now().toString(36);
      S.tags[id] = { n, c: Object.keys(S.tags).length % TAG_COLORS.length };
      vs.forEach(v => { const k = vkey(R.book, R.ch, v); const m = S.marks[k] || {}; m.t = [...new Set([...(m.t || []), id])]; touchMark(k, m, v); });
      save(); tagDialog();
    };
    $('#newtag', d).onkeydown = e => { if (e.key === 'Enter') $('#addtag', d).click(); };
    $('#savetags', d).onclick = () => {
      const b4 = snapS();
      $$('input[data-id]', d).forEach(cb => {
        vs.forEach(v => {
          const k = vkey(R.book, R.ch, v); const m = S.marks[k] || {}; const set = new Set(m.t || []);
          cb.checked ? set.add(cb.dataset.id) : set.delete(cb.dataset.id);
          m.t = [...set]; if (!m.t.length) delete m.t; touchMark(k, m, v);
        });
      });
      save(); dlg.close(); afterEdit(b4 === snapS() ? '' : 'Themen gespeichert', b4 === snapS() ? null : b4);
    };
  });
}
function noteDialog() {
  const { vs, ref } = selRange();
  const k = vkey(R.book, R.ch, vs[0]);
  const n = S.notes[k] || {};
  openDlg(`<h3>Notiz zu ${esc(ref)}</h3><textarea id="nt" placeholder="Gedanken, Fragen, Querverweise …">${esc(n.t || '')}</textarea>
    <div class="row">${n.t ? '<button class="btn warn" id="ndel">Löschen</button>' : ''}<button class="btn" data-close>Abbrechen</button><button class="btn pri" id="nsave">Speichern</button></div>`, d => {
    setTimeout(() => $('#nt', d).focus(), 50);
    $('#nsave', d).onclick = () => {
      const t = $('#nt', d).value.trim(), b4 = snapS();
      if (t) S.notes[k] = { t, to: vs[vs.length - 1], x: selText().slice(0, 600), d: n.d || Date.now(), u: Date.now() }; else delete S.notes[k];
      save(); dlg.close(); afterEdit(t ? 'Notiz gespeichert' : 'Notiz gelöscht', b4);
    };
    const del = $('#ndel', d); if (del) del.onclick = () => { const b4 = snapS(); delete S.notes[k]; save(); dlg.close(); afterEdit('Notiz gelöscht', b4); };
  });
}
// Vergleich öffnet die eigene Seite (compare.js)
function compareDialog() {
  const { vs } = selRange(), a = vs[0], z = vs[vs.length - 1];
  clearSel();
  location.hash = `#/vgl/${encodeURIComponent(R.book.key)}/${R.ch}/${a}${z > a ? '-' + z : ''}`;
}

/* ---------------- Markierungen ---------------- */
let markFilter = 'all';
function collectEntries() {
  const keys = new Set([...Object.keys(S.marks), ...Object.keys(S.notes), ...Object.keys(S.stars)]);
  const list = [];
  keys.forEach(k => { const p = parseVKey(k); if (!p || !BOOK[p.bk]) return; list.push({ k, ...p, m: S.marks[k] || {}, n: S.notes[k], s: S.stars[k] }); });
  list.sort((a, b) => (ORDER[a.bk] - ORDER[b.bk]) || (a.ch - b.ch) || (a.v - b.v));
  return list;
}
function passes(e, f) {
  if (f === 'all') return true;
  if (f === 'notes') return !!e.n;
  if (f === 'stars') return !!e.s;
  if (f.startsWith('c')) return e.m.c === +f.slice(1);
  if (f.startsWith('t:')) return (e.m.t || []).includes(f.slice(2));
  return true;
}
function viewMarks() {
  setTab('marks'); setBodyKind('c');
  setTop(`<h1>Markiert</h1>`);
  const all = collectEntries();
  const tagIds = Object.keys(S.tags).filter(id => all.some(e => (e.m.t || []).includes(id)));
  const usedC = [1, 2, 3, 4, 5].filter(c => all.some(e => e.m.c === c));
  const chips = [['all', 'Alle'], ['notes', 'Notizen'], ['stars', 'Gemerkt'], ...usedC.map(c => ['c' + c, HL_NAMES[c - 1]]), ...tagIds.map(id => ['t:' + id, S.tags[id].n])];
  if (!chips.some(c => c[0] === markFilter)) markFilter = 'all';
  const list = all.filter(e => passes(e, markFilter));
  // aufeinanderfolgende Verse mit gleicher Markierung zusammenfassen
  const groups = [];
  list.forEach(e => {
    const g = groups[groups.length - 1];
    const sig = (e.m.c || 0) + '|' + (e.m.t || []).join(',') + '|' + (e.s ? 1 : 0);
    if (g && g.bk === e.bk && g.ch === e.ch && g.v2 + 1 === e.v && g.sig === sig && !e.n && !g.hasNoteAfter) { g.v2 = e.v; g.txt.push(e.m.x || ''); }
    else groups.push({ bk: e.bk, ch: e.ch, v1: e.v, v2: e.v, sig, m: e.m, n: e.n, s: e.s, txt: [e.m.x || (e.n && e.n.x) || ''] });
  });
  let html = `<div class="filters">${chips.map(([k, n]) => `<button class="chip ${k === markFilter ? 'on' : ''}" data-f="${esc(k)}">${esc(n)}</button>`).join('')}</div>`;
  if (!groups.length) html += `<p class="empty">${all.length ? 'Nichts in diesem Filter.' : 'Noch nichts markiert. Tippe beim Lesen auf einen Vers, um ihn farbig zu markieren, einem Thema zuzuordnen, eine Notiz zu schreiben oder ihn dir zu merken.'}</p>`;
  html += groups.map(g => {
    const b = BOOK[g.bk];
    const tags = (g.m.t || []).filter(id => S.tags[id]).map(id => `<b style="background:${TAG_COLORS[S.tags[id].c]}">${esc(S.tags[id].n)}</b>`).join('');
    return `<a class="item" href="${readerHref(b, g.ch, g.v1)}"><button class="ilearn" data-learn="${esc(g.bk)}|${g.ch}|${g.v1}|${g.v2}" aria-label="Als Verskarte lernen">${I.cards}</button><div class="r">${g.s ? `<span class="dot" style="background:var(--ochre)" title="Gemerkt"></span>` : ''}${esc(refText(b, g.ch, g.v1, g.n && g.n.to > g.v2 ? g.n.to : g.v2))}<span class="tags">${tags}</span></div>
      <div class="t ${g.m.c ? 'c' + g.m.c : ''}">${esc((g.n && g.n.x) || g.txt.join(' ') || '…')}</div>${g.n ? `<div class="n">${esc(g.n.t)}</div>` : ''}</a>`;
  }).join('');
  view.innerHTML = html;
  $$('[data-f]', view).forEach(b => b.onclick = () => { markFilter = b.dataset.f; viewMarks(); });
  $$('[data-learn]', view).forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); const [bk, ch, v1, v2] = b.dataset.learn.split('|'); addCardFromRef(bk, +ch, +v1, +v2 > +v1 ? +v2 : 0); });
}

/* ---------------- Suche ---------------- */
let searchState = { q: '', scope: 'BIB', results: null, token: 0 };
function viewSearch() {
  setTab('search'); setBodyKind('c');
  setTop(`<h1>Suche <small>${esc(trName(trEff(S.set.tr)))}</small></h1>`);
  const scopes = [['BIB', 'Bibel'], ['AT', 'AT'], ['NT', 'NT'], ['APO', 'Apokryphen'], ['EXT', 'Außerkanonisch (EN)']];
  view.innerHTML = `<form class="searchbox" id="sf"><input type="search" id="q" placeholder="Wort oder Satzteil, z. B. Barmherzigkeit" value="${esc(searchState.q)}" enterkeyhint="search" autocomplete="off"><button class="btn pri">Suchen</button></form>
    <div class="filters">${scopes.map(([k, n]) => `<button class="chip ${k === searchState.scope ? 'on' : ''}" data-s="${k}">${n}</button>`).join('')}</div>
    <div id="refhits"></div><div id="reghits"></div><div class="progress" id="prog"></div><div id="res"></div>`;
  $$('[data-s]', view).forEach(b => b.onclick = () => { searchState.scope = b.dataset.s; viewSearch(); if (searchState.q) runSearch(); });
  $('#sf').onsubmit = e => { e.preventDefault(); searchState.q = $('#q').value.trim(); showRefHits(searchState.q); runSearch(); };
  $('#q').addEventListener('input', () => { showRefHits($('#q').value); showRegHits($('#q').value); });
  showRefHits(searchState.q); showRegHits(searchState.q);
  if (searchState.results) renderResults(); else if (!searchState.q) setTimeout(() => $('#q') && $('#q').focus(), 60);
}
// Treffer für "Phil 2", "Röm 8,28", "1 Kor 13" … erscheinen über den Volltexttreffern
function refHitsHtml(hits) {
  let rows = hits.map(h => `<a class="refhit" href="${h.href}"><span><b>${esc(h.label)}</b><em>${esc(h.note || (h.kind === 'book' ? 'Kapitelübersicht' : h.v1 ? 'Stelle öffnen' : 'Kapitel lesen'))}</em></span>${I.next}</a>`);
  if (hits.length === 1 && hits[0].kind === 'book' && hits[0].book.chapters)
    rows.push(`<a class="refhit" href="${readerHref(hits[0].book, 1)}"><span><b>${esc(hits[0].book.name)} 1</b><em>Von vorn lesen</em></span>${I.next}</a>`);
  return rows.length ? `<div class="refhits"><div class="rh-h">Springen zu</div>${rows.join('')}</div>` : '';
}
function showRefHits(q) { const el = $('#refhits'); if (el) el.innerHTML = refHitsHtml(Refs.resolve(q)); }
// Schnellsprung von der Startseite und aus dem Kapitelwähler
function jumpDialog() {
  openDlg(`<h3>Gehe zu …</h3><form id="jf"><input type="text" id="jq" placeholder="z. B. Phil 2 oder Röm 8,28" autocomplete="off" autocapitalize="off" enterkeyhint="go" aria-label="Buch, Kapitel und Vers"></form>
    <div id="jh"><p class="muted">Buch, Kapitel und Vers eingeben: „Joh 3,16“, „1 Kor 13“, „Psalm 23“, „1. Mose 1“, auch Apokryphen und außerkanonische Schriften („Sir 2“, „Henoch 37“).</p></div>
    <div class="row"><button class="btn" data-close>Schließen</button></div>`, d => {
    const q = $('#jq', d), box = $('#jh', d);
    const upd = () => { const h = Refs.resolve(q.value); box.innerHTML = q.value.trim() ? (refHitsHtml(h) || '<p class="muted">Nichts gefunden. Probiere ein Kürzel wie „Röm“ oder den ganzen Buchnamen.</p>') : box.innerHTML; };
    q.addEventListener('input', upd);
    $('#jf', d).onsubmit = e => { e.preventDefault(); const h = Refs.resolve(q.value); if (h.length) { dlg.close(); location.hash = h[0].href; } else upd(); };
    box.addEventListener('click', e => { if (e.target.closest('a')) dlg.close(); });
    setTimeout(() => q.focus(), 60);
  });
}

async function runSearch() {
  const q = searchState.q; if (q.length < 2) { $('#prog').textContent = 'Bitte mindestens 2 Zeichen eingeben.'; return; }
  const tok = ++searchState.token;
  const sc = searchState.scope;
  const books = sc === 'BIB' ? CAT.canon : sc === 'AT' || sc === 'NT' ? CAT.canon.filter(b => b.t === sc) : sc === 'APO' ? CAT.apo : CAT.extra.filter(b => b.chapters);
  const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const res = []; let i = 0;
  for (const b of books) {
    if (tok !== searchState.token) return;
    const p = $('#prog'); if (p) p.textContent = `Durchsuche ${b.name} … (${++i}/${books.length})`;
    let chs; try { chs = await chaptersOf(b); } catch (e) { continue; }
    chs.forEach((C, ci) => C.v.forEach((t, vi) => { if (t && rx.test(t)) res.push({ bk: b.key, ch: ci + 1, v: vi + 1, t }); }));
  }
  if (tok !== searchState.token) return;
  searchState.results = res; renderResults();
}
function renderResults() {
  const res = searchState.results || [], q = searchState.q;
  const p = $('#prog'); if (!p) return;
  p.textContent = res.length ? `${res.length} Treffer${res.length > 400 ? ' – die ersten 400 werden angezeigt' : ''}` : searchState.scope === 'EXT' ? 'Keine Treffer. Diese Texte sind englisch – suche z. B. nach „wisdom“ statt „Weisheit“.' : 'Keine Treffer.';
  const rx = new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
  $('#res').innerHTML = res.slice(0, 400).map(r => {
    const b = BOOK[r.bk];
    return `<a class="item" href="${readerHref(b, r.ch, r.v)}"><div class="r">${esc(refText(b, r.ch, r.v))}</div><div class="t">${esc(r.t.replace(/\{([^}]*)\}/g, '($1)')).replace(rx, '<mark>$1</mark>')}</div></a>`;
  }).join('');
}

/* ---------------- Mehr ---------------- */
function dayCounts() {
  const m = {};
  Object.values(S.read).forEach(d => { if (typeof d === 'string') m[d] = (m[d] || 0) + 1; });
  Object.entries(S.days || {}).forEach(([d, ks]) => { m[d] = (m[d] || 0) + ks.length; });
  return m;
}
// Ein schon gelesenes Kapitel wurde heute erneut bis zum Ende gelesen
function recordReread(book, ch) {
  const t = today(), k = ckey(book, ch);
  if (S.read[k] === t) return false;   // heute ohnehin schon als gelesen gezählt
  const list = S.days[t] = S.days[t] || [];
  if (list.includes(k)) return false;
  const first = !dayCounts()[t];
  list.push(k); save();
  if (first) { const r = rhythm(); toast(`Wieder gelesen – zählt für heute · ${r.streak} ${r.streak === 1 ? 'Tag' : 'Tage'} in Folge`); }
  return true;
}
function streak(m) { let n = 0; const d = new Date(); if (!m[today()]) d.setDate(d.getDate() - 1); for (;;) { const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; if (m[k]) { n++; d.setDate(d.getDate() - 1); } else break; } return n; }
function heatmap(m) {
  const weeks = 18, d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - (weeks - 1) * 7);
  let s = '';
  for (let i = 0; i < weeks * 7; i++) {
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const n = m[k] || 0; const fut = d > new Date();
    s += `<i class="${fut ? '' : n >= 4 ? 'l3' : n >= 2 ? 'l2' : n ? 'l1' : ''}" title="${k}: ${n}" ${fut ? 'style="visibility:hidden"' : ''}></i>`;
    d.setDate(d.getDate() + 1);
  }
  return `<div class="heat">${s}</div>`;
}
/* ---------------- Lesestreifen und Wochenziel ---------------- */
function rhythm() {
  const m = dayCounts(), t = today();
  const days = Object.keys(m).sort(); let best = 0, run = 0, prev = null;
  days.forEach(k => { const d = new Date(k + 'T12:00:00'); run = prev && Math.round((d - prev) / 864e5) === 1 ? run + 1 : 1; prev = d; if (run > best) best = run; });
  const now = new Date(); now.setHours(12, 0, 0, 0);
  const mon = addDays(now, -((now.getDay() + 6) % 7));
  const week = [0, 1, 2, 3, 4, 5, 6].map(i => { const k = isoOf(addDays(mon, i)); return { k, n: m[k] || 0, now: k === t, future: k > t }; });
  return { m, streak: streak(m), best, week, weekCount: week.filter(w => w.n).length, total: days.length };
}
function rhythmHtml() {
  const r = rhythm(), goal = S.set.weekGoal || 0, reached = goal && r.weekCount >= goal;
  const L = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  return `<button class="rhythm" id="rhythm" aria-label="Lesestreifen: ${r.streak} Tage in Folge, ${r.weekCount} Lesetage diese Woche. Wochenziel ändern.">
    <span class="rh-top"><span class="rh-l"><strong>${r.streak}</strong>${r.streak === 1 ? 'Tag' : 'Tage'} in Folge</span>
    <span class="rh-g">${goal ? `${reached && r.weekCount > goal ? `${r.weekCount} Lesetage diese Woche · Ziel (${goal}) erreicht` : `${r.weekCount} von ${goal} Tagen diese Woche${reached ? ' · Ziel erreicht' : ''}`}` : `${r.weekCount} Lesetage diese Woche`}</span></span>
    <span class="rh-w">${r.week.map((w, i) => `<i class="${w.n ? 'on' : ''} ${w.now ? 'now' : ''} ${w.future ? 'fut' : ''}" title="${w.k}"><b>${L[i]}</b></i>`).join('')}</span></button>`;
}
function goalDialog() {
  const cur = S.set.weekGoal || 0, r = rhythm();
  openDlg(`<h3>Lesestreifen</h3><p class="muted">Gezählt wird jeder Tag, an dem du mindestens ein Kapitel als gelesen markierst oder ein schon gelesenes Kapitel erneut bis zum Ende liest. Heute noch nicht gelesen? Dann bleibt die Serie bis zum Abend bestehen.</p>
    <div class="statgrid" style="grid-template-columns:repeat(2,1fr)"><div><strong>${r.streak}</strong><span>Tage in Folge</span></div><div><strong>${r.best}</strong><span>längste Serie</span></div></div>
    <div class="set" style="border:0;padding:0"><h3>Wochenziel</h3><div class="opts">${[[0, 'Aus'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6'], [7, '7']].map(([v, n]) => `<button class="chip ${cur === v ? 'on' : ''}" data-g="${v}">${n}${v ? ' Tage' : ''}</button>`).join('')}</div></div>
    <div class="row"><button class="btn pri" data-close>Fertig</button></div>`, d => {
    $$('[data-g]', d).forEach(b => b.onclick = () => { S.set.weekGoal = +b.dataset.g; save(); dlg.close(); if (location.hash === '#/' || !location.hash) viewHome(); else if (location.hash === '#/mehr') viewMore(); });
  });
}

/* ---------------- Lieblingskapitel ---------------- */
let favFilter = 'all';
function viewFavs() {
  setTab('home'); setBodyKind('c');
  setTop(`<button class="iconbtn" onclick="history.length>1?history.back():location.hash='#/'" aria-label="Zurück">${I.back}</button><h1>Lieblinge</h1>`);
  const all = Object.entries(S.fav).map(([k, c]) => { const m = k.match(/^(.+)\.(\d+)$/); return m && BOOK[m[1]] ? { k, b: BOOK[m[1]], ch: +m[2], c } : null; }).filter(Boolean)
    .sort((a, b) => (ORDER[a.b.key] - ORDER[b.b.key]) || (a.ch - b.ch));
  const used = [...new Set(all.map(x => x.c))].sort((a, b) => a - b);
  if (favFilter !== 'all' && !used.includes(+favFilter)) favFilter = 'all';
  const list = favFilter === 'all' ? all : all.filter(x => x.c === +favFilter);
  let html = '';
  if (used.length > 1) html += `<div class="filters"><button class="chip ${favFilter === 'all' ? 'on' : ''}" data-f="all">Alle · ${all.length}</button>${used.map(c => `<button class="chip ${favFilter == c ? 'on' : ''}" data-f="${c}"><span class="dot" style="background:${FAV_COLORS[c] || FAV_COLORS[0]};width:9px;height:9px;margin-right:6px"></span>${FAV_NAMES[c] || ''}</button>`).join('')}</div>`;
  if (!all.length) html += `<p class="empty">Noch keine Lieblingskapitel. Tippe im Leser oben rechts auf den Stern, um ein Kapitel zu markieren. Mit der Farbe kannst du sie ordnen, z. B. Trost, Gebet, Ermutigung.</p>`;
  html += list.map(x => `<a class="favrow" href="${readerHref(x.b, x.ch)}" style="--fc:${FAV_COLORS[x.c] || FAV_COLORS[0]}"><span class="fbar"></span>
    <span class="fn"><b>${esc(x.b.name)} ${esc(chLabel(x.b, x.ch))}</b><em>${esc(x.b.kind === 'c' ? (x.b.group || '') : x.b.kind === 'a' ? 'Apokryphen' : 'Außerkanonisch')}</em></span>${S.read[x.k] ? `<span class="fok" title="Gelesen">${I.check}</span>` : ''}</a>`).join('');
  if (all.length) html += `<p class="muted" style="margin-top:14px">Antippen öffnet das Kapitel; dort lässt sich die Farbe über den Stern ändern.</p>`;
  view.innerHTML = html;
  $$('[data-f]', view).forEach(b => b.onclick = () => { favFilter = b.dataset.f; viewFavs(); });
}

function viewMore() {
  setTab('more'); setBodyKind('c');
  setTop(`<h1>Mehr</h1>`);
  const canonRead = CAT.canon.reduce((a, b) => a + readCount(b), 0), canonTot = CAT.canon.reduce((a, b) => a + b.chapters, 0);
  const m = dayCounts(), rh = rhythm();
  const tagIds = Object.keys(S.tags).sort((a, b) => S.tags[a].n.localeCompare(S.tags[b].n, 'de'));
  view.innerHTML = `
  <div class="set" style="border-top:0"><h3>Fortschritt</h3>
    <div class="statgrid" style="grid-template-columns:repeat(2,1fr)"><div><strong>${(100 * canonRead / canonTot).toFixed(1).replace('.', ',')} %</strong><span>der Bibel (${canonRead}/${canonTot} Kap.)</span></div>
    <div><strong>${Object.keys(m).length}</strong><span>Lesetage</span></div><div><strong>${rh.streak}</strong><span>Tage in Folge</span></div><div><strong>${rh.best}</strong><span>längste Serie</span></div></div>
    <div class="opts"><button class="btn" id="goal">Wochenziel: ${S.set.weekGoal ? S.set.weekGoal + ' Tage' : 'aus'}</button></div>
    <p>Gelesene Kapitel der letzten 18 Wochen</p>${heatmap(m)}</div>
  <div class="set"><h3>Lesen und Beten</h3><div class="opts"><a class="btn" href="#/plaene">${I.cal}Lesepläne</a><a class="btn" href="#/karten">${I.cards}Verskarten</a><a class="btn" href="#/wege">${I.path}Lesewege</a><a class="btn" href="#/lieblinge">${I.star}Lieblinge</a><a class="btn" href="#/gebet">${I.pray}Gebetsliste</a></div></div>
  <div class="set"><h3>Nachschlagen</h3><div class="opts"><a class="btn" href="#/zeit">${I.time}Zeitleiste</a><a class="btn" href="#/register">${I.people}Personen und Orte</a></div></div>
  <div class="set"><h3>Übersetzung</h3><div class="opts">${trList().map(t => `<button class="chip ${t.code === trEff(S.set.tr) ? 'on' : ''}" data-tr="${t.code}">${ageDot(t.code)}${esc(t.name)}</button>`).join('')}</div>
    <p>Apokryphen werden in Menge angezeigt; mit der Einheitsübersetzung in der EÜ (außer Gebet Manasses).</p></div>
  ${euSection()}
  <div class="set"><h3>Darstellung</h3><div class="opts"><button class="btn" id="disp">${I.aa}Schrift, Abstand, Design</button></div></div>
  <div class="set"><h3>Themen</h3>${tagIds.length ? tagIds.map(id => `<div class="tagrow"><span class="dot" style="background:${TAG_COLORS[S.tags[id].c]}"></span><span>${esc(S.tags[id].n)}</span><button class="btn" data-edit="${id}">Bearbeiten</button></div>`).join('') : '<p>Themen legst du beim Markieren eines Verses an.</p>'}</div>
  ${backupSection()}
  <div class="set"><h3>Offline speichern</h3><p>Jede Übersetzung wird beim ersten Öffnen komplett geladen (ca. 1,5 MB Download) und ist danach offline verfügbar. Hier kannst du weitere vorab laden.</p>
    <div class="opts">${CAT.translations.filter(t => !t.own).map(t => `<button class="btn" data-dl="${t.code}">${esc(t.name)}</button>`).join('')}<button class="btn" data-dl="ext">Außerkanonische Schriften</button></div><p class="progress" id="dlp"></p></div>
  <div class="set"><h3>Über die Texte</h3><p>Herkunft, Übersetzungen und Urheberrecht.</p><div class="opts"><a class="btn" href="#/quellen">${I.info}Quellen anzeigen</a></div></div>
  <div class="set"><h3>Zurücksetzen</h3><div class="opts"><button class="btn warn" id="wipe">Alle eigenen Daten löschen</button></div><p>Version ${APP_VERSION}</p></div>`;
  $$('[data-tr]', view).forEach(b => b.onclick = () => { S.set.tr = b.dataset.tr; save(); searchState.results = null; viewMore(); });
  $('#disp').onclick = displayDialog;
  $('#goal').onclick = goalDialog;
  $$('[data-edit]', view).forEach(b => b.onclick = () => editTag(b.dataset.edit));
  $('#exp').onclick = exportData;
  $('#imp').onclick = () => $('#impf').click();
  $('#impf').onchange = importData;
  bindBackupSection();
  euBind();
  $$('[data-dl]', view).forEach(b => b.onclick = () => downloadAll(b.dataset.dl));
  $('#wipe').onclick = () => {
    if (!confirm('Wirklich ALLE Lesefortschritte, Markierungen, Themen, Notizen, Lieblinge, Lesepläne, Gebete und Verskarten löschen?')) return;
    if (!confirm('Wirklich? Vorher wird automatisch ein Wiederherstellungspunkt auf dem Gerät angelegt. Abbrechen = nicht löschen.')) return;
    Safe.put(S, 'vor dem Löschen aller Daten').catch(() => {});
    S = DEFAULT(); save(); applySettings(); viewMore(); toast('Gelöscht – unter „Wiederherstellungspunkte“ zurückholbar');
  };
}
function editTag(id) {
  const t = S.tags[id];
  const used = Object.values(S.marks).filter(m => (m.t || []).includes(id)).length;
  openDlg(`<h3>Thema bearbeiten</h3><input type="text" id="tn" value="${esc(t.n)}" maxlength="40">
    <div class="colors">${TAG_COLORS.map((c, i) => `<button style="background:${c}" class="${i === t.c ? 'on' : ''}" data-col="${i}" aria-label="Farbe ${i + 1}"></button>`).join('')}</div>
    <p class="muted">${used} Vers${used === 1 ? '' : 'e'} zugeordnet.</p>
    <div class="row"><button class="btn warn" id="tdel">Thema löschen</button><button class="btn" data-close>Abbrechen</button><button class="btn pri" id="tsave">Speichern</button></div>`, d => {
    let col = t.c;
    $$('[data-col]', d).forEach(b => b.onclick = () => { col = +b.dataset.col; $$('[data-col]', d).forEach(x => x.classList.toggle('on', x === b)); });
    $('#tsave', d).onclick = () => { const n = $('#tn', d).value.trim(); if (n) { t.n = n; t.c = col; save(); } dlg.close(); viewMore(); };
    $('#tdel', d).onclick = () => {
      dlg.close();
      undoable(`Thema „${t.n}“ gelöscht`, () => {
        delete S.tags[id];
        Object.entries(S.marks).forEach(([k, m]) => { if (m.t) { m.t = m.t.filter(x => x !== id); if (!m.t.length) delete m.t; if (!m.c && !m.t) delete S.marks[k]; } });
      });
      refreshView();
    };
  });
}
async function exportData() {
  saveNow();
  const json = JSON.stringify({ app: 'bibel', version: APP_VERSION, exported: new Date().toISOString(), data: S }, null, 1);
  const done = await Safe.share(json, `bibel-sicherung-${today()}.json`);
  if (!done) return false;
  S.set.bkDate = today(); S.set.bkSnooze = ''; save();
  toast('Sicherung erstellt – am besten in Drive, iCloud oder per Mail an dich selbst ablegen');
  if (location.hash === '#/mehr') { const y = scrollY; viewMore(); scrollTo(0, y); }
  return true;
}
/* ---------------- Datensicherung: Status, Erinnerung, Wiederherstellungspunkte ---------------- */
const hasData = () => Safe.weight(S) >= 3;
function backupAge() { return S.set.bkDate ? daysBetween(S.set.bkDate, today()) : null; }
function backupDue() {
  if (!S.set.bkEvery || !hasData()) return false;
  if (S.set.bkSnooze && daysBetween(today(), S.set.bkSnooze) > 0) return false;
  const a = backupAge(); return a === null || a >= S.set.bkEvery;
}
function backupBanner() {
  if (!backupDue()) return '';
  const a = backupAge();
  return `<div class="bkban" role="note"><div><b>${a === null ? 'Noch keine Sicherung' : `Letzte Sicherung vor ${a} Tagen`}</b><span>Deine Markierungen, Notizen und dein Lesestand liegen nur auf diesem Handy.</span></div>
    <div class="row"><button class="btn" id="bklater">Später</button><button class="btn pri" id="bknow">Jetzt sichern</button></div></div>`;
}
function bindBackupBanner(root) {
  const n = $('#bknow', root), l = $('#bklater', root);
  const hide = () => { const b = $('.bkban', root); if (b) { b.classList.add('gone'); setTimeout(() => b.remove(), 260); } };
  if (n) n.onclick = async () => { if (await exportData()) hide(); };
  if (l) l.onclick = () => { S.set.bkSnooze = isoOf(addDays(new Date(), 3)); save(); hide(); toast('Erinnerung in 3 Tagen'); };
}
function backupSection() {
  const a = backupAge();
  const st = a === null ? 'noch nie' : a === 0 ? 'heute' : a === 1 ? 'gestern' : `vor ${a} Tagen`;
  return `<div class="set" id="bkset"><h3>Sichern</h3>
    <p>Lesestand, Markierungen, Themen, Notizen, Lieblinge, Lesepläne, Gebete, Verskarten und Lesewege liegen nur auf diesem Gerät.</p>
    <ul class="bkstat"><li class="${backupDue() ? 'warn' : 'ok'}">Letzte Sicherungsdatei: <b>${st}</b></li><li id="bkpers">Speicherschutz: wird geprüft …</li><li id="bkpts">Wiederherstellungspunkte auf dem Gerät: …</li></ul>
    ${Safe.iosBrowser() ? '<p class="bkios"><b>Tipp fürs iPhone:</b> Öffne die App über „Teilen → Zum Home-Bildschirm“. Im normalen Safari löscht iOS Websitedaten nach 7 Tagen ohne Besuch.</p>' : ''}
    <div class="opts"><button class="btn pri" id="exp">Sicherung exportieren</button><button class="btn" id="imp">Sicherung importieren</button><button class="btn" id="bkrest">Wiederherstellungspunkte</button><input type="file" id="impf" accept="application/json,.json" class="hidden"></div>
    <p style="margin-top:12px">Erinnerung zum Sichern</p>
    <div class="opts">${[[7, 'jede Woche'], [14, 'alle 2 Wochen'], [30, 'monatlich'], [0, 'aus']].map(([d, n]) => `<button class="chip ${S.set.bkEvery === d ? 'on' : ''}" data-bk="${d}">${n}</button>`).join('')}</div>
    <p class="muted" style="font-size:13px">„Exportieren“ öffnet das Teilen-Menü: dort z. B. „In Drive speichern“, „In Dateien sichern“ oder per Mail an dich selbst. Wiederherstellungspunkte legt die App selbst an (täglich und vor dem Löschen oder Importieren). Sie helfen bei Bedienfehlern, aber nicht, wenn das Handy verloren geht oder alle Websitedaten gelöscht werden.</p></div>`;
}
function bindBackupSection() {
  $$('[data-bk]', view).forEach(b => b.onclick = () => { S.set.bkEvery = +b.dataset.bk; save(); $$('[data-bk]', view).forEach(x => x.classList.toggle('on', x === b)); });
  $('#bkrest').onclick = restoreDialog;
  Safe.persisted().then(p => { const el = $('#bkpers'); if (el) { el.className = p ? 'ok' : p === false ? 'warn' : ''; el.innerHTML = p ? 'Speicherschutz: <b>an</b> (der Browser löscht die Daten nicht von selbst)' : p === false ? 'Speicherschutz: <b>nicht gewährt</b> – regelmäßig exportieren' : 'Speicherschutz: unbekannt'; } });
  Safe.list().then(l => { const el = $('#bkpts'); if (el) el.innerHTML = `Wiederherstellungspunkte auf dem Gerät: <b>${l.length}</b>${l[0] ? ` (neuester ${esc(new Date(l[0].id).toLocaleString('de-DE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))})` : ''}`; })
    .catch(() => { const el = $('#bkpts'); if (el) el.textContent = 'Wiederherstellungspunkte: in diesem Browser nicht verfügbar'; });
}
const snapLine = n => [[n.read, 'Kapitel gelesen'], [n.marks, 'Markierungen'], [n.notes, 'Notizen'], [n.cards, 'Verskarten'], [n.prayers, 'Gebete']].filter(x => x[0]).map(x => x[0] + ' ' + x[1]).join(' · ') || 'leer';
async function restoreDialog() {
  let l = []; try { l = await Safe.list(); } catch (e) {}
  openDlg(`<h3>Wiederherstellungspunkte</h3><p class="muted">Jetzt: ${esc(snapLine(Safe.summary(S)))}</p>
    ${l.length ? `<div class="snaps">${l.map(x => `<button class="snap" data-snap="${x.id}"><b>${esc(new Date(x.id).toLocaleString('de-DE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</b><span>${esc(x.why)}</span><small>${esc(snapLine(x.n))}</small></button>`).join('')}</div>` : '<p>Noch keine. Die App legt täglich automatisch einen an, sobald du etwas markiert oder gelesen hast.</p>'}
    <div class="row"><button class="btn" data-close>Schließen</button></div>`, d => {
    $$('[data-snap]', d).forEach(b => b.onclick = async () => {
      const x = await Safe.get(+b.dataset.snap); if (!x) return;
      if (!confirm(`Stand vom ${new Date(x.id).toLocaleString('de-DE')} wiederherstellen?\n\n${snapLine(x.n)}\n\nDer jetzige Stand wird vorher selbst als Wiederherstellungspunkt gesichert.`)) return;
      await Safe.put(S, 'vor dem Wiederherstellen').catch(() => {});
      S = normalizeState(JSON.parse(x.json)); saveNow(); applySettings(); dlg.close(); route(); toast('Wiederhergestellt');
    });
  });
}
// Start ohne gespeicherte Daten, aber mit Wiederherstellungspunkt: anbieten
async function offerRestoreOnStart() {
  if (hadState) return;
  const x = await Safe.latest(); if (!x || !Safe.weight(JSON.parse(x.json))) return;
  openDlg(`<h3>Daten wiederherstellen?</h3><p>Auf diesem Gerät sind keine Lesedaten gespeichert, aber es gibt einen Wiederherstellungspunkt vom <b>${esc(new Date(x.id).toLocaleString('de-DE'))}</b>:</p><p class="muted">${esc(snapLine(x.n))}</p>
    <div class="row"><button class="btn" data-close>Nein, neu anfangen</button><button class="btn pri" id="rsy">Wiederherstellen</button></div>`, d => {
    $('#rsy', d).onclick = () => { S = normalizeState(JSON.parse(x.json)); saveNow(); applySettings(); dlg.close(); route(); toast('Wiederhergestellt'); };
  });
}
function importData(e) {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const j = JSON.parse(r.result); const d = j.data || j;
      if (!d || typeof d.read !== 'object' || typeof d.marks !== 'object') throw new Error('Format');
      const mode = confirm('OK = mit vorhandenen Daten zusammenführen\nAbbrechen = vorhandene Daten ersetzen');
      Safe.put(S, 'vor dem Import einer Sicherung').catch(() => {});
      if (mode) {
        ['read', 'marks', 'notes', 'stars', 'tags', 'fav'].forEach(k => S[k] = Object.assign({}, S[k], d[k] || {}));
        Object.entries(d.days && typeof d.days === 'object' ? d.days : {}).forEach(([day, ks]) => { if (Array.isArray(ks)) S.days[day] = [...new Set([...(S.days[day] || []), ...ks])]; });
        (Array.isArray(d.cards) ? d.cards : []).forEach(ic => {
          const i = S.cards.findIndex(c => c.id === ic.id);
          if (i < 0) S.cards.push(ic); else if ((ic.u || 0) > (S.cards[i].u || 0)) S.cards[i] = ic;
        });
        Object.entries(d.paths && typeof d.paths === 'object' ? d.paths : {}).forEach(([id, ip]) => {
          const ex = S.paths[id]; S.paths[id] = ex ? Object.assign({}, ip, ex, { done: Object.assign({}, ip.done || {}, ex.done || {}), note: Object.assign({}, ip.note || {}, ex.note || {}) }) : ip;
        });
        (Array.isArray(d.plans) ? d.plans : []).forEach(ip => {
          const ex = S.plans.find(p => p.id === ip.id);
          if (!ex) S.plans.push(ip);
          else { ex.done = Object.assign({}, ip.done || {}, ex.done); ex.skip = Object.assign({}, ip.skip || {}, ex.skip); }
        });
        (Array.isArray(d.prayers) ? d.prayers : []).forEach(ip => {
          const i = S.prayers.findIndex(p => p.id === ip.id);
          if (i < 0) S.prayers.push(ip); else if ((ip.u || 0) > (S.prayers[i].u || 0)) S.prayers[i] = ip;
        });
        S = normalizeState(S);
      } else { S = normalizeState(d); }
      save(); applySettings(); viewMore(); toast('Sicherung importiert'); afterReadChange(true);
    } catch (err) { toast('Die Datei ist keine gültige Sicherung dieser App.'); }
  };
  r.readAsText(f); e.target.value = '';
}
async function downloadAll(code) {
  const p = $('#dlp'), name = code === 'ext' ? 'Außerkanonische Schriften' : trName(code);
  if (p) p.textContent = `${name} wird geladen …`;
  try { await loadJSON(`${code}.json`); if (p) p.textContent = `${name} ist jetzt offline verfügbar.`; }
  catch (e) { if (p) p.textContent = `${name} konnte nicht geladen werden – Internetverbindung prüfen.`; }
}
/* ---------------- Anmerkungen und Querverweise der EÜ ---------------- */
// Stellenangaben wie „Dtn 6,4“, „1 Kor 13,4–7“ oder „Joh 3,16; 4,1“ antippbar machen (Text wird vorher maskiert)
function linkRefs(text) {
  const s = esc(text); let last = null;
  return s.replace(/(?:\b([1-3])\s?)?\b([A-ZÄÖÜ][a-zäöüë]{1,8})\.?\s(\d{1,3}),\s?(\d{1,3})(?:\s?[–-]\s?(\d{1,3}))?|(;\s?)(\d{1,3}),\s?(\d{1,3})(?:\s?[–-]\s?(\d{1,3}))?/g, (m, num, name, c, v1, v2, semi, c2, w1, w2) => {
    let q, pre = '';
    if (name) { q = `${num ? num + ' ' : ''}${name.replace(/ë/g, 'e')} ${c},${v1}${v2 ? '-' + v2 : ''}`; }
    else if (last) { pre = semi; q = `${last} ${c2},${w1}${w2 ? '-' + w2 : ''}`; }
    else return m;
    let r = null; try { r = Refs.resolve(q).find(x => x.kind === 'ref' && !x.ambiguous); } catch (e) {}
    if (!r) { if (name) last = null; return m; }
    if (name) last = `${num ? num + ' ' : ''}${name.replace(/ë/g, 'e')}`;
    return `${pre}<a href="${r.href}">${pre ? m.slice(pre.length) : m}</a>`;
  });
}
function euNoteDialog(book, ch, i) {
  const C = R && R.chapters[ch - 1]; if (!C) return;
  const notes = (C.n && C.n[i]) || [], x = C.x && C.x[i];
  openDlg(`<h3>${esc(refText(book, ch, i + 1))} · Einheitsübersetzung</h3>
    ${notes.length ? `<div class="eunote">${notes.map(n => `<p><b>${esc(n.r)}:</b> ${linkRefs(n.t)}</p>`).join('')}</div>` : ''}
    ${x && !notes.some(n => x.includes(n.t)) ? `<p class="muted" style="margin:0">Verweis</p><div class="eunote">${linkRefs(x)}</div>` : ''}
    <p class="muted" style="font-size:12.5px;margin:0">Verszahlen in Anmerkungen folgen der Einheitsübersetzung. Stellenangaben sind antippbar.</p>
    <div class="row"><button class="btn" data-close>Schließen</button></div>`, d => { $$('.eunote a', d).forEach(a => a.onclick = () => dlg.close()); });
}
/* ---------------- Eigene Übersetzung (EÜ) importieren ---------------- */
function euSection() {
  const m = euMeta();
  return `<div class="set"><h3>Einheitsübersetzung</h3>
    <p>${m ? `Importiert am ${esc(new Date(m.date).toLocaleDateString('de-DE'))} (${m.books.length} Bücher). Der Text liegt nur auf diesem Gerät und ist nicht in Sicherungen enthalten – auf einem neuen Gerät die EPUB-Datei einfach erneut importieren.`
      : 'Hast du die Einheitsübersetzung als E-Book (EPUB ohne Kopierschutz) gekauft, kannst du sie hier laden. Der Text bleibt nur auf diesem Gerät. Lesestand, Markierungen und Notizen bleiben erhalten: Die Verse werden auf die Zählung der App umgerechnet.'}</p>
    <div class="opts"><button class="btn" id="euimp">${m ? 'Neu importieren' : 'EPUB-Datei importieren'}</button><button class="btn" id="eustr">Strukturbericht</button>${m ? '<button class="btn" id="eurep">Prüfbericht</button><button class="btn warn" id="eudel">Entfernen</button>' : ''}
    <input type="file" id="euf" accept=".epub,application/epub+zip" class="hidden"></div><p class="progress" id="eup"></p></div>`;
}
function euBind() {
  const f = $('#euf'); if (!f) return;
  $('#euimp').onclick = () => { f.dataset.mode = 'imp'; f.click(); };
  $('#eustr').onclick = () => { f.dataset.mode = 'str'; f.click(); };
  f.onchange = async () => { const file = f.files[0]; f.value = ''; if (!file) return; if (f.dataset.mode === 'str') await euStruct(file, ''); else await euImport(file); };
  if ($('#eurep')) $('#eurep').onclick = () => euReport(euMeta());
  if ($('#eudel')) $('#eudel').onclick = async () => {
    if (!confirm('Einheitsübersetzung von diesem Gerät entfernen? Deine Markierungen und Notizen bleiben erhalten.')) return;
    await EU.remove(); fileCache.delete(EU.URL); if (S.set.tr === 'eu') { S.set.tr = 'lut'; save(); } toast('Entfernt'); viewMore();
  };
}
async function euImport(file) {
  const p = $('#eup'), say = s => { if (p) p.textContent = s; };
  if (!('DecompressionStream' in window) || !('caches' in window)) { say('Dieser Browser kann EPUB-Dateien nicht entpacken. Bitte Chrome oder Safari ab Version 16.4 verwenden.'); return; }
  try {
    say('Datei wird gelesen …');
    const raw = await EU.readEpub(await file.arrayBuffer(), say);
    const n = Object.keys(raw.books).length;
    if (n < 40) { say(''); await euStruct(file, `In der Datei wurden nur ${n} Bücher erkannt. Es wurde nichts gespeichert, deine Daten sind unverändert.`); return; }
    say('Lade Luther und Menge zum Abgleich …');
    const [lut, men] = await Promise.all([loadJSON('lut.json'), loadJSON('men.json')]);
    const { data, rep } = await EU.build(raw, lut, men, CAT, say);
    const meta = { date: new Date().toISOString(), file: file.name, books: Object.keys(data).filter(k => !k.startsWith('_')), rep };
    say('Speichern …');
    await EU.save(data, meta); fileCache.delete(EU.URL);
    S.set.tr = 'eu'; save(); searchState.results = null;
    say(''); viewMore(); euReport(meta);
  } catch (e) {
    const msg = 'Import fehlgeschlagen: ' + (e && e.message || e) + '. Deine bisherigen Daten sind unverändert.';
    say(msg); await euStruct(file, msg);
  }
}
// Strukturbericht: läuft nur auf dem Gerät, enthält keinen Bibeltext (Platzhalter statt Text) – zum Weitergeben an den Entwickler
async function euStruct(file, intro) {
  const p = $('#eup'), say = t => { if (p) p.textContent = t; };
  let txt;
  try { say('Strukturbericht wird erstellt …'); let ref = null; try { const [lut, men] = await Promise.all([loadJSON('lut.json'), loadJSON('men.json')]); ref = { lut, men }; } catch (e) {}
    txt = await EU.structReport(await file.arrayBuffer(), ref); }
  catch (e) { txt = 'Strukturbericht fehlgeschlagen: ' + (e && e.message || e); }
  say('');
  if (intro) txt = 'Meldung der App: ' + intro + '\n' + txt;
  openDlg(`<h3>Strukturbericht</h3><p>${intro ? esc(intro) + ' ' : ''}Der Bericht beschreibt nur den Aufbau der Datei (Dateinamen, Tags, Klassen, Zahlen). Der Bibeltext ist durch Platzhalter wie [TEXT 52] ersetzt. Bitte vollständig kopieren oder als Datei speichern und weitergeben.</p><textarea readonly rows="10">${esc(txt)}</textarea><div class="row"><button class="btn" id="dcopy">Kopieren</button><button class="btn" id="dsave">Als Datei</button><button class="btn" data-close>Schließen</button></div>`, dl => {
    $('#dcopy', dl).onclick = async () => { try { await navigator.clipboard.writeText(txt); toast('Kopiert'); } catch (e) { const ta = $('textarea', dl); ta.select(); toast('Bitte manuell kopieren'); } };
    $('#dsave', dl).onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' })); a.download = 'epub-strukturbericht.txt'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };
  });
}
function euReport(m) {
  if (!m) return;
  const r = m.rep, nm = id => (BOOK[id] || {}).name || id;
  const rows = r.books.map(b => b.total !== undefined ? `<tr><td>${esc(nm(b.id))}</td><td colspan="4">${b.filled} von ${b.total} Versen aus der EÜ zugeordnet</td></tr>`
    : (b.merged || b.split || b.empty || b.moved || b.orphanVerses) ? `<tr><td>${esc(nm(b.id))}</td><td>${b.moved || ''}</td><td>${b.merged || ''}</td><td>${b.split || ''}</td><td>${(b.empty || 0) + (b.orphanVerses || 0) || ''}</td></tr>` : '').join('');
  const same = r.books.filter(b => b.total === undefined && !(b.merged || b.split || b.empty || b.moved || b.orphanVerses)).length;
  openDlg(`<h3>Prüfbericht Einheitsübersetzung</h3>
    <p>${r.books.length} Bücher übernommen, davon ${same} mit genau gleicher Verszählung wie in der App. Dazu ${r.notes || 0} Anmerkungen${r.notesLost ? ` (${r.notesLost} ohne passenden Vers)` : ''}, ${r.xrefs || 0} Verse mit Verweis und ${r.intros || 0} Bucheinleitungen.${r.missing.length ? ` Nicht gefunden: ${esc(r.missing.map(nm).join(', '))} – dort bleibt der bisherige Text.` : ''}</p>
    ${rows ? `<p class="muted">Abweichungen – versch.: andere Verszahl, zus.: zwei EÜ-Verse in einem Vers der App, geteilt: ein EÜ-Vers über zwei Verse der App, leer: ohne Gegenstück.</p><div class="tblwrap"><table class="eurep"><tr><th>Buch</th><th>versch.</th><th>zus.</th><th>geteilt</th><th>leer</th></tr>${rows}</table></div>` : ''}
    ${r.warn.length ? `<p class="muted">Hinweise:</p><ul>${r.warn.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}
    <p class="muted">Lesestand, Markierungen und Notizen hängen weiter an der Verszählung der App und bleiben unverändert.</p>
    <div class="row"><button class="btn" data-close>Schließen</button></div>`);
}
function viewSources() {
  setTab('more'); setBodyKind('c');
  setTop(`<button class="iconbtn" onclick="history.back()" aria-label="Zurück">${I.back}</button><h1>Quellen</h1>`);
  view.innerHTML = `<div class="about">
  <div class="set" style="border-top:0"><h3>Bibelübersetzungen</h3>
    <p><b>Luther 1912</b> – Revision der Lutherbibel von 1912, gemeinfrei. Datei: open-bibles (github.com/seven1m/open-bibles). Wörter in Klammern sind Worterklärungen dieser Ausgabe.</p>
    <p><b>Einheitsübersetzung</b> – © 2016 Katholische Bibelanstalt GmbH, Stuttgart. Nicht Teil dieser App: Wer das E-Book (EPUB ohne Kopierschutz) besitzt, kann es unter „Mehr“ importieren. Der Text bleibt nur auf dem eigenen Gerät, wird nicht in Sicherungen exportiert und nirgends hochgeladen. Beim Import werden die Verse automatisch auf die Zählung der App (Luther 1912, Apokryphen: Menge 1939) umgerechnet; Abweichungen zeigt der Prüfbericht.</p>
    <p><b>Elberfelder 1905</b>, <b>Schlachter 1951</b>, <b>Menge 1939</b> (inkl. Apokryphen) – aus scrollmapper/bible_databases (GitHub). Die Elberfelder 1905 und die Menge-Bibel 1939 sind gemeinfrei. Für die Schlachter-Bibel 1951 nennt ebible.org die Genfer Bibelgesellschaft als Rechteinhaberin und die Lizenz Creative Commons Namensnennung 4.0 (CC BY 4.0). Dass unser Text mit der dort veröffentlichten Fassung übereinstimmt, ist nicht Zeichen für Zeichen geprüft.</p></div>
  <div class="set"><h3>Außerkanonische Schriften</h3>
    <p>Englische Übersetzungen aus scrollmapper/bible_databases_deuterocanonical und der Reihe „Ante-Nicene Fathers“ (1885–1896). Ausgewählt wurden nur Texte, deren Übersetzung alt genug für Gemeinfreiheit ist. Die Übersetzerangaben bei jeder Schrift beruhen auf dem Textvergleich; wo „vermutlich“ steht, ist die Zuordnung nicht gesichert. Bei Texten aus den „Ante-Nicene Fathers“ sind Absätze in Sätze zerlegt; die Nummern sind daher Satz-, keine Versnummern.</p>
    <p>Die Einführungstexte fassen den Forschungsstand knapp zusammen. Datierungen sind oft umstritten.</p>
    <p><b>Deutsche KI-Übertragung (Stichprobe):</b> Für die Didache gibt es eine deutsche Übertragung, die ich (Claude, Anthropic) aus der englischen Fassung angefertigt habe. Sie ist keine geprüfte Übersetzung und folgt dem Englischen, nicht dem griechischen Text; Fehler sind möglich. Sie ist in der Leseansicht über die Schaltfläche „Deutsch (KI)“ zu- und abschaltbar und überall als KI-Übertragung gekennzeichnet.</p></div>
  <div class="set"><h3>Buch-Einführungen</h3>
    <p>Eigene, KI-erstellte Zusammenfassungen (Claude) des in der Einleitungsliteratur verbreiteten Kenntnisstands, z. B. E. Zenger u. a., „Einleitung in das Alte Testament“; U. Schnelle, „Einleitung in das Neue Testament“; WiBiLex (bibelwissenschaft.de). Sie sind nicht Satz für Satz an diesen Werken nachgeprüft. Verfasserfragen stehen mit Tradition und Forschung nebeneinander. Die Schlüsselverse sind gegen den Text geprüft (Luther 1912, Apokryphen: Menge 1939).</p></div>
  <div class="set"><h3>Themen-Lesewege</h3>
    <p>Die Auswahl der Stellen stützt sich auf drei freie Themenregister: <b>OpenBible.info Topical Bible</b> (Daten unter CC BY, openbible.info), <b>Nave’s Topical Bible</b> (1896) und <b>Torrey’s New Topical Textbook</b> (1897, beide gemeinfrei). Die Stellen wurden zu Abschnitten erweitert, geordnet und teils ergänzt; bei jeder Station ist in den Daten vermerkt, ob sie aus einem Register stammt. Hinführungen und Fragen sind eigene, KI-erstellte Texte.</p></div>
  <div class="set"><h3>Zeitleiste</h3>
    <p>Die elf Epochen, die Ereignisse und ihre Datierungen sind eine eigene, KI-erstellte Zusammenstellung nach dem allgemein verbreiteten wissenschaftlichen Forschungsstand (keine Ussher-Chronologie). Jedes Ereignis trägt eine Sicherheitsstufe: „gestützt“ (durch Inschriften, Chroniken, Josephus oder Tacitus belegt), „Forschungsstand“ oder „unsicher“. Die Angaben sind nicht Wert für Wert an der Fachliteratur nachgeprüft. Die Bibelstellen zu den Ereignissen sind gegen den Text geprüft.</p></div>
  <div class="set"><h3>Personen und Orte</h3>
    <p>Die Stellenlisten stammen aus <b>STEPBible TIPNR</b> (Translators Individualised Proper Names with all References), Tyndale House, Cambridge, unter CC BY 4.0 (github.com/STEPBible/STEPBible-Data). Sie nutzen englische Verszählung und wurden auf Luther 1912 umgerechnet; aufgenommen sind nur Verse, in denen der Name im Luthertext steht. Orte ohne TIPNR-Eintrag sind aus einer eigenen Volltextsuche im Luthertext entstanden. Auswahl, Namensformen, Zuordnung zu Epochen und Kurzbeschreibungen sind eigene, KI-erstellte Texte und nicht Satz für Satz an der Fachliteratur nachgeprüft; die Hauptstellen stammen aus den (ebenfalls KI-erzeugten) Kurzartikeln von TIPNR.</p></div>
  <div class="set"><h3>Schriften</h3><p>Literata und Figtree, SIL Open Font License.</p></div></div>`;
}

/* ---------------- Start ---------------- */
(async function init() {
  applySettings();
  try { CAT = await loadJSON('catalog.json'); }
  catch (e) { view.innerHTML = '<p class="empty">Die App konnte ihre Daten nicht laden. Bitte einmal mit Internetverbindung öffnen.</p>'; return; }
  indexCatalog();
  if (S.plans.length) { try { await loadPlans(); planSync(); } catch (e) {} }
  route();
  offerRestoreOnStart().catch(() => {});
  if ('serviceWorker' in navigator) {
    // Neue App-Version: sobald der neue Service Worker übernimmt, einmal automatisch neu laden
    const hadSW = !!navigator.serviceWorker.controller; let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadSW && !reloaded) { reloaded = true; location.reload(); } });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {});
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
