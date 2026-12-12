import { ROSTER, TEAMS, BRANDS, TITLES, BRIEFCASES, PLES } from './seed.js';

export const MONTHS = ['Styczeń','Luty','Marzec','Kwiecień','Maj','Czerwiec','Lipiec','Sierpień','Wrzesień','Październik','Listopad','Grudzień'];
export const DAYS = ['Pon','Wt','Śr','Czw','Pt','Sob','Nd'];
export const STAGES = ['Budowanie','Aktywna','Kulminacja','Zakończona'];

export const weekKey = (y, m, w) => ((y - 1) * 12 + m) * 4 + (w - 1);
export const fromKey = (k) => { const w = k % 4; const mm = Math.floor(k / 4); return { y: Math.floor(mm / 12) + 1, m: mm % 12, w: w + 1 }; };
export const weekLabel = (k) => { const d = fromKey(k); return 'Rok ' + d.y + ' · ' + MONTHS[d.m] + ' · Tydz. ' + d.w; };
export const dayNum = (week, dow) => week * 7 + (dow || 0);

let _c = 0;
export const uid = (p = 'x') => p + Date.now().toString(36) + (_c++).toString(36) + Math.random().toString(36).slice(2, 6);

export function newUniverse({ name = 'Moje Universe', seed = true, startMonth = 4 } = {}) {
  const u = { id: uid('u'), app: 'wwe2k26-universe-tracker', schema: 3, name, createdAt: new Date().toISOString(),
    current: weekKey(1, startMonth, 1), brands: [], ples: [], superstars: [], teams: [], titles: [], shows: [], titleEvents: [], rivalries: [], retired: [], draft: null, lastDraft: null };
  const bmap = {};
  for (const b of BRANDS) { const id = uid('b'); bmap[b.key] = id; u.brands.push({ id, name: b.name, short: b.short, color: b.color, dow: b.dow, weekly: true }); }
  const all = Object.values(bmap);
  for (const [name, m, w, dow, br] of PLES) u.ples.push({ id: uid('p'), name, month: m, week: w, dow, brandIds: br === 'all' ? all.filter((id) => id !== bmap.nxt || false) : br.map((k) => bmap[k]) });
  for (const [name, bk, gender, type] of TITLES) u.titles.push({ id: uid('t'), name, brandId: bmap[bk], gender, type, kind: 'title', active: true });
  for (const [name, gender] of BRIEFCASES) u.titles.push({ id: uid('t'), name, brandId: null, gender, type: 'singles', kind: 'mitb', active: true });
  if (seed) {
    const byName = {};
    for (const [key, grp] of Object.entries(ROSTER)) for (const g of ['m', 'f']) for (const n of grp[g]) {
      if (byName[n]) continue;
      const s = { id: uid('s'), name: n, gender: g, brandId: bmap[key] || null, alignment: 'face', status: key === 'legends' ? 'legend' : 'active', division: '', notes: '' };
      byName[n] = s; u.superstars.push(s);
    }
    for (const [name, bk, members] of TEAMS) u.teams.push({ id: uid('g'), name, kind: 'tag', brandId: bmap[bk], memberIds: members.map((n) => byName[n] && byName[n].id).filter(Boolean) });
  }
  return u;
}

// ---- Calendar slots ----
export function slotsForWeek(u, week) {
  const d = fromKey(week); const out = [];
  for (const b of u.brands) if (b.weekly && b.dow != null) out.push({ slot: 'w:' + b.id + ':' + week, kind: 'weekly', name: b.name, brandIds: [b.id], week, dow: b.dow });
  for (const p of u.ples) if (p.month === d.m && p.week === d.w) out.push({ slot: 'p:' + p.id + ':' + d.y, kind: 'ple', name: p.name, brandIds: p.brandIds.slice(), week, dow: p.dow, pleId: p.id });
  for (const s of u.shows) if (s.week === week && !out.find((o) => o.slot === s.slot)) out.push(s);
  return out.map((o) => u.shows.find((s) => s.slot === o.slot) || o).sort((a, b) => a.dow - b.dow || (a.kind === 'ple') - (b.kind === 'ple'));
}
export function materialize(u, slotObj) {
  let s = u.shows.find((x) => x.slot === slotObj.slot);
  if (s) return s;
  s = { id: uid('e'), slot: slotObj.slot, kind: slotObj.kind, name: slotObj.name, brandIds: slotObj.brandIds.slice(), week: slotObj.week, dow: slotObj.dow, matches: [], notes: '' };
  u.shows.push(s); return s;
}

