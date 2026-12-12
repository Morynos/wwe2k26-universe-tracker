import * as C from './core/core.js';
import { MATCH_TYPES, FINISHES, SEED_SOURCE } from './core/seed.js';
const BELT = 'IMG_belt.webp';
const VERSION = '1.2.0';
import * as DBS from './storage.js';
import { saveJson, shareJson, pickFile, isNative, apk, haptic, onBackButton, exitApp, pickImage } from './platform.js';
import * as UP from './core/update.js';
import * as D from './core/draft.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let index = []; // [{id,name,updated}]
let U = null; let ST = null; let dirty = false; let saveT = null;
const A = {}; // actions
let sheet = null; let pendingGo = null; const goAfter = (h) => { pendingGo = h; }; // {html fn, draft}

// ---------- persistence ----------
async function loadIndex() { index = (await DBS.get('index')) || []; }
async function saveIndex() { await DBS.set('index', index); }
async function openUniverse(id) { if (U && U.id === id) return; await savingP;
  let raw = null; try { raw = await DBS.get('u:' + id); if (!raw || !Array.isArray(raw.superstars) || !Array.isArray(raw.shows)) throw new Error('bad'); U = C.migrate(raw); recalc(); }
  catch (e) { const bk = (await safeGet('bk:' + id)) || []; if (bk.length) { U = C.migrate(JSON.parse(bk[bk.length - 1].data)); recalc(); if (bk[bk.length - 1].belts) await restoreBelts(U.id, bk[bk.length - 1].belts); dirty = true; flush(); setTimeout(() => toast('Zapis był uszkodzony – przywrócono ostatnią kopię automatyczną'), 300); } else { U = null; ST = null; setTimeout(() => toast('Nie udało się odczytać uniwersum. Zaimportuj kopię JSON.'), 300); } } }
async function safeGet(k) { try { return await DBS.get(k); } catch (e) { return null; } }
const BK_N = 5, BK_EVERY = 20 * 60 * 1000;
async function autoBackup(UU, force) { try { const k = 'bk:' + UU.id; const list = (await safeGet(k)) || []; const last = list[list.length - 1];
  if (!force && last && Date.now() - last.at < BK_EVERY) return; const ent = { at: Date.now(), data: JSON.stringify(UU), n: (UU.shows || []).reduce((a, x) => a + x.matches.length, 0) }; const bl = await collectBelts(UU.id, UU.titles); const bsz = beltsSize(bl); if (bsz > 0) { if (bsz <= 3e6) ent.belts = bl; else ent.bs = bsz; } list.push(ent); while (list.length > BK_N) list.shift(); await DBS.set(k, list); } catch (e) { /* backups are best-effort */ } }
async function backups(id) { return (await safeGet('bk:' + id)) || []; }
function recalc() { ST = U ? C.compute(U) : null; }
function changed() { recalc(); dirty = true; clearTimeout(saveT); saveT = setTimeout(flush, 250); }
let savingP = Promise.resolve();
function flush() { if (!dirty || !U) return savingP; dirty = false; const UU = U; savingP = savingP.then(() => doSave(UU)); return savingP; }
async function doSave(U) { U.updated = new Date().toISOString();
  try { await DBS.set('u:' + U.id, U); } catch (e) { try { for (const x of index) if (x.id !== U.id) await DBS.del('bk:' + x.id); await DBS.set('u:' + U.id, U); toast('Mało miejsca – usunięto stare kopie automatyczne innych uniwersów'); } catch (e2) { dirty = true; toast('Brak miejsca w pamięci! Zrób eksport kopii i usuń niepotrzebne uniwersa.'); return; } }
  autoBackup(U);
  const m = index.find((x) => x.id === U.id); if (m) { m.name = U.name; m.updated = U.updated; } else index.push({ id: U.id, name: U.name, updated: U.updated }); await saveIndex(); toastSaved(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
window.addEventListener('pagehide', flush);

// ---------- helpers ----------
const sup = (id) => U.superstars.find((s) => s.id === id);
const brand = (id) => U.brands.find((b) => b.id === id) || (U.retired || []).find((b) => b.id === id); // retired brands keep old shows readable
const title = (id) => U.titles.find((t) => t.id === id);
const nm = (id) => (sup(id) || { name: '?' }).name;
const holdersName = (ids) => { const t = U.teams.find((g) => g.memberIds.length === ids.length && ids.every((i) => g.memberIds.includes(i))); return t ? t.name + ' <small>(' + ids.map(nm).map(esc).join(' & ') + ')</small>' : ids.map(nm).map(esc).join(' & '); };
const bcolor = (ids) => { const b = brand((ids || [])[0]); return b ? b.color : '#9aa3b2'; };
const dayLabel = (day) => { const w = Math.floor(day / 7); const d = C.fromKey(w); return C.DAYS[day % 7] + ', ' + C.MONTHS[d.m].slice(0, 3) + '. tydz. ' + d.w + ', rok ' + d.y; };
const showTitle = (s) => s.name + (s.kind === 'weekly' ? '' : '');
const rec = (id) => ST.rec[id] || { w: 0, l: 0, d: 0, sw: 0, sl: 0, sd: 0, tw: 0, tl: 0, td: 0, pct: 0, streak: '', matches: [], total: 0 };
const pct = (x) => Math.round(x * 100) + '%';
const go = (h) => { location.hash = h; };
const base = () => '#/u/' + U.id;
function toast(t) { const el = $('#toast'); el.classList.remove('snack'); el.textContent = t; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 2200); }
let undoSnap = null;
function snack(label, snap) { undoSnap = snap; const el = $('#toast'); el.innerHTML = '<span>' + esc(label) + '</span><button class="undo" data-a="undo">Cofnij</button>'; el.classList.add('on', 'snack'); clearTimeout(el._t); el._t = setTimeout(() => { el.classList.remove('on', 'snack'); undoSnap = null; }, 6000); haptic(); }
function withUndo(label, fn) { const snap = JSON.stringify(U); fn(); changed(); snack(label, snap); }
A.undo = () => { if (!undoSnap) return; U = C.migrate(JSON.parse(undoSnap)); undoSnap = null; changed(); $('#toast').classList.remove('on', 'snack'); toast('Cofnięto'); render(); };
function celebrate(t, sub) { let el = document.getElementById('fx'); if (el) el.remove(); el = document.createElement('div'); el.id = 'fx'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<div class="fxin"><div class="fxt">✓ ' + esc(t) + '</div>' + (sub ? '<div class="fxs">' + esc(sub) + '</div>' : '') + '</div>'; document.body.appendChild(el); setTimeout(() => el.remove(), 1300); }
let lastBack = 0;
function handleBack() {
  if (document.getElementById('tour')) { endTour(); return 'tour'; }
  if (sheet) { history.back(); return 'sheet'; }
  const h = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const scr = h[0] === 'u' ? h[2] || 'home' : 'list';
  if (scr === 'home' || scr === 'list') { if (Date.now() - lastBack < 2000) { exitApp(); return 'exit'; } lastBack = Date.now(); toast('Naciśnij ponownie, aby wyjść'); return 'armed'; }
  if (['cal', 'roster', 'titles', 'riv', 'rank'].includes(scr)) { go(base() + '/home'); return 'home'; }
  if (navDepth > 0) history.back(); else go(base() + '/home'); return 'back';
}
let navDepth = 0; window.addEventListener('hashchange', () => { navDepth++; });
onBackButton(handleBack);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && (sheet || document.getElementById('tour'))) handleBack(); });
function toastSaved() { const el = $('#saved'); if (!el) return; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 900); }
const chip = (b) => b ? '<span class="bchip" style="--c:' + b.color + '">' + esc(b.short || b.name) + '</span>' : '<span class="bchip" style="--c:#6b7280">FA</span>';
const outcomeBadge = (o) => '<span class="ob ob-' + o + '">' + (o === 'W' ? 'W' : o === 'L' ? 'P' : o === 'D' ? 'R' : 'NC') + '</span>';

function matchLine(m) {
  const res = m.result || {};
  const sides = m.sides.map((s, i) => { const win = res.kind === 'win' && res.side === i; return '<span class="' + (win ? 'win' : res.kind === 'win' ? 'lose' : '') + '">' + (s.ids.length ? s.ids.map(nm).map(esc).join(' & ') : '—') + '</span>'; }).join('<i> vs </i>');
  return sides;
}
function matchMeta(m) {
  const t = (m.titleIds || []).map((id) => title(id)).filter(Boolean).map((t) => t.name);
  const bits = [esc(m.type)]; if (t.length) bits.push('🏆 ' + esc(t.join(' + '))); if (m.cashIn) bits.push('💼 Cash-in'); const rv = m.rivalryId && U.rivalries.find((x) => x.id === m.rivalryId); if (rv) bits.push('⚔ ' + esc(rv.name));
  const r = m.result || {}; if (r.kind === 'win') bits.push((m.finish ? esc(m.finish) : 'wygrana')); if (r.kind === 'draw') bits.push('remis'); if (r.kind === 'nc') bits.push('no contest');
  return bits.join(' · ');
}

// ---------- layout ----------
const NAVI = {"home":"<svg viewBox=\"0 0 24 24\"><path d=\"M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z\"/></svg>","cal":"<svg viewBox=\"0 0 24 24\"><path d=\"M7 2v3M17 2v3M3 8h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"/><path d=\"M7 12h3v3H7zM14 12h3v3h-3z\"/></svg>","roster":"<svg viewBox=\"0 0 24 24\"><circle cx=\"8\" cy=\"8\" r=\"3.5\"/><circle cx=\"16.5\" cy=\"8.5\" r=\"3\"/><path d=\"M1.5 20c0-4 3-6.5 6.5-6.5s6.5 2.5 6.5 6.5zM14 20c.2-2.4-.6-4.4-2-5.8 1.3-.6 2.9-.9 4.5-.7 3 .4 5.5 2.6 5.5 6.5z\"/></svg>","titles":"<svg viewBox=\"0 0 24 24\"><path d=\"M1 9h4l2-3h10l2 3h4v6h-4l-2 3H7l-2-3H1z\" opacity=\".45\"/><circle cx=\"12\" cy=\"12\" r=\"4.5\"/></svg>","riv":"<svg viewBox=\"0 0 24 24\"><path d=\"M3 3l8 8-2 2-8-8V3zM21 3v2l-8 8-2-2 8-8zM5 16l3 3-2 2-3-3zM19 16l2 2-2 3-3-3z\"/><path d=\"M8 14l2 2-3 3-2-2zM16 14l3 3-2 2-3-3z\"/></svg>","rank":"<svg viewBox=\"0 0 24 24\"><path d=\"M3 14h4v7H3zM10 9h4v12h-4zM17 4h4v17h-4z\"/></svg>"};
function shell(title, body, opts = {}) {
  const tab = opts.tab;
  const tabs = [['home', 'Pulpit'], ['cal', 'Kalendarz'], ['roster', 'Roster'], ['titles', 'Pasy'], ['riv', 'Rywalizacje'], ['rank', 'Ranking']];
  return '<header class="top" style="--c:' + (opts.color || 'var(--accent)') + '">' + (opts.back ? '<button class="ib" data-a="back" aria-label="Wstecz">‹</button>' : '<button class="ib logo" data-a="nav" data-x="#/">2K26</button>') +
    '<div class="tt"><div class="t1">' + title + '</div>' + (opts.sub ? '<div class="t2">' + opts.sub + '</div>' : '') + '</div>' +
    (opts.right || '<button class="ib" data-a="search" aria-label="Szukaj">⌕</button><button class="ib" data-a="nav" data-x="' + base() + '/settings" aria-label="Ustawienia">⚙</button>') + '<span id="saved">✓</span></header>' +
    '<main class="scr ' + (opts.cls || '') + '">' + body + '</main>' +
    '<nav class="tabs">' + tabs.map(([k, l]) => '<button class="' + (tab === k ? 'on' : '') + '" data-a="nav" data-x="' + base() + '/' + k + '"' + (tab === k ? ' aria-current="page"' : '') + '><b>' + NAVI[k] + '</b><span>' + l + '</span></button>').join('') + '</nav>';
}

// ---------- screens ----------
const SCR = {};
SCR.universes = () => '<header class="top hero"><div class="tt"><img class="hicon" src="IMG_icon.webp" alt=""><div class="brandmark">2K26 <em>UNIVERSE</em> TRACKER</div><div class="t2">Twoje uniwersa (zapisy)</div></div></header><main class="scr pad">' +
  (index.length ? index.slice().sort((a, b) => (b.updated || '').localeCompare(a.updated || '')).map((x) => '<button class="card ucard" data-a="openU" data-x="' + x.id + '"><div class="h2">' + esc(x.name) + '</div><div class="muted">Ostatnio: ' + (x.updated ? new Date(x.updated).toLocaleString('pl-PL') : '—') + '</div></button>').join('') : '<div class="empty">Nie masz jeszcze żadnego uniwersum.<br>Utwórz pierwsze poniżej.</div>') +
  (index.length ? '' : '<section class="welcome glass"><div class="h2">Witaj! 👋</div><ol class="steps"><li><b>Utwórz uniwersum</b> – jednym dotknięciem, z gotowym rosterem WWE 2K26.</li><li><b>Wpisuj wyniki</b> gal z gry – pasy, serie i ranking policzą się same.</li><li><b>Śledź historię</b> – rywalizacje, panowania, draft rosterów.</li></ol><button class="btn big bigred" data-a="quickU">⚡ Szybki start: RAW + SmackDown</button><p class="hint">Gotowy roster i kalendarz. Wszystko zmienisz później w Ustawieniach.</p></section>') +
  '<button class="btn big ' + (index.length ? 'primary' : '') + '" data-a="newU">+ Nowe uniwersum</button><button class="btn big ghost" data-a="importFile">Importuj kopię (JSON)</button><button class="btn ghost" data-a="help">❔ Pomoc i najczęstsze pytania</button>' +
  '<p class="muted small">Dane są zapisywane tylko na tym urządzeniu. Aplikacja sama robi kopie automatyczne, a w Ustawieniach możesz zapisać kopię do pliku.</p></main>';

