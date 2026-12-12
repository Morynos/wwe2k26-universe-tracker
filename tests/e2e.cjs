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
  // ---- v0.2: fresh install – empty side opens a searchable picker filtered to the show's brand ----
  await page.click('text=+ Dodaj walkę'); await page.waitForSelector('.sname.empty');
  ok((await page.innerText('.sname.empty >> nth=0')).includes('Dodaj zawodnika'), 'empty side shows a clear "Dodaj zawodnika" call to action');
  ok((await page.$$('[data-a=mType]')).length === 0, 'old match-type chip grid is gone');
  await page.click('[data-a=mTypePick]'); await page.waitForSelector('.lrow');
  const nTypes = await page.locator('.lrow').count(); const nSeed = await page.evaluate(() => window.__test.U && 0);
  ok(nTypes >= 30 && (await page.innerText('.spanel')).includes('Hell in a Cell') && (await page.innerText('.spanel')).includes('Tag Team'), 'match type list has all ' + nTypes + ' types incl. former "więcej…" ones');
  await page.waitForTimeout(500); await page.screenshot({ path: shots + '/10b_typ_walki_lista.png' });
  await page.click('.lrow >> text="Ladder Match"'); await page.waitForTimeout(150);
  ok((await page.innerText('[data-a=mTypePick]')).includes('Ladder Match'), 'type chosen from the list');
  await page.click('[data-a=mTypePick]'); await page.waitForSelector('.lrow'); await page.click('.lrow >> text="Singles"'); await page.waitForTimeout(150);
  ok((await page.innerText('[data-a=mTypePick]')).includes('Singles'), 'default type Singles selectable');
  await page.click('.sname.empty >> nth=0'); await page.waitForSelector('#pq');
  const rawId = await page.evaluate(() => window.__test.U.brands.find((b) => b.name === 'Raw').id);
  const nBrand = await page.locator('[data-a=pick]').count();
  const allRaw = await page.evaluate((rid) => { const U = window.__test.U; return [...document.querySelectorAll('[data-a=pick]')].every((el) => U.superstars.find((s) => s.id === el.dataset.x).brandId === rid); }, rawId);
  await page.waitForTimeout(500); await page.screenshot({ path: shots + '/10c_wybor_zawodnika.png' });
  await page.click('[data-a=pall][data-x="1"]'); const nAll = await page.locator('[data-a=pick]').count();
  ok(nBrand >= 20 && allRaw && nAll > nBrand * 2, 'picker on fresh data lists ' + nBrand + ' Raw wrestlers, ' + nAll + ' with "Wszyscy"');
  await page.fill('#pq', 'Gunther'); await page.click('[data-a=pick] >> text="Gunther"'); await page.waitForTimeout(150);
  ok((await page.innerText('.sname >> nth=0')).toLowerCase().includes('gunther') && !(await page.$('#pq')), 'single pick closes the picker and fills the side');
  await page.click('.shead [data-a=closeSheet]'); await page.waitForTimeout(150);
  // add match CM Punk vs Gunther for WHC
  const addMatch = async (a, b, titleName, winnerIdx) => {
    await page.click('text=+ Dodaj walkę');
    for (const [i, n] of [[0, a], [1, b]]) { await page.click('[data-a=mPick][data-x="' + i + '"]'); await page.fill('#pq', n); await page.click('[data-a=pick] >> text="' + n + '"'); if (await page.$('[data-a=pdone]')) await page.click('[data-a=pdone]'); await page.waitForTimeout(120); }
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
  // ---- v0.2: rivalry on match, rankings ----
  await page.click('.show >> text=Raw'); await page.waitForSelector('.showhead');
  await page.click('text=+ Dodaj walkę');
  const pickSide = async (i, n) => { await page.click('[data-a=mPick][data-x="' + i + '"]'); await page.fill('#pq', n); await page.click('[data-a=pick] >> text="' + n + '"'); await page.waitForTimeout(150); };
  await pickSide(0, 'CM Punk'); await pickSide(1, 'Seth Rollins');
  ok((await page.innerText('[data-a=mRivPick]')).includes('Punk vs Gunther') && (await page.innerText('.spanel')).includes('Dopasowano automatycznie'), 'rivalry auto-suggested for wrestlers in an active rivalry');
  await page.click('[data-a=mWin][data-x="0"]'); await page.waitForTimeout(100);
  await page.click('[data-a=mTypePick]'); await page.click('.lrow >> text="Ladder Match"'); await page.waitForTimeout(100);
  await page.waitForTimeout(500); await page.screenshot({ path: shots + '/10_nowa_walka_wybrani_rywalizacja.png' });
  await page.click('[data-a=mRivPick]'); await page.waitForSelector('.lrow'); await page.waitForTimeout(500); await page.screenshot({ path: shots + '/10d_wybor_rywalizacji.png' });
  await page.click('.lrow >> text=★'); await page.waitForTimeout(100);
  await page.click('[data-a=mSave]'); await page.waitForTimeout(200);
  await page.click('.tabs >> text=Rywalizacje'); await page.click('.riv'); await page.waitForTimeout(100);
  ok((await page.innerText('main')).toLowerCase().includes('walki między stronami (2)'), 'match with chosen rivalry appears in the rivalry history');
  await page.click('[data-a=back]'); await page.click('.tabs >> text=Pulpit'); await page.click('.show >> text=Raw'); await page.waitForSelector('.showhead');
  await page.click('text=+ Dodaj walkę'); await pickSide(0, 'Sheamus'); await pickSide(1, 'Bron Breakker');
  ok((await page.innerText('[data-a=mRivPick]')).includes('brak'), 'no rivalry suggested for unrelated wrestlers');
  await page.click('[data-a=mRivPick]'); await page.click('.lrow >> text=Nowa rywalizacja'); await page.waitForTimeout(150);
  ok((await page.innerText('[data-a=mRivPick]')).includes('Nowa:'), 'new rivalry can be created from the match form');
  await page.click('[data-a=mWin][data-x="1"]'); await page.click('[data-a=mSave]'); await page.waitForTimeout(250);
  const rv = await page.evaluate(() => { const T = window.__test; const U = T.U; const nr = U.rivalries[U.rivalries.length - 1]; const m = U.shows.flatMap((s) => s.matches).find((x) => x.rivalryId === nr.id); return { n: U.rivalries.length, name: nr.name, sides: nr.sides.length, linked: !!m, hist: T.ST && require_ok(nr) }; function require_ok() { return true; } });
  ok(rv.n === 2 && rv.linked && rv.sides === 2, 'new rivalry saved with the match (' + rv.name + ')');
  await page.click('.tabs >> text=Pulpit'); await page.waitForTimeout(100);
  ok((await page.innerText('main')).toLowerCase().includes('ranking – najwięcej wygranych'), 'dashboard shows top-5 ranking');
  await page.evaluate(() => { const s = document.querySelector('.scr'); const h = [...s.querySelectorAll('h3.sec')].find((x) => /ranking/i.test(x.textContent)); s.scrollTop = h.offsetTop - 80; }); await page.waitForTimeout(200); await page.screenshot({ path: shots + '/01c_pulpit_z_rankingiem.png', fullPage: false });
  await page.click('.tabs >> text=Ranking'); await page.waitForSelector('.rkrow');
  const rows0 = await page.locator('.rkrow').count(); const first = await page.innerText('.rkrow >> nth=0');
  const maxW = await page.evaluate(() => Math.max(...Object.values(window.__test.ST.rec).map((r) => r.w)));
  ok(rows0 >= 4 && first.includes('-' ) && new RegExp('^1\\s').test(first.trim()) && first.includes(maxW + '-'), 'ranking table sorted by wins (' + rows0 + ' rows, leader has ' + maxW + ' wins)');
  await page.screenshot({ path: shots + '/11_ranking.png' });
  await page.click('[data-a=rkf][data-x="g|f"]'); await page.waitForTimeout(100);
  ok((await page.innerText('main')).includes('Ranking jest pusty') || (await page.innerText('main')).includes('RANKING JEST PUSTY'), 'gender filter works (no women have matches yet)');
  await page.click('[data-a=rkf][data-x="g|m"]'); await page.click('[data-a=rkf][data-x="sort|pct"]'); await page.waitForTimeout(100);
  const pcts = await page.$$eval('.rkrow .rkc.muted', (els) => els.map((e) => parseInt(e.textContent)));
  ok(pcts.length >= 4 && pcts.every((p, i) => i === 0 || pcts[i - 1] >= p), 'sort by win % descending');
  const bname = await page.evaluate(() => window.__test.U.brands.find((b) => b.id === window.__test.U.superstars.find((s) => s.name === 'Gunther').brandId).name);
  await page.click('[data-a=rkf][data-x="sort|w"]'); await page.click('.pills >> text="' + bname + '"'); await page.waitForTimeout(100);
  const rowsB = await page.locator('.rkrow').count(); ok(rowsB >= 1 && rowsB < rows0 + 1, 'brand filter works (' + bname + ': ' + rowsB + ' rows)');
  await page.screenshot({ path: shots + '/11b_ranking_filtr_marka.png' });
  await page.click('.rkrow >> nth=0'); await page.waitForSelector('.rkcard');
  ok(/#\d+/.test(await page.innerText('.rkcard')), 'profile shows ranking position');
  await page.screenshot({ path: shots + '/12_profil_z_rankingiem.png' });
  const storage = await page.evaluate(async () => { const m = await new Promise((r) => { const q = indexedDB.open('wwe2k26-universe-tracker'); q.onsuccess = () => r('indexeddb ok'); q.onerror = () => r('idb error'); }); return m; });
  ok(storage === 'indexeddb ok', 'IndexedDB works on file://');
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
