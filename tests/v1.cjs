// v1.0: onboarding/quick start, hero, undo snackbar, search, help, auto backups, corrupted-storage recovery, stress perf + screenshots
const { chromium } = require('playwright-core'); const path = require('path'); const fs = require('fs');
const root = path.join(__dirname, '..'); const url = 'file://' + path.join(root, 'www/index.html'); const SS = path.join(root, 'screenshots/v1'); fs.mkdirSync(SS, { recursive: true });
let pass = 0; const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); pass++; console.log('✔ ' + m); };
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); page.on('dialog', (d) => d.accept());
  const shot = async (n) => { await page.waitForTimeout(500); await page.screenshot({ path: path.join(SS, n + '.png') }); };
  await page.goto(url); await page.waitForSelector('.welcome');
  ok((await page.innerText('main')).toLowerCase().includes('szybki start'), 'first launch shows welcome with quick start'); await shot('01_powitanie');
  await page.click('[data-a=quickU]'); await page.waitForSelector('.herocard'); await page.waitForSelector('#tour .ttip'); ok((await page.innerText('#tour')).includes('1/6'), 'guided tour starts after quick start'); await shot('15_przewodnik'); for (let i = 0; i < 5; i++) await page.click('#tour [data-a=tourNext]'); ok((await page.innerText('#tour')).includes('6/6'), 'tour walks all 6 steps'); await page.click('#tour [data-a=tourEnd]'); ok(!(await page.$('#tour')), 'tour closes');
  const brands = await page.evaluate(() => window.__test.U.brands.map((b) => b.name)); ok(brands.length === 2 && !brands.some((b) => /nxt/i.test(b)), 'quick start = RAW + SmackDown only (' + brands.join(', ') + ')');
  ok((await page.innerText('.herocard')).toLowerCase().includes('wpisz wyniki'), 'Pulpit hero shows next show + WPISZ WYNIKI');
  await page.click('.herocard [data-a=openSlot]'); await page.waitForSelector('#sheet.on'); ok((await page.innerText('#sheet')).toLowerCase().includes('nowa walka'), 'WPISZ WYNIKI opens the new match editor directly');
  await page.click('.shead [data-a=closeSheet]'); await page.waitForTimeout(200);
  // seed some results for nicer screens + stress universe
  await page.evaluate(() => { const T = window.__test; const U = T.U; const C = T.C; const ids = U.superstars.filter((s) => s.brandId).map((s) => s.id); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let w = U.current; w < U.current + 260; w++) for (const sl of C.slotsForWeek(U, w)) { const sh = C.materialize(U, sl); for (let i = 0; i < 5; i++) { const a = ids[Math.floor(rnd() * ids.length)]; let b = ids[Math.floor(rnd() * ids.length)]; if (a === b) continue; sh.matches.push({ id: C.uid('m'), type: 'Singles', sides: [{ ids: [a] }, { ids: [b] }], titleIds: [], result: { kind: 'win', side: rnd() < .5 ? 0 : 1 }, finish: 'Pinfall' }); } }
    U.current += 3; });
  const nm = await page.evaluate(() => window.__test.U.shows.reduce((a, s) => a + s.matches.length, 0)); ok(nm > 2500, 'stress universe generated: ' + nm + ' matches over 5 years');
  await page.evaluate(() => { window.__test.recalc && window.__test.recalc(); }); await page.evaluate(() => window.__test.importText(JSON.stringify({ app: 'wwe2k26-universe-tracker', version: 1, universes: [window.__test.U] })));
  await page.waitForTimeout(400); await page.evaluate(() => { location.hash = '#/u/' + window.__test.U.id + '/home'; });
  await page.waitForSelector('.herocard'); await shot('02_pulpit');
  const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const id = await page.evaluate(() => window.__test.U.id); const sid = await page.evaluate(() => window.__test.U.superstars[0].id); const shid = await page.evaluate(() => window.__test.U.shows.find((s) => s.matches.length).id);
  const res = {};
  for (const s of ['home', 'cal', 'roster', 'titles', 'rank', 'riv', 's/' + sid, 'show/' + shid, 'settings']) { const t = []; for (let i = 0; i < 3; i++) t.push(await page.evaluate((h) => window.__test.perf(h), '#/u/' + id + '/' + s)); res[s.split('/')[0]] = Math.round(t.sort((a, b) => a - b)[1]); }
  console.log('render ms @4x CPU:', JSON.stringify(res)); fs.writeFileSync(path.join(root, 'docs/perf-v1.json'), JSON.stringify({ matches: nm, cpuThrottle: 4, medianRenderMs: res }, null, 1));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  ok(Object.values(res).every((v) => v < 100), 'all screens render < 100 ms at 4x CPU throttle on stress universe');
  for (const [s, n] of [['titles', '03_pasy'], ['rank', '04_ranking'], ['roster', '05_roster'], ['cal', '06_kalendarz'], ['s/' + sid, '07_profil'], ['show/' + shid, '08_gala']]) { await page.evaluate((h) => { location.hash = h; }, '#/u/' + id + '/' + s); await shot(n); }
  // search
  await page.click('[data-a=search]'); await page.waitForSelector('#gq'); await page.waitForTimeout(100); await page.fill('#gq', 'gunth'); await page.waitForTimeout(150); console.log('GRES', (await page.innerText('#gres')).slice(0,200)); ok((await page.innerText('#gres')).includes('Gunther'), 'global search finds wrestlers'); await shot('09_szukaj');
  await page.fill('#gq', 'heavyweight'); await page.waitForTimeout(100); ok((await page.innerText('#gres')).toLowerCase().includes('heavyweight'), 'global search finds titles');
  await page.click('#gres [data-a=gsGo]'); await page.waitForTimeout(300); ok(page.url().includes('/t/'), 'search result navigates');
  // undo snackbar: delete a match
  await page.evaluate((h) => { location.hash = h; }, '#/u/' + id + '/show/' + shid); await page.waitForSelector('.match');
  const before = await page.evaluate(() => window.__test.U.shows.reduce((a, s) => a + s.matches.length, 0));
  await page.click('.match [data-a=editMatch], .match .ib >> nth=0'); await page.waitForSelector('[data-a=mDel]'); await page.click('[data-a=mDel]'); await page.waitForSelector('#toast.snack'); await shot('10_cofnij');
  ok(await page.evaluate(() => window.__test.U.shows.reduce((a, s) => a + s.matches.length, 0)) === before - 1, 'match deleted immediately, snackbar shown');
  await page.click('#toast [data-a=undo]'); await page.waitForTimeout(200); ok(await page.evaluate(() => window.__test.U.shows.reduce((a, s) => a + s.matches.length, 0)) === before, 'Cofnij restores the match');
  // backups
  await page.evaluate(() => window.__test.autoBackup(true)); await page.evaluate((h) => { location.hash = h; }, '#/u/' + id + '/settings'); await page.waitForSelector('#bkbox .h3');
  await page.waitForTimeout(300); ok((await page.innerText('#bkbox')).includes('Ostatnia kopia:') && !(await page.innerText('#bkbox')).includes('jeszcze brak'), 'settings show "Ostatnia kopia" with a backup');
  await page.evaluate(() => { document.querySelector('#bkbox').scrollIntoView(); }); await shot('11_kopie');
  await page.evaluate(() => { window.__test.U.name = 'Zmienione'; }); await page.click('#bkbox [data-a=bkRestore]'); await page.waitForTimeout(300); ok(await page.evaluate(() => window.__test.U.name) !== 'Zmienione', 'one-tap restore from auto backup');
  // tour replay from settings
  await page.click('[data-a=tour]'); await page.waitForSelector('#tour .ttip'); ok(true, 'tour can be replayed from Ustawienia'); await page.click('#tour [data-a=tourEnd]'); await page.evaluate((h) => { location.hash = h; }, '#/u/' + id + '/settings'); await page.waitForSelector('#bkbox');
  // help
  await page.click('[data-a=help] >> nth=0'); await page.waitForSelector('.faq'); ok((await page.$$('.faq')).length >= 8, 'Pomoc FAQ available'); await page.click('.faq summary'); await shot('12_pomoc'); await page.click('.shead [data-a=closeSheet]');
  // corrupted storage recovery
  await page.evaluate(() => window.__test.flush()); await page.waitForTimeout(300);
  await page.evaluate(async (id) => { await new Promise((res) => { const r = indexedDB.open('wwe2k26-universe-tracker', 1); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put({ garbage: true }, 'u:' + id); t.oncomplete = res; }; }); }, id);
  await page.reload(); await page.evaluate((id) => { location.hash = '#/u/' + id + '/home'; }, id); await page.waitForSelector('.herocard', { timeout: 8000 });
  ok(await page.evaluate(() => window.__test.U.shows.length > 100), 'corrupted save recovered from automatic backup');
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  console.log('pass', pass); await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
