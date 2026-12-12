// Roster draft: pure state functions (UI lives in app.js). u.draft = {step, pool, queue, assign, hist, targets, order}
export function startDraft(u, poolIds, { targets, order = 'random', rnd = Math.random, together = false } = {}, opts = {}) {
  const byId = new Map(u.superstars.map((s) => [s.id, s]));
  let ids = [...new Set(poolIds)].filter((id) => byId.has(id));
  if (order === 'alpha') ids.sort((a, b) => byId.get(a).name.localeCompare(byId.get(b).name));
  else for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  const t = (targets && targets.length ? targets : u.brands.map((b) => b.id)).filter((id) => u.brands.some((b) => b.id === id));
  const dr = { step: 'draft', pool: ids.slice(), queue: ids.slice(), assign: {}, hist: [], targets: t, order, together: false, startedAt: new Date().toISOString() };
  if (together || opts.together) { dr.together = true; dr.queue = packTeams(u, dr.queue); }
  return dr;
}
export const current = (d) => d.queue[0] || null;
export const progress = (d) => ({ done: Object.keys(d.assign).length, total: d.pool.length }); // counted in wrestlers
export const isFinished = (d) => d.queue.length === 0;
export function counts(d) { const c = {}; d.targets.forEach((t) => { c[t] = 0; }); Object.values(d.assign).forEach((b) => { c[b] = (c[b] || 0) + 1; }); return c; }
export function assign(d, brandId) {
  if (!d.queue.length || !d.targets.includes(brandId)) return false;
  const k = d.queue.shift(); const ids = cardIds(k); ids.forEach((id) => { d.assign[id] = brandId; }); d.hist.push({ t: 'a', id: ids[0], ids, key: k, brand: brandId });
  if (!d.queue.length) d.step = 'summary'; return true;
}
// ----- team cards ("Tag teamy jako jedna karta") -----
export const isTeam = (k) => Array.isArray(k);
export const cardIds = (k) => (Array.isArray(k) ? k.slice() : [k]);
export const cardLen = (k) => (Array.isArray(k) ? k.length : 1);
export const cardTeam = (u, k) => { if (!Array.isArray(k)) return null; const same = (ids) => ids.length === k.length && k.every((x) => ids.includes(x)); return u.teams.find((g) => same(g.memberIds)) || u.teams.find((g) => k.every((x) => g.memberIds.includes(x))) || null; };
// put team-mates (same team, at least 2 in the list) next to each other as one card [id, id, ...]
function packTeams(u, ids) {
  const teamOf = new Map(); // member id -> first team containing it
  for (const g of u.teams) for (const m of g.memberIds) if (!teamOf.has(m)) teamOf.set(m, g);
  const out = []; const done = new Set();
  for (const id of ids) {
    if (done.has(id)) continue; done.add(id);
    const g = teamOf.get(id); if (!g) { out.push(id); continue; }
    const mates = ids.filter((x) => !done.has(x) && g.memberIds.includes(x) && teamOf.get(x) === g);
    if (!mates.length) { out.push(id); continue; }
    mates.forEach((x) => done.add(x)); out.push([id, ...mates]);
  }
  return out;
}
export const queueLen = (d) => d.queue.reduce((a, k) => a + cardLen(k), 0); // wrestlers (not cards) left

// "Pomiń": the card goes to the end of the queue (no-op if it is the last one)
export function skip(d) { if (d.queue.length < 2) return false; d.queue.push(d.queue.shift()); d.hist.push({ t: 's' }); return true; }
export function undo(d) {
  const h = d.hist.pop(); if (!h) return false;
  if (h.t === 'a') { (h.ids || [h.id]).forEach((id) => { delete d.assign[id]; }); d.queue.unshift(h.key !== undefined ? h.key : h.id); } else if (h.t === 's') d.queue.unshift(d.queue.pop());
  d.step = 'draft'; return true;
}
// change the roster of an already drafted wrestler (summary screen)
export function reassign(d, id, brandId) { if (!(id in d.assign) || !d.targets.includes(brandId)) return false; d.assign[id] = brandId; return true; }
// swipe direction -> target roster. Layout: 1-2 rosters: left/right, 3: +up, 4: +down, >4: tap buttons only
export function dirTarget(targets, dx, dy, min = 70) {
  const n = targets.length; if (!n || n > 4) return null;
  const ax = Math.abs(dx), ay = Math.abs(dy); if (Math.max(ax, ay) < min) return null;
  let dir;
  if (ax >= ay) dir = dx < 0 ? 'left' : 'right'; else dir = dy < 0 ? 'up' : 'down';
  const idx = { left: 0, right: n === 1 ? 0 : 1, up: 2, down: 3 }[dir];
  return idx < n ? { dir, brandId: targets[idx] } : null;
}
export const zoneOf = (targets, brandId) => { const i = targets.indexOf(brandId); return ['left', 'right', 'up', 'down'][i] || null; };
// apply: one undoable batch. Not-yet-drafted wrestlers (still in the queue) keep their brand.
export function applyDraft(u, d) {
  const moves = []; const known = new Set(u.brands.map((b) => b.id));
  for (const [id, to] of Object.entries(d.assign)) { const s = u.superstars.find((x) => x.id === id); if (!s || !known.has(to) || s.brandId === to) continue; moves.push({ id, from: s.brandId || null, to }); s.brandId = to; }
  u.lastDraft = { at: new Date().toISOString(), moves, total: d.pool.length }; u.draft = null; return moves.length;
}
export function revertDraft(u) {
  const ld = u.lastDraft; if (!ld) return 0; const known = new Set(u.brands.map((b) => b.id)); let n = 0;
  for (const m of ld.moves) { const s = u.superstars.find((x) => x.id === m.id); if (!s) continue; s.brandId = m.from && known.has(m.from) ? m.from : null; n++; }
  u.lastDraft = null; return n;
}

// ----- partners / teammates -----
export function teammates(u, id) {
  const out = [];
  for (const g of u.teams) if (g.memberIds.includes(id)) for (const m of g.memberIds) if (m !== id) { const s = u.superstars.find((x) => x.id === m); if (s && !out.some((o) => o.s.id === m)) out.push({ s, team: g }); }
  return out;
}
// where is a wrestler right now, relative to this draft
//   drafted  -> already assigned in this draft (brandId)
//   card     -> on the card that is shown now (team card: drafted together)
//   queue    -> still in the queue
//   out      -> not in the pool (current brand)
//   gone     -> released
export function partnerInfo(u, d, id, curIds = []) {
  const s = u.superstars.find((x) => x.id === id); if (!s) return null;
  if (d.assign[id] !== undefined) return { s, state: 'drafted', brand: d.assign[id] };
  if (curIds.includes(id)) return { s, state: 'card', brand: null };
  if (d.pool.includes(id)) return { s, state: 'queue', brand: s.brandId || null };
  if (s.status === 'released') return { s, state: 'gone', brand: null };
  return { s, state: 'out', brand: s.brandId || null };
}
// roster overview: wrestlers drafted to each roster in this draft, plus existing members from outside the pool
export function rosterList(u, d, brandId, { outside = true } = {}) {
  const drafted = Object.keys(d.assign).filter((id) => d.assign[id] === brandId).map((id) => u.superstars.find((s) => s.id === id)).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
  const existing = outside ? u.superstars.filter((s) => s.brandId === brandId && s.status !== 'released' && !d.pool.includes(s.id)).sort((a, b) => a.name.localeCompare(b.name)) : [];
  return { drafted, existing };
}
