// XP, ranks, records, badges, daily streak and recommendations.
import { S } from './state.js';
import { analysisOf, signals, starsFor, fixNext, budgetFor } from './scoring.js';
import { PROMPTS } from './content.js';
import { dayKey, hash } from './util.js';

export const RANKS = [[0, 'Intern'], [200, 'Analyst'], [500, 'Associate'], [900, 'Manager'], [1400, 'Director'], [2000, 'Partner']];
export const BASEXP = { cold: 50, l1: 40, l2: 60, l3: 80, sprint: 30, exam: 120, daily: 70 };
export const DRILL_KEYS = ['opener', 'bridge', 'cut', 'iwe', 'acro'];

export function roundXP(s) {
  let x = BASEXP[s.mode] || 0;
  const an = analysisOf(s);
  if (an) { const g = signals(an, s.B, s.A, s.cap); x += g.filter(z => z.lvl === 'strong').length * 15 + g.filter(z => z.lvl === 'ok').length * 5; }
  if (s.A && s.A.lines) { if (!s.A.acr.length) x += 10; if (s.A.dates === s.A.lines && s.A.hours === s.A.lines) x += 10; }
  if (s.mode === 'daily') x += 5 * Math.min(s.streak || 1, 7);
  return x;
}
export const drillXP = d => 10 + 5 * (d.stars || 0);
export function totalXP(h = S.store.history, dr = S.store.drills) {
  return h.reduce((a, s) => a + roundXP(s), 0) + dr.reduce((a, d) => a + drillXP(d), 0) + (S.store.wpm ? 20 : 0);
}
export function rankOf(xp) {
  let i = 0; RANKS.forEach((r, j) => { if (xp >= r[0]) i = j; });
  return { name: RANKS[i][1], floor: RANKS[i][0], next: RANKS[i + 1] || null, i };
}

// ---------- records ----------
const minOf = arr => arr.length ? Math.min(...arr) : null;
const maxOf = arr => arr.length ? Math.max(...arr) : null;
export function records(h = S.store.history, dr = S.store.drills) {
  const B = h.filter(x => x.B && x.textB);
  return {
    first: { label: 'Fastest first sentence', v: minOf(B.filter(x => x.B.firstSentence != null).map(x => x.B.firstSentence)), low: true, fmt: 's' },
    freeze: { label: 'Fewest freezes', v: minOf(B.filter(x => (analysisOf(x) || {}).words >= 100).map(x => x.B.freezes)), low: true, fmt: 'n' },
    spec: { label: 'Most specific details', v: maxOf(B.map(x => analysisOf(x).specifics)), low: false, fmt: 'n' },
    partA: { label: 'Fastest Part A', v: minOf(h.filter(x => x.A && x.A.lines >= 3).map(x => x.A.submitted)), low: true, fmt: 't' },
    stars: { label: 'Best round', v: maxOf(h.map(starsFor)), low: false, fmt: 'star' },
    streak: { label: 'Longest daily streak', v: S.store.daily.best || null, low: false, fmt: 'd' }
  };
}
export function newRecords(before, after) {
  const out = [];
  for (const k in after) {
    const a = before[k].v, b = after[k].v;
    if (b == null || k === 'streak') continue;
    if (a == null ? false : (after[k].low ? b < a : b > a)) out.push(after[k].label);
  }
  return out;
}

