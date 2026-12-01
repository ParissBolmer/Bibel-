'use strict';
/* Vorlesen mit der Sprachausgabe des Geräts (Web Speech API, offline, kostenlos).
   Vers für Vers: der gelesene Vers wird hervorgehoben und bleibt im Blick; am Kapitelende geht es auf Wunsch
   im nächsten Kapitel weiter (und das Kapitel wird abgehakt, wenn „Automatisch abhaken“ an ist).
   Pausieren = anhalten und beim selben Vers neu beginnen (zuverlässiger als speechSynthesis.pause auf Android).
   Einstellungen im Zustand: set.ttsRate, set.ttsVoice, set.ttsNext. */
const Speak = (() => {
  const synth = self.speechSynthesis;
  const ok = !!synth && typeof SpeechSynthesisUtterance !== 'undefined';
  let voices = [], st = null, token = 0, bar = null, sleepAt = 0, sleepTimer = null, busy = false;
  const RATES = [0.8, 0.9, 1, 1.1, 1.25, 1.5];

  function loadVoices() { try { voices = synth.getVoices() || []; } catch (e) { voices = []; } }
  if (ok) { loadVoices(); if ('onvoiceschanged' in synth) synth.onvoiceschanged = loadVoices; }
  // Beste Stimme: gewählte, sonst hochwertige (Premium/Enhanced/Natural/Google), sonst irgendeine passende
  const score = v => (/premium|enhanced|natural|neural|wavenet/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 3 : 0) + (v.localService ? 1 : 0) + (/^de-DE$/i.test(v.lang) ? 1 : 0);
  const langVoices = lang => voices.filter(v => (v.lang || '').toLowerCase().replace('_', '-').startsWith(lang));
  function voiceFor(lang) {
    const vs = langVoices(lang); if (!vs.length) return null;
    return vs.find(v => v.voiceURI === S.set.ttsVoice) || vs.slice().sort((a, b) => score(b) - score(a))[0];
  }
  // Text sprechbar machen: Worterklärungen {…} weg, HERR als „Herr“, Gedankenstriche als Pause
  const clean = t => String(t || '').replace(/\{[^}]*\}/g, '').replace(/\bHERRN\b/g, 'Herrn').replace(/\bHERR\b/g, 'Herr').replace(/\s[–—-]\s/g, ', ').replace(/[»«„“”‚‘›‹]/g, '').replace(/\s+/g, ' ').trim();

  const here = () => R && st && R.book.key === st.bk && R.ch === st.ch && location.hash.startsWith('#/r/');
  function lang() { return R && R.book.kind === 'x' && !(S.set.xde && typeof deOf === 'function' && deOf(R.book, R.ch)) ? 'en' : 'de'; }
  function mark(i) {
    $$('.v.speaking', view).forEach(el => el.classList.remove('speaking'));
    const el = $('#v' + (i + 1)); if (!el) return;
    el.classList.add('speaking');
    const r = el.getBoundingClientRect(), top = 80, bottom = innerHeight - 170;
    if (r.top < top || r.bottom > bottom) scrollTo({ top: scrollY + r.top - innerHeight * 0.3, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function speakCur() {
    if (!st || !st.on) return;
    if (!here()) return;   // Leser zeigt ein anderes Kapitel: warten, bis onReader() weitermacht
    const C = R.chapters[R.ch - 1], my = ++token;
    while (st.i < C.v.length && !clean(C.v[st.i])) st.i++;
    if (st.i >= C.v.length) return chapterDone();
    if (sleepAt && Date.now() >= sleepAt) { stop(); toast('Vorlesen beendet (Timer)'); return; }
    let text = clean(C.v[st.i]);
    if (C.hs && C.hs[st.i]) text = clean(C.hs[st.i]) + '. … ' + text;
    if (st.i === 0 && R.ch && !st.saidHead) { text = `${R.book.name}, ${R.book.kind === 'x' ? '' : 'Kapitel '}${chLabel(R.book, R.ch)}. … ` + text; st.saidHead = true; }
    // Lange Verse in Sätze teilen: manche Stimmen brechen nach etwa 15 Sekunden ab
    const parts = []; text.split(/(?<=[.;:!?])\s+/).forEach(x => { if (parts.length && (parts[parts.length - 1] + ' ' + x).length <= 220) parts[parts.length - 1] += ' ' + x; else parts.push(x); });
    const k = Math.min(st.k || 0, parts.length - 1);
    const u = new SpeechSynthesisUtterance(parts[k]), L = lang();
    u.lang = L === 'en' ? 'en-US' : 'de-DE';
    const v = voiceFor(L); if (v) u.voice = v;
    u.rate = S.set.ttsRate || 1;
    u.onend = () => { busy = false; if (my !== token || !st || !st.on || st.paused) return; if (k + 1 < parts.length) st.k = k + 1; else { st.i++; st.k = 0; } speakCur(); };
    u.onerror = e => { if (my !== token || !st) return; if (e.error === 'interrupted' || e.error === 'canceled') return; stop(); toast('Vorlesen nicht möglich: ' + (e.error || 'Fehler der Sprachausgabe')); };
    if (!k) { mark(st.i); paint(); }
    try { synth.cancel(); } catch (e) {}
    busy = true; synth.speak(u);
  }
  async function chapterDone() {
    const book = R.book, ch = R.ch, PC = typeof planCtx === 'function' ? planCtx(R.ctx, book, ch) : null;
    $$('.v.speaking', view).forEach(el => el.classList.remove('speaking'));
    if (S.read[ckey(book, ch)]) recordReread(book, ch);
    else if (S.set.autoread) await autoMark(book, ch, PC, 'vorgelesen und abgehakt');
    if (sleepAt === -1) { stop(); toast('Vorlesen beendet (Kapitelende)'); return; }
    if (!S.set.ttsNext || ch >= R.nCh) { stop(); if (ch >= R.nCh) toast('Ende des Buchs'); return; }
    st.ch = ch + 1; st.i = 0; st.k = 0; st.saidHead = false;
    goChapter('next', readerHref(book, ch + 1, 0, 0, R.ctx && planCtx(R.ctx, book, ch + 1) ? R.ctx : ''));   // onReader() setzt fort
  }
  function start(i) {
    if (!ok || !R) return;
    if (!voices.length) loadVoices();
    st = { bk: R.book.key, ch: R.ch, i: Math.max(0, i || 0), k: 0, on: true, paused: false, saidHead: (i || 0) > 0 };
    showBar(); speakCur();
  }
  function pause() { if (!st) return; st.paused = true; st.k = 0; token++; busy = false; try { synth.cancel(); } catch (e) {} paint(); }
  function resume() { if (!st) return; st.paused = false; if (!here()) { location.hash = readerHref(BOOK[st.bk], st.ch); return; } speakCur(); }
  function stop() { token++; st = null; busy = false; sleepAt = 0; clearTimeout(sleepTimer); try { synth.cancel(); } catch (e) {} $$('.v.speaking', view).forEach(el => el.classList.remove('speaking')); hideBar(); }
  function step(d) {
    if (!st) return;
    const C = here() ? R.chapters[R.ch - 1] : null; if (!C) return;
    st.i = Math.max(0, Math.min(C.v.length - 1, st.i + d)); st.k = 0; st.saidHead = true;
    if (st.paused) { mark(st.i); paint(); } else speakCur();
  }
  function toggle() { if (!st) start(0); else if (st.paused) resume(); else pause(); }
  // Knopf oben im Leser: läuft das Vorlesen in einem anderen Kapitel und ist angehalten, hier neu beginnen
  function topButton() { if (st && st.paused && R && !(R.book.key === st.bk && R.ch === st.ch)) start(0); else toggle(); }

  /* ---------- Leiste ---------- */
  function showBar() {
    if (!bar) {
      bar = document.createElement('div'); bar.className = 'player'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Vorlesen');
      document.body.appendChild(bar);
    }
    document.body.classList.add('playing'); paint();
    requestAnimationFrame(() => bar.classList.add('show'));
  }
  function hideBar() { document.body.classList.remove('playing'); if (bar) bar.classList.remove('show'); }
  function paint() {
    if (!bar || !st) return;
    const b = BOOK[st.bk];
    bar.innerHTML = `<button class="pl-i" data-p="prev" aria-label="Vers zurück">${I.prev}</button>
      <button class="pl-main" data-p="play" aria-label="${st.paused ? 'Weiter vorlesen' : 'Pause'}">${st.paused ? I.play : I.pause}</button>
      <button class="pl-i" data-p="next" aria-label="Nächster Vers">${I.skip}</button>
      <div class="pl-t"><b>${esc(b.short)} ${esc(chLabel(b, st.ch))},${st.i + 1}</b><span>${sleepAt === -1 ? 'bis Kapitelende' : sleepAt ? 'Timer ' + Math.max(1, Math.round((sleepAt - Date.now()) / 6e4)) + ' Min.' : (S.set.ttsRate || 1).toLocaleString('de-DE') + '×'}</span></div>
      <button class="pl-i" data-p="set" aria-label="Einstellungen Vorlesen">${I.aa}</button>
      <button class="pl-i" data-p="stop" aria-label="Vorlesen beenden">${I.x}</button>`;
    bar.querySelectorAll('[data-p]').forEach(x => x.onclick = () => ({ prev: () => step(-1), next: () => step(1), play: toggle, stop, set: settings })[x.dataset.p]());
  }
  function settings() {
    const de = langVoices('de');
    openDlg(`<h3>Vorlesen</h3>
      <div class="set" style="border:0;padding:0"><h3>Tempo</h3><div class="opts">${RATES.map(r => `<button class="chip ${(S.set.ttsRate || 1) === r ? 'on' : ''}" data-r="${r}">${r.toLocaleString('de-DE')}×</button>`).join('')}</div></div>
      <div class="set"><h3>Stimme</h3>${de.length ? `<select id="ttsv"><option value="">Automatisch (beste verfügbare)</option>${de.map(v => `<option value="${esc(v.voiceURI)}" ${v.voiceURI === S.set.ttsVoice ? 'selected' : ''}>${esc(v.name)}${v.localService ? '' : ' (online)'}</option>`).join('')}</select>` : '<p class="muted">Keine deutsche Stimme gefunden. In den Handy-Einstellungen unter „Sprachausgabe“ bzw. „Gesprochene Inhalte“ lässt sich eine laden.</p>'}
        <p class="muted" style="font-size:12.5px">Die Stimmen kommen vom Handy. Besonders natürlich klingen auf dem iPhone die „Premium“- bzw. „Erweitert“-Stimmen, auf Android die Google-Stimmen (Einstellungen → Sprachausgabe).</p></div>
      <div class="set"><h3>Am Kapitelende</h3><div class="opts"><button class="chip ${S.set.ttsNext ? 'on' : ''}" data-n="1">Weiter mit nächstem Kapitel</button><button class="chip ${!S.set.ttsNext ? 'on' : ''}" data-n="0">Anhalten</button></div></div>
      <div class="set"><h3>Schlaf-Timer</h3><div class="opts">${[[0, 'aus'], [-1, 'Kapitelende'], [15, '15 Min.'], [30, '30 Min.'], [60, '60 Min.']].map(([m, n]) => `<button class="chip ${(m === 0 && !sleepAt) || (m === -1 && sleepAt === -1) ? 'on' : ''}" data-sl="${m}">${n}</button>`).join('')}</div></div>
      <div class="row"><button class="btn" data-close>Fertig</button></div>`, d => {
      $$('[data-r]', d).forEach(b => b.onclick = () => { S.set.ttsRate = +b.dataset.r; save(); settings(); paint(); if (st && !st.paused) speakCur(); });
      $$('[data-n]', d).forEach(b => b.onclick = () => { S.set.ttsNext = b.dataset.n === '1'; save(); settings(); });
      $$('[data-sl]', d).forEach(b => b.onclick = () => { const m = +b.dataset.sl; clearTimeout(sleepTimer); sleepAt = m > 0 ? Date.now() + m * 6e4 : m; if (m > 0) sleepTimer = setTimeout(() => { if (st) { stop(); toast('Vorlesen beendet (Timer)'); } }, m * 6e4); settings(); paint(); });
      const sel = $('#ttsv', d); if (sel) sel.onchange = () => { S.set.ttsVoice = sel.value; save(); if (st && !st.paused) speakCur(); };
    });
  }
  return {
    ok, start, stop, toggle, topButton, pause, resume,
    get active() { return !!st; },
    // nach jedem Aufbau des Lesers: weiterlesen, wenn das Kapitel stimmt
    onReader() {
      const b = $('#ttsbtn'); if (b) b.classList.toggle('on', !!st);
      if (!st) return;
      // Beim Vorlesen selbst in ein anderes Kapitel gewechselt (Wischen, Pfeil): dort von vorn weiterlesen
      if (!here() && R && !st.paused) { token++; busy = false; try { synth.cancel(); } catch (e) {} st.bk = R.book.key; st.ch = R.ch; st.i = 0; st.k = 0; st.saidHead = false; }
      if (!here()) return;
      showBar();
      if (st.paused || busy) { mark(st.i); paint(); } else speakCur();   // nur neu gezeichnet (z. B. nach Markieren): nicht neu beginnen
    },
    // Seitenwechsel: außerhalb des Lesers anhalten (nicht beenden), damit „Weiter“ zurückführt
    onRoute() { if (st && !st.paused && !location.hash.startsWith('#/r/')) pause(); }
  };
})();
