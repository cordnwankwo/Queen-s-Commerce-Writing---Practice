// Rule-based feedback: sentence-level STAR, Part A checks, signals, the one "fix this next" tip, and answer markup.
import { CW, TRANS, CUTS } from './content.js';
import { lower, wc, esc, reFor, mmss } from './util.js';
import { S } from './state.js';

export const PARTS = ['S', 'T', 'A', 'R'];
export const PNAME = { S: 'Situation', T: 'Task', A: 'Action', R: 'Result', L: 'Lesson' };
export const CAP = 335;

// one regex per part, plus a cue -> weight map
const CUE = {};
for (const p in CW) {
  const w = new Map(); for (const k in CW[p]) CW[p][k].forEach(c => w.set(c, +k));
  CUE[p] = { re: reFor([...w.keys()].sort((a, b) => b.length - a.length)), w };
}
const YEAR = /(^|[^0-9])(19|20)\d{2}([^0-9]|$)|\bgrade (9|10|11|12|nine|ten|eleven|twelve)\b|\b(january|february|march|april|june|july|august|september|october|november|december)\b/;
const IVERB = /\bi (\w+ed|told|made|built|led|ran|began|took|gave|wrote|set|got|brought|spoke|taught|sent|met|chose|found|kept|drew|put|went|spent|paid|sold|won|held|ran)\b/;
const OUTCOME = /(raised|won|grew|increased|dropped|doubled|finished|ended|went from|saved|reached|sold|cut|back to|returned)/;