const streakChip = (st) => { if (!st) return '<span class="stk n">—</span>'; const k = st[0]; const n = st.slice(1); return '<span class="stk ' + (k === 'W' ? 'w' : k === 'L' ? 'l' : 'n') + '" title="' + (k === 'W' ? 'seria wygranych' : k === 'L' ? 'seria porażek' : 'remis') + '">' + (k === 'W' ? 'W' : k === 'L' ? 'P' : 'R') + n + (k === 'W' ? ' ▲' : k === 'L' ? ' ▼' : '') + '</span>'; };
const medal = (n) => '<span class="medal m' + Math.min(n, 4) + '">' + n + '</span>';
const shortTitle = (t) => { const n = t.name.replace(/ Championship$/i, '').replace(/^(WWE|Women's|Undisputed WWE) /, (m) => m === "Women's " ? "Women's " : ''); return n; };
function champCard(t, c) { return '<button class="ccard" data-tid="' + t.id + '" style="--c:' + bcolor([t.brandId]) + '" data-a="nav" data-x="' + base() + '/t/' + t.id + '"><div class="cname">' + (c ? holdersName(c.holders) : '<span class="muted">Wakat</span>') + '</div>' + beltImg(t, 'beltimg') + '<div class="ctitle">' + esc(shortTitle(t)) + '</div></button>'; }
function heroCard(wk) {
  let nx = null; for (let k = wk; k < wk + 8 && !nx; k++) { const sl = C.slotsForWeek(U, k); nx = sl.find((x) => !(x.matches || []).length || (x.matches || []).some((m) => !m.result || !m.result.kind)) || null; }
  if (!nx) return '<section class="herocard"><div class="hk">Wszystko wpisane</div><div class="hn">' + C.weekLabel(wk) + '</div><div class="hd">Wyniki najbliższych gal są już zapisane.</div><button class="btn bigred" data-a="week" data-x="1">Następny tydzień ›</button><img class="hstar" src="' + BELT + '" alt=""></section>';
  const d = C.fromKey(nx.week);
  return '<section class="herocard"><div class="hk">' + (nx.kind === 'ple' ? 'Następna gala PLE:' : 'Następna gala:') + '</div><div class="hn">' + esc(nx.name) + '</div><div class="hd">📅 ' + C.DAYS[nx.dow] + ' · ' + C.MONTHS[d.m] + ', tydzień ' + d.w + ' · rok ' + d.y + (nx.week > wk ? ' · za ' + (nx.week - wk) + ' tyg.' : '') + '</div><button class="btn bigred" data-a="openSlot" data-x="' + esc(nx.slot) + '" data-w="' + nx.week + '" data-new="1">✎ Wpisz wyniki</button><img class="hstar" src="' + BELT + '" alt=""></section>';
}
SCR.home = () => {
  const wk = U.current; const slots = C.slotsForWeek(U, wk);
  const champs = U.titles.filter((t) => t.active && t.kind === 'title').map((t) => ({ t, c: ST.champ(t.id) }));
  const recent = ST.list.filter((x) => x.m.result && x.m.result.kind).slice(-5).reverse();
  let nextPle = null; for (let k = wk; k < wk + 60 && !nextPle; k++) { const p = C.slotsForWeek(U, k).find((s) => s.kind === 'ple'); if (p) nextPle = p; }
  const rivs = U.rivalries.filter((r) => r.stage !== 'Zakończona'); const top5 = C.ranking(U, ST, {}).slice(0, 5);
  return shell(esc(U.name), heroCard(wk) +
    '<div class="pad">' +
    '<h3 class="sec gold"><span class="ico">♛</span>Aktualni mistrzowie <button class="seeall" data-a="nav" data-x="' + base() + '/titles">Zobacz wszystkie ›</button></h3><div class="crow">' + champs.map(({ t, c }) => champCard(t, c)).join('') + '</div>' +
    '<section class="glass top5"><h3 class="sec gold"><span class="ico">🏆</span>Top 5 ranking <button class="seeall" data-a="nav" data-x="' + base() + '/rank">Pełny ranking ›</button></h3><div class="muted small sub5">Ranking – najwięcej wygranych</div>' +
    (top5.length ? top5.map((x) => '<button class="t5row" data-a="nav" data-x="' + base() + '/s/' + x.id + '">' + medal(x.rank) + '<span class="nmw"><b>' + esc(x.s.name) + '</b><small>' + x.w + '-' + x.l + '-' + x.d + '</small></span>' + streakChip(x.streak) + '</button>').join('') : '<div class="empty">Ranking pojawi się po pierwszych walkach z wynikiem.<button class="btn primary" data-a="openSlot" data-x="' + esc((slots[0] || {}).slot || '') + '" data-w="' + wk + '">Wpisz pierwszą walkę</button></div>') + '</section>' +
    '<section class="weekbar glass"><button class="ib" data-a="week" data-x="-1" aria-label="Poprzedni tydzień">‹</button><div><div class="wk">' + C.weekLabel(wk) + '</div><div class="muted small">Bieżący tydzień</div></div><button class="ib" data-a="week" data-x="1" aria-label="Następny tydzień">›</button></section>' +
    '<h3 class="sec">Gale w tym tygodniu</h3>' + (slots.length ? slots.map(slotCard).join('') : '<div class="empty">Brak gal w tym tygodniu.</div>') +
    '<button class="btn big" data-a="week" data-x="1">Następny tydzień ›</button>' +
    (nextPle ? '<h3 class="sec">Najbliższa PLE</h3><button class="card ple" data-a="openSlot" data-x="' + esc(nextPle.slot) + '" data-w="' + nextPle.week + '"><div class="h2">' + esc(nextPle.name) + '</div><div class="muted">' + C.weekLabel(nextPle.week) + (nextPle.week > wk ? ' · za ' + (nextPle.week - wk) + ' tyg.' : ' · w tym tygodniu') + '</div></button>' : '') +
    '<h3 class="sec">Aktywne rywalizacje</h3>' + (rivs.length ? rivs.slice(0, 4).map(rivCard).join('') : '<div class="empty">Brak aktywnych rywalizacji.<button class="btn" data-a="editRiv" data-x="">+ Nowa rywalizacja</button></div>') +
    (recent.length ? '<h3 class="sec">Ostatnie wyniki</h3><div class="card list">' + recent.map((x) => '<button class="row col" data-a="nav" data-x="' + base() + '/show/' + x.show.id + '"><div class="ml">' + matchLine(x.m) + '</div><div class="muted small">' + esc(x.show.name) + ' · ' + matchMeta(x.m) + '</div></button>').join('') + '</div>' : '') +
    '</div>', { tab: 'home', sub: 'Pulpit', cls: 'homescr' });
};
function slotCard(s) {
  const n = (s.matches || []).length; const done = (s.matches || []).filter((m) => m.result && m.result.kind).length;
  return '<button class="card show ' + (s.kind === 'ple' ? 'isple' : '') + '" style="--c:' + bcolor(s.brandIds) + '" data-a="openSlot" data-x="' + esc(s.slot) + '" data-w="' + s.week + '"><div class="sday">' + C.DAYS[s.dow] + '</div><div class="sbody"><div class="h2">' + esc(s.name) + (s.kind === 'ple' ? ' <span class="tag">PLE</span>' : '') + '</div><div class="muted small">' + (n ? done + '/' + n + ' walk z wynikiem' : 'Brak walk – dotknij, aby zabookować') + '</div></div><div class="chev">›</div></button>';
}
function rivCard(r) {
  return '<button class="card riv" style="--c:' + bcolor([r.brandId]) + '" data-a="nav" data-x="' + base() + '/r/' + r.id + '"><div class="h2">' + esc(r.name) + '</div><div class="small">' + r.sides.map((s) => s.map(nm).map(esc).join(' & ') || '—').join(' <i>vs</i> ') + '</div><div class="stage st' + C.STAGES.indexOf(r.stage) + '">' + esc(r.stage) + '</div></button>';
}

SCR.cal = (p) => {
  const wk0 = p[0] != null ? +p[0] : U.current; const d = C.fromKey(wk0); const first = C.weekKey(d.y, d.m, 1);
  let html = '<section class="weekbar"><button class="ib" data-a="nav" data-x="' + base() + '/cal/' + Math.max(0, first - 4) + '">‹</button><div><div class="wk">' + C.MONTHS[d.m] + ' · Rok ' + d.y + '</div><div class="muted small">Dotknij galę, aby ją otworzyć</div></div><button class="ib" data-a="nav" data-x="' + base() + '/cal/' + (first + 4) + '">›</button></section><div class="pad">';
  for (let w = 0; w < 4; w++) { const k = first + w; html += '<h3 class="sec ' + (k === U.current ? 'curw' : '') + '">Tydzień ' + (w + 1) + (k === U.current ? ' · bieżący' : '') + (k !== U.current ? ' <button class="lnk" data-a="setWeek" data-x="' + k + '">ustaw jako bieżący</button>' : '') + '</h3>' + C.slotsForWeek(U, k).map(slotCard).join(''); }
  html += '<button class="btn ghost" data-a="newSpecial" data-x="' + wk0 + '">+ Gala specjalna w tym miesiącu</button>';
  const past = U.shows.filter((s) => s.matches.length).sort((a, b) => C.dayNum(b.week, b.dow) - C.dayNum(a.week, a.dow));
  html += '<h3 class="sec">Historia gal (' + past.length + ')</h3>' + (past.length ? '<div class="card list">' + past.map((s) => '<button class="row" data-a="nav" data-x="' + base() + '/show/' + s.id + '"><span><span class="dot" style="--c:' + bcolor(s.brandIds) + '"></span>' + esc(s.name) + '</span><span class="muted small">' + C.weekLabel(s.week).replace('Rok ', 'R') + '</span></button>').join('') + '</div>' : '<div class="empty">Jeszcze nie ma rozegranych gal.</div>');
  return shell('Kalendarz', html + '</div>', { tab: 'cal' });
};

SCR.show = (p) => {
  const s = U.shows.find((x) => x.id === p[0]); if (!s) return SCR.home();
  const done = s.matches.filter((m) => m.result && m.result.kind).length; const body = '<div class="showhead arenahead" style="--c:' + bcolor(s.brandIds) + '"><div class="lbl gold">' + (s.kind === 'ple' ? 'Premium Live Event' : 'Karta walk') + ' · ' + done + '/' + s.matches.length + ' z wynikiem</div><div class="h1">' + esc(s.name) + '</div><div>' + C.DAYS[s.dow] + ' · ' + C.weekLabel(s.week) + '</div><div class="chips">' + s.brandIds.map((b) => chip(brand(b))).join('') + '</div></div><div class="pad">' +
    (s.matches.length ? s.matches.map((m, i) => matchCard(s, m, i)).join('') : '<div class="empty">Karta jest pusta. Dodaj pierwszą walkę.</div>') +
    '<button class="btn big primary" data-a="addMatch" data-x="' + s.id + '">+ Dodaj walkę</button>' +
    '<label class="fl">Notatki z gali<textarea data-bind="show:' + s.id + ':notes" rows="3" placeholder="Np. promo, segmenty, ataki…">' + esc(s.notes) + '</textarea></label>' +
    '<button class="btn ghost danger" data-a="delShow" data-x="' + s.id + '">Usuń galę</button></div>';
  return shell(esc(s.name), body, { back: true, tab: 'cal', color: bcolor(s.brandIds), sub: s.kind === 'ple' ? 'Premium Live Event' : 'Gala tygodniowa' });
};
function matchCard(s, m, i) {
  const r = m.result || {};
  const tm = (m.titleIds || []).length; return '<div class="card match' + (tm ? ' tmatch' : '') + '">' + (tm ? '' + beltImg(title(m.titleIds[0]) || { id: '' }, 'mbelt') + '' : '') + '<div class="mhead"><span class="num">' + (i + 1) + '</span><span class="small">' + matchMeta(m) + '</span><button class="ib sm" data-a="editMatch" data-x="' + s.id + '|' + m.id + '" aria-label="Edytuj">✎</button></div>' +
    '<div class="sides">' + m.sides.map((sd, j) => '<button class="side ' + (r.kind === 'win' ? (r.side === j ? 'win' : 'lose') : '') + '" style="--c:' + bcolor(sd.ids) + '" data-a="quickWin" data-x="' + s.id + '|' + m.id + '|' + j + '">' + (r.kind === 'win' && r.side === j ? '<i class="crown">👑</i>' : '') + (sd.ids.length ? sd.ids.map(nm).map(esc).join(' & ') : '—') + (r.kind === 'win' && r.side === j ? '<em>ZWYCIĘZCA</em>' : '') + '</button>').join('<div class="vs">VS</div>') + '</div>' +
    (r.kind ? '' : '<div class="hint">Dotknij zwycięzcę</div>') + '</div>';
}

SCR.roster = () => {
  const f = view.rf || (view.rf = { q: '', brand: 'all', g: 'all', st: 'active' });
  let list = U.superstars.filter((s) => (f.brand === 'all' || (f.brand === 'fa' ? !s.brandId : s.brandId === f.brand)) && (f.g === 'all' || s.gender === f.g) && (f.st === 'all' || s.status === f.st) && (!f.q || s.name.toLowerCase().includes(f.q.toLowerCase())));
  list.sort((a, b) => a.name.localeCompare(b.name));
  const sel = view.sel;
  const fb = (k, v, l) => '<button class="pill ' + (f[k] === v ? 'on' : '') + '" data-a="rf" data-x="' + k + '|' + v + '">' + l + '</button>';
  const html = '<div class="sticky pad"><input class="search" data-a-input="rq" placeholder="Szukaj zawodnika…" value="' + esc(f.q) + '">' +
    '<div class="pills">' + fb('brand', 'all', 'Wszyscy') + U.brands.map((b) => fb('brand', b.id, esc(b.name))).join('') + fb('brand', 'fa', 'Bez brandu') + '</div>' +
    '<div class="pills">' + fb('g', 'all', 'M+K') + fb('g', 'm', 'Mężczyźni') + fb('g', 'f', 'Kobiety') + ' ' + fb('st', 'active', 'Aktywni') + fb('st', 'injured', 'Kontuzja') + fb('st', 'legend', 'Legendy') + fb('st', 'released', 'Zwolnieni') + fb('st', 'all', 'Każdy') + '</div></div>' +
    '<div class="pad"><button class="btn draftbtn" data-a="nav" data-x="' + base() + '/draft">🎲 Draft rosterów' + (U.draft ? ' (w toku: ' + D.progress(U.draft).done + '/' + D.progress(U.draft).total + ')' : '') + '</button>' + (U.lastDraft ? '<button class="btn ghost" data-a="dRevert">↶ Cofnij ostatni draft (' + U.lastDraft.moves.length + ')</button>' : '') + '<div class="muted small">' + list.length + ' zawodników' + (sel ? ' · zaznaczono ' + sel.size : '') + '</div><div class="card list">' +
    list.map((s) => { const r = rec(s.id); const b = brand(s.brandId); return '<button class="row srow ' + (sel && sel.has(s.id) ? 'selected' : '') + '" data-a="' + (sel ? 'toggleSel' : 'nav') + '" data-x="' + (sel ? s.id : base() + '/s/' + s.id) + '"><span class="bar" style="--c:' + (b ? b.color : '#555') + '"></span><span class="nmw"><b>' + esc(s.name) + '</b><span class="muted small">' + (s.alignment === 'heel' ? 'Heel' : 'Face') + (s.status !== 'active' ? ' · ' + stLabel(s.status) : '') + '</span></span><span class="rec">' + r.w + '-' + r.l + '-' + r.d + '</span>' + (r.streak ? streakChip(r.streak) : '') + '</button>'; }).join('') + '</div></div>' +
    (sel ? '<div class="bulk"><button class="btn" data-a="selAll">Zaznacz widocznych</button><button class="btn primary" data-a="bulkMove">Przenieś (' + sel.size + ')</button><button class="btn ghost" data-a="selOff">Anuluj</button></div>' : '<button class="fab" data-a="editSup" data-x="">+</button>');
  return shell('Roster', html, { tab: 'roster', right: '<button class="ib" data-a="selOn" aria-label="Zaznacz">' + (sel ? '✕' : '☑') + '</button>' });
};
const stLabel = (s) => ({ active: 'Aktywny', injured: 'Kontuzja', legend: 'Legenda', released: 'Zwolniony' }[s] || s);

SCR.sup = (p) => {
  const s = sup(p[0]); if (!s) return SCR.roster(); const r = rec(s.id); const b = brand(s.brandId);
  const tab = view.ptab || 'm';
  const held = U.titles.map((t) => ({ t, rs: (ST.reigns[t.id] || []).filter((x) => x.holders.includes(s.id)) })).filter((x) => x.rs.length);
  const cur = held.filter((x) => x.rs.some((q) => q.end == null));
  let tb = '';
  if (tab === 'm') tb = r.matches.length ? '<div class="card list">' + r.matches.slice().reverse().slice(0, view.pmore || 40).map((x) => '<button class="row col tl tl-' + x.outcome + '" data-a="nav" data-x="' + base() + '/show/' + x.show.id + '"><div class="ml">' + outcomeBadge(x.outcome) + ' ' + matchLine(x.m) + '</div><div class="muted small">' + esc(x.show.name) + ' · ' + C.weekLabel(x.show.week) + ' · ' + matchMeta(x.m) + '</div></button>').join('') + '</div>' + (r.matches.length > (view.pmore || 40) ? '<button class="btn ghost" data-a="pMore">Pokaż starsze walki (' + (r.matches.length - (view.pmore || 40)) + ')</button>' : '') : '<div class="empty">Brak walk. Walki pojawią się tu po wpisaniu wyników gali.</div>';
  if (tab === 't') tb = held.length ? held.map(({ t, rs }) => '<div class="card"><div class="h3">' + esc(t.name) + '</div>' + rs.map((q) => '<div class="row"><span>' + dayLabel(q.start) + (q.end == null ? ' – <b class="hot">obecnie</b>' : ' – ' + dayLabel(q.end)) + '</span><span class="small">' + q.days + ' dni · ' + q.defenses + ' obr.</span></div>').join('') + '</div>').join('') : '<div class="empty">Jeszcze bez tytułów.</div>';
  if (tab === 'h') { const ops = C.opponents(ST, s.id); tb = ops.length ? '<div class="card list">' + ops.map((o) => { const h = C.headToHead(ST, s.id, o.id); const tot = Math.max(1, h.w + h.l + h.d); return '<div class="row h2h"><span class="nmw"><b>' + esc(nm(o.id)) + '</b><span class="h2hbar"><i class="hw" style="width:' + (h.w * 100 / tot) + '%"></i><i class="hl" style="width:' + (h.l * 100 / tot) + '%"></i></span></span><span class="rec"><b class="hot">' + h.w + '</b>-<b class="cold">' + h.l + '</b>-' + h.d + '</span></div>'; }).join('') + '</div>' : '<div class="empty">Brak bezpośrednich starć.</div>'; }
  const me = C.ranking(U, ST, {}).find((x) => x.id === s.id); const html = '<div class="profhead arenahead phero" style="--c:' + (b ? b.color : '#666') + '"><div class="prank">' + (me ? '<span class="medal m' + Math.min(me.rank, 4) + '">' + me.rank + '</span><small>ranking</small>' : '<span class="medal m4">–</span><small>bez walk</small>') + '</div><div class="pname">' + esc(s.name) + '</div><div class="precord"><b>' + r.w + '</b><i>W</i><b>' + r.l + '</b><i>P</i><b>' + r.d + '</b><i>R</i>' + streakChip(r.streak) + '</div><div class="chips">' + chip(b) + '<span class="tag ' + s.alignment + '">' + (s.alignment === 'heel' ? 'HEEL' : 'FACE') + '</span><span class="tag">' + (s.gender === 'f' ? 'Kobieta' : 'Mężczyzna') + '</span>' + (s.status !== 'active' ? '<span class="tag">' + stLabel(s.status) + '</span>' : '') + (s.division ? '<span class="tag">' + esc(s.division) + '</span>' : '') + '</div>' +
    (cur.length ? '<div class="pbelts">' + cur.map((x) => '<div class="pbelt">' + beltImg(x.t, 'pbi') + '<span>' + esc(x.t.name) + '</span></div>').join('') + '</div>' : '') + '</div>' +
    '<div class="pad"><div class="stats4"><div><b>' + r.w + '</b><span>Wygrane</span></div><div><b>' + r.l + '</b><span>Porażki</span></div><div><b>' + r.d + '</b><span>Remisy</span></div><div><b>' + pct(r.pct) + '</b><span>Skut.</span></div></div>' +
    '<div class="stats4 sm"><div><b>' + r.sw + '-' + r.sl + '-' + r.sd + '</b><span>Singiel</span></div><div><b>' + r.tw + '-' + r.tl + '-' + r.td + '</b><span>Tag / multi</span></div><div><b class="' + (r.streak[0] === 'W' ? 'hot' : 'cold') + '">' + (r.streak || '—') + '</b><span>Seria</span></div><div><b>' + held.reduce((a, x) => a + x.rs.length, 0) + '</b><span>Panowania</span></div></div>' +
    rankCard(s) +
    (s.notes ? '<div class="card small">' + esc(s.notes) + '</div>' : '') +
    '<div class="seg">' + [['m', 'Walki'], ['t', 'Pasy'], ['h', 'Head-to-head']].map(([k, l]) => '<button class="' + (tab === k ? 'on' : '') + '" data-a="ptab" data-x="' + k + '">' + l + '</button>').join('') + '</div>' + tb + '</div>';
  return shell('Profil', html, { back: true, tab: 'roster', color: b ? b.color : null, right: '<button class="ib" data-a="editSup" data-x="' + s.id + '">✎</button>' });
};

SCR.titles = () => {
  const groups = [...U.brands.map((b) => ({ b, ts: U.titles.filter((t) => t.brandId === b.id && t.kind === 'title') })), { b: null, ts: U.titles.filter((t) => !t.brandId && t.kind === 'title') }];
  const titleRow = (t) => { const c = ST.champ(t.id); return '<button class="card tcard ' + (t.active ? '' : 'inactive') + '" data-tid="' + t.id + '" style="--c:' + bcolor([t.brandId]) + '" data-a="nav" data-x="' + base() + '/t/' + t.id + '">' + beltImg(t, 'tbelt') + '<div class="lbl">' + esc(t.name) + (t.type === 'tag' ? ' <span class="tag">TAG</span>' : '') + '</div><div class="champ">' + (c ? holdersName(c.holders) : '<span class="muted">Wakat</span>') + '</div>' + (c ? '<div class="muted small">' + c.days + ' dni (' + c.weeks + ' tyg.) · ' + c.defenses + ' obron · panowań: ' + (ST.reigns[t.id] || []).length + '</div>' : '') + '</button>'; };
  const html = '<div class="pad">' + groups.filter((g) => g.ts.length).map((g) => '<h3 class="sec" style="color:' + (g.b ? g.b.color : '#aaa') + '">' + esc(g.b ? g.b.name : 'Bez brandu') + '</h3>' + g.ts.map(titleRow).join('')).join('') +
    '<h3 class="sec mitb">Money in the Bank</h3>' + U.titles.filter((t) => t.kind === 'mitb').map((t) => { const c = ST.champ(t.id); return '<button class="card tcard mitbc" data-a="nav" data-x="' + base() + '/t/' + t.id + '"><div class="lbl">💼 ' + esc(t.name) + '</div><div class="champ">' + (c ? holdersName(c.holders) : '<span class="muted">Brak posiadacza</span>') + '</div>' + (c ? '<div class="muted small">Trzyma od ' + c.days + ' dni</div>' : '') + '</button>'; }).join('') +
    '<p class="hint l">Wskazówka: przytrzymaj pas, aby zmienić jego grafikę.</p><button class="btn" data-a="nav" data-x="' + base() + '/belts">🖼 Grafiki pasów (własne zdjęcia)</button><button class="btn ghost" data-a="editTitle" data-x="">+ Nowy pas / walizka</button></div>';
  return shell('Pasy mistrzowskie', html, { tab: 'titles' });
};
SCR.title = (p) => {
  const t = title(p[0]); if (!t) return SCR.titles(); const rs = (ST.reigns[t.id] || []).slice().reverse(); const c = ST.champ(t.id);
  const lost = (r) => !r.lostAt ? '' : r.lostAt.vacated ? 'zwakowany' : r.lostAt.cashIn ? 'cash-in' : 'stracony w walce';
  const html = '<div class="showhead thead" style="--c:' + bcolor([t.brandId]) + '">' + (t.kind === 'mitb' ? '' : beltImg(t, 'theadbelt')) + '<div class="lbl">' + (t.kind === 'mitb' ? '💼 Walizka' : '🏆 ' + (t.type === 'tag' ? 'Pas tag team' : 'Pas singlowy')) + '</div><div class="h1">' + esc(t.name) + '</div><div class="big">' + (c ? holdersName(c.holders) : 'WAKAT') + '</div>' + (c ? '<div>' + c.days + ' dni · ' + c.weeks + ' tyg. · ' + c.defenses + ' obron</div>' : '') + '</div><div class="pad">' +
    '<div class="btnrow"><button class="btn primary" data-a="setChamp" data-x="' + t.id + '">' + (t.kind === 'mitb' ? 'Ustaw posiadacza' : 'Ustaw mistrza (też z przeszłości)') + '</button>' + (c ? '<button class="btn ghost" data-a="vacate" data-x="' + t.id + '">Zwakuj</button>' : '') + '</div>' +
    beltBtns(t) + '<h3 class="sec">Historia panowań (' + rs.length + ')</h3>' + (rs.length ? rs.map((r, i) => '<div class="card reign"><div class="rn">#' + (rs.length - i) + '</div><div class="rb"><div class="h3">' + holdersName(r.holders) + '</div><div class="small">' + dayLabel(r.start) + ' → ' + (r.end == null ? '<b class="hot">obecnie</b>' : dayLabel(r.end)) + '</div><div class="small muted">' + r.days + ' dni (' + r.weeks + ' tyg.) · ' + r.defenses + ' obron' + (r.manual ? ' · wpis ręczny' : '') + (r.end != null ? ' · ' + lost(r) : '') + '</div></div><button class="ib sm" data-a="adjDef" data-x="' + t.id + '|' + r.start + '" aria-label="Dodaj obrony">±</button></div>').join('') : '<div class="empty">Brak panowań. Ustaw mistrza albo rozegraj walkę o pas.</div>') +
    (U.titleEvents.filter((e) => e.titleId === t.id).length ? '<h3 class="sec">Wpisy ręczne</h3><div class="card list">' + U.titleEvents.filter((e) => e.titleId === t.id).map((e) => '<div class="row"><span class="small">' + (e.kind === 'set' ? 'Mistrz: ' + holdersName(e.holders) : e.kind === 'vacate' ? 'Zwakowanie' : 'Obrony ' + (e.count > 0 ? '+' : '') + e.count) + ' · ' + dayLabel(C.dayNum(e.week, e.dow)) + '</span><button class="ib sm" data-a="delTE" data-x="' + e.id + '">🗑</button></div>').join('') + '</div>' : '') +
    '<button class="btn ghost" data-a="editTitle" data-x="' + t.id + '">Edytuj pas</button></div>';
  return shell(t.kind === 'mitb' ? 'Money in the Bank' : 'Pas', html, { back: true, tab: 'titles', color: bcolor([t.brandId]) });
};


const rankRow = (x) => '<button class="row rkrow" data-a="nav" data-x="' + base() + '/s/' + x.id + '"><span class="rkn r' + Math.min(x.rank, 4) + '">' + x.rank + '</span><span class="bar" style="--c:' + (brand(x.s.brandId) || { color: '#555' }).color + '"></span><span class="nmw"><b>' + esc(x.s.name) + '</b></span><span class="rkc rec">' + x.w + '-' + x.l + '-' + x.d + '</span><span class="rkc muted">' + pct(x.pct) + '</span><span class="rks ' + (x.streak[0] === 'W' ? 'hot' : x.streak ? 'cold' : 'muted') + '">' + (x.streak || '—') + '</span></button>';
function rankCard(s) {
  const all = C.ranking(U, ST, {}); const me = all.find((x) => x.id === s.id);
  if (!me) return '<div class="card small rkcard"><b>Ranking:</b> <span class="muted">brak rozegranych walk – jeszcze poza rankingiem</span></div>';
  const bt = s.brandId ? C.ranking(U, ST, { brand: s.brandId }).find((x) => x.id === s.id) : null; const b = brand(s.brandId);
  const gt = C.ranking(U, ST, { gender: s.gender }).find((x) => x.id === s.id);
  return '<button class="card rkcard" data-a="nav" data-x="' + base() + '/rank"><div class="lbl">Ranking (wg wygranych)</div><div class="rkline"><span><b class="hot">#' + me.rank + '</b> z ' + all.length + ' ogółem</span>' + (bt ? '<span><b>#' + bt.rank + '</b> w ' + esc(b.name) + '</span>' : '') + (gt ? '<span><b>#' + gt.rank + '</b> ' + (s.gender === 'f' ? 'kobiety' : 'mężczyźni') + '</span>' : '') + '</div></button>';
}
SCR.rank = () => {
  const f = view.rk || (view.rk = { brand: 'all', g: 'all', sort: 'w', all: false });
  const rows = C.ranking(U, ST, { brand: f.brand, gender: f.g, sort: f.sort, all: f.all });
  const fb = (k, v, l) => '<button class="pill ' + (f[k] === v ? 'on' : '') + '" data-a="rkf" data-x="' + k + '|' + v + '">' + l + '</button>';
  const html = '<div class="sticky pad"><div class="pills">' + fb('brand', 'all', 'Wszyscy') + U.brands.map((b) => fb('brand', b.id, esc(b.name))).join('') + fb('brand', 'fa', 'Bez brandu') + '</div>' +
    '<div class="pills wrap">' + fb('g', 'all', 'M+K') + fb('g', 'm', 'Mężczyźni') + fb('g', 'f', 'Kobiety') + ' ' + fb('sort', 'w', 'Wg wygranych') + fb('sort', 'pct', 'Wg skuteczności %') + '</div></div>' +
    '<div class="pad"><div class="rkhead"><span>#</span><span class="nmw">Zawodnik</span><span class="rkc">W-P-R</span><span class="rkc">%</span><span class="rks">Seria</span></div>' +
    (rows.length ? '<div class="card list">' + rows.map(rankRow).join('') + '</div>' : '<div class="empty">Ranking jest pusty – zapisz pierwsze walki z wynikiem, a statystyki pojawią się tutaj.</div>') +
    '<label class="chk"><input type="checkbox" data-a-change="rkAll" ' + (f.all ? 'checked' : '') + '> Pokaż też zawodników bez walk</label>' +
    '<p class="muted small">W-P-R = wygrane-porażki-remisy; seria: W = wygrane z rzędu, P = porażki z rzędu (singiel i tag razem). No contest nie liczy się. Remis przerywa serię. Ranking przelicza się sam po edycji lub usunięciu walki.</p></div>';
  return shell('Ranking', html, { tab: 'rank' });
};

SCR.riv = () => {
  const html = '<div class="pad">' + C.STAGES.map((st) => { const rs = U.rivalries.filter((r) => r.stage === st); return rs.length ? '<h3 class="sec">' + st + ' (' + rs.length + ')</h3>' + rs.map(rivCard).join('') : ''; }).join('') + (U.rivalries.length ? '' : '<div class="empty">Brak rywalizacji. Gra pozwala na 4 na galę i tylko 1v1 / 2v2 – tutaj możesz mieć ile chcesz i z dowolną liczbą stron.</div>') + '<button class="btn big primary" data-a="editRiv" data-x="">+ Nowa rywalizacja</button></div>';
  return shell('Rywalizacje', html, { tab: 'riv' });
};
SCR.rivd = (p) => {
  const r = U.rivalries.find((x) => x.id === p[0]); if (!r) return SCR.riv(); const ms = C.rivalryMatches(ST, r);
  const html = '<div class="showhead" style="--c:' + bcolor([r.brandId]) + '"><div class="h1">' + esc(r.name) + '</div><div class="big">' + r.sides.map((s) => s.map(nm).map(esc).join(' & ') || '—').join(' <i>vs</i> ') + '</div></div><div class="pad">' +
    '<div class="seg">' + C.STAGES.map((st) => '<button class="' + (r.stage === st ? 'on' : '') + '" data-a="rivStage" data-x="' + r.id + '|' + st + '">' + st + '</button>').join('') + '</div>' +
    '<h3 class="sec">Dziennik</h3><div class="addlog"><textarea id="logtxt" rows="2" placeholder="Co się stało? (atak, promo, zdrada…)"></textarea><button class="btn primary" data-a="addLog" data-x="' + r.id + '">Dodaj wpis</button></div>' +
    (r.log.length ? '<div class="card list">' + r.log.slice().reverse().map((l) => '<div class="row col"><div class="muted small">' + C.weekLabel(l.week) + ' <button class="lnk" data-a="delLog" data-x="' + r.id + '|' + l.id + '">usuń</button></div><div>' + esc(l.text) + '</div></div>').join('') + '</div>' : '<div class="empty small">Brak wpisów.</div>') +
    '<h3 class="sec">Walki między stronami (' + ms.length + ')</h3>' + (ms.length ? '<div class="card list">' + ms.slice().reverse().map((x) => '<button class="row col" data-a="nav" data-x="' + base() + '/show/' + x.show.id + '"><div class="ml">' + matchLine(x.m) + '</div><div class="muted small">' + esc(x.show.name) + ' · ' + C.weekLabel(x.show.week) + '</div></button>').join('') + '</div>' : '<div class="empty small">Walki pojawią się automatycznie.</div>') +
    '<button class="btn ghost" data-a="editRiv" data-x="' + r.id + '">Edytuj rywalizację</button></div>';
  return shell('Rywalizacja', html, { back: true, tab: 'riv', color: bcolor([r.brandId]) });
};

SCR.settings = () => {
  const html = '<div class="pad"><h3 class="sec">Uniwersum</h3><label class="fl">Nazwa<input data-bind="u:name" value="' + esc(U.name) + '"></label>' +
    '<div class="card"><div class="h3">Bieżąca data</div><div>' + C.weekLabel(U.current) + '</div><div class="btnrow"><button class="btn" data-a="week" data-x="-1">‹ Tydzień</button><button class="btn" data-a="week" data-x="1">Tydzień ›</button></div></div>' +
    '<h3 class="sec">Kopia zapasowa</h3><div class="card"><p class="small">Kopie automatyczne (niżej) chronią przed pomyłką, ale są w tym samym telefonie. <b>Plik kopii</b> (JSON) to bezpieczna kopia poza aplikacją – zapisz go czasem, a zwłaszcza przed zmianą telefonu. Ten sam plik przenosi dane między telefonem a komputerem (Importuj kopię).</p>' +
    '<button class="btn big primary" data-a="exportU">Eksportuj to uniwersum (JSON)</button>' + (isNative() ? '<button class="btn big" data-a="shareU">Wyślij kopię (Udostępnij)</button>' : '') + '<button class="btn big" data-a="exportAll">Eksportuj wszystkie uniwersa</button><button class="btn big ghost" data-a="importFile">Importuj kopię (JSON)</button></div>' +
    '<h3 class="sec">Kopie automatyczne</h3><div class="card" id="bkbox"><p class="small muted">Wczytywanie…</p></div>' +
    '<h3 class="sec">Pomoc</h3><button class="btn" data-a="tour">🧭 Przewodnik po aplikacji</button><button class="btn" data-a="help">❔ Pomoc i najczęstsze pytania</button><button class="btn ghost" data-a="search">⌕ Szukaj w uniwersum</button>' +
    '<h3 class="sec">Grafiki pasów</h3><div class="card" id="beltbox"><p class="small muted">Wczytywanie…</p></div>' +
    '<h3 class="sec">Brandy / gale tygodniowe</h3><div class="card list">' + U.brands.map((b) => '<button class="row" data-a="editBrand" data-x="' + b.id + '"><span><span class="dot" style="--c:' + b.color + '"></span>' + esc(b.name) + '</span><span class="muted small">' + (b.weekly ? C.DAYS[b.dow] : 'bez gali') + '</span></button>').join('') + '</div><p class="small muted">Dotknij brandu, aby zmienić nazwę, dzień i kolor, wyłączyć gale tygodniowe albo go usunąć.</p><button class="btn ghost" data-a="editBrand" data-x="">+ Nowy brand / gala</button>' +
    '<h3 class="sec">Premium Live Events</h3><div class="card list">' + U.ples.slice().sort((a, b) => a.month * 10 + a.week - (b.month * 10 + b.week)).map((p) => '<button class="row" data-a="editPle" data-x="' + p.id + '"><span>' + esc(p.name) + '</span><span class="muted small">' + C.MONTHS[p.month] + ', tydz. ' + p.week + '</span></button>').join('') + '</div><button class="btn ghost" data-a="editPle" data-x="">+ Nowa PLE</button>' +
    '<h3 class="sec">Tag teamy i stajnie</h3><div class="card list">' + U.teams.map((g) => '<button class="row" data-a="editTeam" data-x="' + g.id + '"><span>' + esc(g.name) + '</span><span class="muted small">' + g.memberIds.map(nm).map(esc).join(', ') + '</span></button>').join('') + '</div><button class="btn ghost" data-a="editTeam" data-x="">+ Nowy team</button>' +
    '<h3 class="sec">Aktualizacje</h3><div class="card"><div>Wersja aplikacji: <b>' + VERSION + '</b></div><p class="small muted">Aplikacja sama sprawdza GitHub raz dziennie. Aktualizacja instaluje się na istniejącą aplikację i nie kasuje danych.</p><button class="btn big" data-a="chkUpd">Sprawdź aktualizacje</button></div>' +
    '<h3 class="sec">Inne</h3><button class="btn" data-a="nav" data-x="#/">Zmień uniwersum</button><button class="btn ghost danger" data-a="delU">Usuń to uniwersum</button><p class="muted small">Roster startowy: ' + esc(SEED_SOURCE) + '. Aplikacja fanowska, niezwiązana z WWE ani 2K. Wersja ' + VERSION + '.</p></div>';
  return shell('Ustawienia', html, { back: true });
};

// ---------- router ----------
const view = {};
let renderSeq = 0;
async function render() {
  const my = ++renderSeq;
  const h = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  let html;
  if (h[0] === 'u' && h[1]) {
    await openUniverse(h[1]); if (!U) { go('#/'); return; } if (beltsFor !== U.id) await loadBelts(); if (my !== renderSeq) return;
    const scr = h[2] || 'home'; const p = h.slice(3);
    if (view.scr !== scr + p.join()) { view.scr = scr + p.join(); if (scr !== 'roster') view.sel = null; if (scr === 'sup') {} }
    html = ({ home: SCR.home, cal: SCR.cal, show: SCR.show, roster: SCR.roster, s: SCR.sup, titles: SCR.titles, t: SCR.title, riv: SCR.riv, r: SCR.rivd, rank: SCR.rank, draft: SCR.draft, settings: SCR.settings, belts: SCR.belts }[scr] || SCR.home)(p);
  } else { await flush(); if (!pendingGo) U = null; html = SCR.universes(); }
  const app = $('#app'); const sc = $('.scr', app); const y = sc && app.dataset.k === location.hash ? sc.scrollTop : 0;
  app.innerHTML = html; app.dataset.k = location.hash; const nsc = $('.scr', app); if (nsc) nsc.scrollTop = y;
  if ($('#bkbox') && U) fillBackups();
  if ($('#beltbox') && U) fillBeltBox();
  if (view.autoAdd && U && location.hash.includes('/show/' + view.autoAdd)) { const id = view.autoAdd; view.autoAdd = null; A.addMatch(id); }
}
window.addEventListener('hashchange', () => { view.ptab = null; render(); });

// ---------- sheets ----------
function openSheet(fn) { sheet = { fn }; history.pushState({ sheet: 1 }, ''); drawSheet(); }
function drawSheet() { const el = $('#sheet'); if (!sheet) { el.className = ''; el.innerHTML = ''; return; } el.className = 'on'; el.innerHTML = '<div class="sbg" data-a="closeSheet"></div><div class="spanel">' + sheet.fn() + '</div>'; }
function closeSheet(fromPop) { if (!sheet) return; if (pendingGo && !fromPop) { const h = pendingGo; pendingGo = null; sheet = null; drawSheet(); history.replaceState(null, '', h); view.ptab = null; render(); return; } sheet = null; drawSheet(); if (!fromPop) history.back(); }
window.addEventListener('popstate', () => { if (!sheet && pendingGo) { const h = pendingGo; pendingGo = null; go(h); return; } if (sheet) { if (sheet.skipPop) { sheet.skipPop = false; return; } if (sheet.sub) { sheet.fn = sheet.subPrev; sheet.sub = false; drawSheet(); return; } closeSheet(true); render(); } });
const sh = (title, body, foot) => '<div class="shead"><button class="ib" data-a="closeSheet">✕</button><div class="h2">' + title + '</div></div><div class="sbody">' + body + '</div>' + (foot ? '<div class="sfoot">' + foot + '</div>' : '');

// picker (sub-sheet inside a sheet)
function picker({ title: t, multi, filterBrands, onPick, selected = [] }) {
  const st = { q: '', all: !filterBrands || !filterBrands.length, sel: new Set(selected) }; const RK = C.rankMap(U, ST);
  const inBrand = (s) => st.all || filterBrands.includes(s.brandId);
  if (!st.all && !U.superstars.some((s) => s.status !== 'released' && inBrand(s))) st.all = true; // nobody on this brand -> show everyone
  const prev = sheet.fn;
  sheet.sub = true; sheet.subPrev = prev;
  sheet.fn = () => {
    const list = U.superstars.filter((s) => s.status !== 'released' && inBrand(s) && (!st.q || s.name.toLowerCase().includes(st.q.toLowerCase()))).sort((a, b) => a.name.localeCompare(b.name));
    const teams = multi ? U.teams.filter((g) => (st.all || filterBrands.includes(g.brandId)) && (!st.q || g.name.toLowerCase().includes(st.q.toLowerCase()))) : [];
    return sh(t, '<input class="search" id="pq" placeholder="Szukaj…" value="' + esc(st.q) + '" data-a-input="pq">' + (filterBrands && filterBrands.length ? '<div class="pills"><button class="pill ' + (st.all ? '' : 'on') + '" data-a="pall" data-x="0">Ta gala</button><button class="pill ' + (st.all ? 'on' : '') + '" data-a="pall" data-x="1">Wszyscy</button></div>' : '') +
      (teams.length ? '<div class="muted small">Teamy</div><div class="card list">' + teams.map((g) => '<button class="row" data-a="pteam" data-x="' + g.id + '"><b>' + esc(g.name) + '</b><span class="muted small">' + g.memberIds.map(nm).map(esc).join(' & ') + '</span></button>').join('') + '</div>' : '') +
      '<div class="card list">' + list.map((s) => '<button class="row srow ' + (st.sel.has(s.id) ? 'selected' : '') + '" data-a="pick" data-x="' + s.id + '"><span class="bar" style="--c:' + (brand(s.brandId) || { color: '#555' }).color + '"></span><span class="nmw"><b>' + esc(s.name) + '</b></span><span class="rec muted small">' + (RK[s.id] ? '#' + RK[s.id] + ' · ' + rec(s.id).w + '-' + rec(s.id).l + '-' + rec(s.id).d : '—') + '</span>' + (st.sel.has(s.id) ? '<span class="hot">✓</span>' : '') + '</button>').join('') + (list.length ? '' : '<div class="empty small">Nikogo nie znaleziono. Spróbuj „Wszyscy”.</div>') + '</div>',
      multi ? '<button class="btn big primary" data-a="pdone">Gotowe (' + st.sel.size + ')</button>' : '');
  };
  const finish = () => { sheet.fn = prev; sheet.sub = false; sheet.skipPop = true; history.back(); onPick([...st.sel]); setTimeout(drawSheet, 0); };
  A.pq = (el) => { st.q = el.value; drawSheet(); const i = $('#pq'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); };
  A.pall = (x) => { st.all = x === '1'; drawSheet(); };
  A.pick = (id) => { if (!multi) { st.sel = new Set([id]); finish(); return; } st.sel.has(id) ? st.sel.delete(id) : st.sel.add(id); drawSheet(); };
  A.pteam = (gid) => { const g = U.teams.find((x) => x.id === gid); g.memberIds.forEach((i) => st.sel.add(i)); if (multi === 'side') finish(); else drawSheet(); };
  A.pdone = finish;
  history.pushState({ sheet: 2 }, ''); drawSheet();
}

// list picker (sub-sheet): items [{v,label,sub}] or {head:'Section'}
function listPicker({ title: t, items, selected, onPick, search }) {
  const st = { q: '' }; const prev = sheet.fn; sheet.sub = true; sheet.subPrev = prev;
  sheet.fn = () => {
    const q = st.q.toLowerCase(); const vis = items.map((it, i) => ({ it, i })).filter(({ it }) => it.head || !q || it.label.toLowerCase().includes(q));
    return sh(t, (search ? '<input class="search" id="lq" placeholder="Szukaj…" value="' + esc(st.q) + '" data-a-input="lq">' : '') + '<div class="card list">' + vis.map(({ it, i }) => it.head ? '<div class="lhead">' + esc(it.head) + '</div>' :
      '<button class="row lrow ' + (it.v === selected ? 'selected' : '') + '" data-a="lpick" data-x="' + i + '"><span class="nmw"><b>' + esc(it.label) + '</b>' + (it.sub ? '<span class="muted small">' + esc(it.sub) + '</span>' : '') + '</span>' + (it.v === selected ? '<span class="hot">✓</span>' : '') + '</button>').join('') + '</div>');
  };
  A.lq = (el) => { st.q = el.value; drawSheet(); const i = $('#lq'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); };
  A.lpick = (i) => { const it = items[+i]; sheet.fn = prev; sheet.sub = false; sheet.skipPop = true; history.back(); onPick(it.v); setTimeout(drawSheet, 0); };
  history.pushState({ sheet: 2 }, ''); drawSheet();
}

// ---------- match editor ----------
const multiType = (t) => /tag|handicap|war games/i.test(t);
function matchEditor(show, m0) {
  const isNew = !m0;
  const d = m0 ? JSON.parse(JSON.stringify(m0)) : { id: C.uid('m'), type: 'Singles', sides: [{ ids: [] }, { ids: [] }], result: { kind: null }, titleIds: [], cashIn: null, finish: '', notes: '', rivalryId: null };
  if (d.rivalryId === undefined) d.rivalryId = null;
  let rivTouched = !!m0 && d.rivalryId !== null; let rivAuto = false; let newRiv = null;
  const showTitles = U.titles.filter((t) => t.active && (t.kind === 'mitb' || !t.brandId || show.brandIds.includes(t.brandId)));
  const others = U.titles.filter((t) => t.active && !showTitles.includes(t));
  const types = MATCH_TYPES.includes(d.type) ? MATCH_TYPES : [d.type, ...MATCH_TYPES];
  // automatic rivalry suggestion: when the wrestlers belong to an active rivalry and the user has not chosen anything yet
  const autoRiv = () => { if (rivTouched || newRiv) return; const sug = C.suggestRivalries(U, d.sides); const was = d.rivalryId; d.rivalryId = sug.length ? sug[0].id : null; rivAuto = !!sug.length; if (was !== d.rivalryId) rivAuto = !!sug.length; };
  const rivName = () => newRiv ? 'Nowa: ' + newRiv.name : (U.rivalries.find((r) => r.id === d.rivalryId) || {}).name;
  const rivBlock = () => {
    const sug = C.suggestRivalries(U, d.sides); const nm_ = rivName();
    return '<div class="lbl">Rywalizacja (opcjonalnie)</div><button class="bigsel selbtn" data-a="mRivPick"><span>' + (nm_ ? '⚔ ' + esc(nm_) : '<span class="muted">— brak — (dotknij, aby wybrać)</span>') + '</span><i>▾</i></button>' +
      (rivAuto && !newRiv && sug.length && sug[0].id === d.rivalryId ? '<div class="hint l">⚡ Dopasowano automatycznie – ci zawodnicy są w tej rywalizacji. Walka trafi do jej historii.</div>' : '') +
      (newRiv ? '<div class="hint l">Rywalizacja zostanie utworzona razem z walką.</div>' : '');
  };
  const fn = () => {
    const r = d.result || {};
    return sh(isNew ? 'Nowa walka' : 'Edycja walki',
      '<div class="lbl">Typ walki / stypulacja</div><button class="bigsel selbtn" data-a="mTypePick"><span>' + esc(d.type) + '</span><i>▾</i></button>' +
      '<div class="lbl">Strony – dotknij strony, aby wybrać zawodników</div>' + d.sides.map((s, i) => { const win = r.kind === 'win' && r.side === i; const lose = r.kind === 'win' && r.side !== i; const bb = brand((sup(s.ids[0]) || {}).brandId); return '<div class="sideed ' + (win ? 'win' : lose ? 'lose' : '') + '" style="--c:' + (bb ? bb.color : '#6b7280') + '"><button class="sname ' + (s.ids.length ? '' : 'empty') + '" data-a="mPick" data-x="' + i + '">' + (s.ids.length ? '<span class="snm">' + (win ? '<i class="crown">👑</i>' : '') + s.ids.map(nm).map(esc).join(' &amp; ') + '<small>' + (bb ? esc(bb.name) : 'wolny agent') + ' · ' + s.ids.map((x) => { const q = rec(x); return q.w + '-' + q.l + '-' + q.d; }).join(' / ') + '</small></span><i class="chg">zmień</i>' : '<span>＋ Dodaj zawodnika' + (multiType(d.type) ? 'ów' : '') + '</span>') + '</button><button class="wbtn ' + (win ? 'on' : '') + '" data-a="mWin" data-x="' + i + '" aria-label="Zwycięzca" aria-pressed="' + win + '">' + (win ? '👑 Wygrał' : 'Wygrał?') + '</button>' + (d.sides.length > 2 ? '<button class="ib sm" data-a="mDelSide" data-x="' + i + '" aria-label="Usuń stronę">✕</button>' : '') + '</div>'; }).join('<div class="vs mvs">VS</div>') +
      '<div class="btnrow"><button class="btn" data-a="mAddSide">+ Strona</button><button class="btn ' + (r.kind === 'draw' ? 'primary' : '') + '" data-a="mRes" data-x="draw">Remis</button><button class="btn ' + (r.kind === 'nc' ? 'primary' : '') + '" data-a="mRes" data-x="nc">No contest</button><button class="btn ghost" data-a="mRes" data-x="">Bez wyniku</button></div>' +
      rivBlock() +
      '<div class="lbl">Zakończenie</div><div class="pills wrap">' + FINISHES.map((f) => '<button class="pill ' + (d.finish === f ? 'on' : '') + '" data-a="mFin" data-x="' + f + '">' + f + '</button>').join('') + '</div>' +
      '<div class="lbl">Stawka: pas(y) / walizka (zaznacz 2 dla double title)</div><div class="pills wrap">' + showTitles.map((t) => '<button class="pill ' + (d.titleIds.includes(t.id) ? 'on' : '') + '" data-a="mTitle" data-x="' + t.id + '">' + (t.kind === 'mitb' ? '💼 ' : '') + esc(t.name) + '</button>').join('') + (others.length ? '<select data-a-change="mTitleSel"><option value="">inny pas…</option>' + others.map((t) => '<option value="' + t.id + '">' + esc(t.name) + '</option>').join('') + '</select>' : '') + '</div>' +
      cashBox() +
      '<label class="fl">Notatki<textarea data-a-input="mNotes" rows="2">' + esc(d.notes) + '</textarea></label>',
      '<button class="btn big primary" data-a="mSave">Zapisz walkę</button>' + (isNew ? '<button class="btn ghost" data-a="mSaveNext">Zapisz i dodaj kolejną</button>' : '<button class="btn ghost danger" data-a="mDel">Usuń walkę</button>'));
  };
  const cashBox = () => {
    const cases = U.titles.filter((t) => t.kind === 'mitb').map((t) => ({ t, c: ST.champ(t.id) })).filter((x) => x.c || (d.cashIn && d.cashIn.briefcaseId === x.t.id));
    if (!cases.length && !d.cashIn) return '';
    return '<div class="lbl">Money in the Bank cash-in</div><div class="pills wrap"><button class="pill ' + (!d.cashIn ? 'on' : '') + '" data-a="mCash" data-x="">Brak</button>' + cases.map(({ t, c }) => '<button class="pill ' + (d.cashIn && d.cashIn.briefcaseId === t.id ? 'on' : '') + '" data-a="mCash" data-x="' + t.id + '">💼 ' + (c ? esc(c.holders.map(nm).join(' & ')) : esc(t.name)) + '</button>').join('') + '</div>';
  };
  const setType = (t) => {
    d.type = t; const need = t === 'Triple Threat' ? 3 : t === 'Fatal 4-Way' ? 4 : 2;
    while (d.sides.length < need) d.sides.push({ ids: [] });
    if (/^(Singles|Tag Team|Six-Man Tag|Eight-Man Tag|Handicap)$/.test(t)) while (d.sides.length > 2 && !d.sides[d.sides.length - 1].ids.length) d.sides.pop();
    if (d.result && d.result.kind === 'win' && !d.sides[d.result.side]) d.result = { kind: null };
  };
  A.mTypePick = () => listPicker({ title: 'Typ walki', search: true, selected: d.type, items: types.map((t) => ({ v: t, label: t })), onPick: (v) => { setType(v); } });
  A.mWin = (i) => { i = +i; if (!d.sides[i].ids.length) { toast('Najpierw wybierz zawodnika tej strony'); return; } d.result = d.result && d.result.kind === 'win' && d.result.side === i ? { kind: null } : { kind: 'win', side: i }; drawSheet(); };
  A.mRes = (k) => { d.result = { kind: k || null }; drawSheet(); };
  A.mFin = (f) => { d.finish = d.finish === f ? '' : f; drawSheet(); };
  A.mTitle = (id) => { d.titleIds.includes(id) ? (d.titleIds = d.titleIds.filter((x) => x !== id)) : d.titleIds.push(id); drawSheet(); };
  A.mTitleSel = (el) => { if (el.value && !d.titleIds.includes(el.value)) d.titleIds.push(el.value); drawSheet(); };
  A.mAddSide = () => { d.sides.push({ ids: [] }); drawSheet(); };
  A.mDelSide = (i) => { d.sides.splice(+i, 1); d.result = { kind: null }; autoRiv(); drawSheet(); };
  A.mNotes = (el) => { d.notes = el.value; };
  A.mPick = (i) => { i = +i; const multi = multiType(d.type) || d.sides[i].ids.length > 1;
    picker({ title: 'Strona ' + (i + 1) + (multi ? ' – wybierz zawodników' : ' – wybierz zawodnika'), multi: multi ? 'side' : false, filterBrands: show.brandIds, selected: d.sides[i].ids, onPick: (ids) => { d.sides[i].ids = ids; d.sides.forEach((s, j) => { if (j !== i) s.ids = s.ids.filter((x) => !ids.includes(x)); }); if (d.result && d.result.kind === 'win' && !d.sides[d.result.side].ids.length) d.result = { kind: null }; autoRiv(); } }); };
  A.mRivPick = () => {
    const sug = C.suggestRivalries(U, d.sides); const sugIds = new Set(sug.map((r) => r.id)); const rest = U.rivalries.filter((r) => !sugIds.has(r.id));
    const it = (r, pre) => ({ v: r.id, label: pre + r.name, sub: r.sides.map((x) => x.map(nm).join(' & ')).join(' vs ') + (r.stage === 'Zakończona' ? ' · zakończona' : '') });
    const items = [{ v: '', label: '— brak —' }, { v: '__create', label: '＋ Nowa rywalizacja z tych zawodników…' }];
    if (sug.length) items.push({ head: 'Sugerowane (ci zawodnicy)' }, ...sug.map((r) => it(r, '★ ')));
    if (rest.length) items.push({ head: sug.length ? 'Pozostałe' : 'Istniejące rywalizacje' }, ...rest.map((r) => it(r, '')));
    listPicker({ title: 'Rywalizacja', items, selected: newRiv ? '__new' : d.rivalryId || '', onPick: (v) => A.mRiv(v) });
  };
  A.mRiv = (v) => {
    if (v === '__create') {
      const filled = d.sides.filter((s) => s.ids.length);
      if (filled.length < 2) { toast('Najpierw wybierz zawodników po obu stronach'); return; }
      const def = filled.map((s) => s.ids.map(nm).join(' & ')).join(' vs ');
      const name = prompt('Nazwa nowej rywalizacji', def); if (name === null) return;
      newRiv = { name: name.trim() || def, sides: filled.map((s) => s.ids.slice()) }; rivTouched = true; d.rivalryId = null; rivAuto = false; return;
    }
    if (v === '__new') return;
    rivTouched = true; rivAuto = false; newRiv = null; d.rivalryId = v;
  };
  A.mCash = (bid) => {
    if (!bid) { if (d.cashIn) { const h = d.cashIn.holderId; d.sides = d.sides.filter((s) => !(s.ids.length === 1 && s.ids[0] === h && s.cash)); } d.cashIn = null; drawSheet(); return; }
    const c = ST.champ(bid); const h = d.cashIn && d.cashIn.briefcaseId === bid ? d.cashIn.holderId : c && c.holders[0];
    d.cashIn = { briefcaseId: bid, holderId: h };
    if (h && !d.sides.some((s) => s.ids.includes(h))) d.sides.push({ ids: [h], cash: true });
    autoRiv(); drawSheet();
  };
  A.mSaveNext = () => A.mSave(true);
  A.mSave = (next) => { haptic(true);
    d.sides = d.sides.filter((s, i) => s.ids.length || i < 2);
    if (d.sides.filter((s) => s.ids.length).length < 1) { toast('Wybierz zawodników'); return; }
    if (d.result && d.result.kind === 'win' && !d.sides[d.result.side]) d.result = { kind: null };
    if (newRiv) { const rv = { id: C.uid('r'), name: newRiv.name, brandId: show.brandIds.length === 1 ? show.brandIds[0] : null, stage: 'Budowanie', sides: newRiv.sides, log: [], week: show.week }; U.rivalries.push(rv); d.rivalryId = rv.id; }
    if (isNew) show.matches.push(d); else show.matches[show.matches.findIndex((x) => x.id === d.id)] = d;
    changed(); closeSheet(); render(); const w = d.result && d.result.kind === 'win' ? d.sides[d.result.side].ids.map(nm).join(' & ') : ''; celebrate('Walka zapisana', w ? '👑 ' + w : (d.result && d.result.kind === 'draw' ? 'Remis' : '')); toast('Zapisano walkę');
    if (next === true) setTimeout(() => A.addMatch(show.id), 420);
  };
  A.mDel = () => { withUndo('Usunięto walkę', () => { show.matches = show.matches.filter((x) => x.id !== d.id); }); closeSheet(); render(); };
  autoRiv();
  openSheet(fn);
}

// ---------- forms ----------
function form(title, fields, obj, onSave, onDelete) {
  const d = { ...obj };
  openSheet(() => sh(title, fields.map((f) => {
    if (f.type === 'select') return '<label class="fl">' + f.label + '<select data-f="' + f.k + '">' + f.opts.map(([v, l]) => '<option value="' + esc(v) + '" ' + (String(d[f.k] ?? '') === String(v) ? 'selected' : '') + '>' + esc(l) + '</option>').join('') + '</select></label>';
    if (f.type === 'textarea') return '<label class="fl">' + f.label + '<textarea data-f="' + f.k + '" rows="3">' + esc(d[f.k]) + '</textarea></label>';
    if (f.type === 'color') return '<label class="fl">' + f.label + '<input type="color" data-f="' + f.k + '" value="' + esc(d[f.k]) + '"></label>';
    if (f.type === 'html') return f.html(d);
    return '<label class="fl">' + f.label + '<input data-f="' + f.k + '" type="' + (f.type || 'text') + '" value="' + esc(d[f.k]) + '"' + (f.ph ? ' placeholder="' + esc(f.ph) + '"' : '') + '></label>';
  }).join(''), '<button class="btn big primary" data-a="fSave">Zapisz</button>' + (onDelete ? '<button class="btn ghost danger" data-a="fDel">Usuń</button>' : '')));
  sheet.draft = d;
  A.fSave = () => { document.querySelectorAll('#sheet [data-f]').forEach((el) => { d[el.dataset.f] = el.value; }); const err = onSave(d); if (err) { toast(err); return; } changed(); closeSheet(); render(); };
  A.fDel = () => { withUndo('Usunięto', () => onDelete()); closeSheet(); render(); };
}
const brandOpts = (none = 'Bez brandu (wolny zawodnik)') => [['', none], ...U.brands.map((b) => [b.id, b.name])];
const weekFields = (d) => { const x = C.fromKey(d.week); d._y = x.y; d._m = x.m; d._w = x.w; return [
  { k: '_y', label: 'Rok', type: 'number' }, { k: '_m', label: 'Miesiąc', type: 'select', opts: C.MONTHS.map((m, i) => [i, m]) }, { k: '_w', label: 'Tydzień', type: 'select', opts: [1, 2, 3, 4].map((w) => [w, 'Tydzień ' + w]) }, { k: 'dow', label: 'Dzień', type: 'select', opts: C.DAYS.map((x, i) => [i, x]) }]; };

// ---------- actions ----------
Object.assign(A, {
  nav: (h) => go(h), back: () => history.back(), closeSheet: () => closeSheet(),
  openU: async (id) => { go('#/u/' + id + '/home'); },
  newU: () => form('Nowe uniwersum', [{ k: 'name', label: 'Nazwa' }, { k: 'seed', label: 'Roster startowy', type: 'select', opts: [['1', 'Roster WWE 2K26 (Raw / SmackDown / NXT)'], ['0', 'Puste uniwersum (sam dodam zawodników)']] }, { k: 'sm', label: 'Miesiąc startu', type: 'select', opts: C.MONTHS.map((m, i) => [i, m]) }], { name: 'Moje Universe', seed: '1', sm: 4 }, (d) => {
    const u = C.newUniverse({ name: d.name || 'Universe', seed: d.seed === '1', startMonth: +d.sm }); U = u; recalc(); dirty = true; flush(); goAfter('#/u/' + u.id + '/home');
  }),
  week: (x) => { U.current = Math.max(0, U.current + +x); changed(); render(); },
  setWeek: (k) => { U.current = +k; changed(); render(); toast('Bieżący tydzień: ' + C.weekLabel(+k)); },
  openSlot: (slot, el) => { const s = C.slotsForWeek(U, +el.dataset.w).find((x) => x.slot === slot); const show = C.materialize(U, s); if (!show.created) show.created = Date.now(); if (el.dataset.new && !show.matches.length) view.autoAdd = show.id; changed(); go(base() + '/show/' + show.id); },
  newSpecial: (wk) => form('Gala specjalna', [{ k: 'name', label: 'Nazwa', ph: 'np. Tribute to the Troops' }, { k: 'brandId', label: 'Brand', type: 'select', opts: brandOpts('Wszystkie brandy') }, ...weekFields({ week: +wk })], { name: '', brandId: '', week: +wk, dow: 5 }, (d) => {
    if (!d.name) return 'Podaj nazwę'; const week = C.weekKey(+d._y || 1, +d._m, +d._w); const s = { id: C.uid('e'), slot: 'c:' + C.uid(''), kind: 'special', name: d.name, brandIds: d.brandId ? [d.brandId] : U.brands.map((b) => b.id), week, dow: +d.dow, matches: [], notes: '', created: Date.now() }; U.shows.push(s); goAfter(base() + '/show/' + s.id);
  }),
  delShow: (id) => { withUndo('Usunięto galę', () => { U.shows = U.shows.filter((s) => s.id !== id); }); history.back(); },
  addMatch: (sid) => matchEditor(U.shows.find((s) => s.id === sid), null),
  editMatch: (x) => { const [sid, mid] = x.split('|'); const s = U.shows.find((q) => q.id === sid); matchEditor(s, s.matches.find((m) => m.id === mid)); },
  quickWin: (x) => { const [sid, mid, j] = x.split('|'); const s = U.shows.find((q) => q.id === sid); const m = s.matches.find((q) => q.id === mid); if (!m.sides[+j].ids.length) return; m.result = m.result && m.result.kind === 'win' && m.result.side === +j ? { kind: null } : { kind: 'win', side: +j }; changed(); render(); if (navigator.vibrate) navigator.vibrate(15); },
  rf: (x) => { const [k, v] = x.split('|'); view.rf[k] = v; render(); },
  rq: (el) => { view.rf.q = el.value; const pos = el.selectionStart; render(); const i = $('.search'); i.focus(); i.setSelectionRange(pos, pos); },
  selOn: () => { view.sel = view.sel ? null : new Set(); render(); }, selOff: () => { view.sel = null; render(); },
  toggleSel: (id) => { view.sel.has(id) ? view.sel.delete(id) : view.sel.add(id); render(); },
  selAll: () => { document.querySelectorAll('.srow').forEach((el) => view.sel.add(el.dataset.x)); render(); },
  bulkMove: () => { if (!view.sel.size) return toast('Najpierw zaznacz zawodników'); form('Przenieś ' + view.sel.size + ' zawodników', [{ k: 'brandId', label: 'Nowy brand', type: 'select', opts: [['__keep', '(bez zmian)'], ...brandOpts()] }, { k: 'status', label: 'Status', type: 'select', opts: [['__keep', '(bez zmian)'], ['active', 'Aktywny'], ['injured', 'Kontuzja'], ['legend', 'Legenda'], ['released', 'Zwolniony']] }], { brandId: '__keep', status: '__keep' }, (d) => {
    for (const id of view.sel) { const s = sup(id); if (d.brandId !== '__keep') s.brandId = d.brandId || null; if (d.status !== '__keep') s.status = d.status; } toast('Przeniesiono ' + view.sel.size); view.sel = null; }); },
  editSup: (id) => { const s = id ? sup(id) : { id: '', name: '', gender: 'm', brandId: view.rf && view.rf.brand !== 'all' && view.rf.brand !== 'fa' ? view.rf.brand : '', alignment: 'face', status: 'active', division: '', notes: '' };
    form(id ? 'Edytuj zawodnika' : 'Nowy zawodnik', [{ k: 'name', label: 'Imię / ring name' }, { k: 'gender', label: 'Płeć', type: 'select', opts: [['m', 'Mężczyzna'], ['f', 'Kobieta']] }, { k: 'brandId', label: 'Brand', type: 'select', opts: brandOpts() }, { k: 'alignment', label: 'Charakter', type: 'select', opts: [['face', 'Face'], ['heel', 'Heel']] }, { k: 'status', label: 'Status', type: 'select', opts: [['active', 'Aktywny'], ['injured', 'Kontuzja'], ['legend', 'Legenda'], ['released', 'Zwolniony']] }, { k: 'division', label: 'Dywizja (opcjonalnie)', ph: 'np. Main event, Midcard' }, { k: 'notes', label: 'Notatki', type: 'textarea' }], { ...s, brandId: s.brandId || '' }, (d) => {
      if (!d.name.trim()) return 'Podaj imię'; const o = { ...d, name: d.name.trim(), brandId: d.brandId || null }; if (id) Object.assign(s, o); else { o.id = C.uid('s'); U.superstars.push(o); }
    }, id && (() => { const used = ST.rec[id] && ST.rec[id].matches.length; if (used) { s.status = 'released'; toast('Zawodnik ma walki – oznaczono jako zwolniony'); } else U.superstars = U.superstars.filter((x) => x.id !== id); goAfter(base() + '/roster'); })); },
  ptab: (k) => { view.ptab = k; render(); },
  editTitle: (id) => { const t = id ? title(id) : { name: '', brandId: '', gender: 'm', type: 'singles', kind: 'title', active: true };
    form(id ? 'Edytuj pas' : 'Nowy pas', [{ k: 'name', label: 'Nazwa (po angielsku, jak w grze)' }, { k: 'kind', label: 'Rodzaj', type: 'select', opts: [['title', 'Pas'], ['mitb', 'Walizka Money in the Bank']] }, { k: 'brandId', label: 'Brand', type: 'select', opts: brandOpts('Bez brandu') }, { k: 'gender', label: 'Dywizja', type: 'select', opts: [['m', 'Mężczyźni'], ['f', 'Kobiety'], ['x', 'Intergender']] }, { k: 'type', label: 'Typ', type: 'select', opts: [['singles', 'Singlowy'], ['tag', 'Tag team']] }, { k: 'active', label: 'Aktywny', type: 'select', opts: [['true', 'Tak'], ['false', 'Nie (wycofany)']] }], { ...t, brandId: t.brandId || '', active: String(t.active) }, (d) => {
      if (!d.name) return 'Podaj nazwę'; const o = { name: d.name, kind: d.kind, brandId: d.brandId || null, gender: d.gender, type: d.type, active: d.active === 'true' }; if (id) Object.assign(t, o); else U.titles.push({ id: C.uid('t'), ...o });
    }, id && (() => { U.titles = U.titles.filter((x) => x.id !== id); U.titleEvents = U.titleEvents.filter((e) => e.titleId !== id); U.shows.forEach((s) => s.matches.forEach((m) => { m.titleIds = (m.titleIds || []).filter((x) => x !== id); })); goAfter(base() + '/titles'); })); },
  setChamp: (tid) => { const t = title(tid); const d = { holders: [], week: U.current, dow: 0, defenses: 0 };
    const pickH = '<label class="fl">' + (t.kind === 'mitb' ? 'Posiadacz' : 'Mistrz(owie)') + '<button class="btn" data-a="scPick">' + 'Wybierz…' + '</button><div id="schold" class="big2"></div></label>';
    form(t.kind === 'mitb' ? 'Posiadacz walizki' : 'Ustaw mistrza', [{ type: 'html', html: () => pickH }, ...weekFields(d), ...(t.kind === 'mitb' ? [] : [{ k: 'defenses', label: 'Dotychczasowe obrony (np. sprzed użycia aplikacji)', type: 'number' }])], d, (x) => {
      if (!d.holders.length) return 'Wybierz zawodnika'; U.titleEvents.push({ id: C.uid('te'), titleId: tid, kind: 'set', holders: d.holders, week: C.weekKey(+x._y || 1, +x._m, +x._w), dow: +x.dow, defenses: +x.defenses || 0, seq: U.titleEvents.length });
    });
    const upd = () => { const el = $('#schold'); if (el) el.innerHTML = d.holders.length ? d.holders.map(nm).map(esc).join(' & ') : '<span class="muted">nikt nie wybrany</span>'; }; setTimeout(upd, 0);
    A.scPick = () => { document.querySelectorAll('#sheet [data-f]').forEach((el) => { d[el.dataset.f] = el.value; }); sheet.draft = d; picker({ title: 'Wybierz', multi: t.type === 'tag' ? true : false, filterBrands: t.brandId ? [t.brandId] : null, selected: d.holders, onPick: (ids) => { d.holders = ids; setTimeout(() => { document.querySelectorAll('#sheet [data-f]').forEach((el) => { if (d[el.dataset.f] != null) el.value = d[el.dataset.f]; }); upd(); }, 10); } }); };
  },
  vacate: (tid) => { const snap = JSON.stringify(U); U.titleEvents.push({ id: C.uid('te'), titleId: tid, kind: 'vacate', week: U.current, dow: 6, seq: U.titleEvents.length }); changed(); render(); snack('Pas zwakowany', snap); },
  adjDef: (x) => { const [tid, start] = x.split('|'); const n = prompt('Ile obron dodać do tego panowania? (liczba ujemna odejmuje)', '1'); if (n === null || isNaN(+n)) return; const day = +start; U.titleEvents.push({ id: C.uid('te'), titleId: tid, kind: 'adjust', count: +n, week: Math.floor(day / 7), dow: day % 7, seq: 999 + U.titleEvents.length }); changed(); render(); },
  delTE: (id) => { withUndo('Usunięto wpis', () => { U.titleEvents = U.titleEvents.filter((e) => e.id !== id); }); render(); },
  editRiv: (id) => { const r = id ? U.rivalries.find((x) => x.id === id) : { name: '', brandId: U.brands[0] && U.brands[0].id, stage: 'Budowanie', sides: [[], []], log: [], week: U.current };
    const d = { ...r, sides: r.sides.map((s) => s.slice()) };
    const sidesHtml = () => '<div class="lbl">Strony (dowolna liczba)</div>' + d.sides.map((s, i) => '<div class="sideed"><button class="sname" data-a="rPick" data-x="' + i + '">' + (s.length ? s.map(nm).map(esc).join(' & ') : '<span class="muted">dotknij, by wybrać</span>') + '</button>' + (d.sides.length > 2 ? '<button class="ib sm" data-a="rDel" data-x="' + i + '">✕</button>' : '') + '</div>').join('') + '<button class="btn" data-a="rAdd">+ Strona</button>';
    form(id ? 'Edytuj rywalizację' : 'Nowa rywalizacja', [{ k: 'name', label: 'Nazwa', ph: 'np. Walka o Ula Fala' }, { k: 'brandId', label: 'Brand', type: 'select', opts: brandOpts('Międzybrandowa') }, { k: 'stage', label: 'Etap', type: 'select', opts: C.STAGES.map((s) => [s, s]) }, { type: 'html', html: sidesHtml }], d, (x) => {
      const sides = d.sides.filter((s) => s.length); if (sides.length < 2) return 'Potrzebne co najmniej 2 strony';
      const name = x.name || sides.map((s) => s.map(nm).join(' & ')).join(' vs ');
      if (id) Object.assign(r, { name, brandId: x.brandId || null, stage: x.stage, sides }); else U.rivalries.push({ id: C.uid('r'), name, brandId: x.brandId || null, stage: x.stage, sides, log: [], week: U.current });
    }, id && (() => { U.rivalries = U.rivalries.filter((q) => q.id !== id); U.shows.forEach((s) => s.matches.forEach((m) => { if (m.rivalryId === id) m.rivalryId = null; })); goAfter(base() + '/riv'); }));
    const keep = () => document.querySelectorAll('#sheet [data-f]').forEach((el) => { d[el.dataset.f] = el.value; });
    A.rAdd = () => { keep(); d.sides.push([]); drawSheet(); };
    A.rDel = (i) => { keep(); d.sides.splice(+i, 1); drawSheet(); };
    A.rPick = (i) => { keep(); picker({ title: 'Strona ' + (+i + 1), multi: true, selected: d.sides[+i], onPick: (ids) => { d.sides[+i] = ids; } }); };
  },
  rkf: (x) => { const [k, v] = x.split('|'); (view.rk || (view.rk = { brand: 'all', g: 'all', sort: 'w', all: false }))[k] = v; render(); },
  rkAll: (el) => { view.rk.all = el.checked; render(); },
  rivStage: (x) => { const [id, st] = x.split('|'); U.rivalries.find((r) => r.id === id).stage = st; changed(); render(); },
  addLog: (id) => { const t = $('#logtxt').value.trim(); if (!t) return; U.rivalries.find((r) => r.id === id).log.push({ id: C.uid('l'), week: U.current, text: t }); changed(); render(); },
  delLog: (x) => { const [id, lid] = x.split('|'); const r = U.rivalries.find((q) => q.id === id); r.log = r.log.filter((l) => l.id !== lid); changed(); render(); },
  editBrand: (id) => { const b = id ? brand(id) : { name: '', short: '', color: '#8b5cf6', dow: 2, weekly: true };
    form(id ? 'Edytuj brand' : 'Nowy brand', [{ k: 'name', label: 'Nazwa gali' }, { k: 'short', label: 'Skrót (np. RAW)' }, { k: 'color', label: 'Kolor', type: 'color' }, { k: 'weekly', label: 'Gala co tydzień', type: 'select', opts: [['true', 'Tak'], ['false', 'Nie']] }, { k: 'dow', label: 'Dzień gali', type: 'select', opts: C.DAYS.map((x, i) => [i, x]) }], { ...b, weekly: String(b.weekly) }, (d) => {
      if (!d.name) return 'Podaj nazwę'; const o = { name: d.name, short: d.short || d.name.slice(0, 3).toUpperCase(), color: d.color, weekly: d.weekly === 'true', dow: +d.dow }; if (id) Object.assign(b, o); else U.brands.push({ id: C.uid('b'), ...o });
    }, id && (() => {}));
    if (id) A.fDel = () => A.delBrand(id);
  },
  editPle: (id) => { const p = id ? U.ples.find((x) => x.id === id) : { name: '', month: 0, week: 4, dow: 5, brandIds: U.brands.map((b) => b.id) };
    form(id ? 'Edytuj PLE' : 'Nowa PLE', [{ k: 'name', label: 'Nazwa' }, { k: 'month', label: 'Miesiąc (co roku)', type: 'select', opts: C.MONTHS.map((m, i) => [i, m]) }, { k: 'week', label: 'Tydzień', type: 'select', opts: [1, 2, 3, 4].map((w) => [w, 'Tydzień ' + w]) }, { k: 'dow', label: 'Dzień', type: 'select', opts: C.DAYS.map((x, i) => [i, x]) }, { k: 'brand', label: 'Brandy', type: 'select', opts: [['', 'Wszystkie'], ...U.brands.map((b) => [b.id, 'Tylko ' + b.name])] }], { ...p, brand: p.brandIds.length === 1 ? p.brandIds[0] : '' }, (d) => {
      if (!d.name) return 'Podaj nazwę'; const o = { name: d.name, month: +d.month, week: +d.week, dow: +d.dow, brandIds: d.brand ? [d.brand] : U.brands.map((b) => b.id) }; if (id) Object.assign(p, o); else U.ples.push({ id: C.uid('p'), ...o });
    }, id && (() => { U.ples = U.ples.filter((x) => x.id !== id); })); },
  editTeam: (id) => { const g = id ? U.teams.find((x) => x.id === id) : { name: '', kind: 'tag', brandId: '', memberIds: [] }; const d = { ...g, memberIds: g.memberIds.slice() };
    form(id ? 'Edytuj team' : 'Nowy team', [{ k: 'name', label: 'Nazwa' }, { k: 'kind', label: 'Rodzaj', type: 'select', opts: [['tag', 'Tag team'], ['stable', 'Stajnia']] }, { k: 'brandId', label: 'Brand', type: 'select', opts: brandOpts() }, { type: 'html', html: () => '<div class="lbl">Członkowie</div><button class="sname card" data-a="tPick">' + (d.memberIds.length ? d.memberIds.map(nm).map(esc).join(', ') : 'dotknij, by wybrać') + '</button>' }], d, (x) => {
      if (!x.name || d.memberIds.length < 2) return 'Podaj nazwę i min. 2 członków'; const o = { name: x.name, kind: x.kind, brandId: x.brandId || null, memberIds: d.memberIds }; if (id) Object.assign(g, o); else U.teams.push({ id: C.uid('g'), ...o });
    }, id && (() => { U.teams = U.teams.filter((q) => q.id !== id); }));
    A.tPick = () => { document.querySelectorAll('#sheet [data-f]').forEach((el) => { d[el.dataset.f] = el.value; }); picker({ title: 'Członkowie', multi: true, selected: d.memberIds, onPick: (ids) => { d.memberIds = ids; } }); };
  },
  exportU: async () => { await flush(); const bl = await beltsPayload([U]); if (!(await bigWarn(bl))) return; const r = await saveJson(fname(U.name), JSON.stringify({ app: 'wwe2k26-universe-tracker', version: 1, exportedAt: new Date().toISOString(), universes: [U], belts: bl }, null, 1)); toast('Zapisano: ' + r.where); },
  shareU: async () => { await flush(); const bl = await beltsPayload([U]); if (!(await bigWarn(bl))) return; await shareJson(fname(U.name), JSON.stringify({ app: 'wwe2k26-universe-tracker', version: 1, exportedAt: new Date().toISOString(), universes: [U], belts: bl })); },
  exportAll: async () => { await flush(); const all = []; for (const x of index) all.push(await DBS.get('u:' + x.id)); const us = all.filter(Boolean); const bl = await beltsPayload(us); if (!(await bigWarn(bl))) return; const r = await saveJson(fname('wszystkie'), JSON.stringify({ app: 'wwe2k26-universe-tracker', version: 1, exportedAt: new Date().toISOString(), universes: us, belts: bl }, null, 1)); toast('Zapisano: ' + r.where); },
  importFile: async () => { const f = await pickFile(); if (!f) return; await importText(f.text); },
  delU: async () => { if (!confirm('Usunąć uniwersum „' + U.name + '” na zawsze? Zrób najpierw kopię JSON!')) return; const id = U.id; for (const t of U.titles) { try { await DBS.del('belt:' + id + ':' + t.id); } catch (e) {} } await DBS.del('u:' + id); index = index.filter((x) => x.id !== id); await saveIndex(); U = null; dirty = false; go('#/'); }
});
const fname = (n) => '2k26-' + n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + new Date().toISOString().slice(0, 10) + '.json';
async function importText(text) {
  let arr, raw; try { raw = JSON.parse(text); arr = C.validateImport(raw); } catch (e) { alert('Nie udało się wczytać pliku: ' + e.message); return; }
  let n = 0; const oid = new Map(arr.map((u) => [u, u.id]));
  for (const u of arr) {
    const ex = index.find((x) => x.id === u.id);
    if (ex && !confirm('Uniwersum „' + u.name + '” już istnieje. OK = zastąp je danymi z pliku, Anuluj = zaimportuj jako kopię.')) { u.id = C.uid('u'); u.name += ' (import)'; }
    await DBS.set('u:' + u.id, u); if (raw.belts && raw.belts[oid.get(u)]) await restoreBelts(u.id, raw.belts[oid.get(u)]); const m = index.find((x) => x.id === u.id); if (m) { m.name = u.name; m.updated = new Date().toISOString(); } else index.push({ id: u.id, name: u.name, updated: new Date().toISOString() }); n++;
    if (U && U.id === u.id) { U = u; recalc(); }
  }
  beltsFor = null; await saveIndex(); toast('Zaimportowano: ' + n); if (arr.length === 1) go('#/u/' + arr[0].id + '/home'); else render();
}
async function fillBackups() { const el = $('#bkbox'); const list = (await backups(U.id)).slice().reverse(); if (!el) return;
  const when = (t) => new Date(t).toLocaleString('pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  el.innerHTML = '<div class="h3">Ostatnia kopia: ' + (list.length ? when(list[0].at) : 'jeszcze brak') + '</div><p class="small muted">Aplikacja zapisuje kopię co ok. 20 minut pracy i trzyma ' + BK_N + ' ostatnich. Przywrócenie można cofnąć.</p>' +
    (list.length ? '<div class="list">' + list.map((b) => '<div class="row"><span>' + when(b.at) + ' <span class="muted small">· ' + (b.n || 0) + ' walk</span>' + (b.belts ? ' <span class="muted small">· 🖼 z grafikami pasów</span>' : b.bs ? ' <span class="muted small">· bez grafik pasów (za duże: ' + mb(b.bs) + ')</span>' : '') + '</span><button class="btn sm" data-a="bkRestore" data-x="' + b.at + '">Przywróć</button></div>').join('') + '</div>' : '') +
    '<button class="btn ghost" data-a="bkNow">Zrób kopię teraz</button>'; }
Object.assign(A, {
  pMore: () => { view.pmore = (view.pmore || 40) + 60; render(); },
  bkNow: async () => { await flush(); await autoBackup(U, true); toast('Kopia zapisana'); fillBackups(); },
  bkRestore: async (at) => { const b = (await backups(U.id)).find((x) => String(x.at) === String(at)); if (!b) return; const snap = JSON.stringify(U); U = C.migrate(JSON.parse(b.data)); if (b.belts) { await restoreBelts(U.id, b.belts); beltsFor = null; } changed(); render(); snack('Przywrócono kopię', snap); },
  quickU: () => { const u = C.newUniverse({ name: 'Moje Universe', seed: true, startMonth: 4 }); const nxt = u.brands.find((b) => /nxt/i.test(b.name)); if (nxt) C.deleteBrand(u, nxt.id, { moveTo: null, titlesTo: null }); U = u; recalc(); dirty = true; flush(); haptic(); go('#/u/' + u.id + '/home'); setTimeout(() => startTour(), 500); },
  tour: () => { goAfter(base() + '/home'); closeSheet(); go(base() + '/home'); setTimeout(startTour, 400); },
  tourNext: () => { tourStep++; drawTour(); },
  tourEnd: () => endTour(),
  help: () => openSheet(() => sh('Pomoc', HELP.map(([q, a]) => '<details class="faq"><summary>' + q + '</summary><p>' + a + '</p></details>').join(''))),
  search: () => { const st = { q: '' }; openSheet(() => sh('Szukaj', '<input id="gq" class="search" type="search" placeholder="Zawodnik, pas, rywalizacja, gala…" value="' + esc(st.q) + '"><div id="gres">' + searchHtml(st.q) + '</div>')); setTimeout(() => { const i = $('#gq'); if (i) { i.focus(); i.oninput = () => { st.q = i.value; $('#gres').innerHTML = searchHtml(i.value); }; } }, 30); },
  gsGo: (h) => { goAfter(h); closeSheet(); }
});
const TOUR = [
  ['.herocard .bigred', 'Wpisz wyniki', 'Po rozegraniu gali w grze dotknij tutaj i dodaj walki. To najważniejszy przycisk.'],
  ['.crow', 'Mistrzowie', 'Aktualni mistrzowie zmieniają się sami po walkach o pas. Dotknij pasa, by zobaczyć historię.'],
  ['.top5', 'Ranking i serie', 'Kto wygrywa najczęściej. Zielone W = seria wygranych, czerwone P = seria porażek.'],
  ['[data-a=search]', 'Szukaj', 'Znajdź zawodnika, pas, rywalizację lub galę z każdego miejsca.'],
  ['.tabs', 'Menu', 'Kalendarz gal, roster (z draftem), pasy, rywalizacje i pełny ranking.'],
  ['[aria-label=Ustawienia]', 'Ustawienia', 'Kopie zapasowe, brandy, pomoc – i ten przewodnik, jeśli zechcesz go powtórzyć.']];
let tourStep = -1;
function startTour() { tourStep = 0; drawTour(); }
function endTour() { tourStep = -1; const el = $('#tour'); if (el) el.remove(); }
function drawTour() { let el = $('#tour'); if (tourStep < 0 || tourStep >= TOUR.length) return endTour();
  const [sel, t, d] = TOUR[tourStep]; const tg = $(sel); if (!tg) { tourStep++; return drawTour(); }
  if (tg.scrollIntoView) tg.scrollIntoView({ block: 'center' }); const r = tg.getBoundingClientRect();
  if (!el) { el = document.createElement('div'); el.id = 'tour'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Przewodnik'); document.body.appendChild(el); }
  const below = r.top + r.height / 2 < innerHeight / 2; const last = tourStep === TOUR.length - 1;
  el.innerHTML = '<div class="tring" style="left:' + (r.left - 6) + 'px;top:' + (r.top - 6) + 'px;width:' + (r.width + 12) + 'px;height:' + (r.height + 12) + 'px"></div><div class="ttip" style="' + (below ? 'top:' + Math.min(r.bottom + 14, innerHeight - 200) : 'bottom:' + Math.min(innerHeight - r.top + 14, innerHeight - 200)) + 'px"><div class="lbl">Przewodnik ' + (tourStep + 1) + '/' + TOUR.length + '</div><div class="h2">' + t + '</div><p>' + d + '</p><div class="btnrow"><button class="btn ghost" data-a="tourEnd">' + (last ? 'Zamknij' : 'Pomiń') + '</button>' + (last ? '' : '<button class="btn primary" data-a="tourNext">Dalej ›</button>') + '</div></div>'; }
const HELP = [
  ['Od czego zacząć?', 'Utwórz uniwersum (najprościej „Szybki start”). Na Pulpicie zobaczysz najbliższą galę – po rozegraniu jej w grze dotknij <b>Wpisz wyniki</b> i dodaj walki.'],
  ['Jak wpisać walkę?', 'Otwórz galę → „+ Dodaj walkę” → wybierz zawodników po obu stronach → dotknij „Wygrał?” przy zwycięzcy → Zapisz. Jeśli walka była o pas, zaznacz go w „Stawka”.'],
  ['Skąd biorą się mistrzowie?', 'Z walk o pas: wygrany pretendent zostaje nowym mistrzem automatycznie. Mistrza z przeszłości ustawisz w zakładce Pasy → wybierz pas → „Ustaw mistrza”.'],
  ['Co znaczą W, P, R i serie?', 'W = wygrana, P = porażka, R = remis. Zielony chip W3 to trzy wygrane z rzędu, czerwony P2 – dwie porażki z rzędu.'],
  ['Pomyliłem się – jak cofnąć?', 'Po usunięciu walki, gali lub wpisu na dole pojawia się przycisk <b>Cofnij</b> (przez kilka sekund). Starsze stany przywrócisz z kopii automatycznych w Ustawieniach.'],
  ['Czy moje dane są bezpieczne?', 'Dane są tylko w tym telefonie/komputerze. Aplikacja sama robi kopie automatyczne. Przed zmianą telefonu zapisz plik kopii (Ustawienia → Eksportuj) i wczytaj go na nowym urządzeniu (Importuj kopię).'],
  ['Jak przenieść roster między brandami?', 'Roster → zaznacz zawodników (☑) albo użyj „Draft rosterów”, gdzie przesuwasz karty zawodników na brandy jak w Tinderze.'],
  ['Nie chcę NXT / chcę nowy brand', 'Ustawienia → Brandy → dotknij brandu → Usuń (zawodnicy i pasy zostaną przeniesione, historia gal zostaje). Nowy brand: „+ Nowy brand / gala”.'],
  ['Jak zaktualizować aplikację?', 'Aplikacja sama sprawdza aktualizacje raz dziennie. Możesz też: Ustawienia → Sprawdź aktualizacje. Aktualizacja nie kasuje danych.'],
  ['Czy aplikacja łączy się z grą?', 'Nie – wszystko wpisujesz ręcznie na podstawie gry. To fanowski projekt, niezwiązany z WWE ani 2K.']];
function searchHtml(q) { q = (q || '').trim().toLowerCase(); if (q.length < 2) return '<p class="muted small">Wpisz co najmniej 2 litery.</p>'; const out = []; const B = base();
  const add = (grp, items) => { if (items.length) out.push('<div class="lbl">' + grp + '</div><div class="card list">' + items.slice(0, 8).join('') + '</div>'); };
  const row = (h, t, sub) => '<button class="row" data-a="gsGo" data-x="' + h + '"><span>' + t + '</span><span class="muted small">' + sub + '</span></button>';
  add('Zawodnicy', U.superstars.filter((x) => x.name.toLowerCase().includes(q)).map((x) => row(B + '/s/' + x.id, esc(x.name), esc((brand(x.brandId) || { name: 'wolny agent' }).name))));
  add('Pasy', U.titles.filter((x) => x.name.toLowerCase().includes(q)).map((x) => { const c = ST.champ(x.id); return row(B + '/t/' + x.id, '<img class="sthumb" src="' + beltSrc(x.id) + '" alt="">' + esc(x.name), c ? c.holders.map(nm).map(esc).join(' & ') : 'wakat'); }));
  add('Rywalizacje', U.rivalries.filter((x) => x.name.toLowerCase().includes(q) || x.sides.flat().some((id) => nm(id).toLowerCase().includes(q))).map((x) => row(B + '/r/' + x.id, esc(x.name), esc(x.stage))));
  add('Gale', U.shows.filter((x) => x.matches.length && x.name.toLowerCase().includes(q)).sort((a, b) => b.week - a.week).map((x) => row(B + '/show/' + x.id, esc(x.name), C.weekLabel(x.week))));
  return out.join('') || '<div class="empty">Nic nie znaleziono.</div>'; }

// ---------- custom belt art (stored only on the device, in IndexedDB) ----------
let beltUrls = {}; let beltsFor = null; let crop = null;
const mb = (b) => (b / 1048576).toFixed(1).replace('.', ',') + ' MB';
const nameKey = (t) => 'beltn:' + t.name.toLowerCase().replace(/\s+/g, ' ').trim();
const ownKey = (t) => 'belt:' + U.id + ':' + t.id;
const beltSrc = (tid) => beltUrls[tid] || BELT;
const beltImg = (t, cls) => '<img class="' + cls + (beltUrls[t.id] ? ' custom' : '') + '" src="' + beltSrc(t.id) + '" alt="" loading="lazy">';
const beltBtns = (t) => t.kind === 'mitb' ? '' : '<div class="btnrow"><button class="btn" data-a="beltPick" data-x="' + t.id + '">🖼 Zmień grafikę pasa</button>' + (beltUrls[t.id] ? '<button class="btn ghost" data-a="beltReset" data-x="' + t.id + '">Przywróć domyślną</button>' : '') + '</div>';
function dataToUrl(d) { try { const m = /^data:([^;,]+)[^,]*,(.*)$/.exec(d); const bin = atob(m[2]); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return URL.createObjectURL(new Blob([u8], { type: m[1] })); } catch (e) { return null; } }
async function effectiveBelt(uid, t) { let d = await safeGet('belt:' + uid + ':' + t.id); if (d === '') return null; if (!d) d = await safeGet(nameKey(t)); return typeof d === 'string' && d.startsWith('data:image/') ? d : null; }
async function loadBelts() { Object.values(beltUrls).forEach((u) => URL.revokeObjectURL(u)); beltUrls = {}; beltsFor = U ? U.id : null; if (!U) return; for (const t of U.titles) { const d = await effectiveBelt(U.id, t); const u = d && dataToUrl(d); if (u) beltUrls[t.id] = u; } }
async function collectBelts(uid, titles) { const o = {}; for (const t of titles) { const d = await effectiveBelt(uid, t); if (d) o[t.id] = d; } return o; }
const beltsSize = (o) => Object.values(o).reduce((a, d) => a + d.length * 0.75, 0);
async function restoreBelts(uid, o) { for (const [tid, d] of Object.entries(o || {})) if (typeof d === 'string' && d.startsWith('data:image/')) { try { await DBS.set('belt:' + uid + ':' + tid, d); } catch (e) {} } }
async function beltsPayload(us) { const out = {}; for (const u of us) { const b = await collectBelts(u.id, u.titles); if (Object.keys(b).length) out[u.id] = b; } return out; }
async function bigWarn(bl) { const sz = Object.values(bl).reduce((a, o) => a + beltsSize(o), 0); if (sz > 8e6) return confirm('Plik kopii będzie duży (' + mb(sz) + ') przez grafiki pasów. Zapisać mimo to?'); return true; }
const loadImage = (f) => new Promise((res, rej) => { const u = URL.createObjectURL(f); const im = new Image(); im.onload = () => { URL.revokeObjectURL(u); res(im); }; im.onerror = () => rej(new Error('img')); im.src = u; });
function showInSheet(fn) { if (sheet) { sheet.fn = fn; drawSheet(); } else openSheet(fn); }
async function fillBeltBox() { const el = $('#beltbox'); if (!el) return; const b = await collectBelts(U.id, U.titles); const n = Object.keys(b).length; const sz = beltsSize(b); let est = ''; try { if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(); est = '<div class="small muted">Cała aplikacja zajmuje ok. ' + mb(e.usage || 0) + '.</div>'; } } catch (e) {}
  if (!$('#beltbox')) return; el.innerHTML = '<div class="h3">Własne grafiki: ' + n + ' · ' + mb(sz) + '</div><p class="small muted">Zdjęcia pasów zostają tylko na tym urządzeniu (nie trafiają do internetu). Dołączają do pliku kopii JSON i do kopii automatycznych.</p>' + (sz > 20e6 ? '<div class="warnbox">Grafik jest sporo (' + mb(sz) + '). Plik kopii będzie duży – rozważ zmniejszenie liczby grafik.</div>' : '') + est + '<button class="btn" data-a="nav" data-x="' + base() + '/belts">🖼 Grafiki pasów – zmień zdjęcia</button>'; }
SCR.belts = () => {
  const ts = U.titles.filter((t) => t.kind === 'title');
  const html = '<div class="pad"><div class="card"><div class="h3">Własne zdjęcia pasów</div><p class="small muted">Wybierz zdjęcie z galerii, dopasuj je do ramki i gotowe. Grafika zastąpi domyślny pas na Pulpicie, w Pasach, profilach i galach. Nic nie opuszcza telefonu.</p></div>' +
    ts.map((t) => { const own = !!beltUrls[t.id]; return '<div class="card brow" data-tid="' + t.id + '" style="--c:' + bcolor([t.brandId]) + '">' + beltImg(t, 'bthumb') + '<div class="nmw"><b>' + esc(t.name) + '</b><small class="muted">' + (own ? 'własna grafika' : 'domyślna') + '</small></div><div class="bbtns"><button class="btn sm primary" data-a="beltPick" data-x="' + t.id + '">Zmień</button>' + (own ? '<button class="btn sm ghost" data-a="beltReset" data-x="' + t.id + '">Domyślna</button>' : '') + '</div></div>'; }).join('') + '</div>';
  return shell('Grafiki pasów', html, { back: true, tab: 'titles', sub: 'Własne zdjęcia' });
};
Object.assign(A, {
  beltMenu: (tid) => { const t = title(tid); if (!t || t.kind === 'mitb') return; openSheet(() => sh('Grafika pasa', '<div class="beltprev" style="--c:' + bcolor([t.brandId]) + '">' + beltImg(t, 'bprevimg') + '</div><div class="h2" style="margin:10px 0">' + esc(t.name) + '</div><button class="btn big primary" data-a="beltPick" data-x="' + t.id + '">🖼 Zmień grafikę pasa</button>' + (beltUrls[t.id] ? '<button class="btn" data-a="beltReset" data-x="' + t.id + '">Przywróć domyślną</button>' : '') + '<p class="hint l">Zdjęcie zostaje tylko na tym urządzeniu.</p>')); },
  beltPick: async (tid) => { const t = title(tid); if (!t) return; const f = await pickImage(); if (!f) return; let img; try { img = await loadImage(f); } catch (e) { toast('Nie udało się wczytać tego zdjęcia'); return; } showInSheet(() => cropHtml()); setTimeout(() => initCrop(t, img), 30); },
  beltReset: async (tid) => { const t = title(tid); if (!t) return; const g = await safeGet(nameKey(t)); try { if (g) await DBS.set(ownKey(t), ''); else await DBS.del(ownKey(t)); } catch (e) {} await loadBelts(); if (sheet) closeSheet(); render(); toast('Przywrócono domyślną grafikę'); },
  bcSave: async () => { const cs = crop; if (!cs) return; const out = composeCrop(cs, true); let q = 0.86, blob; for (;;) { blob = await new Promise((r) => out.toBlob(r, 'image/webp', q)); if (!blob || blob.size <= 150000 || q <= 0.4) break; q -= 0.1; }
    if (!blob || blob.type !== 'image/webp') blob = await new Promise((r) => { const f = document.createElement('canvas'); f.width = 800; f.height = 400; const x = f.getContext('2d'); x.fillStyle = '#0b0e15'; x.fillRect(0, 0, 800, 400); x.drawImage(out, 0, 0); f.toBlob(r, 'image/jpeg', 0.82); });
    const data = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); }); const t = cs.t; const all = $('#cropall') && $('#cropall').checked;
    try { await DBS.set(ownKey(t), data); if (all) await DBS.set(nameKey(t), data); } catch (e) { toast('Brak miejsca w pamięci – nie zapisano grafiki'); return; }
    crop = null; await loadBelts(); closeSheet(); render(); haptic(true); celebrate('Grafika pasa zapisana', t.name); }
});
const cropHtml = () => sh('Dopasuj grafikę', '<div class="cropwrap"><canvas id="cropc" width="800" height="400" aria-label="Podgląd grafiki pasa – przeciągnij, aby ustawić"></canvas><div class="cropgrid"></div></div><p class="hint">Przeciągnij zdjęcie, aby ustawić. Dwa palce lub suwak – powiększenie.</p>' +
  '<label class="fl">Powiększenie<input id="cropz" type="range" min="30" max="500" value="100" aria-label="Powiększenie"></label>' +
  '<label class="chk"><input id="cropbg" type="checkbox"> Usuń tło (działa, gdy tło zdjęcia jest jednolite)</label><label class="fl" id="croptolw" style="display:none">Czułość usuwania tła<input id="croptol" type="range" min="15" max="140" value="60"></label>' +
  '<label class="chk"><input id="cropall" type="checkbox"> Użyj dla tego pasa we wszystkich uniwersach</label>', '<button class="btn big primary" data-a="bcSave">Zapisz grafikę</button>');
function renderRaw(cs) { const c = document.createElement('canvas'); c.width = 800; c.height = 400; const x = c.getContext('2d'); const im = cs.img; const sc = Math.min(800 / im.naturalWidth, 400 / im.naturalHeight) * cs.z; const w = im.naturalWidth * sc, h = im.naturalHeight * sc; x.imageSmoothingQuality = 'high'; x.drawImage(im, 400 + cs.ox - w / 2, 200 + cs.oy - h / 2, w, h); return c; }
function removeBg(src, tol) { const W = 800, H = 400; const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.drawImage(src, 0, 0); const id = x.getImageData(0, 0, W, H); const d = id.data; let r = 0, g = 0, b = 0, n = 0;
  const smp = (i) => { if (d[i + 3] > 200) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } };
  for (let px = 0; px < W; px += 3) { smp(px * 4); smp(((H - 1) * W + px) * 4); } for (let py = 0; py < H; py += 3) { smp(py * W * 4); smp((py * W + W - 1) * 4); }
  if (n) { r /= n; g /= n; b /= n; } const t2 = tol * tol; const seen = new Uint8Array(W * H); const st = [];
  const near = (p) => { const i = p * 4; return d[i + 3] < 20 || ((d[i] - r) ** 2 + (d[i + 1] - g) ** 2 + (d[i + 2] - b) ** 2) < t2; };
  const push = (p) => { if (!seen[p] && near(p)) { seen[p] = 1; st.push(p); } };
  for (let px = 0; px < W; px++) { push(px); push((H - 1) * W + px); } for (let py = 0; py < H; py++) { push(py * W); push(py * W + W - 1); }
  while (st.length) { const p = st.pop(); const px = p % W, py = (p / W) | 0; if (px > 0) push(p - 1); if (px < W - 1) push(p + 1); if (py > 0) push(p - W); if (py < H - 1) push(p + W); }
  for (let p = 0; p < W * H; p++) { if (seen[p]) d[p * 4 + 3] = 0; else { const px = p % W, py = (p / W) | 0; if ((px > 0 && seen[p - 1]) || (px < W - 1 && seen[p + 1]) || (py > 0 && seen[p - W]) || (py < H - 1 && seen[p + W])) d[p * 4 + 3] = 170; } }
  x.putImageData(id, 0, 0); return c; }