// ---- Derived stats (everything recomputed from the match log) ----
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
export const isSingles = (m) => m.sides.every((s) => s.ids.length === 1);

export function chronoMatches(u) {
  const shows = u.shows.slice().sort((a, b) => dayNum(a.week, a.dow) - dayNum(b.week, b.dow) || (a.created || 0) - (b.created || 0));
  const out = []; let seq = 0;
  for (const s of shows) s.matches.forEach((m, i) => out.push({ m, show: s, day: dayNum(s.week, s.dow), ord: ++seq }));
  return out;
}

export function compute(u) {
  const list = chronoMatches(u);
  const rec = {}; const R = (id) => rec[id] || (rec[id] = { sw: 0, sl: 0, sd: 0, tw: 0, tl: 0, td: 0, nc: 0, seq: [], matches: [] });
  let lastDay = u.current * 7;
  for (const it of list) {
    const m = it.m; const r = m.result;
    if (!r || !r.kind) continue;
    lastDay = Math.max(lastDay, it.day);
    const single = isSingles(m);
    m.sides.forEach((side, i) => side.ids.forEach((id) => {
      const x = R(id); let o;
      if (r.kind === 'win') o = r.side === i ? 'W' : 'L'; else if (r.kind === 'draw') o = 'D'; else o = 'NC';
      if (o === 'NC') x.nc++; else { x[(single ? 's' : 't') + o.toLowerCase()]++; x.seq.push(o); }
      x.matches.push({ ...it, outcome: o, sideIdx: i });
    }));
  }
  for (const id in rec) {
    const x = rec[id]; x.w = x.sw + x.tw; x.l = x.sl + x.tl; x.d = x.sd + x.td; const t = x.w + x.l + x.d;
    x.pct = t ? x.w / t : 0; x.total = t;
    let st = 0, sk = null; for (let i = x.seq.length - 1; i >= 0; i--) { const o = x.seq[i]; if (o === 'D') break; if (sk === null) sk = o; if (o !== sk) break; st++; }
    x.streak = sk ? sk + st : '';
  }
  const today = lastDay;
  // reigns
  const reigns = {};
  for (const t of u.titles) {
    const ent = [];
    for (const e of u.titleEvents.filter((e) => e.titleId === t.id)) ent.push({ day: dayNum(e.week, e.dow), ord: -1000 + (e.seq || 0), e });
    for (const it of list) {
      const m = it.m; if (!m.result || !m.result.kind) continue;
      if ((m.titleIds || []).includes(t.id)) ent.push({ day: it.day, ord: it.ord, it });
      if (m.cashIn && m.cashIn.briefcaseId === t.id) ent.push({ day: it.day, ord: it.ord + 0.5, cash: it });
    }
    ent.sort((a, b) => a.day - b.day || a.ord - b.ord);
    const rs = []; let cur = null;
    const close = (day, how) => { if (cur) { cur.end = day; cur.lostAt = how; rs.push(cur); cur = null; } };
    for (const x of ent) {
      if (x.e) {
        if (x.e.kind === 'set') { close(x.day, null); cur = { holders: x.e.holders.slice(), start: x.day, defenses: x.e.defenses || 0, manual: x.e.id, wonAt: null }; }
        else if (x.e.kind === 'vacate') close(x.day, { vacated: x.e.id });
        else if (x.e.kind === 'adjust') { if (cur) cur.defenses += x.e.count || 0; }
      } else if (x.cash) { close(x.day, { cashIn: x.cash.m.id }); }
      else {
        const m = x.it.m;
        if (m.result.kind === 'win') {
          const win = m.sides[m.result.side].ids;
          if (cur && sameSet(cur.holders, win)) cur.defenses++;
          else { close(x.day, { match: m.id }); cur = { holders: win.slice(), start: x.day, defenses: 0, wonAt: { match: m.id, show: x.it.show.id } }; }
        } else if (cur && m.sides.some((s) => cur.holders.every((h) => s.ids.includes(h)))) cur.defenses++;
      }
    }
    if (cur) { cur.end = null; rs.push(cur); }
    rs.forEach((r) => { r.days = Math.max(0, (r.end == null ? Math.max(today, r.start) : r.end) - r.start); r.weeks = Math.floor(r.days / 7); });
    reigns[t.id] = rs;
  }
  const champ = (tid) => { const rs = reigns[tid] || []; const l = rs[rs.length - 1]; return l && l.end == null ? l : null; };
  return { rec, reigns, champ, today, list };
}

