// Showcase screenshots for README/screenshots/v1 (Pulpit with champions + pending show)
const { chromium } = require('playwright-core'); const path = require('path');
const root = path.join(__dirname, '..'); const url = 'file://' + path.join(root, 'www/index.html'); const SS = path.join(root, 'screenshots/v1');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true })).newPage();
  page.on('dialog', (d) => d.accept()); await page.addStyleTag await page.goto(url); await page.waitForSelector('.welcome');await page.goto(url); await page.waitForSelector('.welcome'); 0; await page.goto(url); await page.waitForSelector('.welcome'); await page.click('[data-a=quickU]'); await page.waitForSelector('.herocard');
  await page.evaluate(() => { const T = window.__test, U = T.U, C = T.C; const pick = (n) => U.superstars.find((s) => s.name === n); let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const ids = U.superstars.filter((s) => s.brandId).map((s) => s.id); const star = ['Gunther', 'CM Punk', 'Cody Rhodes', 'Rhea Ripley', 'Jey Uso'].map(pick).filter(Boolean).map((s) => s.id);
    const w0 = U.current;
    for (let w = w0; w < w0 + 4; w++) for (const sl of C.slotsForWeek(U, w)) { if (w === w0 + 3 && sl.name !== 'Raw') continue; const sh = C.materialize(U, sl);
      if (w === w0) { const ts = U.titles.filter((t) => t.kind === 'title' && t.type !== 'tag' && sl.brandIds.includes(t.brandId)); ts.forEach((t, i) => { const pool = U.superstars.filter((s) => s.brandId === t.brandId && (/Women/.test(t.name) ? s.gender === 'f' : s.gender !== 'f')); const a = pool[(i * 3) % pool.length].id, b = pool[(i * 3 + 1) % pool.length].id; sh.matches.push({ id: C.uid('m'), type: 'Singles', sides: [{ ids: [a] }, { ids: [b] }], titleIds: [t.id], result: { kind: 'win', side: 0 }, finish: 'Pinfall' }); }); }
      for (let i = 0; i < 5; i++) { const a = rnd() < .6 ? star[Math.floor(rnd() * star.length)] : ids[Math.floor(rnd() * ids.length)]; const b = ids[Math.floor(rnd() * ids.length)]; if (a === b) continue; sh.matches.push({ id: C.uid('m'), type: 'Singles', sides: [{ ids: [a] }, { ids: [b] }], titleIds: [], result: { kind: 'win', side: star.includes(a) && rnd() < .85 ? 0 : 1 }, finish: 'Pinfall' }); } }
    U.current = w0 + 3; U.rivalries.push({ id: C.uid('r'), name: 'Walka o złoto', brandId: U.brands[0].id, stage: 'Budowanie', sides: [[star[0]], [star[1]]], log: [] }); });
  await page.evaluate(() => window.__test.importText(JSON.stringify({ app: 'wwe2k26-universe-tracker', version: 1, universes: [window.__test.U] })));
  await page.waitForTimeout(300); await page.evaluate(() => { location.hash = '#/u/' + window.__test.U.id + '/home'; }); await page.waitForSelector('.herocard'); await page.addStyleTag({ content: '#toast{display:none!important}' }); await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(SS, '02_pulpit.png') });
  await page.evaluate(() => { document.querySelector('.scr').scrollTop = 520; }); await page.waitForTimeout(300); await page.screenshot({ path: path.join(SS, '02b_pulpit_ranking.png') });
  for (const [s, n] of [['titles', '03_pasy'], ['rank', '04_ranking']]) { await page.evaluate((s) => { location.hash = '#/u/' + window.__test.U.id + '/' + s; }, s); await page.waitForTimeout(600); await page.screenshot({ path: path.join(SS, n + '.png') }); }
  const tid = await page.evaluate(() => window.__test.U.titles[0].id); await page.evaluate((t) => { location.hash = '#/u/' + window.__test.U.id + '/t/' + t; }, tid); await page.waitForTimeout(600); await page.screenshot({ path: path.join(SS, '13_pas.png') });
  await page.evaluate(() => { location.hash = '#/u/' + window.__test.U.id + '/draft'; }); await page.waitForTimeout(600); await page.screenshot({ path: path.join(SS, '14_draft.png') });
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
