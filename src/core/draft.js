// Roster draft: pure state functions (UI lives in app.js). u.draft = {step, pool, queue, assign, hist, targets, order}
export function startDraft(u, poolIds, { targets, order = 'random', rnd = Math.random } = {}) {
  const byId = new Map(u.superstars.map((s) => [s.id, s]));
  let ids = [...new Set(poolIds)].filter((id) => byId.has(id));
  if (order === 'alpha') ids.sort((a, b) => byId.get(a).name.localeCompare(byId.get(b).name));
  else for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  const t = (targets && targets.length ? targets : u.brands.map((b) => b.id)).filter((id) => u.brands.some((b) => b.id === id));
  return { step: 'draft', pool: ids.slice(), queue: ids.slice(), assign: {}, hist: [], targets: t, order, startedAt: new Date().toISOString() };
}
export const current = (d) => d.queue[0] || null;
export const progress = (d) => ({ done: Object.keys(d.assign).length, total: d.pool.length });
export const isFinished = (d) => d.queue.length === 0;
export function counts(d) { const c = {}; d.targets.forEach((t) => { c[t] = 0; }); Object.values(d.assign).forEach((b) => { c[b] = (c[b] || 0) + 1; }); return c; }
export function assign(d, brandId) {
  if (!d.queue.length || !d.targets.includes(brandId)) return false;
  const id = d.queue.shift(); d.assign[id] = brandId; d.hist.push({ t: 'a', id, brand: brandId });
  if (!d.queue.length) d.step = 'summary'; return true;
}
// "Pomiń": the card goes to the end of the queue (no-op if it is the last one)
export function skip(d) { if (d.queue.length < 2) return false; d.queue.push(d.queue.shift()); d.hist.push({ t: 's' }); return true; }
export function undo(d) {
  const h = d.hist.pop(); if (!h) return false;
  if (h.t === 'a') { delete d.assign[h.id]; d.queue.unshift(h.id); } else if (h.t === 's') d.queue.unshift(d.queue.pop());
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