export function headToHead(stats, a, b) {
  const r = { w: 0, l: 0, d: 0, matches: [] };
  const x = stats.rec[a]; if (!x) return r;
  for (const mm of x.matches) {
    const bi = mm.m.sides.findIndex((s) => s.ids.includes(b));
    if (bi < 0 || bi === mm.sideIdx) continue;
    r.matches.push(mm); if (mm.outcome === 'W') r.w++; else if (mm.outcome === 'L') r.l++; else if (mm.outcome === 'D') r.d++;
  }
  return r;
}
export function opponents(stats, a) {
  const c = {}; const x = stats.rec[a]; if (!x) return [];
  for (const mm of x.matches) mm.m.sides.forEach((s, i) => { if (i !== mm.sideIdx) s.ids.forEach((id) => { c[id] = (c[id] || 0) + 1; }); });
  return Object.entries(c).sort((p, q) => q[1] - p[1]).map(([id, n]) => ({ id, n }));
}
// true when two or more rivalry sides appear on two or more different sides of the match
export function sidesLink(riv, matchSides) {
  const hit = new Set();
  matchSides.forEach((s, i) => riv.sides.forEach((rs, j) => { if (rs.some((id) => s.ids.includes(id))) hit.add(j + ':' + i); }));
  const rivSides = new Set([...hit].map((h) => h.split(':')[0])); const mSides = new Set([...hit].map((h) => h.split(':')[1]));
  return rivSides.size >= 2 && mSides.size >= 2;
}
// rivalryId: undefined/null = automatic (by participants), '' = explicitly none, id = explicitly that rivalry
export function rivalryMatches(stats, riv) {
  return stats.list.filter(({ m }) => {
    if (m.rivalryId) return m.rivalryId === riv.id;
    if (m.rivalryId === '') return false;
    return sidesLink(riv, m.sides);
  });
}
// active rivalries that the given match sides belong to, best (most shared wrestlers) first
export function suggestRivalries(u, matchSides) {
  const ids = new Set(); matchSides.forEach((s) => s.ids.forEach((x) => ids.add(x)));
  return u.rivalries.filter((r) => r.stage !== 'Zakończona' && sidesLink(r, matchSides))
    .map((r) => ({ r, n: r.sides.reduce((a, s) => a + s.filter((x) => ids.has(x)).length, 0) })).sort((a, b) => b.n - a.n).map((x) => x.r);
}

// ----- rankings -----
// opts: {brand:'all'|'fa'|brandId, gender:'all'|'m'|'f', sort:'w'|'pct', all:boolean (include wrestlers without matches)}
export function ranking(u, stats, opts = {}) {
  const { brand = 'all', gender = 'all', sort = 'w', all = false } = opts;
  const rows = u.superstars.filter((s) => s.status !== 'released' &&
    (brand === 'all' || (brand === 'fa' ? !s.brandId : s.brandId === brand)) && (gender === 'all' || s.gender === gender))
    .map((s) => { const r = stats.rec[s.id] || {}; return { id: s.id, s, w: r.w || 0, l: r.l || 0, d: r.d || 0, total: r.total || 0, pct: r.pct || 0, streak: r.streak || '' }; })
    .filter((x) => all || x.total > 0);
  const byName = (a, b) => a.s.name.localeCompare(b.s.name);
  rows.sort(sort === 'pct'
    ? (a, b) => b.pct - a.pct || b.w - a.w || a.l - b.l || byName(a, b)
    : (a, b) => b.w - a.w || b.pct - a.pct || a.l - b.l || byName(a, b));
  rows.forEach((x, i) => { x.rank = i + 1; });
  return rows;
}
// rank of each wrestler (by wins) across the whole universe, optionally within one brand
export function rankMap(u, stats, brand = 'all') {
  const m = {}; ranking(u, stats, { brand }).forEach((x) => { m[x.id] = x.rank; }); return m;
}
// bring older saves up to the current schema (non-destructive)
export function migrate(u) {
  if (!u) return u;
  if (!u.retired) u.retired = []; if (u.draft === undefined) u.draft = null; if (u.lastDraft === undefined) u.lastDraft = null;
  if (!u.schema || u.schema < 2) {
    (u.shows || []).forEach((s) => (s.matches || []).forEach((m) => { if (!('rivalryId' in m)) m.rivalryId = null; }));
  }
  u.schema = Math.max(u.schema || 0, 3);
  return u;
}

