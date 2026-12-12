// v0.1 -> v0.2 in-place upgrade: same file, same browser storage. Needs the v0.1 build: git show v0.1:www/index.html
const { chromium } = require('playwright-core'); const path = require('path'); const fs = require('fs'); const { execSync } = require('child_process');
const root = path.join(__dirname, '..'); const dir = '/tmp/upg'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); console.log('✔ ' + m); };
fs.writeFileSync(dir + '/index.html', execSync('git show v0.1:www/index.html', { cwd: root, maxBuffer: 1 << 26 }));
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('dialog', (d) => d.accept());
  await page.goto('file://' + dir + '/index.html'); await page.waitForSelector('.brandmark');
  ok(!(await page.evaluate(() => window.__test.U && 1)), 'v0.1 build loaded (fresh profile)');
  await page.click('text=+ Nowe uniwersum'); await page.fill('[data-f=name]', 'Stare uniwersum'); await page.click('[data-a=fSave]'); await page.waitForSelector('.weekbar');
  await page.click('.show >> text=Raw'); await page.waitForSelector('.showhead');
  for (const [a, b, titleName] of [['CM Punk', 'Gunther', 'World Heavyweight Championship'], ['Seth Rollins', 'Bron Breakker', null]]) {
    await page.click('text=+ Dodaj walkę');
    for (const [i, n] of [[0, a], [1, b]]) { await page.click('[data-a=mPick][data-x="' + i + '"]'); await page.fill('#pq', n); await page.click('[data-a=pick] >> text="' + n + '"'); await page.click('[data-a=pdone]'); await page.waitForTimeout(80); }
    if (titleName) await page.click('[data-a=mTitle] >> text="' + titleName + '"');
    await page.click('[data-a=mWin][data-x="0"]'); await page.click('[data-a=mSave]'); await page.waitForTimeout(200);
  }
  await page.click('[data-a=back]'); await page.waitForSelector('.weekbar');
  const before = await page.evaluate(async () => { await window.__test.flush(); const U = window.__test.U; return { id: U.id, schema: U.schema, matches: U.shows.flatMap((s) => s.matches).length, sup: U.superstars.length, champ: window.__test.ST.champ(U.titles.find((t) => t.name === 'World Heavyweight Championship').id).holders.length }; });
  ok(before.schema === 1 && before.matches === 2, 'v0.1 data created (schema ' + before.schema + ', ' + before.matches + ' matches)');
  await page.waitForTimeout(600);
  // replace the file with the v0.2 build (what installing over the old app does) and reload in the same browser profile
  fs.copyFileSync(path.join(root, 'www/index.html'), dir + '/index.html');
  await page.reload(); await page.waitForSelector('.weekbar'); await page.evaluate(() => { location.hash = '#/'; }); await page.waitForSelector('.brandmark');
  ok((await page.innerText('main')).includes('Stare uniwersum'), 'old universe is listed after upgrade');
  await page.click('.ucard'); await page.waitForSelector('.weekbar');
  const after = await page.evaluate(() => { const T = window.__test; const U = T.U; const p = U.superstars.find((s) => s.name === 'CM Punk'); return { schema: U.schema, matches: U.shows.flatMap((s) => s.matches).length, sup: U.superstars.length, champ: U.superstars.find((s) => s.id === T.ST.champ(U.titles.find((t) => t.name === 'World Heavyweight Championship').id).holders[0]).name, punk: T.ST.rec[p.id].w }; });
  ok(after.schema === 2 && after.matches === 2 && after.sup === before.sup && after.champ === 'CM Punk' && after.punk === 1, 'data migrated without loss (schema 2, matches, roster, champion)');
  await page.click('.tabs >> text=Ranking'); await page.waitForSelector('.rkrow');
  ok(await page.locator('.rkrow').count() >= 4, 'ranking is built from old matches');
  await page.click('.tabs >> text=Pulpit'); await page.click('.show >> text=Raw'); await page.click('text=+ Dodaj walkę'); await page.waitForSelector('.sname.empty');
  await page.click('.sname.empty >> nth=0'); await page.waitForSelector('#pq'); ok((await page.locator('[data-a=pick]').count()) >= 20, 'picker works on migrated data');
  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