// ---------- badges (habits, not grinding) ----------
export function badges(h = S.store.history, dr = S.store.drills) {
  const B = h.filter(x => x.B && x.textB), an = x => analysisOf(x), base = S.store.baseline && S.store.baseline.B;
  const drillBest = k => Math.max(0, ...dr.filter(d => d.k === k).map(d => d.stars));
  return [
    ['quick', 'Quick start', 'First sentence in under 20 seconds', B.some(x => x.B.firstSentence != null && x.B.firstSentence < 20)],
    ['acro', 'No acronyms', 'A Part A list with every name spelled out', h.some(x => x.A && x.A.lines > 0 && !x.A.acr.length)],
    ['lesson', 'Lesson landed', 'A lesson line at the end of your answer', B.some(x => an(x).lessonPos >= 0.6)],
    ['star', 'Full STAR', 'All four parts, in order', B.some(x => an(x).found.length === 4 && an(x).ordered)],
    ['steady', 'Steady hands', 'At most one freeze in a 120+ word answer', B.some(x => x.B.freezes <= 1 && an(x).words >= 120)],
    ['cap', 'Under the cap', 'Used most of your words without going over', B.some(x => an(x).words >= 0.6 * budgetFor(x.cap, x.A))],
    ['own', 'Owned it', 'Twice as many "I" as "we"', B.some(x => an(x).I >= 5 && an(x).I >= 2 * an(x).WE)],
    ['because', 'Show your work', 'A "because" inside your Action', B.some(x => an(x).becauseA)],
    ['dividend', 'Dividend', 'An Exam round faster and calmer than your Cold Open', !!base && h.some(x => x.mode === 'exam' && x.B && x.B.firstSentence != null && base.firstSentence != null && x.B.firstSentence < base.firstSentence && x.B.freezes < base.freezes)],
    ['boss', 'Boss fight', 'Three stars or more on a Boss prompt', h.some(x => x.pi != null && PROMPTS[x.pi] && PROMPTS[x.pi].d === 3 && starsFor(x) >= 3)],
    ['habit', 'Daily habit', 'A three-day Daily Challenge streak', (S.store.daily.best || 0) >= 3],
    ['week', 'Full week', 'A seven-day Daily Challenge streak', (S.store.daily.best || 0) >= 7],
    ['driller', 'Driller', 'Finish all five drills', DRILL_KEYS.every(k => dr.some(d => d.k === k))],
    ['opener', 'Sharp opener', 'Five stars in Opener Sprint', drillBest('opener') >= 5],
    ['editor', 'Editor', 'Five stars in Cut It Down', drillBest('cut') >= 5]
  ];
}

// ---------- daily challenge ----------
export const dailyIndex = (k = dayKey()) => hash('qcomm-daily-' + k) % PROMPTS.length;
export const dailyDone = () => S.store.daily.last === dayKey();
export function bumpDaily() {
  const d = S.store.daily, k = dayKey();
  if (d.last === k) return d.streak;
  const y = new Date(); y.setDate(y.getDate() - 1);
  d.streak = d.last === dayKey(y) ? d.streak + 1 : 1;
  d.last = k; d.best = Math.max(d.best || 0, d.streak);
  return d.streak;
}
export function liveStreak() {
  const d = S.store.daily; if (!d.last) return 0;
  const y = new Date(); y.setDate(y.getDate() - 1);
  return d.last === dayKey() || d.last === dayKey(y) ? d.streak : 0;
}

// ---------- what to do next ----------
export function missions() {
  const st = S.store, h = st.history;
  const vaultN = st.vault.filter(v => v.name.trim()).length;
  const kitN = Object.values(st.kit).reduce((a, x) => a + x.length, 0) + Object.values(st.custom).reduce((a, x) => a + x.length, 0);
  return [
    { k: 'warmup', t: 'Warm-up', d: '60 seconds of typing', ic: 'keys', done: !!st.wpm },
    { k: 'cold', t: 'Cold Open', d: 'Your before photo', ic: 'snow', done: !!st.baseline },
    { k: 'prep', t: 'Prep Room', d: 'Your list and phrases', ic: 'kit', done: vaultN >= 3 && kitN >= 4 },
    { k: 'train', t: 'Train', d: 'Levels and drills', ic: 'bolt', done: h.some(x => /^l\d/.test(x.mode)) && st.drills.length > 0 },
    { k: 'exam', t: 'Exam', d: 'The full 15 minutes', ic: 'flag', done: h.some(x => x.mode === 'exam') }
  ];
}
export function recommended() {
  const last = [...S.store.history].reverse().find(x => x.textB);
  if (last) { const an = analysisOf(last); return fixNext(an, signals(an, last.B, last.A, last.cap), last.B).drill.k; }
  return S.store.drills.length ? 'l1' : 'opener';
}
