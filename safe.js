'use strict';
/* Datensicherung
   - Wiederherstellungspunkte: Kopien des ganzen Zustands in IndexedDB (eine pro Tag automatisch, dazu vor riskanten
     Aktionen wie „Alles löschen“, „Sicherung importieren“, „Wiederherstellen“). Die letzten 14 bleiben erhalten.
     Schützt vor Bedienfehlern und vor einem leeren localStorage; NICHT vor dem Löschen aller Websitedaten oder
     Verlust des Handys – dafür ist die exportierte Sicherungsdatei da.
   - Erinnerung zum Exportieren (S.set.bkEvery Tage, S.set.bkDate letzte Sicherung, S.set.bkSnooze „später“).
   - Export über das Teilen-Menü (Drive, Dateien, Mail …), wo der Browser Dateien teilen kann, sonst Download. */
const Safe = (() => {
  const DB = 'bibel-safe', ST = 'snaps', MAX = 14, DAYKEY = 'bibel.snapday';
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      if (!self.indexedDB) return rej(new Error('IndexedDB fehlt'));
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(ST, { keyPath: 'id' });
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    dbp.catch(() => { dbp = null; });
    return dbp;
  }
  function req(mode, fn) {
    return db().then(d => new Promise((res, rej) => {
      const t = d.transaction(ST, mode), rq = fn(t.objectStore(ST));
      t.oncomplete = () => res(rq ? rq.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    }));
  }
  const count = o => o && typeof o === 'object' ? Object.keys(o).length : 0;
  // Kurzfassung für die Liste: wie viel steckt in diesem Stand
  function summary(s) {
    return { read: count(s.read), marks: count(s.marks), notes: count(s.notes), stars: count(s.stars), cards: (s.cards || []).length, prayers: (s.prayers || []).length, plans: (s.plans || []).length };
  }
  const weight = s => { const n = summary(s); return n.read + n.marks + n.notes + n.stars + n.cards + n.prayers + n.plans; };
  async function list() { const all = await req('readonly', s => s.getAll()); return (all || []).sort((a, b) => b.id - a.id); }
  async function put(state, why) {
    if (!weight(state)) return null;   // leerer Stand lohnt keine Kopie
    const snap = { id: Date.now(), why, json: JSON.stringify(state), n: summary(state) };
    await req('readwrite', s => s.put(snap));
    const all = await list();
    if (all.length > MAX) await req('readwrite', s => { all.slice(MAX).forEach(x => s.delete(x.id)); return null; });
    return snap;
  }
  async function get(id) { return req('readonly', s => s.get(id)); }
  // Einmal am Tag automatisch (beim Speichern aufgerufen, billig)
  function daily(state) {
    const d = new Date().toISOString().slice(0, 10);
    let last = ''; try { last = localStorage.getItem(DAYKEY) || ''; } catch (e) {}
    if (last === d || !weight(state)) return;   // erst zählen, wenn es etwas zu sichern gibt
    try { localStorage.setItem(DAYKEY, d); } catch (e) {}
    put(state, 'täglich').catch(() => { try { localStorage.removeItem(DAYKEY); } catch (e) {} });
  }
  async function latest() { try { const a = await list(); return a[0] || null; } catch (e) { return null; } }
  // Datei teilen (Drive, Dateien, Mail …) oder herunterladen. true = erledigt, false = abgebrochen
  async function share(json, name) {
    const file = new File([json], name, { type: 'application/json' });
    if (navigator.canShare && navigator.share) {
      try { if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Bibel-Sicherung' }); return true; } }
      catch (e) { if (e && e.name === 'AbortError') return false; /* sonst: Download versuchen */ }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    return true;
  }
  async function persisted() { try { return navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : null; } catch (e) { return null; } }
  // iPhone/iPad im Browser (nicht vom Home-Bildschirm): Safari löscht Websitedaten nach 7 Tagen ohne Besuch
  const iosBrowser = () => /iP(hone|ad|od)/.test(navigator.userAgent) && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches;
  return { put, list, get, daily, latest, share, persisted, summary, weight, iosBrowser };
})();