function composeCrop(cs, final) { const raw = renderRaw(cs); if (cs.bg) { if (final || !cs.fast) return removeBg(raw, cs.tol); return raw; } const c = document.createElement('canvas'); c.width = 800; c.height = 400; const x = c.getContext('2d'); x.fillStyle = '#0b0e15'; x.fillRect(0, 0, 800, 400); x.drawImage(raw, 0, 0); return c; }
function drawCrop() { const cs = crop; const cv = $('#cropc'); if (!cs || !cv) return; const x = cv.getContext('2d'); x.clearRect(0, 0, 800, 400); x.drawImage(composeCrop(cs, false), 0, 0); }
function initCrop(t, img) { crop = { t, img, z: 1, ox: 0, oy: 0, bg: false, tol: 60, fast: false }; const cv = $('#cropc'); if (!cv) return; const ptrs = new Map(); let d0 = 0, z0 = 1; let tm = null;
  const k = () => 800 / cv.getBoundingClientRect().width; const slider = $('#cropz');
  const settle = () => { crop.fast = false; drawCrop(); }; const later = () => { clearTimeout(tm); tm = setTimeout(settle, 120); };
  const upd = () => { crop.fast = crop.bg; drawCrop(); if (crop.bg) later(); };
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; d0 = Math.hypot(a.x - b.x, a.y - b.y) || 1; z0 = crop.z; } });
  cv.addEventListener('pointermove', (e) => { const p = ptrs.get(e.pointerId); if (!p) return; if (ptrs.size === 1) { crop.ox += (e.clientX - p.x) * k(); crop.oy += (e.clientY - p.y) * k(); p.x = e.clientX; p.y = e.clientY; } else if (ptrs.size === 2) { p.x = e.clientX; p.y = e.clientY; const [a, b] = [...ptrs.values()]; crop.z = Math.min(5, Math.max(0.3, z0 * Math.hypot(a.x - b.x, a.y - b.y) / d0)); slider.value = Math.round(crop.z * 100); } upd(); });
  const up = (e) => { ptrs.delete(e.pointerId); z0 = crop.z; settle(); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); crop.z = Math.min(5, Math.max(0.3, crop.z * (e.deltaY < 0 ? 1.08 : 0.92))); slider.value = Math.round(crop.z * 100); upd(); }, { passive: false });
  slider.addEventListener('input', () => { crop.z = slider.value / 100; upd(); });
  $('#cropbg').addEventListener('change', (e) => { crop.bg = e.target.checked; $('#croptolw').style.display = crop.bg ? 'block' : 'none'; drawCrop(); });
  $('#croptol').addEventListener('input', (e) => { crop.tol = +e.target.value; crop.fast = true; drawCrop(); later(); });
  drawCrop(); }
