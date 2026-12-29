// User preferences, saved on this device only.
const KEY = 'fret.settings';
const DEFAULTS = { a4: 440, tuning: 'standard', mode: 'auto' };

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
const state = { ...DEFAULTS, ...load() };
const subs = new Set();

export const get = (k) => state[k];
export function set(k, v) {
  state[k] = v;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode */ }
  subs.forEach((fn) => fn(k, v));
}
export const onChange = (fn) => subs.add(fn);
