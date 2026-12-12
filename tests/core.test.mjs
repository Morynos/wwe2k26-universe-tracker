import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/core/core.js';

function mk() {
  const u = C.newUniverse({ name: 'T', seed: true, startMonth: 4 });
  const raw = u.brands[0]; const s = (n) => u.superstars.find((x) => x.name === n).id;
  const show = (week, name = 'Raw') => { const sl = C.slotsForWeek(u, week).find((x) => x.name === name); return C.materialize(u, sl); };
  const title = (n) => u.titles.find((t) => t.name === n).id;
  return { u, raw, s, show, title };
}
const M = (a, b, win, extra = {}) => ({ id: C.uid('m'), type: 'Singles', sides: [{ ids: [].concat(a) }, { ids: [].concat(b) }], result: win == null ? { kind: null } : win === 'draw' ? { kind: 'draw' } : { kind: 'win', side: win }, titleIds: [], ...extra });

test('seed universe has roster, brands, titles, PLEs', () => {
  const { u } = mk();
  assert.equal(u.brands.length, 3); assert.ok(u.superstars.length > 250); assert.ok(u.titles.length >= 18); assert.ok(u.ples.find((p) => p.name === 'WrestleMania'));
  const e = C.newUniverse({ seed: false }); assert.equal(e.superstars.length, 0); assert.ok(e.titles.length > 0);
});
test('calendar keys round-trip', () => {
  for (let k = 0; k < 200; k++) { const d = C.fromKey(k); assert.equal(C.weekKey(d.y, d.m, d.w), k); }
  assert.equal(C.weekLabel(C.weekKey(2, 3, 3)), 'Rok 2 · Kwiecień · Tydz. 3');
});
test('records singles/tag, win%, streak, recalculation after edit/delete', () => {
  const { u, s, show } = mk(); const w0 = u.current;
  const sh = show(w0); const a = s('CM Punk'), b = s('Gunther'), c = s('Seth Rollins'), d = s('Jey Uso');
  sh.matches.push(M(a, b, 0), M(a, c, 0), M([a, d], [b, c], 1), M(a, b, 'draw'));
  let st = C.compute(u); let r = st.rec[a];
  assert.deepEqual([r.sw, r.sl, r.sd, r.tw, r.tl], [2, 0, 1, 0, 1]); assert.equal(r.streak, ''); assert.equal(r.pct, 2 / 4);
  sh.matches.pop(); st = C.compute(u); assert.equal(st.rec[a].streak, 'L1');
  sh.matches[2].result = { kind: 'win', side: 0 }; st = C.compute(u); assert.equal(st.rec[a].streak, 'W3'); assert.equal(st.rec[b].l, 2);
  sh.matches.splice(0, 1); st = C.compute(u); assert.equal(st.rec[a].sw, 1); assert.equal(st.rec[b].sl, 0);
  const h = C.headToHead(st, a, c); assert.deepEqual([h.w, h.l], [2, 0]);
});
test('title reigns: win vacant, defenses, change, days held, edit past result recalcs', () => {
  const { u, s, show, title } = mk(); const T = title('World Heavyweight Championship');
  const a = s('CM Punk'), b = s('Gunther');
  const w = u.current; const s1 = show(w), s2 = show(w + 1), s3 = show(w + 2);
  s1.matches.push(M(a, b, 0, { titleIds: [T] }));
  s2.matches.push(M(a, b, 0, { titleIds: [T] }));
  s3.matches.push(M(a, b, 1, { titleIds: [T] }));
  u.current = w + 3;
  let st = C.compute(u); let rs = st.reigns[T];
  assert.equal(rs.length, 2); assert.deepEqual(rs[0].holders, [a]); assert.equal(rs[0].defenses, 1); assert.equal(rs[0].days, 14);
  assert.deepEqual(st.champ(T).holders, [b]); assert.equal(st.champ(T).days, 7);
  s3.matches[0].result = { kind: 'win', side: 0 }; st = C.compute(u); assert.equal(st.reigns[T].length, 1); assert.equal(st.champ(T).defenses, 2);
  s2.matches = []; st = C.compute(u); assert.equal(st.champ(T).defenses, 1);
});
test('manual reign, extra defenses, vacate, adjust', () => {
  const { u, s, title } = mk(); const T = title('Intercontinental Championship'); const a = s('Penta');
  u.titleEvents.push({ id: 'e1', titleId: T, kind: 'set', holders: [a], week: u.current - 20, dow: 0, defenses: 5 });
  let st = C.compute(u); assert.equal(st.champ(T).defenses, 5); assert.equal(st.champ(T).days, 140);
  u.titleEvents.push({ id: 'e2', titleId: T, kind: 'adjust', count: 2, week: u.current - 20, dow: 0, seq: 5 });
  st = C.compute(u); assert.equal(st.champ(T).defenses, 7);
  u.titleEvents.push({ id: 'e3', titleId: T, kind: 'vacate', week: u.current - 10, dow: 0 });
  st = C.compute(u); assert.equal(st.champ(T), null); assert.equal(st.reigns[T][0].days, 70); assert.ok(st.reigns[T][0].lostAt.vacated);
});
test('tag titles compare team sets; double title match; MITB cash-in vacates briefcase', () => {
  const { u, s, show, title } = mk(); const TT = title('World Tag Team Championship');
  const usos = [s('Jey Uso'), s('Jimmy Uso')], nd = [s('Kofi Kingston'), s('Xavier Woods')];
  const sh = show(u.current);
  sh.matches.push(M(usos, nd, 0, { type: 'Tag Team', titleIds: [TT] }), M(usos.slice().reverse(), nd, 0, { type: 'Tag Team', titleIds: [TT] }));
  let st = C.compute(u); assert.equal(st.reigns[TT].length, 1); assert.equal(st.champ(TT).defenses, 1);
  const W = title('World Heavyweight Championship'), IC = title('Intercontinental Championship'), MB = title("Men's Money in the Bank");
  const a = s('Gunther'), b = s('Bron Breakker'), c = s('Rusev');
  sh.matches.push(M(a, b, 1, { titleIds: [W, IC] }));
  st = C.compute(u); assert.deepEqual(st.champ(W).holders, [b]); assert.deepEqual(st.champ(IC).holders, [b]);
  const sh2 = show(u.current + 1);
  sh2.matches.push(M([s('Sheamus')], [c], 1, { type: 'Ladder Match', titleIds: [MB] }));
  st = C.compute(u); assert.deepEqual(st.champ(MB).holders, [c]);
  const sh3 = show(u.current + 2);
  sh3.matches.push({ ...M(b, a, null), sides: [{ ids: [b] }, { ids: [a] }, { ids: [c] }], result: { kind: 'win', side: 2 }, titleIds: [W], cashIn: { briefcaseId: MB, holderId: c } });
  st = C.compute(u); assert.deepEqual(st.champ(W).holders, [c]); assert.equal(st.champ(MB), null); assert.ok(st.reigns[MB][0].lostAt.cashIn);
});
test('rivalry matches derived from sides; import validation', () => {
  const { u, s, show } = mk(); const a = s('CM Punk'), b = s('Seth Rollins'), c = s('Roman Reigns');
  show(u.current).matches.push(M(a, b, 0), M([a, c], [s('Sheamus'), s('Otis')], 0), M({ concat: undefined } && [b], [c], 1));
  const riv = { sides: [[a], [b], [c]] };
  assert.equal(C.rivalryMatches(C.compute(u), riv).length, 2);
  assert.throws(() => C.validateImport({ foo: 1 }));
  assert.equal(C.validateImport({ universes: [u] }).length, 1);
});