export function validateImport(obj) {
  const arr = obj && Array.isArray(obj.universes) ? obj.universes : obj && obj.app === 'wwe2k26-universe-tracker' && obj.superstars ? [obj] : null;
  if (!arr) throw new Error('To nie jest plik kopii 2K26 Universe Tracker.');
  for (const u of arr) migrate(u);
  for (const u of arr) for (const k of ['brands', 'superstars', 'titles', 'shows', 'titleEvents', 'rivalries', 'teams', 'ples']) if (!Array.isArray(u[k])) throw new Error('Uszkodzony plik: brak pola ' + k);
  return arr;
}

// ----- brands: safe deletion -----
// What deleting this brand would touch (for the confirmation dialog).
export function brandImpact(u, id) {
  const empty = (s) => !s.matches.length;
  return {
    wrestlers: u.superstars.filter((s) => s.brandId === id).length,
    teams: u.teams.filter((g) => g.brandId === id).length,
    titles: u.titles.filter((t) => t.brandId === id).length,
    emptyShows: u.shows.filter((s) => s.brandIds.includes(id) && empty(s)).length,
    keptShows: u.shows.filter((s) => s.brandIds.includes(id) && !empty(s)).length,
    ples: u.ples.filter((p) => p.brandIds.length === 1 && p.brandIds[0] === id).length,
    rivalries: u.rivalries.filter((r) => r.brandId === id).length,
  };
}
// Removes a brand. Wrestlers/teams go to moveTo (null = free agents), brand titles to titlesTo (null = no brand).
// Past shows and all matches stay (the brand is remembered in u.retired so old shows keep their name/colour).
export function deleteBrand(u, id, { moveTo = null, titlesTo = null } = {}) {
  const b = u.brands.find((x) => x.id === id); if (!b) return null;
  const ok = (x) => (x && x !== id && u.brands.some((q) => q.id === x) ? x : null);
  const mv = ok(moveTo), tt = ok(titlesTo); const res = { moved: 0, titles: 0, emptyShows: 0, ples: 0 };
  (u.retired || (u.retired = [])).push({ id: b.id, name: b.name, short: b.short, color: b.color, dow: b.dow, deletedAt: new Date().toISOString() });
  u.brands = u.brands.filter((x) => x.id !== id);
  u.superstars.forEach((s) => { if (s.brandId === id) { s.brandId = mv; res.moved++; } });
  u.teams.forEach((g) => { if (g.brandId === id) g.brandId = mv; });
  u.rivalries.forEach((r) => { if (r.brandId === id) r.brandId = mv; });
  u.titles.forEach((t) => { if (t.brandId === id) { t.brandId = tt; res.titles++; } });
  u.ples = u.ples.filter((p) => { p.brandIds = p.brandIds.filter((x) => x !== id); if (!p.brandIds.length) { res.ples++; return false; } return true; });
  u.shows = u.shows.filter((s) => { if (!s.brandIds.includes(id) || s.matches.length) return true; const rest = s.brandIds.filter((x) => x !== id); if (!rest.length) { res.emptyShows++; return false; } s.brandIds = rest; return true; });
  if (u.draft) { // keep a draft in progress consistent
    const d = u.draft; d.targets = d.targets.filter((x) => x !== id);
    for (const sid of Object.keys(d.assign)) if (d.assign[sid] === id) {
      delete d.assign[sid];
      if (d.together && (u.teams || []).some((g) => g.memberIds.includes(sid))) { // team card: pull the mates back too so the team stays together
        const mates = Object.keys(d.assign).filter((x) => x !== sid && (u.teams || []).some((g) => g.memberIds.includes(sid) && g.memberIds.includes(x)));
        mates.forEach((x) => delete d.assign[x]);
        d.queue = d.queue.map((k) => (Array.isArray(k) ? k.filter((x) => x !== sid && !mates.includes(x)) : k)).filter((k) => !(Array.isArray(k) && !k.length) && k !== sid);
        d.queue.unshift(mates.length ? [sid, ...mates] : sid);
      } else d.queue.unshift(sid);
    }
    d.hist = d.hist.filter((h) => !(h.t === 'a' && h.brand === id));
    if (!d.targets.length) u.draft = null;
  }
  return res;
}
export const brandById = (u, id) => u.brands.find((b) => b.id === id) || (u.retired || []).find((b) => b.id === id) || null;
