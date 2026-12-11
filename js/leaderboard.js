// Local top-10 leaderboard (localStorage). Initials only, no personal data.
const KEY = 'shuttleSprint.top10.v1';
let memoryFallback = [];

const valid = (e) => e && typeof e.i === 'string' && Number.isFinite(e.s);

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter(valid).slice(0, 10) : [];
  } catch {
    return memoryFallback.slice();
  }
}

function save(list) {
  memoryFallback = list.slice();
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* storage blocked: memory only */ }
}

export function qualifies(score) {
  if (score <= 0) return false;
  const l = load();
  return l.length < 10 || score > l[l.length - 1].s;
}

/** Adds an entry and returns its index in the saved list (or -1). */
export function add(initials, score) {
  const entry = { i: String(initials).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) || 'AAA', s: Math.round(score), d: Date.now() };
  const list = load();
  list.push(entry);
  list.sort((a, b) => b.s - a.s || a.d - b.d);
  const top = list.slice(0, 10);
  save(top);
  return top.indexOf(entry);
}

export function reset() {
  memoryFallback = [];
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}
