import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/core/core.js';
import * as UP from '../src/core/update.js';
import * as D from '../src/core/draft.js';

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

test('explicit rivalryId links a match; "" excludes; null stays automatic', () => {
  const { u, s, show } = mk(); const a = s('CM Punk'), b = s('Seth Rollins'), c = s('Sheamus'), d = s('Otis');
  const riv = { id: 'r1', name: 'X', stage: 'Budowanie', sides: [[a], [b]], log: [] }; const riv2 = { id: 'r2', name: 'Y', stage: 'Budowanie', sides: [[c], [d]], log: [] };
  u.rivalries.push(riv, riv2);
  const sh = show(u.current);
  const m1 = M(a, b, 0); const m2 = M(a, b, 1, { rivalryId: '' }); const m3 = M(a, d, 0, { rivalryId: 'r1' }); const m4 = M(a, b, 0, { rivalryId: 'r2' });
  sh.matches.push(m1, m2, m3, m4);
  const st = C.compute(u);
  assert.deepEqual(C.rivalryMatches(st, riv).map((x) => x.m.id), [m1.id, m3.id]); // auto + explicit; '' excluded; r2 one excluded
  assert.deepEqual(C.rivalryMatches(st, riv2).map((x) => x.m.id), [m4.id]);
});
test('suggestRivalries: active rivalries of the chosen wrestlers, best first; ended ones skipped', () => {
  const { u, s } = mk(); const a = s('CM Punk'), b = s('Seth Rollins'), c = s('Roman Reigns');
  u.rivalries.push({ id: 'r1', name: 'AB', stage: 'Aktywna', sides: [[a], [b]], log: [] }, { id: 'r2', name: 'ABC', stage: 'Kulminacja', sides: [[a], [b], [c]], log: [] }, { id: 'r3', name: 'old', stage: 'Zakończona', sides: [[a], [b]], log: [] });
  const sides = [{ ids: [a] }, { ids: [b] }];
  assert.deepEqual(C.suggestRivalries(u, sides).map((r) => r.id).sort(), ['r1', 'r2']);
  assert.deepEqual(C.suggestRivalries(u, [{ ids: [a] }, { ids: [s('Sheamus')] }]), []);
  assert.deepEqual(C.suggestRivalries(u, [{ ids: [a, b] }, { ids: [s('Sheamus')] }]), []); // both in one side -> not a feud match
  assert.equal(C.suggestRivalries(u, [{ ids: [a] }, { ids: [b] }, { ids: [c] }])[0].id, 'r2');
});
test('ranking: sort by wins / win%, brand + gender filters, ranks, no-match exclusion', () => {
  const { u, s, show } = mk(); const a = s('CM Punk'), b = s('Gunther'), c = s('Seth Rollins'), f1 = s('Rhea Ripley'), f2 = s('Bayley');
  const sh = show(u.current);
  sh.matches.push(M(a, b, 0), M(a, c, 0), M(a, b, 0), M(b, c, 0), M(c, a, 1), M(f1, f2, 0));
  const st = C.compute(u);
  let r = C.ranking(u, st, {});
  assert.equal(r[0].id, a); assert.equal(r[0].w, 4); assert.equal(r[0].rank, 1); assert.ok(r.every((x, i) => x.rank === i + 1));
  assert.ok(!r.find((x) => x.id === s('Sheamus')), 'wrestlers without matches are hidden');
  assert.ok(C.ranking(u, st, { all: true }).length > 250);
  assert.deepEqual(C.ranking(u, st, { gender: 'f' }).map((x) => x.id), [f1, f2]);
  assert.ok(C.ranking(u, st, { gender: 'm' }).every((x) => x.s.gender === 'm'));
  const bp = C.ranking(u, st, { sort: 'pct' }); assert.ok(bp.every((x, i) => i === 0 || bp[i - 1].pct >= x.pct));
  assert.equal(C.ranking(u, st, { brand: 'nope' }).length, 0);
  assert.equal(C.rankMap(u, st)[a], 1);
  // editing a result re-ranks
  sh.matches[0].result = { kind: 'draw' };
  const r2 = C.ranking(u, C.compute(u), {}); assert.equal(r2[0].id, a); assert.equal(r2[0].w, 3); assert.equal(r2[0].d, 1);
});
test('migrate: v0.1 (schema 1) universe is kept intact and gains schema 2', () => {
  const { u, s, show } = mk(); show(u.current).matches.push(M(s('CM Punk'), s('Gunther'), 0));
  const old = JSON.parse(JSON.stringify(u)); old.schema = 1; old.shows.forEach((x) => x.matches.forEach((m) => { delete m.rivalryId; }));
  const before = JSON.stringify(old.superstars) + JSON.stringify(old.titles) + JSON.stringify(old.rivalries);
  const [m] = C.validateImport({ universes: [old] });
  assert.equal(m.schema, 3); assert.equal(m.shows[0].matches.length, 1); assert.equal(m.shows[0].matches[0].rivalryId, null);
  assert.equal(JSON.stringify(m.superstars) + JSON.stringify(m.titles) + JSON.stringify(m.rivalries), before);
  assert.equal(C.compute(m).rec[m.superstars.find((x) => x.name === 'CM Punk').id].w, 1);
});

