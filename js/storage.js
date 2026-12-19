// Save data: versioned schema, migration from v1, replays, and copyable codes.
import { S } from './state.js';

export const KEY = 'qcomm-written-practice-v1';      // same key as v1, so saves carry over
export const RKEY = 'qcomm-written-practice-replays'; // replays kept apart, they're bulky
const KEEP_REPLAYS = 6;

export const blankVault = () => Array.from({ length: 5 }, () => ({ name: '', start: '', end: '', hours: '', moment: '', choice: '', result: '', lesson: '' }));
export const defaults = () => ({ capScope: 'whole', sound: true, ticks: true, motion: 'auto', text: 'm' });
export const fresh = () => ({ v: 2, settings: defaults(), onboarded: false, wpm: null, vault: blankVault(), kit: {}, custom: {}, baseline: null, history: [], drills: [], daily: { last: null, streak: 0, best: 0 }, seen: {} });

export function migrate(d) {
  const f = fresh();
  if (!d || typeof d !== 'object') return f;
  const o = Object.assign(f, d);
  o.settings = Object.assign(defaults(), d.settings || {});
  const v = blankVault();
  (Array.isArray(d.vault) ? d.vault : []).slice(0, 5).forEach((x, i) => { v[i] = Object.assign(v[i], x || {}); });
  o.vault = v;
  o.history = Array.isArray(d.history) ? d.history.filter(x => x && x.mode) : [];
  o.drills = Array.isArray(d.drills) ? d.drills : [];
  o.kit = d.kit || {}; o.custom = d.custom || {};
  o.daily = Object.assign({ last: null, streak: 0, best: 0 }, d.daily || {});
  o.seen = d.seen || {};
  if (d.v !== 2) o.onboarded = !!(o.history.length || o.wpm); // v1 players skip the walkthrough
  o.v = 2;
  return o;
}

export function load() {
  try { const r = localStorage.getItem(KEY); if (r) return migrate(JSON.parse(r)); }
  catch (e) { S.canSave = false; }
  return fresh();
}
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S.store)); S.canSave = true; }
  catch (e) { S.canSave = false; }
}
let saveT = 0;
export const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(save, 300); };

// ---------- replays ----------
let memReplays = {};
function readReplays() { try { const r = localStorage.getItem(RKEY); return r ? JSON.parse(r) : {}; } catch (e) { return memReplays; } }
export function getReplay(id) { const r = readReplays(); return r[id] || memReplays[id] || null; }
export function putReplay(id, rec) {
  const r = readReplays(); r[id] = rec; memReplays[id] = rec;
  const pin = S.store.baseline && S.store.baseline.id;
  const ids = Object.keys(r).filter(k => String(k) !== String(pin)).sort((a, b) => b - a);
  ids.slice(KEEP_REPLAYS).forEach(k => delete r[k]);
  try { localStorage.setItem(RKEY, JSON.stringify(r)); } catch (e) { memReplays = r; }
}
export function clearReplays() { memReplays = {}; try { localStorage.removeItem(RKEY); } catch (e) { } }

// ---------- copyable codes (coach codes and save export) ----------
const b64u = {
  enc(buf) { let s = ''; const b = new Uint8Array(buf); for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  dec(str) { str = str.replace(/-/g, '+').replace(/_/g, '/'); while (str.length % 4) str += '='; const s = atob(str); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }
};
export async function pack(prefix, obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  if (typeof CompressionStream !== 'undefined') {
    try {
      const cs = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
      return prefix + 'z.' + b64u.enc(await new Response(cs).arrayBuffer());
    } catch (e) { /* fall through to plain */ }
  }
  return prefix + 'p.' + b64u.enc(bytes);
}
export async function unpack(prefix, code) {
  code = String(code || '').replace(/\s+/g, '');
  if (!code.startsWith(prefix)) throw new Error('That code isn\'t the right kind.');
  const rest = code.slice(prefix.length), mode = rest[0];
  let bytes = b64u.dec(rest.slice(2));
  if (mode === 'z') {
    if (typeof DecompressionStream === 'undefined') throw new Error('This browser can\'t open compressed codes.');
    const ds = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    bytes = new Uint8Array(await new Response(ds).arrayBuffer());
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}
export const COACH_PREFIX = 'QCR1', SAVE_PREFIX = 'QCS1';
