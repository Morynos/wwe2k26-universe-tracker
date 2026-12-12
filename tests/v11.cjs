// v1.1: Android back button everywhere, match form (crown, save & next, celebration), premium screens + screenshots/v11
const { chromium } = require('playwright-core'); const path = require('path'); const fs = require('fs');
const root = path.join(__dirname, '..'); const url = 'file://' + path.join(root, 'www/index.html'); const SS = path.join(root, 'screenshots/v11'); fs.mkdirSync(SS, { recursive: true });
let pass = 0; const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); pass++; console.log('✔ ' + m); };
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true })).newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); page.on('dialog', (d) => d.accept());
  const shot = async (n, hideToast = true) => { if (hideToast) await page.evaluate(() => document.getElementById('toast').classList.remove('on')); await page.waitForTimeout(450); await page.screenshot({ path: path.join(SS, n + '.png') }); };
  const back = () => page.evaluate(() => window.__test.back());
  const hash = () => page.evaluate(() => location.hash);
  await page.goto(url); await page.waitForSelector('.welcome'); await shot('01_powitanie');
  await page.click('[data-a=quickU]'); await page.waitForSelector('#tour .ttip'); await shot('02_przewodnik');
  ok(await back() === 'tour' && !(await page.$('#tour')), 'back closes the guided tour first');
  // seed a lively universe
  await page.evaluate(() => { const T = window.__test, U = T.U, C = T.C; const pick = (n) => U.superstars.find((s) => s.name === n); let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const ids = U.superstars.filter((s) => s.brandId).map((s) => s.id); const star = ['Gunther', 'CM Punk', 'Cody Rhodes', 'Rhea Ripley', 'Jey Uso'].map(pick).filter(Boolean).map((s) => s.id); const w0 = U.current;
    for (let w = w0; w < w0 + 4; w++) for (const sl of C.slotsForWeek(U, w)) { if (w === w0 + 3 && sl.name !== 'Raw') continue; const sh = C.materialize(U, sl);
      if (w === w0) { const ts = U.titles.filter((t) => t.kind === 'title' && t.type !== 'tag' && sl.brandIds.includes(t.brandId)); ts.forEach((t, i) => { const pool = U.superstars.filter((s) => s.brandId === t.brandId && (/Women/.test(t.name) ? s.gender === 'f' : s.gender !== 'f')); const a = i === 0 && star[0] && U.superstars.find((s) => s.id === star[0]).brandId === t.brandId ? star[0] : pool[(i * 3) % pool.length].id, b = pool[(i * 3 + 1) % pool.length].id; sh.matches.push({ id: C.uid('m'), type: 'Singles', sides: [{ ids: [a] }, { ids: [b] }], titleIds: [t.id], result: { kind: 'win', side: 0 }, finish: 'Pinfall' }); }); }
      for (let i = 0; i < 5; i++) { const a = rnd() < .6 ? star[Math.floor(rnd() * star.length)] : ids[Math.floor(rnd() * ids.length)]; const b = ids[Math.floor(rnd() * ids.length)]; if (a === b) continue; sh.matches.push({ id: C.uid('m'), type: i === 4 ? 'Tag Team' : 'Singles', sides: [{ ids: [a] }, { ids: [b] }], titleIds: [], result: { kind: 'win', side: star.includes(a) && rnd() < .8 ? 0 : 1 }, finish: 'Pinfall' }); } }
    U.current = w0 + 3; U.rivalries.push({ id: C.uid('r'), name: 'Walka o złoto', brandId: U.brands[0].id, stage: 'Budowanie', sides: [[star[0]], [star[1]]], log: [{ id: C.uid('l'), week: w0 + 1, text: 'Punk zaatakował Gunthera po walce.' }] }); });
  await page.evaluate(() => window.__test.importText(JSON.stringify({ app: 'wwe2k26-universe-tracker', version: 1, universes: [window.__test.U] })));
  await page.waitForTimeout(300); const id = await page.evaluate(() => window.__test.U.id); const B = '#/u/' + id;
  await page.evaluate((h) => { location.hash = h + '/home'; }, B); await page.evaluate(() => window.__test.render()); await page.waitForSelector('.herocard'); await shot('03_pulpit');
  // back: tabs -> home; deep -> previous; home double press exits
  await page.click('.tabs >> text=Roster'); await page.waitForSelector('.srow'); await shot('09_roster');
  await page.click('.srow >> text=Gunther'); await page.waitForSelector('.phero'); ok(await back() === 'back', 'back on a deep screen goes back'); await page.waitForTimeout(300); ok((await hash()).endsWith('/roster'), 'profile -> back returns to the roster');
  ok(await back() === 'home', 'back on a tab screen goes to the Pulpit'); await page.waitForTimeout(300); ok((await hash()).endsWith('/home'), 'tab -> back lands on the Pulpit');
  ok(await back() === 'armed' && (await page.innerText('#toast')).includes('Naciśnij ponownie, aby wyjść'), 'first back on the Pulpit shows "Naciśnij ponownie, aby wyjść"');
  ok(await back() === 'exit' && await page.evaluate(() => window.__exited === true), 'second back within 2 s exits the app');
  // sheets close on back, nested picker closes first
  await page.click('.herocard [data-a=openSlot]'); await page.waitForSelector('#sheet.on .sideed');
  await page.click('[data-a=mPick][data-x="0"]'); await page.waitForSelector('#pq'); ok(await back() === 'sheet', 'back with a picker open handled as sheet'); await page.waitForTimeout(300);
  ok(!(await page.$('#pq')) && !!(await page.$('#sheet.on .sideed')), 'back closes the nested picker but keeps the match form');
  // match form: pick, crown, save & next with celebration
  await page.click('[data-a=mPick][data-x="0"]'); await page.click('[data-a=pall][data-x="1"]').catch(() => {}); await page.fill('#pq', 'Gunther'); await page.click('[data-a=pick] >> text="Gunther"'); await page.waitForTimeout(150);
  await page.click('[data-a=mPick][data-x="1"]'); await page.click('[data-a=pall][data-x="1"]').catch(() => {}); await page.fill('#pq', 'CM Punk'); await page.click('[data-a=pick] >> text="CM Punk"'); await page.waitForTimeout(150);
  await page.click('[data-a=mWin][data-x="1"]'); await page.waitForTimeout(150); ok(!!(await page.$('.sideed.win .crown')), 'winner side shows a crown and glow'); await shot('04_walka_formularz');
  await page.click('[data-a=mTypePick]'); await page.waitForTimeout(250); await shot('05_typ_walki'); await back(); await page.waitForTimeout(250);
  ok(!!(await page.$('#sheet.on .sideed')), 'type picker closes on back, match form stays');
  await page.click('[data-a=mSaveNext]'); await page.waitForSelector('#fx'); await page.screenshot({ path: path.join(SS, '06_zapisano.png') }); ok((await page.innerText('#fx')).toLowerCase().includes('walka zapisana'), 'save shows the celebration with the winner');
  await page.waitForSelector('#sheet.on .sname.empty', { timeout: 3000 }); ok(true, '"Zapisz i dodaj kolejną" opens a fresh match form');
  ok(await back() === 'sheet', 'back closes the match form'); await page.waitForTimeout(300); ok(!(await page.$('#sheet.on')), 'no sheet left open');
  await page.waitForSelector('.match'); await shot('07_gala');
  // profile
  const gid = await page.evaluate(() => window.__test.U.superstars.find((s) => s.name === 'Gunther').id); await page.evaluate((h) => { location.hash = h; }, B + '/s/' + gid); await page.waitForSelector('.phero');
  ok(!!(await page.$('.phero .medal')) && !!(await page.$('.precord')), 'profile hero shows rank badge and record'); await shot('08_profil');
  await page.click('[data-a=ptab][data-x=h]'); await page.waitForTimeout(200); await shot('08b_profil_h2h');
  for (const [s, n] of [['cal', '10_kalendarz'], ['riv', '11_rywalizacje'], ['titles', '12_pasy'], ['rank', '13_ranking'], ['settings', '14_ustawienia']]) { await page.evaluate((h) => { location.hash = h; }, B + '/' + s); await page.waitForTimeout(300); await shot(n); }
  await page.click('[data-a=help] >> nth=0'); await page.waitForSelector('.faq'); await page.click('.faq summary'); await shot('15_pomoc'); await back(); await page.waitForTimeout(250); ok(!(await page.$('#sheet.on')), 'help sheet closes on back');
  // draft
  await page.evaluate((h) => { location.hash = h; }, B + '/draft'); await page.waitForSelector('[data-a=dpAll]'); await page.click('[data-a=dpAll]'); await page.waitForTimeout(200); await shot('16_draft_pula');
  await page.click('[data-a=dpGo]'); await page.waitForSelector('#dcard'); ok(!!(await page.$('#dcard .dmono')), 'draft card renders as a trading card'); await shot('17_draft_karta');
  for (let i = 0; i < 6; i++) { await page.click('.dz >> nth=' + (i % 2)); await page.waitForTimeout(420); } await shot('17b_draft_po_kilku');
  await page.click('[data-a=dFinish]'); await page.waitForTimeout(400); await shot('18_draft_podsumowanie'); await page.click('[data-a=dCancel]'); await page.waitForTimeout(300);
  ok(errs.length === 0, 'no page errors ' + errs.join(' | ')); console.log('pass', pass); await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
