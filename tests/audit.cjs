// Phase 1 audit walk-through: first-time user, 412x915, screenshots into docs/audit/
const { chromium } = require('playwright-core'); const path = require('path'); const fs = require('fs');
const root = path.join(__dirname, '..'); const url = 'file://' + path.join(root, 'www/index.html'); const out = process.argv[2] || path.join(root, 'docs/audit'); fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); }); page.on('dialog', (d) => { console.log('DIALOG:', d.message().slice(0, 120)); d.accept(); });
  let n = 0; const shot = async (name) => { await page.waitForTimeout(450); await page.screenshot({ path: path.join(out, String(++n).padStart(2, '0') + '_' + name + '.png') }); };
  const t0 = Date.now(); await page.goto(url); await page.waitForSelector('#app *'); console.log('first paint ms', Date.now() - t0);
  await shot('pierwsze_uruchomienie');
  const go = async (sel) => { await page.click(sel); await page.waitForTimeout(150); };
  if (await page.$('text=+ Nowe uniwersum')) { await go('text=+ Nowe uniwersum'); await shot('nowe_uniwersum_formularz'); await page.fill('[data-f=name]', 'Audyt'); await go('[data-a=fSave]'); }
  await page.waitForSelector('.weekbar'); await shot('pulpit_po_utworzeniu');
  await go('.show >> text=Raw'); await shot('gala_pusta');
  await go('text=+ Dodaj walkę'); await shot('nowa_walka_pusta');
  await page.click('[data-a=mPick][data-x="0"]'); await page.waitForSelector('#pq'); await shot('wybor_zawodnika');
  await page.fill('#pq', 'Gunther'); await page.click('[data-a=pick] >> text="Gunther"'); await page.waitForTimeout(150);
  await page.click('[data-a=mPick][data-x="1"]'); await page.fill('#pq', 'CM Punk'); await page.click('[data-a=pick] >> text="CM Punk"'); await page.waitForTimeout(150);
  await page.click('[data-a=mTitle] >> text="World Heavyweight Championship"'); await page.click('[data-a=mWin][data-x="1"]'); await shot('walka_wypelniona');
  await go('[data-a=mSave]'); await shot('gala_z_walka');
  await go('[data-a=back]'); await go('.tabs >> text=Pasy'); await shot('pasy');
  await go('.tcard >> text=World Heavyweight Championship'); await shot('pas_szczegoly');
  await go('.tabs >> text=Rywalizacje'); await shot('rywalizacje_puste'); await go('text=+ Nowa rywalizacja'); await shot('rywalizacja_formularz'); await go('.shead [data-a=closeSheet]');
  await go('.tabs >> text=Ranking'); await shot('ranking');
  await go('.tabs >> text=Roster'); await shot('roster'); await go('.srow >> nth=0'); await shot('profil');
  await go('.tabs >> text=Roster'); await go('.draftbtn'); await shot('draft_pula');
  await go('.tabs >> text=Kalendarz'); await shot('kalendarz');
  await go('[aria-label=Ustawienia]'); await shot('ustawienia_gora'); await page.evaluate(() => { const s = document.querySelector('.scr'); s.scrollTop = 900; }); await shot('ustawienia_dol');
  await page.click('[data-a=editBrand] >> text=NXT'); await page.waitForTimeout(200); await shot('brand_edycja'); await page.click('[data-a=fDel]'); await shot('brand_usun');
  console.log('errors:', JSON.stringify(errs)); await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