(function () { let lp = null, fired = false;
  document.addEventListener('pointerdown', (e) => { const el = e.target.closest && e.target.closest('[data-tid]'); if (!el || !U || sheet) return; lp = { x: e.clientX, y: e.clientY, t: setTimeout(() => { fired = true; lp = null; setTimeout(() => { fired = false; }, 900); haptic(); A.beltMenu(el.dataset.tid); }, 550) }; });
  document.addEventListener('pointermove', (e) => { if (lp && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 10) { clearTimeout(lp.t); lp = null; } });
  ['pointerup', 'pointercancel'].forEach((ev) => document.addEventListener(ev, () => { if (lp) { clearTimeout(lp.t); lp = null; } }));
  document.addEventListener('click', (e) => { if (fired) { fired = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  document.addEventListener('contextmenu', (e) => { if (e.target.closest && e.target.closest('[data-tid]')) e.preventDefault(); }); })();

window.__test = { changed: () => changed(), belts: () => ({ ...beltUrls }), loadBelts: () => loadBelts(), back: () => handleBack(), C, perf: async (h) => { location.hash = h; await new Promise((r) => setTimeout(r, 30)); const t = performance.now(); await render(); return performance.now() - t; }, autoBackup: (f) => autoBackup(U, f), backups: () => backups(U.id), searchHtml, D, render: () => render(), saveDraft: () => saveDraft(), checkUpdate, importText, get U() { return U; }, get ST() { return ST; }, flush };


// ---------- brand deletion ----------
A.delBrand = (id) => {
  const b = brand(id); if (!b || !U.brands.some((x) => x.id === id)) return; const imp = C.brandImpact(U, id); const others = U.brands.filter((x) => x.id !== id);
  const fn = () => sh('Usuń brand „' + esc(b.name) + '”',
    '<div class="card small delinfo"><b>Co się stanie:</b><ul><li>Zawodnicy brandu (' + imp.wrestlers + ') – przenosimy poniżej.</li><li>Pasy brandu (' + imp.titles + ') – zostają, tylko zmienia się ich brand.</li><li>Puste, przyszłe gale „' + esc(b.name) + '” znikną z kalendarza (' + imp.emptyShows + ').' + (imp.ples ? ' PLE tylko tego brandu (' + imp.ples + ') też zostaną usunięte z kalendarza.' : '') + '</li><li><b>Rozegrane gale i walki zostają</b> (' + imp.keptShows + ') – bilans, rankingi i historia pasów się nie zmienią, a stare gale dalej noszą nazwę „' + esc(b.name) + '”.</li></ul></div>' +
    '<label class="fl">Zawodnicy (' + imp.wrestlers + ') przenieś do<select data-bd="mv"><option value="">Wolni agenci (bez brandu)</option>' + others.map((x) => '<option value="' + x.id + '">' + esc(x.name) + '</option>').join('') + '</select></label>' +
    '<label class="fl">Pasy brandu (' + imp.titles + ') przenieś do<select data-bd="tt"><option value="">Bez brandu (międzybrandowe)</option>' + others.map((x) => '<option value="' + x.id + '">' + esc(x.name) + '</option>').join('') + '</select></label>' +
    '<p class="small muted">Chcesz tylko wyłączyć gale tygodniowe, a roster zostawić? Anuluj i w edycji brandu ustaw „Gala co tydzień: Nie”.</p>',
    '<button class="btn big dangerfill" data-a="bdGo">Usuń brand „' + esc(b.name) + '”</button><button class="btn ghost" data-a="closeSheet">Anuluj</button>');
  if (sheet) { sheet.fn = fn; drawSheet(); } else openSheet(fn);
  A.bdGo = () => {
    const mv = $('#sheet [data-bd=mv]').value || null; const tt = $('#sheet [data-bd=tt]').value || null;
    const res = C.deleteBrand(U, id, { moveTo: mv, titlesTo: tt }); view.rf = null; view.rk = null; view.dp = null; changed(); closeSheet(); render();
    toast('Usunięto „' + b.name + '” · przeniesiono ' + (res ? res.moved : 0) + ' zawodników');
  };
};

// ---------- roster draft ----------
const saveDraft = () => { dirty = true; clearTimeout(saveT); saveT = setTimeout(flush, 200); };
const bcol = (id) => (brand(id) || { color: '#6b7280' }).color;
function dpVisible() {
  const f = view.dp; return U.superstars.filter((s) => s.status !== 'released' && (f.brand === 'all' || (f.brand === 'fa' ? !s.brandId : s.brandId === f.brand)) && (f.g === 'all' || s.gender === f.g) && (!f.q || s.name.toLowerCase().includes(f.q.toLowerCase()))).sort((a, b) => a.name.localeCompare(b.name));
}
function draftPool() {
  const f = view.dp || (view.dp = { q: '', brand: 'all', g: 'all', sel: new Set(), order: 'random', targets: new Set(U.brands.map((b) => b.id)) });
  f.targets = new Set([...f.targets].filter((id) => U.brands.some((b) => b.id === id)));
  const list = dpVisible(); const fb = (k, v, l) => '<button class="pill ' + (f[k] === v ? 'on' : '') + '" data-a="dpf" data-x="' + k + '|' + v + '">' + l + '</button>';
  const html = '<div class="sticky pad"><input class="search" data-a-input="dpq" placeholder="Szukaj zawodnika…" value="' + esc(f.q) + '">' +
    '<div class="pills">' + fb('brand', 'all', 'Wszyscy') + U.brands.map((b) => fb('brand', b.id, esc(b.name))).join('') + fb('brand', 'fa', 'Bez brandu') + '</div>' +
    '<div class="pills wrap">' + fb('g', 'all', 'M+K') + fb('g', 'm', 'Mężczyźni') + fb('g', 'f', 'Kobiety') + '</div>' +
    '<div class="btnrow dpbtns"><button class="btn" data-a="dpAll">Zaznacz widocznych (' + list.length + ')</button><button class="btn ghost" data-a="dpNone">Odznacz widocznych</button></div></div>' +
    '<div class="pad"><div class="card"><div class="lbl">Rostery w drafcie (kierunki przesuwania)</div><div class="pills wrap">' + U.brands.map((b) => '<button class="pill ' + (f.targets.has(b.id) ? 'on' : '') + '" style="' + (f.targets.has(b.id) ? '' : 'border-color:' + b.color) + '" data-a="dpT" data-x="' + b.id + '">' + esc(b.name) + '</button>').join('') + '</div>' +
    '<div class="lbl">Kolejność kart</div><div class="pills wrap">' + fb('order', 'random', 'Losowa') + fb('order', 'alpha', 'Alfabetyczna') + '</div>' +
    '<label class="chk"><input type="checkbox" data-a-change="dpTogether" ' + (f.together ? 'checked' : '') + '> Tag teamy jako jedna karta</label>' + (f.together ? '<div class="small muted" style="margin:-6px 0 4px">Członkowie tego samego teamu, którzy są w puli, trafiają na jedną kartę i do tego samego rosteru.</div>' : '') + '</div>' +
    (U.lastDraft ? '<button class="btn ghost" data-a="dRevert">↶ Cofnij ostatni draft (' + U.lastDraft.moves.length + ' zawodników)</button>' : '') +
    '<div class="muted small">' + list.length + ' widocznych · wybrano ' + f.sel.size + '</div><div class="card list">' +
    list.map((s) => { const b = brand(s.brandId); return '<button class="row srow" data-a="dpTog" data-x="' + s.id + '"><span class="cb ' + (f.sel.has(s.id) ? 'on' : '') + '">✓</span><span class="bar" style="--c:' + (b ? b.color : '#555') + '"></span><span class="nmw"><b>' + esc(s.name) + '</b><span class="muted small">' + (s.gender === 'f' ? 'Kobieta' : 'Mężczyzna') + ' · ' + (b ? esc(b.name) : 'wolny agent') + '</span></span></button>'; }).join('') + '</div></div>' +
    '<div class="bulk"><button class="btn big primary" data-a="dpGo" ' + (f.sel.size ? '' : 'disabled') + '>' + (f.sel.size ? 'Dalej (' + f.sel.size + ') ›' : 'Dalej (0) – zaznacz zawodników') + '</button></div>';
  return shell('Draft – wybór puli', html, { back: true, tab: 'roster', sub: 'Runda 1 z 2' });
}
function draftPlay(d) {
  const key = D.current(d); const ids = D.cardIds(key); const members = ids.map(sup).filter(Boolean); const s = members[0]; const team = D.cardTeam(U, key);
  const pr = D.progress(d); const cnt = D.counts(d); const n = d.targets.length; const cb = brand(s.brandId);
  const dirs = ['left', 'right', 'up', 'down']; const arrows = { left: '←', right: '→', up: '↑', down: '↓' };
  const zone = (bid, i) => { const z = n <= 4 ? dirs[i] : 'grid'; return '<button class="dz dz-' + z + '" style="--c:' + bcol(bid) + '" data-a="dAssign" data-x="' + bid + '" data-bid="' + bid + '"><span class="dlist" data-a="dRoster" data-x="' + bid + '" role="button" aria-label="Kto jest na ' + esc((brand(bid) || {}).name || '') + '">☰</span><span class="dza">' + (n <= 4 ? arrows[z] : '') + '</span><span class="dzn">' + esc((brand(bid) || {}).name) + '</span><span class="dn">' + (cnt[bid] || 0) + '</span></button>'; };
  const bchipOf = (bid, label) => { const b = brand(bid); return '<span class="bchip" style="--c:' + (b ? b.color : '#6b7280') + '">' + esc(label || (b ? (b.short || b.name) : 'wolny agent')) + '</span>'; };
  const partnerRow = (p) => {
    const info = D.partnerInfo(U, d, p.s.id, ids); if (!info) return '';
    let where = '', cls = '';
    if (info.state === 'drafted') { where = '→ ' + bchipOf(info.brand) + ' <span class="ptag">w tym drafcie</span>'; cls = 'pd'; }
    else if (info.state === 'card') { where = '<span class="ptag same">razem na tej karcie</span>'; cls = 'pc'; }
    else if (info.state === 'queue') { where = '<span class="ptag">jeszcze w kolejce</span>'; }
    else if (info.state === 'gone') { where = '<span class="ptag">zwolniony</span>'; }
    else { where = bchipOf(info.brand) + ' <span class="ptag">poza pulą</span>'; }
    return '<div class="prow ' + cls + '"><span class="pn">' + esc(p.s.name) + '</span><span class="pw">' + where + '</span></div>';
  };
  const partners = []; const seen = new Set(ids);
  for (const m of members) for (const t of D.teammates(U, m.id)) if (!seen.has(t.s.id)) { seen.add(t.s.id); partners.push(t); }
  const teamsOf = [...new Set(members.flatMap((m) => U.teams.filter((g) => g.memberIds.includes(m.id)).map((g) => g.name)))];
  let partnersHtml = '';
  if (members.length > 1) partnersHtml = '<div class="partners team"><div class="plbl">Karta teamu' + (team ? ' · ' + esc(team.name) : '') + '</div>' + members.map((m) => '<div class="prow pc"><span class="pn">' + esc(m.name) + '</span><span class="pw">' + (m.gender === 'f' ? 'K' : 'M') + '</span></div>').join('') + (partners.length ? '<div class="plbl">Inni z teamu</div>' + partners.map(partnerRow).join('') : '') + '</div>';
  else if (partners.length) partnersHtml = '<div class="partners"><div class="plbl">Partnerzy' + (teamsOf.length ? ' · ' + teamsOf.map(esc).join(', ') : '') + '</div>' + partners.map(partnerRow).join('') + '</div>';
  const title = members.length > 1 ? esc(team ? team.name : members.map((m) => m.name).join(' & ')) : esc(s.name);
  const sub = members.length > 1 ? '<div class="dsub">' + members.map((m) => esc(m.name)).join(' · ') + '</div>' : '<div class="dsub">' + (s.gender === 'f' ? 'Kobieta' : 'Mężczyzna') + '</div>';
  const brandLine = members.length > 1 ? [...new Set(members.map((m) => (brand(m.brandId) || { name: 'wolny agent' }).name))].join(' / ') : null;
  const card = '<div class="dcardwrap"><div class="dcard back"></div><div class="dcard ' + (members.length > 1 ? 'teamcard' : '') + '" id="dcard" style="--c:' + bcol(s.brandId) + '"><div class="dmono">' + esc(members.map((m) => m.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2)).join('·').slice(0, 5)) + '</div><div class="dname">' + title + '</div>' + sub + '<div class="dsub">Obecnie: ' + (members.length > 1 ? esc(brandLine) : (cb ? '<span class="bchip" style="--c:' + cb.color + '">' + esc(cb.name) + '</span>' : '<span class="bchip" style="--c:#6b7280">wolny agent</span>')) + '</div>' + partnersHtml + '<div class="dhint">' + (n <= 4 ? 'przesuń w stronę rosteru' : 'wybierz roster poniżej') + '</div></div></div>';
  const stage = n <= 4 ? '<div class="dstage' + (n >= 3 ? ' up' : '') + (n >= 4 ? ' down' : '') + '">' + d.targets.map(zone).join('') + card + '</div>' : '<div class="dstage many">' + card + '<div class="dgrid">' + d.targets.map(zone).join('') + '</div></div>';
  const html = '<div class="dscr"><div class="dprog"><div class="pb"><i style="width:' + Math.round(pr.done * 100 / Math.max(1, pr.total)) + '%"></i></div><b id="dcount">' + pr.done + '/' + pr.total + '</b></div>' + stage +
    '<div class="dact"><button class="btn" data-a="dRosters">☰ Rostery</button><button class="btn" data-a="dUndo" ' + (d.hist.length ? '' : 'disabled') + '>↶ Cofnij</button><button class="btn" data-a="dSkip" ' + (d.queue.length > 1 ? '' : 'disabled') + '>Pomiń</button><button class="btn ghost" data-a="dFinish">Zakończ</button></div></div>';
  return shell('Draft', html, { back: true, tab: 'roster', sub: 'Runda 2 z 2 · zostało ' + D.queueLen(d), cls: 'nopad' });
}
function draftSummary(d) {
  const cnt = D.counts(d); const left = d.queue.flatMap((k) => D.cardIds(k)).map(sup).filter(Boolean);
  const html = '<div class="pad"><div class="card"><div class="h3">Podsumowanie draftu</div><div class="small muted">Przydzielono ' + D.progress(d).done + ' z ' + d.pool.length + ' zawodników.' + (left.length ? ' Nieprzydzielonych: ' + left.length + ' – zostają bez zmian.' : '') + ' Dotknij nazwiska, aby zmienić roster.</div></div>' +
    d.targets.map((bid) => { const ids = d.pool.filter((x) => d.assign[x] === bid).map(sup).filter(Boolean).sort((p, q) => p.name.localeCompare(q.name)); const b = brand(bid); return '<h3 class="sec" style="color:' + b.color + '">' + esc(b.name) + ' (' + (cnt[bid] || 0) + ')</h3>' + (ids.length ? '<div class="card list">' + ids.map((s) => { const from = brand(s.brandId); return '<button class="row" data-a="dRe" data-x="' + s.id + '"><span>' + esc(s.name) + '</span><span class="muted small">' + (s.brandId === bid ? 'bez zmian' : 'z: ' + (from ? esc(from.name) : 'wolny agent')) + '</span></button>'; }).join('') + '</div>' : '<div class="empty small">Nikt.</div>'); }).join('') +
    (left.length ? '<h3 class="sec">Nieprzydzielone (' + left.length + ')</h3><div class="card list">' + left.map((s) => '<div class="row"><span>' + esc(s.name) + '</span><span class="muted small">bez zmian</span></div>').join('') + '</div>' : '') +
    '<button class="btn big primary" data-a="dApply">Zatwierdź draft</button><button class="btn" data-a="dBack">‹ Wróć do draftu</button><button class="btn ghost danger" data-a="dCancel">Anuluj draft (bez zmian)</button></div>';
  return shell('Draft – podsumowanie', html, { back: true, tab: 'roster', sub: 'Sprawdź i zatwierdź' });
}
SCR.draft = () => { const d = U.draft; if (!d) return draftPool(); if (d.step === 'summary') return draftSummary(d); if (!D.current(d)) { d.step = 'summary'; return draftSummary(d); } return draftPlay(d); };
Object.assign(A, {
  dpTogether: (el) => { view.dp.together = el.checked; render(); },
  dpf: (x) => { const [k, v] = x.split('|'); view.dp[k] = v; render(); },
  dpq: (el) => { view.dp.q = el.value; const pos = el.selectionStart; render(); const i = $('.search'); i.focus(); i.setSelectionRange(pos, pos); },
  dpTog: (id) => { const s = view.dp.sel; s.has(id) ? s.delete(id) : s.add(id); render(); },
  dpAll: () => { dpVisible().forEach((s) => view.dp.sel.add(s.id)); render(); },
  dpNone: () => { dpVisible().forEach((s) => view.dp.sel.delete(s.id)); render(); },
  dpT: (id) => { const t = view.dp.targets; t.has(id) ? t.delete(id) : t.add(id); render(); },
  dpGo: () => { const f = view.dp; if (!f.sel.size) { toast('Dalej (0) – zaznacz zawodników'); return; } if (f.targets.size < 2) { toast('Wybierz co najmniej 2 rostery'); return; }
    U.draft = D.startDraft(U, [...f.sel], { targets: U.brands.map((b) => b.id).filter((id) => f.targets.has(id)), order: f.order, together: !!f.together }); view.dp = null; saveDraft(); render(); },
  dUndo: () => { if (dbusy) return; D.undo(U.draft); saveDraft(); render(); },
  dSkip: () => { if (dbusy) return; if (D.skip(U.draft)) { saveDraft(); render(); } },
  dFinish: () => { const d = U.draft; if (d.queue.length && !confirm('Zostało ' + D.queueLen(d) + ' nieprzydzielonych zawodników – zostaną bez zmian. Przejść do podsumowania?')) return; d.step = 'summary'; saveDraft(); render(); },
  dBack: () => { const d = U.draft; if (!d.queue.length) D.undo(d); d.step = 'draft'; saveDraft(); render(); },
  dAssign: (bid) => flingCard(bid),
  dRe: (id) => { const d = U.draft; openSheet(() => sh('Roster: ' + esc(nm(id)), '<div class="card list">' + d.targets.map((bid) => '<button class="row ' + (d.assign[id] === bid ? 'selected' : '') + '" data-a="dRePick" data-x="' + id + '|' + bid + '"><span><span class="dot" style="--c:' + bcol(bid) + '"></span>' + esc(brand(bid).name) + '</span>' + (d.assign[id] === bid ? '<span class="hot">✓</span>' : '') + '</button>').join('') + '</div>')); },
  dRePick: (x) => { const [id, bid] = x.split('|'); D.reassign(U.draft, id, bid); saveDraft(); closeSheet(); render(); },
  dApply: () => { const d = U.draft; const n = Object.entries(d.assign).filter(([id, b]) => sup(id) && sup(id).brandId !== b).length; if (!confirm('Zatwierdzić draft? Zmieni się roster u ' + n + ' zawodników. Możesz to potem cofnąć jednym przyciskiem.')) return; D.applyDraft(U, d); view.rf = null; changed(); toast('Draft zatwierdzony: ' + n + ' zmian'); go(base() + '/roster'); },
  dCancel: () => { if (!confirm('Anulować draft? Rostery zostaną bez zmian, a postęp przepadnie.')) return; U.draft = null; saveDraft(); toast('Draft anulowany'); render(); },
  dRevert: () => { if (!U.lastDraft || !confirm('Cofnąć ostatni draft? ' + U.lastDraft.moves.length + ' zawodników wróci do poprzednich rosterów.')) return; const n = D.revertDraft(U); view.rf = null; changed(); toast('Cofnięto draft (' + n + ')'); render(); },
});
// swipe card: Pointer Events (works with touch in the Android WebView; touch-action:none stops scrolling)
let dbusy = false; let drag = null;
const dzEl = (bid) => document.querySelector('.dz[data-bid="' + bid + '"]');
function hotZone(bid) { document.querySelectorAll('.dz.hot').forEach((z) => { if (!bid || z.dataset.bid !== bid) z.classList.remove('hot'); }); if (bid) { const z = dzEl(bid); if (z) z.classList.add('hot'); } }
function flingCard(bid) { haptic();
  const d = U && U.draft; const card = $('#dcard'); if (!d || !card || dbusy || !d.targets.includes(bid)) return; dbusy = true;
  const dir = D.zoneOf(d.targets, bid) || 'up'; const v = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir]; const W = window.innerWidth, H = window.innerHeight;
  const cur = drag ? { x: drag.dx, y: drag.dy } : { x: 0, y: 0 };
  card.style.transition = 'transform .26s cubic-bezier(.2,.7,.3,1), opacity .26s'; card.style.transform = 'translate(' + (v[0] ? v[0] * W : cur.x) + 'px,' + (v[1] ? v[1] * H * 0.8 : cur.y) + 'px) rotate(' + (v[0] * 30) + 'deg)'; card.style.opacity = '0'; hotZone(bid); drag = null;
  setTimeout(() => { dbusy = false; if (!U || !U.draft) return; D.assign(U.draft, bid); saveDraft(); render(); }, 270);
}
document.addEventListener('pointerdown', (e) => {
  const card = e.target.closest && e.target.closest('#dcard'); if (!card || dbusy || !U || !U.draft) return; if (e.pointerType === 'mouse' && e.button !== 0) return;
  drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, t: performance.now(), lx: e.clientX, ly: e.clientY, vx: 0, vy: 0, card };
  try { card.setPointerCapture(e.pointerId); } catch (err) {} card.style.transition = 'none'; card.classList.add('drag'); e.preventDefault();
});
document.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return; const now = performance.now(); const dt = Math.max(1, now - drag.t);
  drag.vx = 0.7 * drag.vx + 0.3 * (e.clientX - drag.lx) / dt; drag.vy = 0.7 * drag.vy + 0.3 * (e.clientY - drag.ly) / dt; drag.lx = e.clientX; drag.ly = e.clientY; drag.t = now;
  drag.dx = e.clientX - drag.x0; drag.dy = e.clientY - drag.y0; const rot = Math.max(-25, Math.min(25, drag.dx / 9));
  drag.card.style.transform = 'translate(' + drag.dx + 'px,' + drag.dy + 'px) rotate(' + rot + 'deg)';
  const t = D.dirTarget(U.draft.targets, drag.dx, drag.dy, 60); hotZone(t && t.brandId); e.preventDefault();
}, { passive: false });
function dragEnd(e, cancel) {
  if (!drag || e.pointerId !== drag.id) return; const d = drag; const card = d.card; card.classList.remove('drag');
  let t = cancel ? null : D.dirTarget(U.draft.targets, d.dx, d.dy, 90);
  if (!t && !cancel && Math.hypot(d.vx, d.vy) > 0.55) t = D.dirTarget(U.draft.targets, d.dx + d.vx * 180, d.dy + d.vy * 180, 70); // quick flick
  if (t) { flingCard(t.brandId); return; }
  drag = null; hotZone(null); card.style.transition = 'transform .28s cubic-bezier(.3,1.4,.5,1)'; card.style.transform = '';
}
document.addEventListener('pointerup', (e) => dragEnd(e, false)); document.addEventListener('pointercancel', (e) => dragEnd(e, true));
document.addEventListener('keydown', (e) => { // desktop: arrow keys, Ctrl+Z
  if (sheet || !U || !U.draft || U.draft.step !== 'draft' || !/\/draft$/.test(location.hash) || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return;
  const m = { ArrowLeft: [-200, 0], ArrowRight: [200, 0], ArrowUp: [0, -200], ArrowDown: [0, 200] }[e.key];
  if (m) { const t = D.dirTarget(U.draft.targets, m[0], m[1], 10); if (t) { e.preventDefault(); flingCard(t.brandId); } } else if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); A.dUndo(); }
});


