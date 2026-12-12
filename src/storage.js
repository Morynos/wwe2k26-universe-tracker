// Storage: IndexedDB with localStorage (chunked) fallback.
const DB = 'wwe2k26-universe-tracker', ST = 'kv';
let db = null; export let mode = 'none';
function openIDB() { return new Promise((res, rej) => { try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }); }
const tx = (m, fn) => new Promise((res, rej) => { const t = db.transaction(ST, m); const s = t.objectStore(ST); const r = fn(s); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); });
export async function init() {
  try { db = await openIDB(); await tx('readwrite', (s) => s.put(1, '__probe')); mode = 'indexeddb'; }
  catch (e) { db = null; try { localStorage.setItem('__p', '1'); mode = 'localstorage'; } catch (e2) { mode = 'memory'; } }
  try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) {}
  return mode;
}
const mem = {};
const CH = 400000;
function lsSet(k, str) { const old = +localStorage.getItem(k + '#n') || 0; const n = Math.ceil(str.length / CH) || 1; for (let i = 0; i < n; i++) localStorage.setItem(k + '#' + i, str.slice(i * CH, (i + 1) * CH)); localStorage.setItem(k + '#n', n); for (let i = n; i < old; i++) localStorage.removeItem(k + '#' + i); }
function lsGet(k) { const n = +localStorage.getItem(k + '#n'); if (!n) return null; let s = ''; for (let i = 0; i < n; i++) s += localStorage.getItem(k + '#' + i) || ''; return s; }
function lsDel(k) { const n = +localStorage.getItem(k + '#n') || 0; for (let i = 0; i < n; i++) localStorage.removeItem(k + '#' + i); localStorage.removeItem(k + '#n'); }
export async function get(k) { if (mode === 'indexeddb') return (await new Promise((res, rej) => { const r = db.transaction(ST).objectStore(ST).get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); })) ?? null; if (mode === 'localstorage') { const s = lsGet(k); return s ? JSON.parse(s) : null; } return mem[k] ?? null; }
export async function set(k, v) { if (mode === 'indexeddb') return tx('readwrite', (s) => s.put(v, k)); if (mode === 'localstorage') return lsSet(k, JSON.stringify(v)); mem[k] = v; }
export async function del(k) { if (mode === 'indexeddb') return tx('readwrite', (s) => s.delete(k)); if (mode === 'localstorage') return lsDel(k); delete mem[k]; }
