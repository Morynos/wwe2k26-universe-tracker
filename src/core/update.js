// Version comparison + release parsing for the in-app updater (pure functions, unit tested).
export const REPO = 'Morynos/wwe2k26-universe-tracker';
export const API_LATEST = 'https://api.github.com/repos/' + REPO + '/releases/latest';
export const APK_NAME = 'wwe2k26-tracker-android.apk';
export const ZIP_NAME = 'wwe2k26-tracker-windows.zip';
export const CHECK_EVERY_MS = 24 * 60 * 60 * 1000;

// "v0.2", "0.2.0", "V1.10.3-beta" -> [0,2,0] ; null when unparseable
export function parseVersion(v) {
  const m = /^\s*v?(\d+)(?:\.(\d+))?(?:\.(\d+))?/i.exec(String(v == null ? '' : v));
  return m ? [+m[1], +(m[2] || 0), +(m[3] || 0)] : null;
}
// 1 when a > b, -1 when a < b, 0 when equal, null if either is unparseable
export function compareVersions(a, b) {
  const x = parseVersion(a), y = parseVersion(b); if (!x || !y) return null;
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i] ? 1 : -1;
  return 0;
}
export const isNewer = (remote, local) => compareVersions(remote, local) === 1;
// release JSON from the GitHub API -> {version, tag, notes, apkUrl, zipUrl, pageUrl, apkSize} or null
export function parseRelease(rel) {
  if (!rel || typeof rel !== 'object' || !rel.tag_name || rel.draft) return null;
  const assets = Array.isArray(rel.assets) ? rel.assets : []; const find = (n) => assets.find((a) => a && a.name === n);
  const apk = find(APK_NAME), zip = find(ZIP_NAME);
  return { tag: rel.tag_name, version: rel.tag_name.replace(/^v/i, ''), title: rel.name || rel.tag_name, notes: rel.body || '', pageUrl: rel.html_url || '', apkUrl: apk ? apk.browser_download_url : null, apkSize: apk ? apk.size : 0, zipUrl: zip ? zip.browser_download_url : null };
}
// should we hit the network on startup? (at most once per 24 h)
export const shouldCheck = (lastMs, nowMs, every = CHECK_EVERY_MS) => !lastMs || nowMs - lastMs >= every || nowMs < lastMs;
