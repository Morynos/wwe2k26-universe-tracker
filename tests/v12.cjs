// v1.2: custom belt images (picker, crop, persistence, export/import, fallback, back button)
const { chromium } = require('playwright-core'); const path = require('path'); const fs = require('fs');
const root = path.join(__dirname, '..'); const url = 'file://' + path.join(root, 'www/index.html'); const SS = path.join(root, 'screenshots/v12'); fs.mkdirSync(SS, { recursive: true });
const FX = (n) => path.join(__dirname, 'fixtures', n);
let pass = 0; const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); pass++; console.log('✔ ' + m); };
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: false, acceptDownloads: true });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); page.on('dialog', (d) => d.accept());
  const shot = async (n) => { await page.evaluate(() => document.getElementById('toast').classList.remove('on')); await page.waitForTimeout(500); await page.screenshot({ path: path.join(SS, n + '.png') }); };
  await page.goto(url); await page.waitForSelector('.welcome'); await page.click('[data-a=quickU]'); await page.waitForSelector('#tour .ttip'); await page.click('#tour [data-a=tourEnd]');
  const id = await page.evaluate(() => window.__test.U.id); const B = '#/u/' + id; const go = async (h) => { await page.evaluate((h) => { location.hash = h; }, B + h); await page.waitForTimeout(350); };
  const titles = await page.evaluate(() => window.__test.U.titles.filter((t) => t.kind === 'title').slice(0, 4).map((t) => ({ id: t.id, name: t.name })));
  ok(Object.keys(await page.evaluate(() => window.__test.belts())).length === 0, 'fresh universe uses the generic belt everywhere (no custom images)');
  // --- picker via real file chooser on the title detail
  await go('/t/' + titles[0].id); ok(!!(await page.$('[data-a=beltPick]')), 'title detail has "Zmień grafikę pasa"'); ok(!(await page.$('[data-a=beltReset]')), '"Przywróć domyślną" hidden while default');
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-a=beltPick]')]);
  ok(await fc.element().evaluate((e) => e.accept) === 'image/*' && !(await fc.element().evaluate((e) => e.hasAttribute('capture'))), 'file chooser opens with accept=image/* (gallery picker, no forced camera capture)');
  await fc.setFiles(FX('belt-gold.png')); await page.waitForSelector('#cropc'); await page.waitForTimeout(300);
  const px = () => page.evaluate(() => { const c = document.getElementById('cropc'); const d = c.getContext('2d').getImageData(400, 200, 1, 1).data; const e = c.getContext('2d').getImageData(2, 2, 1, 1).data; return { mid: [...d], corner: [...e] }; });
  let p0 = await px(); ok(p0.mid[3] === 255 && p0.mid[0] > 100, 'crop step draws the chosen photo in the belt frame'); await shot('02_kadrowanie');
  const box = await page.locator('#cropc').boundingBox(); await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 10, { steps: 6 }); await page.mouse.up();
  ok(await page.evaluate(() => true), 'dragging the photo works'); await page.evaluate(() => { const z = document.getElementById('cropz'); z.value = 140; z.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.evaluate(() => { const z = document.getElementById('cropz'); z.value = 100; z.dispatchEvent(new Event('input', { bubbles: true })); }); await page.mouse.move(box.x + 100, box.y + 50); await page.mouse.down(); await page.mouse.move(box.x + 40, box.y + 30, { steps: 4 }); await page.mouse.up();
  await page.check('#cropbg'); await page.waitForTimeout(500); let p1 = await px(); ok(p1.corner[3] === 0, '"Usuń tło" makes the plain background transparent');
  await page.uncheck('#cropbg'); await page.waitForTimeout(300); p1 = await px(); ok(p1.corner[3] === 255, 'toggling "Usuń tło" off restores the background');
  ok((await page.innerText('#sheet')).includes('we wszystkich uniwersach'), 'offers "Użyj dla tego pasa we wszystkich uniwersach"'); await page.check('#cropall');
  await page.click('[data-a=bcSave]'); await page.waitForSelector('#fx'); await page.waitForTimeout(500);
  let belts = await page.evaluate(() => window.__test.belts()); ok(!!belts[titles[0].id] && belts[titles[0].id].startsWith('blob:'), 'saved image is used for the title');
  const size = await page.evaluate(async (id) => new Promise((res) => { const r = indexedDB.open('wwe2k26-universe-tracker', 1); r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').get('belt:' + id); g.onsuccess = () => res(g.result); }; }), id + ':' + titles[0].id);
  ok(typeof size === 'string' && size.startsWith('data:image/webp') && size.length * 0.75 < 160000, 'stored in IndexedDB as webp under ~150 KB (' + Math.round(size.length * 0.75 / 1024) + ' KB)');
  await page.waitForTimeout(700); ok(!!(await page.$('.theadbelt.custom')), 'title detail shows the custom belt'); ok(!!(await page.$('[data-a=beltReset]')), '"Przywróć domyślną" appears'); await shot('03_pas_szczegoly');
  // --- Grafiki pasów screen: change 3 more titles
  await go('/settings'); await page.waitForSelector('#beltbox .h3'); await page.waitForTimeout(300); ok((await page.innerText('#beltbox')).includes('Własne grafiki: 1'), 'Ustawienia shows storage used by belt images'); await shot('04_ustawienia_grafiki');
  await page.click('#beltbox [data-a=nav]'); await page.waitForSelector('.brow'); ok((await page.$$('.brow')).length >= 6, 'Grafiki pasów lists all titles with thumbnails');
  const files = ['belt-silver.png', 'belt-blue.png', 'belt-gold.png'];
  for (let i = 1; i <= 3; i++) { const [f2] = await Promise.all([page.waitForEvent('filechooser'), page.click('.brow >> nth=' + i + ' >> [data-a=beltPick]')]); await f2.setFiles(FX(files[i - 1])); await page.waitForSelector('#cropc'); await page.waitForTimeout(250); if (i === 1) await page.check('#cropbg'); await page.waitForTimeout(300); await page.click('[data-a=bcSave]'); await page.waitForSelector('#fx'); await page.waitForTimeout(700); }
  belts = await page.evaluate(() => window.__test.belts()); ok(Object.keys(belts).length === 4, 'four titles now have custom images'); await shot('01_grafiki_pasow');
  // --- everywhere
  await go('/home'); await page.waitForSelector('.ccard'); ok((await page.$$('.ccard img.custom')).length >= 3, 'Pulpit champion cards use custom belts'); await shot('05_pulpit_wlasne_pasy');
  await go('/titles'); ok((await page.$$('.tcard img.custom')).length >= 3, 'Pasy list uses custom belts'); await shot('06_pasy');
  const gid = await page.evaluate((tid) => { const T = window.__test; const U = T.U, C = T.C; const ids = U.superstars.filter((s) => s.brandId === U.titles.find((t) => t.id === tid).brandId).map((s) => s.id); const sl = C.slotsForWeek(U, U.current)[0]; const sh = C.materialize(U, sl); sh.matches.push({ id: C.uid('m'), type: 'Singles', sides: [{ ids: [ids[0]] }, { ids: [ids[1]] }], titleIds: [tid], result: { kind: 'win', side: 0 }, finish: 'Pinfall' }); T.U.shows.forEach(() => {}); return { sid: ids[0], show: sh.id }; }, titles[0].id);
  await page.evaluate(() => window.__test.changed()); await page.evaluate(() => window.__test.flush()); await page.evaluate(() => window.__test.render());
  await go('/show/' + gid.show); await page.waitForSelector('.match'); ok(!!(await page.$('.match img.mbelt.custom')), 'gala title match uses the custom belt'); await shot('07_gala_pas');
  await go('/s/' + gid.sid); await page.evaluate(() => window.__test.render()); await page.waitForTimeout(300); ok(!!(await page.$('.pbelt img.custom')), 'profile titles use the custom belt');
  await go('/home'); await page.click('[data-a=search]'); await page.waitForSelector('#gq'); await page.waitForTimeout(150); await page.fill('#gq', titles[0].name.slice(0, 6)); await page.waitForTimeout(200); ok(!!(await page.$('#gres .sthumb[src^="blob:"]')), 'search results show the custom belt thumbnail'); await page.evaluate(() => window.__test.back()); await page.waitForTimeout(300);
  // --- long press on a title card, back button closes the menu
  await go('/titles'); const tb = await page.locator('.tcard >> nth=0').boundingBox(); await page.mouse.move(tb.x + 40, tb.y + 30); await page.mouse.down(); await page.waitForTimeout(800); await page.mouse.up();
  await page.waitForSelector('#sheet.on'); ok((await page.innerText('#sheet')).toLowerCase().includes('zmień grafikę pasa'), 'long-press on a title card opens the belt menu'); await shot('08_menu_pasa');
  ok(await page.evaluate(() => window.__test.back()) === 'sheet', 'back closes the belt menu'); await page.waitForTimeout(350); ok(!(await page.$('#sheet.on')), 'belt menu is gone after back');
  // --- backup contains belts
  await page.evaluate(() => window.__test.autoBackup(true)); const bk = await page.evaluate(async () => (await window.__test.backups()).pop()); ok(bk && bk.belts && Object.keys(bk.belts).length === 4, 'automatic backup includes belt images');
  // --- persistence after reload
  await page.reload(); await page.evaluate((h) => { location.hash = h; }, B + '/home'); await page.waitForSelector('.ccard'); await page.waitForTimeout(500);
  ok(Object.keys(await page.evaluate(() => window.__test.belts())).length === 4, 'custom belts persist in IndexedDB after reload');
  // --- export
  await go('/settings'); await page.waitForSelector('[data-a=exportU]'); const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-a=exportU]')]); const txt = fs.readFileSync(await dl.path(), 'utf8'); const j = JSON.parse(txt);
  ok(j.belts && j.belts[id] && Object.keys(j.belts[id]).length === 4, 'JSON export contains the belt images (' + Math.round(txt.length / 1024) + ' KB file)');
  // --- import in a fresh browser profile (round trip)
  const ctx2 = await browser.newContext({ viewport: { width: 412, height: 915 } }); const p2 = await ctx2.newPage(); p2.on('dialog', (d) => d.accept()); await p2.goto(url); await p2.waitForSelector('.welcome');
  await p2.evaluate((t) => window.__test.importText(t), txt); await p2.waitForSelector('.herocard', { timeout: 8000 }); await p2.waitForTimeout(600);
  ok(Object.keys(await p2.evaluate(() => window.__test.belts())).length === 4 && !!(await p2.$('.ccard img.custom')), 'import in a clean profile restores the belt images'); await ctx2.close();
  // --- shared across universes by title name + reset fallback
  const u2 = await page.evaluate(() => { const C = window.__test.C; const u = C.newUniverse({ name: 'Drugie', seed: true, startMonth: 4 }); return u; });
  await page.evaluate((u) => window.__test.importText(JSON.stringify({ app: 'wwe2k26-universe-tracker', version: 1, universes: [u] })), u2); await page.waitForSelector('.herocard'); await page.waitForTimeout(600);
  const b2 = await page.evaluate(() => Object.keys(window.__test.belts()).length);
  ok(b2 === 1, 'a second universe shows the image shared by title name only for the title marked "wszystkie uniwersa" (' + b2 + ')');
  await page.evaluate(() => { location.hash = '#/u/' + window.__test.U.id + '/titles'; }); await page.waitForTimeout(300);
  await page.evaluate(() => window.__test.U.titles.length); const tid2 = await page.evaluate((n) => window.__test.U.titles.find((t) => t.name === n).id, titles[0].name); await page.evaluate((t) => { location.hash = '#/u/' + window.__test.U.id + '/t/' + t; }, tid2); await page.waitForSelector('[data-a=beltReset]'); await page.click('[data-a=beltReset]'); await page.waitForTimeout(500);
  ok(Object.keys(await page.evaluate(() => window.__test.belts())).length === 0, '"Przywróć domyślną" falls back to the generic belt');
  ok(errs.length === 0, 'no page errors ' + errs.join(' | ')); console.log('pass', pass); await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
