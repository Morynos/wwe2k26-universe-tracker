// Build: bundles src/app.js with esbuild and inlines CSS + fonts into a single index.html
const esbuild = require('esbuild'); const fs = require('fs'); const path = require('path');
const root = path.join(__dirname, '..');
(async () => {
  const r = await esbuild.build({ entryPoints: [path.join(root, 'src/app.js')], bundle: true, format: 'iife', minify: true, write: false, target: ['chrome100', 'safari15'] });
  let js = r.outputFiles[0].text;
  let css = fs.readFileSync(path.join(root, 'src/style.css'), 'utf8');
  css = css.replace(/url\(FONT_([^)]+)\)/g, (_, n) => 'url(data:font/woff2;base64,' + fs.readFileSync(path.join(root, 'assets/fonts', n + '.woff2')).toString('base64') + ')');
  const img = (n) => { const f = path.join(root, 'assets/img', n); const ext = n.split('.').pop(); return 'data:image/' + (ext === 'png' ? 'png' : 'webp') + ';base64,' + fs.readFileSync(f).toString('base64'); };
  css = css.replace(/IMG_([a-z0-9_]+\.(?:webp|png))/g, (_, n) => img(n)); js = js.replace(/IMG_([a-z0-9_]+\.(?:webp|png))/g, (_, n) => img(n));
  const tpl0 = fs.readFileSync(path.join(root, 'src/index.template.html'), 'utf8');
  const tpl = tpl0.replace(/IMG_([a-z0-9_]+\.(?:webp|png))/g, (_, n) => img(n));
  const out = tpl.replace('/*CSS*/', () => css).replace('/*JS*/', () => js.replace(/<\/script/g, '<\\/script'));
  fs.mkdirSync(path.join(root, 'www'), { recursive: true });
  fs.writeFileSync(path.join(root, 'www/index.html'), out);
  console.log('www/index.html', (out.length / 1024).toFixed(0) + ' KB');
})().catch((e) => { console.error(e); process.exit(1); });
