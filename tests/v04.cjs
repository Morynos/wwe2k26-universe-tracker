const _lc = (s) => s.toLowerCase();
// v0.4: partner info on the draft card, roster overview sheet, team cards
const { chromium } = require('playwright-core'); const path = require('path');
const root = path.join(__dirname, '..'); const url = 'file://' + path.join(root, 'www/index.html'); const shots = path.join(root, 'screenshots');
const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); console.log('✔ ' + m); };
const T = (fn, ...args) => page.evaluate(fn, ...args); let page;
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true });
  page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('dialog', (d) => d.accept());
  await page.goto(url); await page.waitForSelector('.brandmark'); await page.addStyleTag({ content: '#toast{display:none!important}' });
  await page.click('text=+ Nowe uniwersum'); await page.fill('[data-f=name]', 'Draft v04'); await page.click('[data-a=fSave]'); await page.waitForSelector('.weekbar');
  await page.click('.tabs >> text=Roster'); await page.click('.draftbtn'); await page.waitForSelector('.dpbtns');
  const ids = (names) => T((ns) => ns.map((n) => window.__test.U.superstars.find((s) => s.name === n).id), names);
  const brands = await T(() => window.__test.U.brands.map((b) => ({ id: b.id, name: b.name })));
  const [RAW, SD] = brands;
  // ---------- 1. partner info (individual cards) ----------
  await T(() => { const T = window.__test; const U = T.U; const s = (n) => U.superstars.find((x) => x.name === n).id; const order = ['Jey Uso', 'Sheamus', 'Jimmy Uso', 'Gunther', 'Kofi Kingston', 'Xavier Woods'];
    U.draft = T.D.startDraft(U, order.map(s), { targets: U.brands.map((b) => b.id), order: 'alpha' }); U.draft.queue = order.map(s); T.saveDraft(); location.hash = '#/u/' + window.__test.U.id + '/draft'; T.render(); });
  await page.waitForSelector('#dcard');
  ok(_lc((await page.innerText('#dcard')).toLowerCase()).includes('jey uso'), 'first card is Jey Uso: ' + ((await page.innerText('#dcard')).toLowerCase()).replace(/\n/g,'|'));
  let ptxt = (await page.innerText('.partners')).toLowerCase(); ok(ptxt.includes('jimmy uso') && ptxt.includes('jeszcze w kolejce') && ptxt.includes('the usos'), 'partner shown as "jeszcze w kolejce" before being drafted');
  // swipe Jey left -> RAW
  const drag = async (dx, dy) => { const b = await page.locator('#dcard').boundingBox(); const x = b.x + b.width / 2, y = b.y + b.height / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx / 3, y + dy / 3, { steps: 4 }); await page.mouse.move(x + dx, y + dy, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(450); };
  const zoneBrand = async (cls) => page.getAttribute('.dz-' + cls, 'data-bid');
  const leftB = await zoneBrand('left'); ok(leftB === RAW.id, 'left zone is Raw');
  await drag(-140, 5);
  ok(((await page.innerText('#dcard')).toLowerCase()).includes('sheamus') && (await page.$('.partners')) === null, 'next card (Sheamus) has no partners block');
  await page.click('[data-a=dSkip]'); await page.waitForTimeout(150);
  ok(((await page.innerText('#dcard')).toLowerCase()).includes('jimmy uso'), 'after skip the next card is Jimmy Uso');
  ptxt = (await page.innerText('.partners')).toLowerCase();
  const row = (await page.innerText('.partners .prow')).toLowerCase();
  ok(_lc(ptxt).includes('jey uso') && /raw/i.test(row) && ptxt.toLowerCase().includes('w tym drafcie'), 'Jimmy\'s card shows "Jey Uso → RAW · w tym drafcie" (' + row.replace(/\n/g, ' ') + ')');
  const chipColor = await page.$eval('.partners .prow .bchip', (e) => getComputedStyle(e).getPropertyValue('--c').trim());
  ok(chipColor.length > 0, 'destination chip carries the brand colour (' + chipColor + ')');
  await page.waitForTimeout(300); await page.screenshot({ path: shots + '/17_draft_partner_dokad.png' });
  // undo the swipe: Jey returns, partner info reverts
  await page.click('[data-a=dUndo]'); await page.waitForTimeout(120); // undo skip
  await page.click('[data-a=dUndo]'); await page.waitForTimeout(120); // undo CM Punk skip? we skipped CM Punk... check
  // ---------- 2. rosters sheet ----------
  await T(() => { const T = window.__test; const U = T.U; const s = (n) => U.superstars.find((x) => x.name === n).id; const order = ['Jey Uso', 'Jimmy Uso', 'CM Punk', 'Gunther', 'Seth Rollins', 'Sheamus'];
    U.draft = T.D.startDraft(U, order.map(s), { targets: U.brands.map((b) => b.id), order: 'alpha' }); U.draft.queue = order.map(s); T.saveDraft(); location.hash = '#/u/' + window.__test.U.id + '/draft'; T.render(); });
  await page.waitForSelector('#dcard');
  await drag(-140, 5); // Jey -> Raw
  await drag(140, 5);  // Jimmy -> right zone
  const rightName = (await T((id) => window.__test.U.brands.find((b) => b.id === id).name, await zoneBrand('right')));
  await page.click('[data-a=dRosters]'); await page.waitForSelector('#drq'); await page.waitForTimeout(450);
  let sheetTxt = (await page.innerText('#sheet')).toLowerCase();
  ok(sheetTxt.includes('rostery w drafcie') && sheetTxt.includes('jey uso') && sheetTxt.includes('przydzieleni w tym drafcie'), 'Rostery button opens the sheet listing drafted wrestlers');
  await page.screenshot({ path: shots + '/17b_draft_rostery_arkusz.png' });
  await page.click('.rtabs .pill >> text="' + rightName.replace(/^./, (c) => c) + '"').catch(async () => { await page.click('.rtabs .pill >> nth=1'); }); await page.waitForTimeout(150);
  sheetTxt = (await page.innerText('#sheet')).toLowerCase(); ok(sheetTxt.includes('jimmy uso') && !sheetTxt.includes('jey uso'), 'switching the roster tab shows that roster\'s drafted wrestlers (Jimmy on ' + rightName + ')');
  await page.fill('#drq', 'zzzz'); await page.waitForTimeout(100); ok(((await page.innerText('#sheet')).toLowerCase()).includes('brak wyników'), 'search in the sheet');
  await page.fill('#drq', 'Jimm'); await page.waitForTimeout(100); ok(((await page.innerText('#sheet')).toLowerCase()).includes('jimmy uso'), 'search finds the wrestler');
  await page.fill('#drq', ''); await page.waitForTimeout(100);
  ok(((await page.innerText('#sheet')).toLowerCase()).toLowerCase().includes('spoza puli'), 'existing members from outside the pool are listed');
  await page.click('#sheet [data-a=closeSheet] >> nth=1').catch(async () => {}); await page.waitForTimeout(300);
  if (await page.$('#drq')) { await page.keyboard.press('Escape'); }
  // close via the back button (history) is how Android closes sheets
  if (await page.$('#drq')) { await page.goBack(); await page.waitForTimeout(300); }
  ok(!(await page.$('#drq')) && !!(await page.$('#dcard')), 'sheet closes quickly and the draft continues');
  // list icon on a roster zone opens that roster
  await page.click('.dz-left .dlist'); await page.waitForSelector('#drq'); await page.waitForTimeout(400);
  ok(((await page.innerText('#sheet')).toLowerCase()).includes('jey uso'), 'small list icon on the Raw zone opens Raw\'s list');
  await page.goBack(); await page.waitForTimeout(300);
  ok((await T(() => Object.keys(window.__test.U.draft.assign).length)) === 2, 'tapping the icon did not draft anybody');
  await drag(-140, 5); ok((await T(() => Object.keys(window.__test.U.draft.assign).length)) === 3, 'swiping still works after using the sheet');
  // ---------- 3. team cards ----------
  await T(() => { const T = window.__test; T.U.draft = null; T.saveDraft(); location.hash = '#/u/' + window.__test.U.id + '/roster'; });
  await page.waitForTimeout(300); await page.click('.draftbtn'); await page.waitForSelector('.dpbtns');
  ok(!!(await page.$('[data-a-change=dpTogether]')), 'pool screen has the "Tag teamy jako jedna karta" toggle');
  await page.fill('.search', 'Uso'); await page.waitForTimeout(150); await page.click('[data-a=dpAll]');
  await page.fill('.search', 'New Day'); await page.waitForTimeout(50);
  for (const n of ['Kofi', 'Xavier']) { await page.fill('.search', n); await page.waitForTimeout(120); await page.click('[data-a=dpAll]'); }
  await page.fill('.search', 'Gunther'); await page.waitForTimeout(120); await page.click('[data-a=dpAll]');
  await page.fill('.search', 'CM Punk'); await page.waitForTimeout(120); await page.click('[data-a=dpAll]');
  await page.click('[data-a-change=dpTogether]'); await page.waitForTimeout(150);
  ok(await page.isChecked('[data-a-change=dpTogether]'), 'toggle can be switched on');
  await page.click('[data-a=dpGo]'); await page.waitForSelector('#dcard');
  const q = await T(() => window.__test.U.draft.queue.map((k) => Array.isArray(k) ? k.length : 1));
  ok(q.length === 4 && q.filter((n) => n === 2).length === 2, 'pool of 6 wrestlers becomes 4 cards (2 team cards + 2 singles): ' + JSON.stringify(q));
  // move a team card to the front for a deterministic check
  await T(() => { const T = window.__test; const d = T.U.draft; d.queue = d.queue.filter((k) => Array.isArray(k)).concat(d.queue.filter((k) => !Array.isArray(k))); T.saveDraft(); location.hash = '#/u/' + window.__test.U.id + '/draft'; T.render(); });
  await page.waitForTimeout(150);
  const cardTxt = (await page.innerText('#dcard')).toLowerCase(); ok((await page.$('.teamcard')) && /usos|new day/.test(cardTxt) && cardTxt.includes('karta teamu'), 'team card shows the team name and members: ' + cardTxt.replace(/\n/g, ' | ').slice(0, 90));
  await page.waitForTimeout(300); await page.screenshot({ path: shots + '/17c_draft_karta_teamu.png' });
  const firstTeam = await T(() => window.__test.U.draft.queue[0].slice());
  await drag(-140, 5);
  let as = await T(() => JSON.parse(JSON.stringify(window.__test.U.draft.assign)));
  ok(firstTeam.every((id) => as[id] === RAW.id), 'swiping a team card sends all members to the same roster');
  ok(((await page.innerText('#dcount')).toLowerCase()).startsWith('2/'), 'progress counts wrestlers (' + ((await page.innerText('#dcount')).toLowerCase()) + ')');
  await page.click('[data-a=dUndo]'); await page.waitForTimeout(150);
  as = await T(() => JSON.parse(JSON.stringify(window.__test.U.draft.assign))); ok(Object.keys(as).length === 0 && JSON.stringify(await T(() => window.__test.U.draft.queue[0])) === JSON.stringify(firstTeam), 'undo returns the whole team card');
  await page.click('[data-a=dSkip]'); await page.waitForTimeout(150);
  ok(JSON.stringify(await T(() => window.__test.U.draft.queue[window.__test.U.draft.queue.length - 1])) === JSON.stringify(firstTeam), 'skip moves the whole team card to the end');
  await page.click('[data-a=dUndo]'); await page.waitForTimeout(150);
  // touch swipe of a team card via CDP
  const cdp = await ctx.newCDPSession(page); const b5 = await page.locator('#dcard').boundingBox(); const sx = b5.x + b5.width / 2, sy = b5.y + b5.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: sx, y: sy }] });
  for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: sx + i * 18, y: sy }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(500);
  as = await T(() => JSON.parse(JSON.stringify(window.__test.U.draft.assign))); const rb = await zoneBrand('right');
  ok(firstTeam.every((id) => as[id] === rb), 'touch swipe right drafts the team card to the right roster');
  // finish and apply
  while (await page.$('#dcard')) { await page.click('.dz-left'); await page.waitForTimeout(420); }
  await page.waitForSelector('[data-a=dApply]'); ok(((await page.innerText('main')).toLowerCase()).toLowerCase().includes('podsumowanie'), 'summary reached with team cards');
  await page.click('[data-a=dApply]'); await page.waitForTimeout(400);
  const fin = await T((t) => t.map((id) => window.__test.U.superstars.find((s) => s.id === id).brandId), firstTeam); ok(fin.every((b) => b === rb), 'applied draft keeps team members on the same roster');
  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
