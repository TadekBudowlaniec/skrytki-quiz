(() => {
'use strict';
const $app = document.getElementById('app');
const ORDER = ['K1','K2','K3','D1','D2','D3','DACH','KABINA'];
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a, n) => shuffle(a).slice(0, n);

/* ---------- dane ---------- */
function prep(v) {
  if (v._items) return v;
  v._cmp = {};
  v.compartments.forEach(c => { v._cmp[c.id] = c; });
  v._items = [];
  v.compartments.forEach(c => c.items.forEach((raw, i) => {
    const it = typeof raw === 'string' ? { n: raw } : { ...raw };
    it.c = c.id; it.key = c.id + '|' + it.n; it.i = i;
    v._items.push(it);
  }));
  // wszystkie lokalizacje danej grupy / tej samej nazwy
  const locs = {};
  v._items.forEach(it => { const g = it.g || it.n.toLowerCase(); (locs[g] = locs[g] || new Set()).add(it.c); });
  v._items.forEach(it => { it.locs = [...locs[it.g || it.n.toLowerCase()]]; });
  return v;
}
const getV = id => { const v = window.VEHICLES.find(x => x.id === id); return v && prep(v); };
const cmpLabel = (v, id) => v._cmp[id].label;
const where = c => c.id === 'DACH' ? 'na dachu' : c.id === 'KABINA' ? 'w kabinie' : 'w skrytce ' + c.label;

/* ---------- postęp (localStorage) ---------- */
const store = {
  get(id) { try { return JSON.parse(localStorage.getItem('skrytki:' + id)) || { wrong: {}, right: {}, games: 0 }; } catch { return { wrong: {}, right: {}, games: 0 }; } },
  set(id, d) { try { localStorage.setItem('skrytki:' + id, JSON.stringify(d)); } catch {} },
};
const prefs = {
  get() { try { return JSON.parse(localStorage.getItem('skrytki:prefs')) || {}; } catch { return {}; } },
  set(p) { try { localStorage.setItem('skrytki:prefs', JSON.stringify(p)); } catch {} },
};
function record(v, it, ok) {
  const d = store.get(v.id);
  if (ok) { d.right[it.key] = (d.right[it.key] || 0) + 1; if (d.wrong[it.key]) { d.wrong[it.key]--; if (d.wrong[it.key] <= 0) delete d.wrong[it.key]; } }
  else { d.wrong[it.key] = Math.min((d.wrong[it.key] || 0) + 1, 3); }
  store.set(v.id, d);
}

/* ---------- schemat wozu ---------- */
function truckSVG(v, opts = {}) {
  const { hl = [], bad = [], dimOthers = false, clickable = true } = opts;
  const box = (id, x, y, w, h, label) => {
    if (!v._cmp[id]) return '';
    const cls = ['cmp', hl.includes(id) ? 'hl' : '', bad.includes(id) ? 'bad' : '', dimOthers && !hl.includes(id) && !bad.includes(id) ? 'dim' : ''].join(' ');
    return `<g class="${cls}" data-cmp="${id}" ${clickable ? 'role="button" tabindex="0" aria-label="Skrytka ' + label + '"' : ''}>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10"/><text x="${x + w / 2}" y="${y + h / 2}">${label}</text></g>`;
  };
  return `<svg viewBox="0 0 300 480" aria-label="Schemat wozu z góry">
    <text x="150" y="13" fill="#9a9ea8" font-size="12" text-anchor="middle" font-family="Barlow, sans-serif" letter-spacing="2">▲ PRZÓD</text>
    <path d="M40 98 L40 46 Q40 22 70 22 L230 22 Q260 22 260 46 L260 98 Z" fill="#2a1512" stroke="#e2311d" stroke-width="2"/>
    ${box('KABINA', 58, 34, 184, 56, 'Kabina')}
    <rect x="22" y="128" width="8" height="40" rx="3" fill="#3a3e46"/><rect x="270" y="128" width="8" height="40" rx="3" fill="#3a3e46"/>
    <rect x="22" y="292" width="8" height="48" rx="3" fill="#3a3e46"/><rect x="270" y="292" width="8" height="48" rx="3" fill="#3a3e46"/>
    <rect x="34" y="104" width="232" height="346" rx="12" fill="#1f1a1a" stroke="#e2311d" stroke-width="2"/>
    ${box('K1', 40, 110, 70, 100, 'K1')}
    ${box('K2', 40, 216, 70, 112, 'K2')}
    ${box('K3', 40, 334, 70, 110, 'K3')}
    ${box('DACH', 116, 110, 68, 334, 'Dach')}
    ${box('D1', 190, 110, 70, 100, 'D1')}
    ${box('D2', 190, 216, 70, 112, 'D2')}
    ${box('D3', 190, 334, 70, 110, 'D3')}
    <rect x="70" y="454" width="160" height="20" rx="6" fill="#24272e" stroke="#30343c"/>
    <text x="150" y="465" fill="#9a9ea8" font-size="11" text-anchor="middle" dominant-baseline="central" font-family="Barlow, sans-serif" letter-spacing="1">AUTOPOMPA (TYŁ)</text>
    <text x="12" y="277" fill="#9a9ea8" font-size="11" font-family="Barlow, sans-serif" letter-spacing="2" transform="rotate(-90 12 277)" text-anchor="middle">STRONA KIEROWCY</text>
    <text x="292" y="277" fill="#9a9ea8" font-size="11" font-family="Barlow, sans-serif" letter-spacing="2" transform="rotate(90 292 277)" text-anchor="middle">STRONA DOWÓDCY</text>
  </svg>`;
}

/* ---------- podgląd zdjęć ---------- */
const viewer = document.getElementById('viewer');
const openImg = src => { viewer.querySelector('img').src = src; viewer.hidden = false; };
viewer.addEventListener('click', e => { if (e.target !== viewer.querySelector('img') || e.target.closest('.viewer-close')) viewer.hidden = true; });
document.addEventListener('keydown', e => { if (e.key === 'Escape') viewer.hidden = true; });
document.addEventListener('click', e => { const z = e.target.closest('[data-zoom]'); if (z) openImg(z.dataset.zoom); });

const top = (back, title, sub) => `<div class="top">${back ? `<a class="back" href="${back}" aria-label="Wróć"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></a>` : ''}<div class="title">${esc(title)}${sub ? `<small>${esc(sub)}</small>` : ''}</div></div>`;
const go = h => { location.hash = h; };

/* ---------- ekran główny ---------- */
function home() {
  $app.innerHTML = `
    <div class="hero"><div class="eyebrow">Nauka skrytek</div><h1>Gdzie to leży?</h1>
    <p>Wybierz samochód. Pytania ABCD o to, w której skrytce jest dany sprzęt, ze zdjęciami skrytek.</p></div>
    ${window.VEHICLES.map(v => { prep(v); return `
      <button class="vcard" data-v="${v.id}">
        <img src="${v.cover}" alt="${esc(v.name)}">
        <div class="vbody"><div><h2>${esc(v.name)}</h2><div class="muted small">${esc(v.sub)}</div></div>
        <span class="pill">${v._items.length} szt. sprzętu</span></div>
      </button>`; }).join('')}
    <div class="soon">Kolejne samochody będą dochodzić stopniowo.</div>
    <div class="foot">Dane z rozpiski sprzętu. Zgłoś błąd, jeśli coś się nie zgadza z wozem.</div>`;
  $app.querySelectorAll('[data-v]').forEach(b => b.onclick = () => go('#/v/' + b.dataset.v));
}

/* ---------- ekran wozu ---------- */
function vehicle(v) {
  const p = prefs.get();
  let sel = new Set((p.sel && p.sel[v.id]) || ORDER.filter(id => v._cmp[id]));
  let count = p.count || 20;
  const d = store.get(v.id);
  const wrongN = Object.keys(d.wrong).filter(k => v._items.some(i => i.key === k)).length;
  const known = Object.keys(d.right).filter(k => !d.wrong[k] && v._items.some(i => i.key === k)).length;

  const render = () => {
    $app.innerHTML = `
      ${top('#/', v.name, v.sub + ' · ' + v.updated)}
      <div class="stats">
        <div class="stat"><b>${v._items.length}</b><span>sprzętu</span></div>
        <div class="stat"><b>${known}</b><span>opanowane</span></div>
        <div class="stat"><b>${wrongN}</b><span>do powtórki</span></div>
      </div>
      <div class="modes">
        <button class="mode primary" data-go="quiz"><span class="ic">?</span><span><b>Gdzie to leży?</b><span class="d">Sprzęt → wybierz skrytkę (ABCD)</span></span></button>
        <button class="mode" data-go="reverse"><span class="ic">⇄</span><span><b>Co jest w skrytce?</b><span class="d">Skrytka → wybierz sprzęt, który tam jest</span></span></button>
        <button class="mode" data-go="review" ${wrongN ? '' : 'disabled'}><span class="ic">↻</span><span><b>Powtórka błędów${wrongN ? ' (' + wrongN + ')' : ''}</b><span class="d">${wrongN ? 'Tylko to, co ostatnio pomyliłeś' : 'Na razie brak pomyłek'}</span></span></button>
        <button class="mode" data-go="browse"><span class="ic">▦</span><span><b>Przeglądaj skrytki</b><span class="d">Zdjęcie skrytki + pełna lista sprzętu</span></span></button>
      </div>
      <div class="settings">
        <h3>Z których skrytek pytać</h3>
        <div class="chips">${ORDER.filter(id => v._cmp[id]).map(id => `<button class="chip ${sel.has(id) ? 'on' : ''}" data-sel="${id}">${cmpLabel(v, id)}</button>`).join('')}</div>
        <div class="row"><span class="lbl">Liczba pytań:</span>${[10, 20, 40, 0].map(n => `<button class="chip ${count === n ? 'on' : ''}" data-count="${n}">${n || 'Wszystkie'}</button>`).join('')}</div>
      </div>
      <div class="map">${truckSVG(v)}<div class="cap">Kliknij skrytkę, żeby zobaczyć co w niej jest</div></div>
      ${d.games ? `<button class="btn ghost" data-reset>Wyzeruj postęp</button>` : ''}`;
    $app.querySelectorAll('[data-sel]').forEach(b => b.onclick = () => {
      const id = b.dataset.sel; sel.has(id) ? sel.delete(id) : sel.add(id);
      if (!sel.size) sel.add(id);
      const pp = prefs.get(); pp.sel = pp.sel || {}; pp.sel[v.id] = [...sel]; prefs.set(pp); render();
    });
    $app.querySelectorAll('[data-count]').forEach(b => b.onclick = () => { count = +b.dataset.count; const pp = prefs.get(); pp.count = count; prefs.set(pp); render(); });
    $app.querySelectorAll('[data-go]').forEach(b => b.onclick = () => {
      const m = b.dataset.go;
      if (m === 'browse') return go(`#/v/${v.id}/browse/${[...sel][0] || 'K1'}`);
      go(`#/v/${v.id}/${m}`);
    });
    $app.querySelectorAll('.cmp').forEach(g => g.onclick = () => go(`#/v/${v.id}/browse/${g.dataset.cmp}`));
    const r = $app.querySelector('[data-reset]');
    if (r) r.onclick = () => { if (confirm('Wyzerować postęp dla tego wozu?')) { store.set(v.id, { wrong: {}, right: {}, games: 0 }); vehicle(v); } };
  };
  render();
}

/* ---------- quiz ---------- */
function startQuiz(v, mode) {
  const p = prefs.get();
  const sel = new Set((p.sel && p.sel[v.id]) || ORDER);
  const count = p.count ?? 20;
  const d = store.get(v.id);
  let pool;
  if (mode === 'review') pool = v._items.filter(i => d.wrong[i.key]);
  else pool = v._items.filter(i => sel.has(i.c));
  if (!pool.length) return go(`#/v/${v.id}`);
  // przedmioty pomylone wcześniej trafiają częściej na początek
  pool = shuffle(pool).sort((a, b) => (d.wrong[b.key] || 0) - (d.wrong[a.key] || 0) + (Math.random() - .5) * 1.2);
  const n = mode === 'review' || !count ? pool.length : Math.min(count, pool.length);
  const queue = shuffle(pool.slice(0, n));
  const st = { v, mode, queue, total: queue.length, idx: 0, score: 0, misses: [], firstTry: new Set(), retried: new Set() };
  d.games = (d.games || 0) + 1; store.set(v.id, d);
  ask(st);
}

function makeQuestion(st) {
  const { v, mode } = st;
  const it = st.queue[st.idx];
  if (mode === 'reverse') {
    // pytanie: która rzecz jest w skrytce it.c? Złe odpowiedzi – sprzęt, którego nie ma w tej skrytce
    const wrong = pick(v._items.filter(x => !x.locs.includes(it.c) && x.n !== it.n), 3);
    return { it, opts: shuffle([it, ...wrong]).map(x => ({ id: x.key, label: x.n, ok: x === it, item: x })) };
  }
  const others = ORDER.filter(id => v._cmp[id] && !it.locs.includes(id));
  const opts = [it.c, ...pick(others, 3)].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  return { it, opts: opts.map(id => ({ id, label: cmpLabel(v, id), ok: id === it.c })) };
}

function ask(st) {
  if (st.idx >= st.queue.length) return result(st);
  const { v, mode } = st;
  const q = makeQuestion(st);
  const it = q.it, c = v._cmp[it.c];
  const isRev = mode === 'reverse';
  const pct = Math.round(st.idx / st.queue.length * 100);
  const back = `#/v/${v.id}`;
  $app.innerHTML = `
    ${top(back, isRev ? 'Co jest w skrytce?' : mode === 'review' ? 'Powtórka błędów' : 'Gdzie to leży?', v.name)}
    <div class="progress"><i style="width:${pct}%"></i></div>
    <div class="pmeta"><span>Pytanie ${st.idx + 1} / ${st.queue.length}</span><span>✓ ${st.score}</span></div>
    <div class="q">
      ${isRev
        ? `<div class="ask">Która z tych rzeczy jest</div><div class="item">${esc(where(c))}?</div>
           ${c.photo ? `<div class="qimg cmpimg" data-zoom="${c.photo}"><img src="${c.photo}" alt="Skrytka ${esc(c.label)}"></div>` : ''}`
        : `<div class="ask">Gdzie znajduje się</div><div class="item">${esc(it.n)}?</div>
           ${it.img ? `<div class="qimg" data-zoom="${it.img}"><img src="${it.img}" alt="${esc(it.n)}"></div>` : ''}`}
    </div>
    <div class="answers ${isRev ? 'list' : ''}">
      ${q.opts.map((o, i) => `<button class="ans" data-i="${i}"><span class="k">${'ABCD'[i]}</span>${esc(o.label)}</button>`).join('')}
    </div>
    <div id="fb"></div>`;
  const btns = [...$app.querySelectorAll('.ans')];
  let answered = false;
  const answer = i => {
    if (answered) return; answered = true;
    const o = q.opts[i], ok = o.ok;
    btns.forEach((b, j) => { b.disabled = true; if (q.opts[j].ok) b.classList.add('ok'); else if (j === i) b.classList.add('no'); else b.classList.add('fade'); });
    record(v, it, ok);
    if (ok) { if (!st.retried.has(it.key)) st.score++; }
    else {
      if (!st.retried.has(it.key)) st.misses.push({ it, chose: isRev ? o.item.n : o.label });
      // wraca za kilka pytań
      if (!st.retried.has(it.key)) { st.retried.add(it.key); const at = Math.min(st.queue.length, st.idx + 4 + (Math.random() * 3 | 0)); st.queue.splice(at, 0, it); }
    }
    const photo = c.photo;
    let html = `<div class="fb ${ok ? 'good' : 'bad'}">
      <div class="verdict">${ok ? 'Dobrze!' : 'Nie tym razem'}</div>`;
    if (isRev) {
      html += `<p><b>${esc(it.n)}</b> → ${esc(c.label)}${it.sub ? ' (' + esc(it.sub) + ')' : ''}</p>`;
      if (!ok) html += `<p class="muted small">${esc(o.item.n)} jest w: <b>${o.item.locs.map(id => cmpLabel(v, id)).join(', ')}</b></p>`;
    } else {
      html += `<p><b>${esc(it.n)}</b> jest <b>${esc(where(c))}</b>${it.sub ? ' – ' + esc(it.sub) : ''}.</p>`;
      if (it.locs.length > 1) html += `<p class="muted small">Ten sprzęt jest też w: ${it.locs.filter(x => x !== it.c).map(id => cmpLabel(v, id)).join(', ')}.</p>`;
    }
    if (!ok && !isRev) html += `<div class="minimap">${truckSVG(v, { hl: [it.c], bad: [o.id], clickable: false })}</div>`;
    if (photo && !isRev) html += `<div class="ph" data-zoom="${photo}"><img src="${photo}" alt=""><span>${c.id === 'DACH' ? 'Dach' : c.id === 'KABINA' ? 'Kabina' : 'Skrytka ' + esc(c.label)} – kliknij, żeby powiększyć</span></div>`;
    else if (!isRev && c.id === 'K1') html += `<p class="muted small">Brak zdjęcia skrytki K1 w rozpisce.</p>`;
    if (isRev && !ok && o.item.img) html += `<div class="ph" data-zoom="${o.item.img}"><img src="${o.item.img}" alt=""></div>`;
    html += `</div><button class="btn" id="next">Dalej →</button>`;
    document.getElementById('fb').innerHTML = html;
    const nx = document.getElementById('next');
    nx.onclick = () => { st.idx++; ask(st); window.scrollTo(0, 0); };
    nx.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
  btns.forEach((b, i) => b.onclick = () => answer(i));
  st.key = e => {
    if (!viewer.hidden) return;
    const k = e.key.toLowerCase();
    const idx = '1234'.indexOf(k) >= 0 ? '1234'.indexOf(k) : 'abcd'.indexOf(k);
    if (!answered && idx >= 0 && idx < btns.length) answer(idx);
    else if (answered && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); document.getElementById('next').click(); }
  };
  keyHandler = st.key;
}
let keyHandler = null;
document.addEventListener('keydown', e => keyHandler && keyHandler(e));

function result(st) {
  keyHandler = null;
  const { v } = st;
  const pct = Math.round(st.score / st.total * 100);
  const msg = pct === 100 ? 'Perfekcyjnie. Skrytki w małym palcu.' : pct >= 80 ? 'Bardzo dobrze, jeszcze kilka rzeczy do dopracowania.' : pct >= 50 ? 'Nieźle. Przejrzyj pomyłki i powtórz.' : 'Na początek OK – przejrzyj skrytki i spróbuj jeszcze raz.';
  $app.innerHTML = `
    ${top(`#/v/${v.id}`, 'Wynik', v.name)}
    <div class="score"><div class="eyebrow">Za pierwszym razem</div><div class="big">${st.score}<small> / ${st.total}</small></div><p class="muted">${msg}</p></div>
    ${st.misses.length ? `<div class="misses">${st.misses.map(m => `<div class="miss"><span>${esc(m.it.n)}${m.it.sub ? `<br><span class="muted small">${esc(m.it.sub)}</span>` : ''}</span><b>${esc(cmpLabel(v, m.it.c))}</b></div>`).join('')}</div>` : ''}
    <button class="btn" id="again">Jeszcze raz</button>
    ${st.misses.length ? `<button class="btn ghost" id="rev">Powtórz tylko błędy</button>` : ''}
    <button class="btn ghost" id="back">Wróć do wozu</button>`;
  document.getElementById('again').onclick = () => startQuiz(v, st.mode === 'review' ? 'quiz' : st.mode);
  const r = document.getElementById('rev'); if (r) r.onclick = () => startQuiz(v, 'review');
  document.getElementById('back').onclick = () => go(`#/v/${v.id}`);
}

/* ---------- przeglądanie ---------- */
function browse(v, cid) {
  keyHandler = null;
  const c = v._cmp[cid] || v.compartments[0];
  let lastSub = null;
  const rows = c.items.map((raw, i) => {
    const it = typeof raw === 'string' ? { n: raw } : raw;
    let pre = '';
    if (it.sub && it.sub !== lastSub) pre = `<li class="grp">${esc(it.sub)}</li>`;
    lastSub = it.sub || null;
    return pre + `<li><span class="n">${i + 1}</span><span>${esc(it.n)}</span>${it.img ? `<img src="${it.img}" alt="" data-zoom="${it.img}">` : ''}</li>`;
  }).join('');
  $app.innerHTML = `
    ${top(`#/v/${v.id}`, (c.side === 'K' || c.side === 'D') ? 'Skrytka ' + c.label : c.label, v.name + ' · ' + c.items.length + ' pozycji')}
    <div class="tabs">${ORDER.filter(id => v._cmp[id]).map(id => `<button class="tab ${id === c.id ? 'on' : ''}" data-t="${id}">${cmpLabel(v, id)}</button>`).join('')}${(v.extraPhotos || []).map((e, i) => `<button class="tab" data-x="${i}">${esc(e.label)}</button>`).join('')}</div>
    ${c.photo ? `<div class="cphoto" data-zoom="${c.photo}"><img src="${c.photo}" alt="Skrytka ${esc(c.label)}"></div>` : `<div class="nophoto">Brak zdjęcia tej skrytki w rozpisce</div>`}
    ${c.photo2 ? `<div class="cphoto" data-zoom="${c.photo2}"><img src="${c.photo2}" alt=""></div>` : ''}
    <ul class="ilist">${rows}</ul>
    <div style="height:14px"></div>
    <button class="btn" id="q">Pytaj z tej skrytki</button>`;
  $app.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { history.replaceState(null, '', `#/v/${v.id}/browse/${b.dataset.t}`); browse(v, b.dataset.t); });
  $app.querySelectorAll('[data-x]').forEach(b => b.onclick = () => openImg(v.extraPhotos[+b.dataset.x].src));
  document.getElementById('q').onclick = () => {
    const pp = prefs.get(); pp.sel = pp.sel || {}; pp.sel[v.id] = [c.id]; prefs.set(pp); go(`#/v/${v.id}/quiz`);
  };
  const on = $app.querySelector('.tab.on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
}

/* ---------- router ---------- */
function route() {
  keyHandler = null; viewer.hidden = true;
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] !== 'v') return home();
  const v = getV(parts[1]);
  if (!v) return home();
  const m = parts[2];
  if (!m) return vehicle(v);
  if (m === 'quiz' || m === 'reverse' || m === 'review') return startQuiz(v, m);
  if (m === 'browse') return browse(v, parts[3]);
  vehicle(v);
}
window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });
route();
})();
