// In-app updater: GitHub API is mocked; the native Android plugin is a stub (no emulator on this box).
const { chromium } = require('playwright-core'); const path = require('path'); const fs = require('fs');
const root = path.join(__dirname, '..'); const url = 'file://' + path.join(root, 'www/index.html'); const shots = path.join(root, 'screenshots');
const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); console.log('✔ ' + m); };
const rel = (tag, body) => ({ tag_name: tag, name: tag + ' – test', body, draft: false, html_url: 'https://github.com/Morynos/wwe2k26-universe-tracker/releases/tag/' + tag, assets: [{ name: 'wwe2k26-tracker-android.apk', browser_download_url: 'https://github.com/x/a.apk', size: 4130528 }, { name: 'wwe2k26-tracker-windows.zip', browser_download_url: 'https://github.com/x/w.zip', size: 177000 }] });
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const mk = async (opts = {}) => { const ctx = opts.ctx || await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true }); const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('dialog', (d) => d.accept()); page.errs = errs; return page; };
  let calls = 0; let payload = rel('v9.9', 'Nowości:\n- ranking\n- aktualizacje z poziomu aplikacji'); let fail = false;
  const route = async (page) => page.route('https://api.github.com/**', (r) => { calls++; if (fail) return r.abort(); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(payload) }); });
  // 1. web / Windows: dialog with notes and zip link, no APK install button
  let page = await mk(); await route(page); await page.goto(url); await page.waitForSelector('.brandmark');
  await page.evaluate(() => window.__test.checkUpdate(true)); await page.waitForSelector('#sheet.on');
  let txt = await page.innerText('#sheet');
  ok(txt.includes('Nowa wersja 9.9') && txt.includes('aktualizacje z poziomu aplikacji') && txt.includes('Masz teraz 1.2.0'), 'web: dialog shows new version and Polish release notes');
  const href = await page.getAttribute('#sheet a.primary', 'href'); ok(href === 'https://github.com/x/w.zip' && !(await page.$('[data-a=updGo]')), 'web: offers the Windows zip link instead of APK install');
  await page.waitForTimeout(500); await page.screenshot({ path: shots + '/13_aktualizacja_windows.png' });
  // 2. newer check respects equal / older versions
  for (const [tag, expect] of [['v1.2', false], ['v1.1', false], ['v1.2.1', true], ['v1.10', true]]) {
    payload = rel(tag, 'x'); page = await mk(); await route(page); await page.goto(url); await page.waitForSelector('.brandmark');
    const shown = await page.evaluate(async () => { const r = await window.__test.checkUpdate(true); return !!r; }); ok(shown === expect, 'compare: remote ' + tag + ' vs 1.2.0 -> ' + (expect ? 'update offered' : 'no update'));
  }
  // 3. offline -> friendly toast, no crash
  fail = true; page = await mk(); await route(page); await page.goto(url); await page.waitForSelector('.brandmark'); await page.evaluate(() => window.__test.checkUpdate(true)); await page.waitForTimeout(200);
  ok((await page.innerText('#toast')).includes('Nie udało się sprawdzić'), 'offline: friendly message'); fail = false;
  // 4. at most once a day on start-up (same browser profile)
  for (const c of browser.contexts()) await c.close();
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true }); payload = rel('v0.4', 'x'); calls = 0;
  page = await mk({ ctx }); await route(page); await page.goto(url); await page.waitForTimeout(3600); ok(calls === 1, 'start-up check ran once (' + calls + ' call)');
  await page.reload(); await page.waitForTimeout(3600); ok(calls === 1, 'second start within 24h makes no request (' + calls + ' calls)');
  // 5. Settings button
  await page.click('text=+ Nowe uniwersum'); await page.fill('[data-f=name]', 'U'); await page.click('[data-a=fSave]'); await page.waitForSelector('.weekbar');
  await page.click('[aria-label=Ustawienia]'); await page.click('[data-a=chkUpd]'); await page.waitForTimeout(500); ok(calls === 2, 'Settings button "Sprawdź aktualizacje" forces a check');
  await page.screenshot({ path: shots + '/13c_ustawienia_aktualizacje.png' });
  // 6. Android flow with a stubbed native plugin: permission -> download -> installer
  payload = rel('v9.9', 'Nowości:\n- test'); const ctx2 = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true });
  page = await mk({ ctx: ctx2 }); await route(page);
  await page.addInitScript(() => { window.__forceNative = true; window.__log = []; window.__allowed = false; const L = {};
    window.__apkStub = { canInstall: async () => ({ allowed: window.__allowed }), openInstallSettings: async () => { window.__log.push('settings'); }, openUrl: async ({ url }) => { window.__log.push('open:' + url); },
      addListener: async (n, f) => { L[n] = f; return { remove() {} }; },
      download: async ({ url }) => { window.__log.push('download:' + url); for (const p of [20, 60, 99]) { L.progress({ done: p * 41305, total: 4130500 }); await new Promise((r) => setTimeout(r, 250)); } return { bytes: 4130528 }; },
      install: async () => { window.__log.push('install'); } }; });
  await page.goto(url); await page.waitForSelector('.brandmark'); await page.waitForSelector('#sheet.on', { timeout: 8000 });
  ok((await page.innerText('#sheet')).toLowerCase().includes('aktualizuj') && !(await page.innerText('#sheet')).toLowerCase().includes('pobierz wersję na windows'), 'android: start-up check opens the update dialog by itself');
  await page.waitForTimeout(500); await page.screenshot({ path: shots + '/13b_aktualizacja_android.png' });
  await page.click('[data-a=updGo]'); await page.waitForTimeout(300);
  ok((await page.innerText('#sheet')).includes('pozwolić tej aplikacji'), 'android: asks to allow installing from this source when needed');
  await page.waitForTimeout(1500); ok((await page.evaluate(() => window.__log)).includes('settings'), 'android: opens the install-permission settings');
  await page.evaluate(() => { window.__allowed = true; }); await page.click('[data-a=updGo]'); await page.waitForTimeout(450);
  ok((await page.innerText('#sheet')).includes('Pobieranie'), 'android: shows download progress'); await page.screenshot({ path: shots + '/13d_aktualizacja_pobieranie.png' });
  await page.waitForTimeout(1500); const lg = await page.evaluate(() => window.__log);
  ok(lg.includes('download:https://github.com/x/a.apk') && lg[lg.length - 1] === 'install', 'android: downloads the APK asset then launches the installer');
  await page.click('[data-a=updWeb]'); ok((await page.evaluate(() => window.__log)).includes('open:https://github.com/x/a.apk'), 'android: fallback opens the APK URL in the browser');
  ok(page.errs.length === 0, 'no page errors ' + page.errs.join('|'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
