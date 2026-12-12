// Platform helpers: file export / import on web and Android (Capacitor).
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { App } from '@capacitor/app';
const ApkInstallerNative = registerPlugin('ApkInstaller');
export const isNative = () => !!window.__forceNative || Capacitor.isNativePlatform(); // __forceNative: test hook
export const apk = () => window.__apkStub || ApkInstallerNative; // native updater plugin (stub in tests)
export async function saveJson(filename, text) {
  if (!isNative()) {
    const blob = new Blob([text], { type: 'application/json' }); const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    return { where: 'Pobrane (folder pobierania przeglądarki)' };
  }
  try {
    await Filesystem.writeFile({ path: '2K26Tracker/' + filename, data: text, directory: Directory.Documents, encoding: Encoding.UTF8, recursive: true });
    return { where: 'Dokumenty/2K26Tracker/' + filename };
  } catch (e) {
    const r = await Filesystem.writeFile({ path: filename, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: filename, url: r.uri, dialogTitle: 'Zapisz kopię' });
    return { where: 'udostępniono przez menu Udostępnij' };
  }
}
export async function shareJson(filename, text) {
  if (!isNative()) return saveJson(filename, text);
  const r = await Filesystem.writeFile({ path: filename, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
  await Share.share({ title: filename, url: r.uri, dialogTitle: 'Wyślij kopię' });
  return { where: 'menu Udostępnij' };
}
export function pickFile() {
  return new Promise((res) => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json,text/plain'; i.style.display = 'none';
    i.onchange = () => { const f = i.files[0]; if (!f) return res(null); const r = new FileReader(); r.onload = () => res({ name: f.name, text: r.result }); r.readAsText(f); i.remove(); };
    document.body.appendChild(i); i.click(); });
}

export function haptic(strong) { try { if (Capacitor.isNativePlatform()) Haptics.impact({ style: strong ? ImpactStyle.Heavy : ImpactStyle.Medium }); else if (navigator.vibrate && window.matchMedia('(pointer:coarse)').matches) navigator.vibrate(12); } catch (e) {} }

export function onBackButton(fn) { try { if (Capacitor.isNativePlatform()) App.addListener('backButton', () => fn()); } catch (e) {} }
export function exitApp() { try { if (Capacitor.isNativePlatform()) App.exitApp(); else window.__exited = true; } catch (e) {} }

export function pickImage() { return new Promise((res) => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.style.display = 'none'; i.onchange = () => { res(i.files[0] || null); setTimeout(() => i.remove(), 2000); }; i.oncancel = () => res(null); document.body.appendChild(i); i.click(); }); }
