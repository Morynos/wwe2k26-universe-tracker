// v0.2 -> v0.3 in-place upgrade (needs tag v0.2: git fetch --tags)
const { chromium } = require('playwright-core'); const path = require('path'); const fs = require('fs'); const { execSync } = require('child_process');
const root = path.join(__dirname, '..'); const dir = '/tmp/upg02'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); console.log('✔ ' + m); };
fs.writeFileSync(dir + '/index.html', execSync('git show v0.2:www/index.html', { cwd: root, maxBuffer: 1 << 26 }));
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('dialog', (d) => d.accept());
  await page.goto('file://' + dir + '/index.html'); await page.waitForSelector('.brandmark');
  await page.click('text=+ Nowe uniwersum'); await page.fill('[data-f=name]', 'Uniwersum v0.2'); await page.click('[data-a=fSave]'); await page.waitForSelector('.weekbar');
  await page.click('.show >> text=NXT'); await page.waitForSelector('.showhead');
  const nx = await page.evaluate(() => { const U = window.__test.U; const n = U.brands.find((b) => b.name === 'NXT'); return U.superstars.filter((s) => s.brandId === n.id).slice(0, 2).map((s) => s.name); });
  await page.click('text=+ Dodaj walkę');
  for (const [i, n] of [[0, nx[0]], [1, nx[1]]]) { await page.click('[data-a=mPick][data-x="' + i + '"]'); await page.fill('#pq', n); await page.click('[data-a=pick] >> text="' + n + '"'); await page.waitForTimeout(150); }
  await page.click('[data-a=mRivPick]'); await page.click('.lrow >> text=Nowa rywalizacja'); await page.waitForTimeout(150);
  await page.click('[data-a=mWin][data-x="0"]'); await page.click('[data-a=mSave]'); await page.waitForTimeout(250);
  const before = await page.evaluate(async () => { await window.__test.flush(); const U = window.__test.U; return { schema: U.schema, matches: U.shows.flatMap((s) => s.matches).length, sup: U.superstars.length, riv: U.rivalries.length, rivId: U.shows.flatMap((s) => s.matches)[0].rivalryId, brands: U.brands.length }; });
  ok(before.schema === 2 && before.matches === 1 && before.riv === 1 && !!before.rivId, 'v0.2 data created (schema 2, match linked to rivalry)');
  await page.waitForTimeout(600); fs.copyFileSync(path.join(root, 'www/index.html'), dir + '/index.html');
  await page.reload(); await page.waitForSelector('.showhead'); await page.waitForTimeout(300);
  const after = await page.evaluate(() => { const T = window.__test; const U = T.U; const m = U.shows.flatMap((s) => s.matches)[0]; return { schema: U.schema, matches: U.shows.flatMap((s) => s.matches).length, sup: U.superstars.length, riv: U.rivalries.length, rivId: m.rivalryId, retired: U.retired.length, draft: U.draft, w: T.ST.rec[m.sides[0].ids[0]].w, brands: U.brands.length }; });
  ok(after.schema === 3 && after.matches === 1 && after.sup === before.sup && after.riv === 1 && after.rivId === before.rivId && after.w === 1 && after.retired === 0 && after.draft === null, 'v0.2 data migrated to schema 3 without loss (matches, rivalry link, roster)');
  await page.click('.tabs >> text=Roster'); await page.click('.draftbtn'); await page.waitForSelector('.dpbtns'); ok((await page.locator('[data-a=dpTog]').count()) > 100, 'draft available on migrated data');
  await page.click('[aria-label=Ustawienia]'); await page.click('[data-a=editBrand] >> text=NXT'); await page.click('[data-a=fDel]'); await page.waitForSelector('[data-bd=mv]'); await page.click('[data-a=bdGo]'); await page.waitForTimeout(400);
  const fin = await page.evaluate(() => { const T = window.__test; const U = T.U; return { brands: U.brands.length, kept: U.shows.flatMap((s) => s.matches).length, w: T.ST.rec[U.shows.flatMap((s) => s.matches)[0].sides[0].ids[0]].w }; });
  ok(fin.brands === 2 && fin.kept === 1 && fin.w === 1, 'brand deletion works on upgraded data, record intact');
  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