test('updater: version parsing and comparison', () => {
  assert.deepEqual(UP.parseVersion('v0.2'), [0, 2, 0]); assert.deepEqual(UP.parseVersion('0.2.1'), [0, 2, 1]); assert.deepEqual(UP.parseVersion('V1.10.3-beta'), [1, 10, 3]); assert.equal(UP.parseVersion('abc'), null); assert.equal(UP.parseVersion(null), null);
  assert.equal(UP.compareVersions('v0.2', '0.2.0'), 0); assert.equal(UP.compareVersions('v0.3', '0.2.0'), 1); assert.equal(UP.compareVersions('v0.1', '0.2.0'), -1);
  assert.equal(UP.compareVersions('v0.10', '0.9.0'), 1, 'numeric, not lexical'); assert.equal(UP.compareVersions('1.0.1', '1.0'), 1); assert.equal(UP.compareVersions('v2', '1.9.9'), 1);
  assert.equal(UP.compareVersions('nope', '0.2.0'), null);
  assert.ok(UP.isNewer('v0.3', '0.2.0')); assert.ok(!UP.isNewer('v0.2', '0.2.0')); assert.ok(!UP.isNewer('v0.1', '0.2.0')); assert.ok(!UP.isNewer('garbage', '0.2.0'));
});
test('updater: release parsing and check throttling', () => {
  const rel = { tag_name: 'v0.3', name: 'v0.3 – x', body: 'Notatki', html_url: 'https://github.com/x', draft: false, assets: [{ name: 'wwe2k26-tracker-windows.zip', browser_download_url: 'https://z', size: 5 }, { name: 'wwe2k26-tracker-android.apk', browser_download_url: 'https://a', size: 4000000 }] };
  const p = UP.parseRelease(rel); assert.equal(p.version, '0.3'); assert.equal(p.apkUrl, 'https://a'); assert.equal(p.zipUrl, 'https://z'); assert.equal(p.notes, 'Notatki'); assert.equal(p.apkSize, 4000000);
  assert.equal(UP.parseRelease({ ...rel, assets: [] }).apkUrl, null); assert.equal(UP.parseRelease({ message: 'Not Found' }), null); assert.equal(UP.parseRelease({ ...rel, draft: true }), null); assert.equal(UP.parseRelease(null), null);
  const H = 3600000; assert.ok(UP.shouldCheck(0, 5 * H)); assert.ok(!UP.shouldCheck(1000, 1000 + 23 * H)); assert.ok(UP.shouldCheck(1000, 1000 + 24 * H)); assert.ok(UP.shouldCheck(5000, 1000), 'clock went backwards');
});