// roster overview sheet: who is already on each roster in this draft
let drs = null; // {tab, q, outside}
function openRosters(tab) {
  const d = U.draft; if (!d) return; drs = { tab: tab && d.targets.includes(tab) ? tab : d.targets[0], q: '', outside: true };
  openSheet(rostersSheet);
}
function rostersSheet() {
  const d = U && U.draft; if (!d) return sh('Rostery', '<div class="empty">Draft jest zakończony.</div>');
  const q = drs.q.trim().toLowerCase(); const cnt = D.counts(d); const b = brand(drs.tab);
  const L = D.rosterList(U, d, drs.tab, { outside: drs.outside });
  const hit = (s) => !q || s.name.toLowerCase().includes(q);
  const teamOf = (s) => U.teams.filter((g) => g.memberIds.includes(s.id)).map((g) => g.name).join(', ');
  const row = (s, drafted) => '<div class="row"><span class="nmw"><b>' + esc(s.name) + '</b>' + (teamOf(s) ? '<span class="muted small">' + esc(teamOf(s)) + '</span>' : '') + '</span>' + (drafted ? '<span class="tag">w tym drafcie</span>' : '<span class="muted small">spoza puli</span>') + '</div>';
  const dr = L.drafted.filter(hit), ex = L.existing.filter(hit);
  const body = '<div class="pills wrap rtabs">' + d.targets.map((bid) => '<button class="pill ' + (drs.tab === bid ? 'on' : '') + '" data-a="drTab" data-x="' + bid + '" style="' + (drs.tab === bid ? '' : 'border-color:' + bcol(bid)) + '">' + esc((brand(bid) || {}).name) + ' · ' + (cnt[bid] || 0) + '</button>').join('') + '</div>' +
    '<input class="search" id="drq" placeholder="Szukaj zawodnika…" value="' + esc(drs.q) + '" data-a-input="drq">' +
    '<h3 class="sec" style="color:' + b.color + '">' + esc(b.name) + ' – przydzieleni w tym drafcie (' + L.drafted.length + ')</h3>' + (dr.length ? '<div class="card list">' + dr.map((s) => row(s, true)).join('') + '</div>' : '<div class="empty small">' + (q ? 'Brak wyników.' : 'Jeszcze nikt.') + '</div>') +
    (drs.outside ? '<h3 class="sec">' + esc(b.name) + ' – obecni członkowie spoza puli (' + L.existing.length + ')</h3>' + (ex.length ? '<div class="card list">' + ex.map((s) => row(s, false)).join('') + '</div>' : '<div class="empty small">' + (q ? 'Brak wyników.' : 'Brak.') + '</div>') : '') +
    '<label class="chk"><input type="checkbox" data-a-change="drOut" ' + (drs.outside ? 'checked' : '') + '> Pokaż obecnych członków spoza puli</label>';
  return sh('Rostery w drafcie', body, '<button class="btn big" data-a="closeSheet">Zamknij</button>');
}
A.dRosters = () => { if (!dbusy) openRosters(); };
A.dRoster = (bid) => { if (!dbusy) openRosters(bid); };
A.drTab = (bid) => { drs.tab = bid; drawSheet(); };
A.drOut = (el) => { drs.outside = el.checked; drawSheet(); };
A.drq = (el) => { drs.q = el.value; drawSheet(); const i = $('#drq'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } };

