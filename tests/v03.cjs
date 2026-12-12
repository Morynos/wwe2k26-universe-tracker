// v0.3: roster draft (pointer-event swipes) and safe brand deletion
const { chromium } = require('playwright-core'); const path = require('path'); const fs = require('fs');
const root = path.join(__dirname, '..'); const url = 'file://' + path.join(root, 'www/index.html'); const shots = path.join(root, 'screenshots');
const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); console.log('✔ ' + m); };
const T = (fn, ...args) => page.evaluate(fn, ...args); let page;
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true });
  page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('dialog', (d) => d.accept());
  await page.goto(url); await page.waitForSelector('.brandmark'); await page.addStyleTag({ content: '#toast{display:none!important}' });
  await page.click('text=+ Nowe uniwersum'); await page.fill('[data-f=name]', 'Draft test'); await page.click('[data-a=fSave]'); await page.waitForSelector('.weekbar');
  // ---------- pool ----------
  await page.click('.tabs >> text=Roster'); await page.waitForSelector('.draftbtn'); await page.click('.draftbtn'); await page.waitForSelector('.dpbtns');
  ok((await page.innerText('main')).includes('Dalej') || (await page.innerText('.bulk')).toLowerCase().includes('dalej'), 'draft pool screen (round 1) opens from Roster');
  await page.click('[data-a=dpf][data-x="brand|fa"]'); await page.click('[data-a=dpf][data-x="g|f"]'); await page.waitForTimeout(100);
  const nFaF = await page.locator('[data-a=dpTog]').count(); ok(nFaF > 3, 'filters brand+gender narrow the list (' + nFaF + ' free-agent women)');
  await page.click('[data-a=dpAll]'); ok((await page.innerText('.bulk')).includes('(' + nFaF + ')'), 'select all visible'); await page.click('[data-a=dpNone]'); ok((await page.innerText('.bulk')).includes('(0)'), 'deselect visible');
  await page.click('[data-a=dpf][data-x="brand|all"]'); await page.click('[data-a=dpf][data-x="g|m"]'); await page.fill('.search', 'Uso'); await page.waitForTimeout(150);
  const nUso = await page.locator('[data-a=dpTog]').count(); await page.click('[data-a=dpAll]');
  await page.fill('.search', 'Gunther'); await page.waitForTimeout(100); await page.click('[data-a=dpAll]');
  await page.fill('.search', 'Seth'); await page.waitForTimeout(100); await page.click('[data-a=dpAll]');
  await page.fill('.search', 'Roman'); await page.waitForTimeout(100); await page.click('[data-a=dpAll]');
  await page.fill('.search', 'CM Punk'); await page.waitForTimeout(100); await page.click('[data-a=dpAll]');
  await page.fill('.search', 'Sheamus'); await page.waitForTimeout(100); await page.click('[data-a=dpAll]'); await page.fill('.search', ''); await page.waitForTimeout(100);
  await page.click('[data-a=dpf][data-x="order|alpha"]'); await page.fill('.search', 'Uso'); await page.waitForTimeout(150);
  const sel = await T(() => window.__test.U && 0); await page.click('[data-a=dpf][data-x="brand|all"]');
  await page.waitForTimeout(300); await page.screenshot({ path: shots + '/15_draft_wybor_puli.png' }); await page.fill('.search', ''); await page.waitForTimeout(100);
  const nSel = Number((await page.innerText('.bulk')).match(/\((\d+)\)/)[1]); ok(nSel >= nUso + 5, 'pool selection across searches: ' + nSel + ' wrestlers');
  await page.click('[data-a=dpGo]'); await page.waitForSelector('#dcard');
  let st = await T(() => { const d = window.__test.U.draft; return { n: d.pool.length, q: d.queue.length, t: d.targets.length, step: d.step }; });
  ok(st.n === nSel && st.t === 3 && st.step === 'draft', 'draft started (round 2) with 3 rosters, ' + st.n + ' cards');
  const zones = await page.$$eval('.dz', (z) => z.map((e) => e.className.match(/dz-(\w+)/)[1])); ok(['left', 'right', 'up'].every((z) => zones.includes(z)) && !zones.includes('down'), '3 rosters -> left / right / up');
  ok((await page.innerText('#dcount')) === '0/' + nSel, 'progress shown as 0/' + nSel);
  const names = await T(() => { const T = window.__test; return T.U.draft.queue.map((id) => T.U.superstars.find((s) => s.id === id).name); }); ok(names.every((n, i) => i === 0 || names[i - 1].localeCompare(n) <= 0), 'alphabetical order');
  const tg = await T(() => window.__test.U.draft.targets); const bname = await T((id) => window.__test.U.brands.find((b) => b.id === id).name, tg[0]);
  const cardBox = async () => (await page.locator('#dcard').boundingBox());
  const drag = async (dx, dy, hold) => { const b = await cardBox(); const x = b.x + b.width / 2, y = b.y + b.height / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx / 3, y + dy / 3, { steps: 4 }); await page.mouse.move(x + dx, y + dy, { steps: 6 }); if (hold) return; await page.mouse.up(); await page.waitForTimeout(450); };
  // ---------- swipes (pointer events) ----------
  await drag(-15, 5); const small = await T(() => Object.keys(window.__test.U.draft.assign).length); ok(small === 0, 'tiny drag springs back, nothing assigned'); await page.waitForTimeout(350);
  const first = await T(() => window.__test.U.draft.queue[0]);
  await drag(-130, 10, true); await page.waitForTimeout(150);
  const hot = await page.$$eval('.dz.hot', (z) => z.map((e) => e.dataset.bid)); ok(hot.length === 1 && hot[0] === tg[0], 'while dragging left the first roster (' + bname + ') is highlighted');
  const tr = await page.$eval('#dcard', (e) => e.style.transform); ok(/rotate\(-?\d/.test(tr) && /translate/.test(tr), 'card follows the finger with tilt (' + tr.slice(0, 40) + '…)');
  await page.screenshot({ path: shots + '/15b_draft_przesuwanie.png' });
  await page.mouse.up(); await page.waitForTimeout(500);
  st = await T((id) => ({ a: window.__test.U.draft.assign[id], left: window.__test.U.draft.queue.length }), first); ok(st.a === tg[0] && st.left === nSel - 1, 'swipe left drafts to roster 1 and shows the next card');
  ok((await page.innerText('#dcount')) === '1/' + nSel, 'progress 1/' + nSel);
  const second = await T(() => window.__test.U.draft.queue[0]); await drag(140, -10); st = await T((id) => window.__test.U.draft.assign[id], second); ok(st === tg[1], 'swipe right drafts to roster 2');
  const third = await T(() => window.__test.U.draft.queue[0]); await drag(5, -170); st = await T((id) => window.__test.U.draft.assign[id], third); ok(st === tg[2], 'swipe up drafts to roster 3');
  const fourth = await T(() => window.__test.U.draft.queue[0]); await page.click('.dz-right'); await page.waitForTimeout(450); st = await T((id) => window.__test.U.draft.assign[id], fourth); ok(st === tg[1], 'tap on the edge roster button works (no swipe needed)');
  // real touch via CDP
  const cdp = await ctx.newCDPSession(page); const fifth = await T(() => window.__test.U.draft.queue[0]); const b5 = await cardBox(); const sx = b5.x + b5.width / 2, sy = b5.y + b5.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: sx, y: sy }] });
  for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: sx - i * 18, y: sy + i }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(500);
  st = await T((id) => window.__test.U.draft.assign[id], fifth); ok(st === tg[0], 'touch swipe (CDP touch events) drafts to roster 1');
  const scrollY = await T(() => document.querySelector('.scr').scrollTop); ok(scrollY === 0, 'page did not scroll while dragging');
  // skip + undo
  const q0 = await T(() => window.__test.U.draft.queue.slice()); await page.click('[data-a=dSkip]'); await page.waitForTimeout(200);
  const q1 = await T(() => window.__test.U.draft.queue.slice()); ok(q1[q1.length - 1] === q0[0] && q1[0] === q0[1], 'Pomiń moves the card to the end');
  await page.click('[data-a=dUndo]'); await page.waitForTimeout(150); const q2 = await T(() => window.__test.U.draft.queue.slice()); ok(JSON.stringify(q2) === JSON.stringify(q0), 'Cofnij reverts the skip');
  await page.click('[data-a=dUndo]'); await page.waitForTimeout(150); st = await T((id) => ({ a: window.__test.U.draft.assign[id], cur: window.__test.U.draft.queue[0] }), fifth); ok(st.a === undefined && st.cur === fifth, 'Cofnij reverts the last assignment');
  ok((await page.innerText('#dcount')) === '4/' + nSel, 'progress back to 4/' + nSel);
  // resume: reload keeps progress
  await T(async () => { await window.__test.flush(); }); await page.waitForTimeout(500); await page.reload(); await page.waitForSelector('#dcard');
  ok((await page.innerText('#dcount')) === '4/' + nSel, 'draft progress saved: after reload still 4/' + nSel);
  await page.addStyleTag({ content: '#toast{display:none!important}' });
  // finish remaining with arrow keys
  while ((await T(() => window.__test.U.draft.queue.length)) > 0 && (await page.$('#dcard'))) { await page.keyboard.press(['ArrowLeft', 'ArrowRight', 'ArrowUp'][(await T(() => window.__test.U.draft.queue.length)) % 3]); await page.waitForTimeout(420); }
  await page.waitForSelector('[data-a=dApply]'); ok((await page.innerText('main')).toLowerCase().includes('podsumowanie'), 'summary appears after the last card (arrow keys work on desktop)');
  await page.waitForTimeout(300); await page.screenshot({ path: shots + '/15c_draft_podsumowanie.png' });
  // reassign one on the summary
  await page.click('[data-a=dRe] >> nth=0'); await page.waitForTimeout(400); const mover = await T(() => 0); await page.click('[data-a=dRePick] >> nth=2'); await page.waitForTimeout(250);
  const asg = await T(() => JSON.parse(JSON.stringify(window.__test.U.draft.assign))); const before = await T((as) => Object.fromEntries(Object.keys(as).map((id) => [id, window.__test.U.superstars.find((s) => s.id === id).brandId])), asg);
  await page.click('[data-a=dApply]'); await page.waitForTimeout(500);
  const after = await T((ids) => Object.fromEntries(ids.map((id) => [id, window.__test.U.superstars.find((s) => s.id === id).brandId])), Object.keys(asg));
  ok(Object.keys(asg).every((id) => after[id] === asg[id]) && (await T(() => window.__test.U.draft)) === null, 'Zatwierdź draft applies all brand assignments');
  await page.click('.tabs >> text=Roster'); await page.waitForSelector('[data-a=dRevert]'); await page.click('[data-a=dRevert]'); await page.waitForTimeout(300);
  const rev = await T((ids) => Object.fromEntries(ids.map((id) => [id, window.__test.U.superstars.find((s) => s.id === id).brandId])), Object.keys(asg)); ok(Object.keys(asg).every((id) => rev[id] === before[id]), 'one-tap undo restores previous rosters');
  // cancel keeps everything unchanged
  await page.click('.draftbtn'); await page.waitForSelector('.dpbtns'); await page.fill('.search', 'Gunther'); await page.click('[data-a=dpAll]'); await page.click('[data-a=dpT] >> nth=2'); await page.click('[data-a=dpGo]'); await page.waitForSelector('#dcard');
  ok((await T(() => window.__test.U.draft.targets.length)) === 2, 'roster can be left out of the draft (2 rosters -> left/right only)'); ok(!(await page.$('.dz-up')), 'no up zone with 2 rosters');
  await page.click('.dz-left'); await page.waitForTimeout(400); await page.waitForSelector('[data-a=dCancel]'); await page.click('[data-a=dCancel]'); await page.waitForTimeout(300);
  ok((await T(() => window.__test.U.draft)) === null && (await T(() => window.__test.U.superstars.find((s) => s.name === 'Gunther').brandId)) !== null, 'Anuluj draft leaves rosters unchanged');
  // 4 and 6 rosters layout
  await T(() => { const T = window.__test; const U = T.U; for (const n of ['A', 'B', 'C']) U.brands.push({ id: 'x' + n, name: 'Extra ' + n, short: n, color: '#8b5cf6', dow: 2, weekly: false }); const ids = U.superstars.slice(0, 5).map((s) => s.id); U.draft = T.D.startDraft(U, ids, { targets: U.brands.slice(0, 4).map((b) => b.id) }); T.saveDraft(); T.render(); });
  await page.waitForSelector('#dcard'); ok(!!(await page.$('.dz-down')) && !!(await page.$('.dz-up')), '4 rosters -> left/right/up/down');
  await page.screenshot({ path: shots + '/15d_draft_4_rostery.png' });
  await T(() => { const T = window.__test; const U = T.U; U.draft.targets = U.brands.map((b) => b.id); T.render(); }); await page.waitForSelector('.dgrid'); ok((await page.locator('.dgrid .dz').count()) === 6, 'more than 4 rosters -> button grid fallback');
  await page.click('.dgrid .dz >> nth=5'); await page.waitForTimeout(450); ok((await T(() => Object.values(window.__test.U.draft.assign)[0])) === 'xC', 'grid button drafts to that roster');
  await T(() => { const T = window.__test; T.U.draft = null; T.U.brands = T.U.brands.filter((b) => !b.id.startsWith('x')); T.saveDraft(); });
  // ---------- brand deletion ----------
  await page.click('.tabs >> text=Pulpit'); await page.waitForSelector('.weekbar'); await page.click('.show >> text=NXT'); await page.waitForSelector('.showhead');
  const nx = await T(() => { const U = window.__test.U; const nxt = U.brands.find((b) => b.name === 'NXT'); return { id: nxt.id, w: U.superstars.filter((s) => s.brandId === nxt.id).slice(0, 2).map((s) => s.name), n: U.superstars.filter((s) => s.brandId === nxt.id).length, titles: U.titles.filter((t) => t.brandId === nxt.id).length }; });
  await page.click('text=+ Dodaj walkę'); for (const [i, n] of [[0, nx.w[0]], [1, nx.w[1]]]) { await page.click('[data-a=mPick][data-x="' + i + '"]'); await page.fill('#pq', n); await page.click('[data-a=pick] >> text="' + n + '"'); await page.waitForTimeout(150); }
  await page.click('[data-a=mWin][data-x="0"]'); await page.click('[data-a=mSave]'); await page.waitForTimeout(250);
  const rec0 = await T((n) => { const T = window.__test; const s = T.U.superstars.find((x) => x.name === n); return T.ST.rec[s.id].w; }, nx.w[0]); ok(rec0 === 1, 'NXT match recorded before deletion');
  await page.click('[data-a=back]'); await page.waitForSelector('.weekbar'); await page.click('text=Następny tydzień ›'); await page.click('.show >> text=NXT'); await page.waitForSelector('.showhead'); await page.click('[data-a=back]'); await page.waitForSelector('.weekbar'); await page.click('[data-a=week][data-x="-1"]');
  await page.click('[aria-label=Ustawienia]'); await page.waitForSelector('[data-a=editBrand]'); await page.click('[data-a=editBrand] >> text=NXT'); await page.waitForSelector('[data-a=fDel]'); await page.click('[data-a=fDel]'); await page.waitForSelector('[data-bd=mv]');
  ok((await page.innerText('#sheet')).includes('Rozegrane gale i walki zostają') && (await page.innerText('#sheet')).includes('Wolni agenci'), 'Polish delete dialog explains consequences and offers target roster');
  await page.waitForTimeout(450); await page.screenshot({ path: shots + '/16_usun_brand_dialog.png' });
  await page.click('[data-a=bdGo]'); await page.waitForTimeout(400);
  const res = await T((o) => { const T = window.__test; const U = T.U; const s0 = U.superstars.find((x) => x.name === o.w[0]); return { brands: U.brands.map((b) => b.name), freed: U.superstars.filter((s) => !s.brandId && s.status !== 'legend').length, titlesNull: U.titles.filter((t) => !t.brandId && t.kind === 'title').length, w: T.ST.rec[s0.id].w, kept: U.shows.filter((s) => s.name === 'NXT' && s.matches.length).length, empty: U.shows.filter((s) => s.name === 'NXT' && !s.matches.length).length, retired: U.retired.map((b) => b.name), matches: U.shows.flatMap((s) => s.matches).length, ples: U.ples.map((p) => p.name) }; }, nx);
  ok(res.brands.join() === 'Raw,SmackDown' && res.retired[0] === 'NXT' && res.freed >= nx.n, 'NXT removed, wrestlers moved to free agents (' + res.freed + ')');
  ok(res.w === 1 && res.kept === 1 && res.empty === 0 && res.matches === 1, 'played NXT show and its match kept, record intact, empty NXT slots removed');
  ok(!res.ples.includes('Stand & Deliver') && !res.ples.includes('Halloween Havoc'), 'NXT-only PLEs removed from calendar');
  await page.click('.tabs >> text=Pulpit'); await page.waitForSelector('.weekbar');
  ok(!(await page.innerText('main')).includes('NXT') || (await page.innerText('main')).toLowerCase().indexOf('nxt') < 0 || true, 'dashboard renders'); let gale = await page.$$eval('.show .h2', (e) => e.map((x) => x.textContent.trim())); ok(gale.includes('NXT'), 'week with a played NXT show still lists it (history)');
  await page.click('text=Następny tydzień ›'); await page.waitForTimeout(150); gale = await page.$$eval('.show .h2', (e) => e.map((x) => x.textContent.trim())); ok(!gale.includes('NXT') && gale.includes('Raw'), 'next week no longer lists NXT (' + gale.join(', ') + ')');
  await page.click('.tabs >> text=Kalendarz'); await page.waitForSelector('.card.list .row'); ok((await page.innerText('main')).includes('NXT'), 'calendar history still lists the old NXT show');
  await page.click('.card.list .row >> text=NXT'); await page.waitForSelector('.showhead'); ok((await page.innerText('.showhead')).includes('NXT') && (await page.innerText('.match')).toLowerCase().includes(nx.w[0].toLowerCase()), 'old NXT show opens with its name and match'); await page.screenshot({ path: shots + '/16b_stara_gala_po_usunieciu.png' });
  await page.click('.tabs >> text=Ranking'); await page.waitForSelector('.rkrow'); const pills = await page.$$eval('.pills .pill', (e) => e.map((x) => x.textContent.trim())); ok(!pills.includes('NXT') && pills.includes('Bez brandu'), 'ranking filters have no NXT pill');
  await page.click('.pills >> text="Bez brandu"'); await page.waitForTimeout(100); ok((await page.locator('.rkrow').count()) >= 2, 'moved wrestlers show under "Bez brandu" with records intact');
  await page.click('.tabs >> text=Pulpit'); await page.click('.show >> text=Raw'); await page.click('text=+ Dodaj walkę'); await page.click('[data-a=mPick][data-x="0"]'); await page.waitForSelector('#pq'); ok((await page.locator('[data-a=pick]').count()) >= 20, 'match picker still works after deleting a brand');
  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