test('deleteBrand: wrestlers/titles/shows handled, history and records intact', () => {
  const { u, s, show } = mk(); const nxt = u.brands.find((b) => b.name === 'NXT'); const raw = u.brands[0];
  const w = u.superstars.filter((x) => x.brandId === nxt.id); assert.ok(w.length > 10);
  const nxtShow = C.materialize(u, C.slotsForWeek(u, u.current).find((x) => x.name === 'NXT'));
  nxtShow.matches.push(M(w[0].id, w[1].id, 0)); const emptyFuture = C.materialize(u, C.slotsForWeek(u, u.current + 1).find((x) => x.name === 'NXT'));
  const before = C.compute(u).rec[w[0].id]; const tcount = u.titles.length; const nxtTitles = u.titles.filter((t) => t.brandId === nxt.id).length; const matchesBefore = u.shows.flatMap((x) => x.matches).length;
  const imp = C.brandImpact(u, nxt.id); assert.equal(imp.wrestlers, w.length); assert.equal(imp.titles, nxtTitles); assert.equal(imp.keptShows, 1); assert.equal(imp.emptyShows, 1); assert.ok(imp.ples >= 1);
  const res = C.deleteBrand(u, nxt.id, { moveTo: null, titlesTo: raw.id });
  assert.equal(res.moved, w.length); assert.equal(res.titles, nxtTitles); assert.equal(u.titles.length, tcount, 'titles are kept');
  assert.ok(!u.brands.find((b) => b.id === nxt.id)); assert.ok(u.superstars.filter((x) => w.some((q) => q.id === x.id)).every((x) => x.brandId === null));
  assert.ok(u.titles.filter((t) => t.brandId === nxt.id).length === 0); assert.ok(u.ples.every((p) => p.brandIds.length && !p.brandIds.includes(nxt.id)));
  assert.ok(!u.shows.includes(emptyFuture), 'empty NXT slot removed'); assert.ok(u.shows.includes(nxtShow), 'played NXT show kept');
  assert.equal(u.shows.flatMap((x) => x.matches).length, matchesBefore); assert.deepEqual(C.compute(u).rec[w[0].id].w, before.w);
  assert.equal(C.brandById(u, nxt.id).name, 'NXT'); assert.equal(nxtShow.name, 'NXT');
  assert.ok(!C.slotsForWeek(u, u.current + 1).some((x) => x.name === 'NXT'), 'no future NXT slot'); assert.ok(C.slotsForWeek(u, u.current).some((x) => x.name === 'NXT' && x.matches.length), 'past show still listed');
  assert.ok(C.ranking(u, C.compute(u), { brand: 'fa' }).some((x) => x.id === w[0].id), 'moved wrestlers appear under "bez brandu"');
  assert.equal(C.ranking(u, C.compute(u), { brand: nxt.id }).length, 0);
  assert.equal(C.deleteBrand(u, nxt.id), null);
});
test('deleteBrand: move wrestlers to another brand; invalid targets fall back to free agents', () => {
  const { u } = mk(); const [raw, sd, nxt] = u.brands; const n = u.superstars.filter((x) => x.brandId === sd.id).length; const rawN = u.superstars.filter((x) => x.brandId === raw.id).length;
  C.deleteBrand(u, sd.id, { moveTo: raw.id, titlesTo: 'nonexistent' });
  assert.equal(u.superstars.filter((x) => x.brandId === raw.id).length, rawN + n); assert.ok(u.titles.filter((t) => t.name.startsWith('United States')).every((t) => t.brandId === null));
  const n2 = u.superstars.filter((x) => x.brandId === nxt.id).length; C.deleteBrand(u, nxt.id, { moveTo: nxt.id }); assert.equal(u.superstars.filter((x) => x.brandId === null && x.status !== 'legend').length >= n2, true);
});
test('migrate to schema 3 keeps everything and adds retired/draft', () => {
  const { u, s, show } = mk(); show(u.current).matches.push(M(s('CM Punk'), s('Gunther'), 0)); const old = JSON.parse(JSON.stringify(u)); old.schema = 2; delete old.retired; delete old.draft; delete old.lastDraft;
  const [m] = C.validateImport({ universes: [old] }); assert.equal(m.schema, 3); assert.deepEqual(m.retired, []); assert.equal(m.draft, null); assert.equal(m.shows[0].matches.length, 1); assert.equal(m.superstars.length, u.superstars.length);
});
test('draft: start/assign/skip/undo/progress/counts', () => {
  const { u } = mk(); const [raw, sd, nxt] = u.brands.map((b) => b.id); const ids = u.superstars.slice(0, 6).map((x) => x.id);
  const d = D.startDraft(u, ids, { targets: [raw, sd], order: 'alpha' }); assert.equal(d.queue.length, 6); assert.deepEqual(D.progress(d), { done: 0, total: 6 });
  const names = d.queue.map((id) => u.superstars.find((x) => x.id === id).name); assert.deepEqual(names, names.slice().sort((a, b) => a.localeCompare(b)));
  const first = D.current(d); assert.ok(D.assign(d, sd)); assert.equal(d.assign[first], sd); assert.equal(D.current(d) === first, false);
  assert.ok(!D.assign(d, nxt), 'non-target roster rejected'); const second = D.current(d); assert.ok(D.skip(d)); assert.equal(d.queue[d.queue.length - 1], second);
  assert.ok(D.undo(d)); assert.equal(D.current(d), second); assert.ok(D.undo(d)); assert.equal(D.current(d), first); assert.equal(d.assign[first], undefined); assert.ok(!D.undo(d));
  D.assign(d, raw); D.assign(d, raw); D.assign(d, sd); assert.deepEqual(D.counts(d), { [raw]: 2, [sd]: 1 }); assert.equal(D.progress(d).done, 3);
  D.assign(d, sd); D.assign(d, sd); assert.ok(!D.isFinished(d)); D.assign(d, raw); assert.ok(D.isFinished(d)); assert.equal(d.step, 'summary');
  assert.ok(D.undo(d)); assert.equal(d.step, 'draft'); D.assign(d, sd); assert.ok(D.reassign(d, first, raw)); assert.equal(d.assign[first], raw);
  const r = D.startDraft(u, ids, { rnd: () => 0 }); assert.equal(new Set(r.queue).size, 6); assert.deepEqual(r.targets, u.brands.map((b) => b.id));
  assert.ok(!D.skip(D.startDraft(u, [ids[0]], {})), 'single card cannot be skipped');
});
test('draft: swipe direction mapping for 2/3/4/5 rosters', () => {
  const T = (n) => ['a', 'b', 'c', 'd', 'e'].slice(0, n);
  assert.deepEqual(D.dirTarget(T(2), -120, 10), { dir: 'left', brandId: 'a' }); assert.deepEqual(D.dirTarget(T(2), 120, -10), { dir: 'right', brandId: 'b' });
  assert.equal(D.dirTarget(T(2), 5, -200), null, 'vertical ignored with 2 rosters'); assert.equal(D.dirTarget(T(2), 30, 20), null, 'below threshold');
  assert.deepEqual(D.dirTarget(T(3), 10, -150), { dir: 'up', brandId: 'c' }); assert.equal(D.dirTarget(T(3), 10, 150), null);
  assert.deepEqual(D.dirTarget(T(4), 10, 150), { dir: 'down', brandId: 'd' }); assert.equal(D.dirTarget(T(5), -150, 0), null);
  assert.deepEqual(D.dirTarget(T(1), 150, 0), { dir: 'right', brandId: 'a' }); assert.equal(D.zoneOf(T(3), 'c'), 'up');
});
test('draft: apply is one undoable batch; leftovers unchanged; deleting a brand mid-draft stays consistent', () => {
  const { u } = mk(); const [raw, sd, nxt] = u.brands.map((b) => b.id); const ids = u.superstars.slice(0, 5).map((x) => x.id); const orig = ids.map((id) => u.superstars.find((x) => x.id === id).brandId);
  const d = D.startDraft(u, ids, { targets: [raw, sd, nxt], order: 'alpha' }); u.draft = d; D.assign(d, nxt); D.assign(d, sd); D.assign(d, sd);
  const n = D.applyDraft(u, d); assert.equal(u.draft, null); assert.ok(n >= 2 && n <= 3); const after = ids.map((id) => u.superstars.find((x) => x.id === id).brandId);
  assert.equal(after[3], orig[3], 'undrafted unchanged'); assert.equal(u.lastDraft.moves.length, n);
  assert.equal(D.revertDraft(u), n); assert.deepEqual(ids.map((id) => u.superstars.find((x) => x.id === id).brandId), orig); assert.equal(u.lastDraft, null);
  const d2 = D.startDraft(u, ids, { targets: [raw, sd, nxt], order: 'alpha' }); u.draft = d2; D.assign(d2, nxt); D.assign(d2, raw);
  C.deleteBrand(u, nxt, {}); assert.deepEqual(u.draft.targets, [raw, sd]); assert.equal(Object.values(u.draft.assign).includes(nxt), false); assert.equal(u.draft.queue.length, 4);
});