export function sentences(text) {
  const out = [], re = /[^.!?\n]+(?:[.!?]+["')\]\u201d]*|\n|$)/g; let m;
  while ((m = re.exec(text))) { if (m[0] === '') { re.lastIndex++; continue; } if (m[0].trim()) out.push({ text: m[0], start: m.index, end: m.index + m[0].length }); }
  return out;
}
function scoreSent(s, i, n) {
  const lt = lower(s), sc = { S: 0, T: 0, A: 0, R: 0, L: 0 };
  for (const p in CUE) { const { re, w } = CUE[p]; re.lastIndex = 0; let m; while ((m = re.exec(lt))) sc[p] += w.get(m[2]) || 1; }
  if (YEAR.test(lt)) sc.S += 1.5;
  if (IVERB.test(lt)) sc.A += 1.2;
  if (/\bbecause\b/.test(lt)) sc.A += 0.4;
  if (/\d|\b(two|three|four|five|six|seven|eight|nine|ten|twenty|hundred|half|double)\b/.test(lt) && OUTCOME.test(lt)) sc.R += 1.2;
  const pos = n > 1 ? i / (n - 1) : 0;
  sc.S += 1.2 * (1 - pos) ** 3; sc.R += 1.0 * pos ** 3; sc.L += 0.5 * pos ** 3; sc.A += 0.3 * (1 - Math.abs(pos - 0.55) * 2);
  return sc;
}
// Label each sentence S/T/A/R (L = a lesson, shown as part of Result) with a confidence.
export function classify(text) {
  const ss = sentences(text), n = ss.length;
  return ss.map((s, i) => {
    const sc = scoreSent(s.text, i, n);
    const ranked = Object.entries(sc).sort((a, b) => b[1] - a[1]);
    const [top, v] = ranked[0], second = ranked[1][1];
    let lab = top, conf = v - second >= 1.5 ? 'high' : v - second >= 0.6 ? 'medium' : 'low';
    if (v < 0.9) { lab = '?'; conf = 'none'; }
    return { ...s, lab, conf, lesson: lab === 'L' || sc.L >= 2.2 };
  });
}
const fam = l => (l === 'L' ? 'R' : l);

export function analyzeB(text) {
  text = String(text || '');
  const lt = lower(text), sents = classify(text);
  const labs = sents.map(s => fam(s.lab)).filter(l => l !== '?');
  const found = PARTS.filter(p => labs.includes(p));
  const ord = labs.map(l => PARTS.indexOf(l)); let inv = 0;
  for (let i = 1; i < ord.length; i++) if (ord[i] < ord[i - 1]) inv++;
  const ordered = inv <= 1;
  const lessons = sents.filter(s => s.lesson), lastL = lessons[lessons.length - 1];
  const lessonPos = lastL ? (lastL === sents[sents.length - 1] ? 1 : lastL.start / Math.max(1, text.length)) : -1;
  const nums = (text.match(/\$?\b\d[\d,.]*%?/g) || []).length + (lt.match(/\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|fifty|hundred|dozen)\b/g) || []).length;
  const quotes = (text.match(/["\u201c][^"\u201d]{8,}["\u201d]/g) || []).length;
  let props = 0; text.replace(/(^|[.!?]\s+|\n\s*)?\b([A-Z][a-z]{2,})/g, (m, st) => { if (st === undefined) props++; return m; });
  const I = (lt.match(/\b(i|i'm|i've|i'd|i'll|my|me|myself)\b/g) || []).length;
  const WE = (lt.match(/\b(we|we're|we've|we'd|our|us|ourselves)\b/g) || []).length;
  const trans = TRANS.filter(t => reFor([t]).test(lt)).length;
  const because = (lt.match(/\bbecause\b/g) || []).length;
  const becauseA = sents.some(s => fam(s.lab) === 'A' && /\bbecause\b/i.test(s.text));
  const cuts = CUTS.filter(c => reFor([c]).test(lt));
  return { words: wc(text), sents, found, ordered, lessonPos, specifics: nums + quotes + Math.min(props, 4), nums, quotes, props, I, WE, trans, because, becauseA, cuts };
}
// cached analysis for saved rounds (works for v1 saves too, since it reads the text)
const cache = new Map();
export function analysisOf(s) {
  if (!s || !s.textB) return null;
  const k = s.id + ':' + s.textB.length;
  if (!cache.has(k)) cache.set(k, analyzeB(s.textB));
  return cache.get(k);
}

// ---------- Part A ----------
const DATE_RE = /(19|20)\d{2}|present|now|current|ongoing|grade\s*\d+|summer|(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s/i;
const HRS_RE = /\d+(\.\d+)?\s*(-\s*\d+\s*)?(hours?|hrs?|h)\b|(per|a|\/)\s*(week|wk)\b/i;
export const ACR_RE = /\b[A-Z]{2,}[a-z]?\b/g;
export const acronyms = l => (String(l).match(ACR_RE) || []).filter(a => !/^(I|AM|PM|II|III)$/.test(a));
export function analyzeA(text, vault = S.store.vault) {
  const lines = String(text || '').split(/\n+/).map(s => s.trim()).filter(Boolean);
  const rows = lines.map(l => ({ l, date: DATE_RE.test(l + ' '), hrs: HRS_RE.test(l), acr: acronyms(l) }));
  const acr = [...new Set(rows.flatMap(r => r.acr))];
  const named = vault.filter(v => v.name.trim());
  let recall = 0;
  named.forEach(v => {
    const ws = lower(v.name).split(/[^a-z0-9]+/).filter(w => w.length > 2); if (!ws.length) return;
    if (rows.some(r => { const lr = lower(r.l); return ws.filter(w => lr.includes(w)).length / ws.length >= 0.6; })) recall++;
  });
  return { lines: rows.length, dates: rows.filter(r => r.date).length, hours: rows.filter(r => r.hrs).length, acr, words: wc(text), recall, named: named.length, rows };
}

// ---------- signals ----------
export function budgetFor(cap, A) { return cap === 'partB' ? CAP : CAP - (A ? A.words || 0 : 0); }
export function signals(an, T, A, cap) {
  const budget = budgetFor(cap, A), out = [];
  const add = (name, lvl, why) => out.push({ name, lvl, why });
  const f = an.found.length;
  add('Structure', f === 4 && an.ordered ? 'strong' : f >= 3 ? 'ok' : 'work', f === 4 ? (an.ordered ? 'All four parts showed up, in order.' : 'All four parts showed up, but jumbled.') : `${f} of 4 parts showed up${f ? ': ' + an.found.map(p => PNAME[p]).join(', ') : ''}.`);
  add('Specificity', an.specifics >= 4 ? 'strong' : an.specifics >= 2 ? 'ok' : 'work', `${an.nums} number${an.nums === 1 ? '' : 's'}, ${Math.min(an.props, 4)} name${an.props === 1 ? '' : 's'}, ${an.quotes} quoted line${an.quotes === 1 ? '' : 's'}.`);
  add('Reflection', an.lessonPos >= 0.6 ? 'strong' : an.lessonPos >= 0 ? 'ok' : 'work', an.lessonPos >= 0.6 ? 'Your lesson lands at the end.' : an.lessonPos >= 0 ? 'There\'s a lesson, but not at the end.' : 'No lesson line found.');
  add('Ownership', an.I >= 5 && an.I >= 2 * an.WE ? 'strong' : an.I >= an.WE ? 'ok' : 'work', `"I" and "my": ${an.I}. "We" and "our": ${an.WE}.`);
  add('Flow', an.trans >= 3 && an.because >= 1 ? 'strong' : (an.trans >= 2 || an.because >= 1) ? 'ok' : 'work', `${an.trans} bridge or time phrase${an.trans === 1 ? '' : 's'}, ${an.because} "because".`);
  const used = an.words / Math.max(1, budget), rT = T && T.partT ? T.partT.R : null, dur = T ? T.dur : 600;
  const late = rT == null || rT > dur - 30;
  add('Pacing', used >= 0.55 && !late ? 'strong' : used >= 0.35 ? 'ok' : 'work', `${an.words} of ${budget} words.${rT != null ? ' Result started at ' + mmss(rT) + '.' : ''}`);
  return out;
}
export function starsFor(s) {
  const an = analysisOf(s);
  if (an) { const g = signals(an, s.B, s.A, s.cap); const sc = g.filter(z => z.lvl === 'strong').length + g.filter(z => z.lvl === 'ok').length * 0.5; return Math.max(1, Math.min(5, Math.round(sc / 6 * 5))); }
  if (s.A) { let n = 1; if (s.A.lines >= 3) n++; if (!s.A.acr.length) n++; if (s.A.lines && s.A.dates === s.A.lines) n++; if (s.A.lines && s.A.hours === s.A.lines) n++; return n; }
  return 1;
}

// One prioritized tip, with the drill that trains it.
const PRI = { Reflection: 1.3, Structure: 1.2, Pacing: 1.1, Ownership: 1.0, Specificity: 0.9, Flow: 0.8 };
export function fixNext(an, sigs, T) {
  const sev = { work: 2, ok: 1, strong: 0 };
  const worst = sigs.map(g => ({ g, v: sev[g.lvl] * PRI[g.name] })).sort((a, b) => b.v - a.v)[0];
  if (!worst || worst.v === 0) return { title: 'Clean round', tip: 'Every signal is strong. Try a Boss prompt or Level 3 to raise the bar.', drill: { k: 'l3', label: 'Level 3: Recall' } };
  const n = worst.g.name;
  if (n === 'Structure') {
    if (!an.found.includes('S')) return { title: 'Open with the scene', tip: 'Your first sentence should give a time, a place and the problem.', drill: { k: 'opener', label: 'Opener Sprint' } };
    if (!an.found.includes('A')) return { title: 'Show what you did', tip: 'Spend about half your words on your actions. Start sentences with "I" and a verb.', drill: { k: 'l1', label: 'Level 1: Guided' } };
    if (!an.found.includes('R')) return { title: 'Say what changed', tip: 'End with the outcome, then one line on what you learned.', drill: { k: 'bridge', label: 'Bridge Builder' } };
    if (!an.found.includes('T')) return { title: 'Make it yours', tip: 'Add one sentence on what was on you: "My job was to..." or "It was on me to...".', drill: { k: 'bridge', label: 'Bridge Builder' } };
    return { title: 'Keep the order', tip: 'Scene, your job, what you did, what changed. Bridges keep it in order.', drill: { k: 'l2', label: 'Level 2: Assisted' } };
  }
  if (n === 'Reflection') return an.lessonPos >= 0 ? { title: 'Lesson last', tip: 'Move your lesson to the final sentence so it\'s the last thing they read.', drill: { k: 'bridge', label: 'Bridge Builder' } } : { title: 'Land the lesson', tip: 'Close with one line: "Looking back, what I took from it was..." Then stop.', drill: { k: 'bridge', label: 'Bridge Builder' } };
  if (n === 'Ownership') return { title: 'Say "I"', tip: 'Swap "we" for "I" wherever the action was yours. Keep "we" for the team\'s result.', drill: { k: 'iwe', label: 'I, Not We' } };
  if (n === 'Pacing') {
    const rT = T && T.partT ? T.partT.R : null;
    if (an.words / Math.max(1, budgetFor(S.store.settings.capScope)) >= 0.55 && (rT == null || rT > (T ? T.dur : 600) - 30)) return { title: 'Start your ending sooner', tip: 'Begin your Result with about two minutes left so it doesn\'t get cut off.', drill: { k: 'cut', label: 'Cut It Down' } };
    return { title: 'Start faster', tip: 'Have your story and first sentence picked before the timer starts. Most lost words are lost in the first minute.', drill: { k: 'opener', label: 'Opener Sprint' } };
  }
  if (n === 'Specificity') return { title: 'Add a real detail', tip: 'One number, one name and one line you actually said turn a claim into a story.', drill: { k: 'prep', label: 'Add details to your Vault' } };
  return { title: 'Show your thinking', tip: 'Put one "because" in your main action, and use time phrases like "Within a month, I..." to move forward.', drill: { k: 'bridge', label: 'Bridge Builder' } };
}

// Markup for the report: sentence colour by part, plus numbers, names, "we" and phrases to cut.
export function markup(text, an) {
  const out = [];
  an.sents.forEach(s => {
    const t = s.text, R = [];
    const add = (re, cls) => { re.lastIndex = 0; let m; while ((m = re.exec(t))) { if (!m[0]) { re.lastIndex++; continue; } const st = m.index + (m[1] && cls !== 'num' ? m[1].length : 0); R.push([st, m.index + m[0].length, cls]); } };
    add(/\$?\b\d+(?:[.,]\d+)*%?/g, 'num');
    { const re = /(\s)([A-Z][a-z]{2,})/g; let m; while ((m = re.exec(t))) { const before = t.slice(0, m.index).trim(); if (before && !/[.!?]["')]?$/.test(before)) R.push([m.index + 1, m.index + m[0].length, 'name']); } }
    add(/(^|[^a-z'])((?:we|we're|we've|we'd|our|us|ourselves))(?![a-z])/gi, 'we');
    add(new RegExp("(^|[^a-z'])(" + CUTS.map(c => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ")(?![a-z])", 'gi'), 'cut');
    R.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
    let i = 0, h = '';
    for (const [a, b, c] of R) { if (a < i) continue; h += esc(t.slice(i, a)); h += c === 'num' || c === 'name' ? `<mark class="m-${c}">${esc(t.slice(a, b))}</mark>` : c === 'we' ? `<u class="m-we">${esc(t.slice(a, b))}</u>` : `<s class="m-cut">${esc(t.slice(a, b))}</s>`; i = b; }
    h += esc(t.slice(i));
    const lab = fam(s.lab), cls = lab === '?' ? 'x' : lab.toLowerCase();
    out.push(`<span class="sn sn-${cls}" title="${lab === '?' ? 'Not sure' : PNAME[s.lesson && lab === 'R' ? 'L' : lab]}, ${s.conf} confidence"><b class="sl" aria-label="${lab === '?' ? 'Unclear' : PNAME[lab]}">${lab === '?' ? '·' : (s.lesson && lab === 'R' ? 'L' : lab)}</b>${h}</span>`);
  });
  return out.join(' ');
}
