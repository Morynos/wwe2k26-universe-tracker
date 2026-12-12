const { chromium } = require('playwright-core'); const path = require('path'); const fs = require('fs');
const root = path.join(__dirname, '..'); const url = 'file://' + path.join(root, 'www/index.html');
const shots = path.join(root, 'screenshots'); fs.mkdirSync(shots, { recursive: true });
const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); console.log('✔ ' + m); };
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, acceptDownloads: true, hasTouch: true });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('dialog', (d) => d.accept());
  await page.goto(url); await page.waitForSelector('.brandmark'); await page.addStyleTag({ content: '#toast{display:none!important}' });
  const mode = await page.evaluate(() => import('data:text/javascript,') && 0).catch(() => 0);
  await page.click('text=+ Nowe uniwersum'); await page.fill('[data-f=name]', 'Moje WWE'); await page.click('[data-a=fSave]');
  await page.waitForSelector('.weekbar'); ok((await page.innerText('main')).toLowerCase().includes('gale w tym tygodniu') || (console.log(errs, await page.innerText('body')), false), 'universe created, dashboard visible');
  const storeMode = await page.evaluate(() => document.body.innerText); 
  // open Raw
  await page.click('.show >> text=Raw'); await page.waitForSelector('.showhead');
  // add match CM Punk vs Gunther for WHC
  const addMatch = async (a, b, titleName, winnerIdx) => {
    await page.click('text=+ Dodaj walkę');
    for (const [i, n] of [[0, a], [1, b]]) { await page.click('[data-a=mPick][data-x="' + i + '"]'); await page.fill('#pq', n); await page.click('[data-a=pick] >> text="' + n + '"'); await page.click('[data-a=pdone]'); await page.waitForTimeout(80); }
    if (titleName) await page.click('[data-a=mTitle] >> text="' + titleName + '"');
    if (winnerIdx != null) await page.click('[data-a=mWin][data-x="' + winnerIdx + '"]');
    await page.click('[data-a=mFin] >> text=Pinfall'); await page.click('[data-a=mSave]'); await page.waitForTimeout(150);
  };
  await addMatch('CM Punk', 'Gunther', 'World Heavyweight Championship', 0);
  await addMatch('Seth Rollins', 'Bron Breakker', 'Intercontinental Championship', null);
  await page.click('.match >> nth=1 >> .side >> nth=1'); // quick winner tap
  await page.waitForTimeout(200);
  let st = await page.evaluate(() => { const T = window.__test; const U = T.U; const t = (n) => U.titles.find((x) => x.name === n).id; const s = (n) => U.superstars.find((x) => x.name === n).id; return { whc: T.ST.champ(t('World Heavyweight Championship')).holders.map((id) => U.superstars.find((q) => q.id === id).name), ic: T.ST.champ(t('Intercontinental Championship')).holders.map((id) => U.superstars.find((q) => q.id === id).name), punk: T.ST.rec[s('CM Punk')].w, gun: T.ST.rec[s('Gunther')].l }; });
  ok(st.whc[0] === 'CM Punk' && st.ic[0] === 'Bron Breakker' && st.punk === 1 && st.gun === 1, 'title changes recorded (WHC: CM Punk, IC: Bron Breakker via quick tap)');
  await page.screenshot({ path: shots + '/04_gala_karta_walk.png' });
  // open editor screenshot
  await page.click('[data-a=editMatch] >> nth=0'); await page.waitForTimeout(150); await page.screenshot({ path: shots + '/05_wpisywanie_wyniku.png' });
  // edit past result: Gunther wins instead
  await page.click('[data-a=mWin][data-x="1"]'); await page.click('[data-a=mSave]'); await page.waitForTimeout(200);
  st = await page.evaluate(() => { const T = window.__test; const U = T.U; const t = (n) => U.titles.find((x) => x.name === n).id; const s = (n) => U.superstars.find((x) => x.name === n).id; const c = T.ST.champ(t('World Heavyweight Championship')); return { whc: c && c.holders.map((id) => U.superstars.find((q) => q.id === id).name), punk: T.ST.rec[s('CM Punk')], gun: T.ST.rec[s('Gunther')] }; });
  ok(st.whc[0] === 'Gunther' && st.punk.w === 0 && st.punk.l === 1 && st.gun.w === 1 && st.gun.streak === 'W1', 'editing past result recalculated stats and title');
  // next week, defense
  await page.click('[data-a=back]'); await page.waitForSelector('.weekbar'); await page.click('text=Następny tydzień ›'); await page.click('.show >> text=Raw');
  await addMatch('Gunther', 'Sheamus', 'World Heavyweight Championship', 0);
  // rivalry
  await page.click('.tabs >> text=Rywalizacje'); await page.click('text=+ Nowa rywalizacja'); await page.fill('[data-f=name]', 'Walka o złoto');
  for (const [i, n] of [[0, 'CM Punk'], [1, 'Gunther']]) { await page.click('[data-a=rPick][data-x="' + i + '"]'); await page.fill('#pq', n); await page.click('[data-a=pick] >> text="' + n + '"'); await page.click('[data-a=pdone]'); await page.waitForTimeout(100); }
  await page.click('[data-a=rAdd]'); await page.click('[data-a=rPick][data-x="2"]'); await page.fill('#pq', 'Seth'); await page.click('[data-a=pick] >> text="Seth Rollins"'); await page.click('[data-a=pdone]'); await page.waitForTimeout(100);
  await page.click('[data-a=fSave]'); await page.waitForTimeout(150);
  await page.click('.riv'); await page.fill('#logtxt', 'Punk zaatakował Gunthera po walce na Raw.'); await page.click('[data-a=addLog]'); await page.waitForTimeout(150);
  ok((await page.innerText('main')).toLowerCase().includes('walki między stronami (1)'), 'rivalry with 3 sides auto-links matches');
  await page.screenshot({ path: shots + '/07_rywalizacja.png' });
  await page.click('[data-a=back]'); await page.waitForTimeout(100); await page.screenshot({ path: shots + '/06b_rywalizacje_lista.png' });
  // titles
  await page.click('.tabs >> text=Pasy'); await page.waitForTimeout(100); await page.screenshot({ path: shots + '/06_pasy.png' });
  await page.click('.tcard >> text=World Heavyweight Championship'); await page.waitForTimeout(100);
  ok((await page.innerText('main')).toLowerCase().includes('historia panowań (1)') && (await page.innerText('main')).includes('1 obron'), 'reign history: Gunther 1 reign, 1 defense');
  await page.screenshot({ path: shots + '/06c_historia_panowan.png' });
  // roster + profile
  await page.click('.tabs >> text=Roster'); await page.waitForTimeout(100); await page.screenshot({ path: shots + '/02_roster.png' });
  await page.fill('.search', 'Gunther'); await page.waitForTimeout(100); await page.click('.srow >> text=Gunther'); await page.waitForTimeout(100);
  await page.screenshot({ path: shots + '/03_profil_zawodnika.png' });
  // bulk move
  await page.click('.tabs >> text=Roster'); await page.fill('.search', 'Uso'); await page.click('[data-a=selOn]'); await page.click('[data-a=selAll]'); await page.click('[data-a=bulkMove]');
  await page.selectOption('[data-f=brandId]', { label: 'SmackDown' }); await page.click('[data-a=fSave]'); await page.waitForTimeout(150);
  const moved = await page.evaluate(() => { const U = window.__test.U; const sd = U.brands.find((b) => b.name === 'SmackDown').id; return U.superstars.filter((s) => /Uso/.test(s.name)).every((s) => s.brandId === sd); });
  ok(moved, 'bulk brand move works');
  await page.fill('.search', '');
  // calendar
  await page.click('.tabs >> text=Kalendarz'); await page.waitForTimeout(100); await page.screenshot({ path: shots + '/08_kalendarz.png' });
  await page.click('.tabs >> text=Pulpit'); await page.waitForTimeout(100); await page.screenshot({ path: shots + '/01_pulpit.png' });
  await page.screenshot({ path: shots + '/01b_pulpit_caly.png', fullPage: false });
  // settings + export
  await page.click('[aria-label=Ustawienia]'); await page.waitForTimeout(100); await page.screenshot({ path: shots + '/09_ustawienia_kopia.png' });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('text=Eksportuj to uniwersum (JSON)')]);
  const fpath = path.join('/tmp', dl.suggestedFilename()); await dl.saveAs(fpath); const json = fs.readFileSync(fpath, 'utf8');
  ok(JSON.parse(json).universes[0].shows.length >= 2, 'export JSON downloaded: ' + dl.suggestedFilename());
  // reload persistence check
  await page.reload(); await page.waitForTimeout(400); await page.addStyleTag({ content: '#toast{display:none!important}' });
  ok(await page.evaluate(() => !!window.__test.U && window.__test.U.name === 'Moje WWE'), 'data persisted after reload (storage)');
  // delete universe then import
  await page.click('[aria-label=Ustawienia]'); await page.click('text=Usuń to uniwersum'); await page.waitForSelector('.brandmark');
  ok((await page.innerText('main')).includes('Nie masz jeszcze'), 'universe deleted');
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('text=Importuj kopię (JSON)')]); await fc.setFiles(fpath);
  await page.waitForSelector('.weekbar'); await page.waitForTimeout(300);
  st = await page.evaluate(() => { const T = window.__test; const U = T.U; const t = U.titles.find((x) => x.name === 'World Heavyweight Championship').id; const c = T.ST.champ(t); return { n: U.name, def: c.defenses, champ: U.superstars.find((q) => q.id === c.holders[0]).name, riv: U.rivalries.length }; });
  ok(st.n === 'Moje WWE' && st.champ === 'Gunther' && st.def === 1 && st.riv === 1, 'import round trip restores universe (champ Gunther, 1 defense, rivalry)');
  const storage = await page.evaluate(async () => { const m = await new Promise((r) => { const q = indexedDB.open('wwe2k26-universe-tracker'); q.onsuccess = () => r('indexeddb ok'); q.onerror = () => r('idb error'); }); return m; });
  ok(storage === 'indexeddb ok', 'IndexedDB works on file://');
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
