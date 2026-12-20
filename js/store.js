// Bets live in this browser's localStorage (plus Export/Import for backups).
import { MOCK } from './espn.js';

const KEY = 'parlaypal.v1' + (MOCK ? '.demo' : '');
export const S = {
  slips: [],
  prefs: { name: 'Alley', lg: 'nfl', stake: 10, stakes: [5, 10, 20, 50], players: [] },
};

export function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (d) { S.slips = d.slips || []; Object.assign(S.prefs, d.prefs || {}); }
  } catch { /* keep defaults */ }
}
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* full or private mode */ }
}
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export function exportJSON() {
  return new Blob([JSON.stringify({ app: 'parlay-pal', v: 1, at: new Date().toISOString(), ...S }, null, 1)], { type: 'application/json' });
}
export function importJSON(text) {
  const d = JSON.parse(text);
  if (!Array.isArray(d.slips)) throw new Error('Not a Parlay Pal backup');
  const have = new Set(S.slips.map(s => s.id));
  const add = d.slips.filter(s => !have.has(s.id));
  S.slips.push(...add);
  if (d.prefs) Object.assign(S.prefs, d.prefs);
  save();
  return add.length;
}