// ---------- updater (GitHub Releases) ----------
let upd = null; // {rel, state:'idle'|'perm'|'dl'|'inst'|'err', pct, msg}
async function fetchLatest() {
  const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 9000);
  try { const res = await fetch(UP.API_LATEST, { headers: { Accept: 'application/vnd.github+json' }, signal: ctl.signal }); if (!res.ok) throw new Error('HTTP ' + res.status); return UP.parseRelease(await res.json()); }
  finally { clearTimeout(to); }
}
async function checkUpdate(manual) {
  let rel; try { rel = await fetchLatest(); } catch (e) { if (manual) toast('Nie udało się sprawdzić aktualizacji (brak internetu?)'); return null; }
  try { const meta = (await DBS.get('meta')) || {}; meta.lastUpdateCheck = Date.now(); await DBS.set('meta', meta); } catch (e) {}
  if (!rel) { if (manual) toast('Nie znaleziono wydania w GitHubie'); return null; }
  if (UP.isNewer(rel.version, VERSION)) { showUpdate(rel); return rel; }
  if (manual) toast('Masz najnowszą wersję (' + VERSION + ')');
  return null;
}
async function autoCheckUpdate() {
  try { const meta = (await DBS.get('meta')) || {}; if (!UP.shouldCheck(meta.lastUpdateCheck, Date.now())) return; await checkUpdate(false); } catch (e) {}
}
function showUpdate(rel) {
  if (sheet) return; // never interrupt a form that is open
  upd = { rel, state: 'idle', pct: 0, msg: '' };
  openSheet(() => {
    const native = isNative(); const busy = upd.state === 'dl' || upd.state === 'inst';
    const body = '<div class="updh"><div class="big2">Nowa wersja ' + esc(rel.version) + '</div><div class="muted small">Masz teraz ' + VERSION + '. Twoje dane zostają na telefonie.</div></div>' +
      '<div class="lbl">Co nowego</div><div class="card notes">' + (rel.notes ? esc(rel.notes) : '<span class="muted">Brak opisu.</span>') + '</div>' +
      (upd.state === 'dl' ? '<div class="prog"><i style="width:' + upd.pct + '%"></i></div><div class="small muted">Pobieranie… ' + upd.pct + '%</div>' : '') +
      (upd.msg ? '<div class="card small updmsg">' + esc(upd.msg) + '</div>' : '') +
      (native ? '' : '<div class="small muted">Na komputerze pobierz plik zip z nową wersją, rozpakuj go i podmień index.html. Dane trzymaj w kopii JSON (Ustawienia).</div>');
    const foot = native
      ? '<button class="btn big primary" data-a="updGo" ' + (busy ? 'disabled' : '') + '>' + (upd.state === 'dl' ? 'Pobieranie…' : upd.state === 'err' || upd.state === 'perm' ? 'Spróbuj ponownie' : 'Aktualizuj') + '</button>' +
        '<button class="btn ghost" data-a="updWeb">Pobierz w przeglądarce</button><button class="btn ghost" data-a="closeSheet">Później</button>'
      : (rel.zipUrl ? '<a class="btn big primary" href="' + esc(rel.zipUrl) + '" target="_blank" rel="noopener">Pobierz wersję na Windows (zip)</a>' : '') +
        (rel.pageUrl ? '<a class="btn ghost" href="' + esc(rel.pageUrl) + '" target="_blank" rel="noopener">Strona wydania</a>' : '') + '<button class="btn ghost" data-a="closeSheet">Później</button>';
    return sh('Dostępna aktualizacja', body, foot);
  });
}
const updSet = (p) => { Object.assign(upd, p); if (sheet) drawSheet(); };
A.updWeb = () => { const u = upd.rel.apkUrl || upd.rel.pageUrl; if (!u) return; apk().openUrl({ url: u }).catch(() => window.open(u, '_blank')); };
A.updGo = async () => {
  if (!upd || upd.state === 'dl' || upd.state === 'inst') return; const rel = upd.rel;
  if (!rel.apkUrl) { updSet({ state: 'err', msg: 'Wydanie nie zawiera pliku APK – użyj „Pobierz w przeglądarce”.' }); return; }
  try {
    const can = await apk().canInstall();
    if (!can.allowed) { updSet({ state: 'perm', msg: 'Android musi najpierw pozwolić tej aplikacji na instalowanie aplikacji. Za chwilę otworzą się ustawienia – włącz „Zezwalaj z tego źródła”, wróć tutaj i dotknij „Spróbuj ponownie”.' }); setTimeout(() => apk().openInstallSettings().catch(() => {}), 1200); return; }
    updSet({ state: 'dl', pct: 0, msg: '' });
    const h = await apk().addListener('progress', (p) => { if (p.total > 0) updSet({ pct: Math.min(99, Math.round(p.done * 100 / p.total)) }); });
    try { await apk().download({ url: rel.apkUrl }); } finally { h && h.remove && h.remove(); }
    updSet({ state: 'inst', pct: 100, msg: 'Pobrano. Uruchamiam instalator – potwierdź instalację na ekranie Androida. Aplikacja zrestartuje się po instalacji, a dane zostaną zachowane.' });
    await apk().install();
    updSet({ state: 'idle' });
  } catch (e) { updSet({ state: 'err', msg: String((e && e.message) || e) + ' Możesz też użyć „Pobierz w przeglądarce”.' }); }
};
A.chkUpd = () => { toast('Sprawdzam…'); checkUpdate(true); };

// ---------- events ----------
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]'); if (!el) return; const f = A[el.dataset.a]; if (!f) return; e.preventDefault(); f(el.dataset.x, el);
});
document.addEventListener('input', (e) => {
  const el = e.target; if (el.dataset.aInput && A[el.dataset.aInput]) A[el.dataset.aInput](el);
  if (el.dataset.bind) { const [kind, id, key] = el.dataset.bind.split(':'); if (kind === 'u') U[id] = el.value; else if (kind === 'show') U.shows.find((s) => s.id === id)[key] = el.value; dirty = true; clearTimeout(saveT); saveT = setTimeout(flush, 600); }
});
document.addEventListener('change', (e) => { const el = e.target; if (el.dataset.aChange && A[el.dataset.aChange]) A[el.dataset.aChange](el); });

(async function start() { await DBS.init(); await loadIndex(); if (!location.hash && index.length === 1) location.hash = '#/u/' + index[0].id + '/home'; render(); setTimeout(autoCheckUpdate, 2500); })();