test('v0.4: partner info states (drafted in this draft / queue / outside pool) and teammates', () => {
  const { u } = mk(); const s = (n) => u.superstars.find((x) => x.name === n).id;
  const jey = s('Jey Uso'), jim = s('Jimmy Uso'), punk = s('CM Punk');
  assert.deepEqual(D.teammates(u, jim).map((x) => [x.s.name, x.team.name]), [['Jey Uso', 'The Usos']]);
  const [raw, sd] = u.brands.map((b) => b.id);
  const d = D.startDraft(u, [jey, jim, punk], { targets: [raw, sd], order: 'alpha' });
  assert.equal(D.partnerInfo(u, d, jey).state, 'queue');
  d.queue = [jey, ...d.queue.filter((x) => x !== jey)]; assert.ok(D.assign(d, raw));
  const p = D.partnerInfo(u, d, jey); assert.equal(p.state, 'drafted'); assert.equal(p.brand, raw);
  D.undo(d); assert.equal(D.partnerInfo(u, d, jey).state, 'queue');
  const out = u.superstars.find((x) => x.name === 'Xavier Woods'); const d2 = D.startDraft(u, [s('Kofi Kingston')], { targets: [raw, sd] });
  const o = D.partnerInfo(u, d2, out.id); assert.equal(o.state, 'out'); assert.equal(o.brand, out.brandId);
  assert.equal(D.partnerInfo(u, d2, s('Kofi Kingston'), [s('Kofi Kingston')]).state, 'card');
});
test('v0.4: team cards – members drafted together, undo/skip move the whole card, counts are per wrestler', () => {
  const { u } = mk(); const s = (n) => u.superstars.find((x) => x.name === n).id; const [raw, sd] = u.brands.map((b) => b.id);
  const pool = ['Jey Uso', 'Jimmy Uso', 'CM Punk', 'Kofi Kingston', 'Xavier Woods', 'Gunther'].map(s);
  const d = D.startDraft(u, pool, { targets: [raw, sd], order: 'alpha', together: true });
  assert.equal(d.together, true); assert.equal(d.pool.length, 6); assert.equal(d.queue.length, 4, '4 cards: 2 teams + 2 singles');
  assert.ok(d.queue.some((k) => Array.isArray(k) && k.length === 2));
  const teamCard = d.queue.find((k) => Array.isArray(k)); assert.equal(D.cardTeam(u, teamCard).name === 'The Usos' || D.cardTeam(u, teamCard).name === 'The New Day', true);
  // skip moves the whole card
  const head = JSON.stringify(d.queue[0]); assert.ok(D.skip(d)); assert.equal(JSON.stringify(d.queue[d.queue.length - 1]), head); assert.ok(D.undo(d)); assert.equal(JSON.stringify(d.queue[0]), head);
  // put a team card first and assign it
  d.queue = d.queue.filter((k) => Array.isArray(k)).concat(d.queue.filter((k) => !Array.isArray(k)));
  const ids = d.queue[0].slice(); assert.ok(D.assign(d, sd));
  assert.ok(ids.every((id) => d.assign[id] === sd)); assert.equal(D.progress(d).done, 2); assert.equal(D.counts(d)[sd], 2); assert.equal(D.queueLen(d), 4);
  assert.ok(D.undo(d)); assert.ok(ids.every((id) => !(id in d.assign))); assert.deepEqual(d.queue[0], ids); assert.equal(D.progress(d).done, 0);
  // not together -> plain cards
  const d2 = D.startDraft(u, pool, { targets: [raw, sd], order: 'alpha' }); assert.equal(d2.queue.length, 6); assert.ok(d2.queue.every((k) => typeof k === 'string'));
  // a single member of a team in the pool stays a single card
  const d3 = D.startDraft(u, [s('Jey Uso'), s('CM Punk')], { targets: [raw, sd], together: true }); assert.equal(d3.queue.length, 2); assert.ok(d3.queue.every((k) => typeof k === 'string'));
});
test('v0.4: rosterList returns drafted wrestlers and existing members outside the pool', () => {
  const { u } = mk(); const s = (n) => u.superstars.find((x) => x.name === n).id; const raw = u.brands[0].id; const sd = u.brands[1].id;
  const d = D.startDraft(u, [s('CM Punk'), s('Gunther')], { targets: [raw, sd], order: 'alpha' }); assert.equal(D.current(d), s('CM Punk')); D.assign(d, raw);
  const L = D.rosterList(u, d, raw); assert.deepEqual(L.drafted.map((x) => x.name), ['CM Punk']);
  assert.ok(L.existing.length > 5); assert.ok(L.existing.every((x) => x.brandId === raw && !d.pool.includes(x.id)));
  assert.equal(D.rosterList(u, d, raw, { outside: false }).existing.length, 0);
});
test('v0.4: deleting a roster mid team-card draft returns the whole team card to the queue', () => {
  const { u } = mk(); const s = (n) => u.superstars.find((x) => x.name === n).id; const [raw, sd, nxt] = u.brands.map((b) => b.id);
  const d = D.startDraft(u, ['Jey Uso', 'Jimmy Uso', 'CM Punk'].map(s), { targets: [raw, sd, nxt], order: 'alpha', together: true }); u.draft = d;
  d.queue = d.queue.filter((k) => Array.isArray(k)).concat(d.queue.filter((k) => !Array.isArray(k))); D.assign(d, nxt);
  C.deleteBrand(u, nxt, {});
  assert.equal(u.draft.targets.includes(nxt), false); assert.equal(Object.keys(u.draft.assign).length, 0);
  const back = u.draft.queue.find((k) => Array.isArray(k)); assert.ok(back && back.length === 2, 'team card restored');
});
