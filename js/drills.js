// Five short drills, each training one skill. Generic engine: items -> timed answer -> score -> results.
import { S } from './state.js';
import { $, esc, wc, lower, pick, reFor, mmss } from './util.js';
import { PROMPTS, BRIDGES, BRIDGE_CATS, CUT_PARAS, WE_LINES, MESSY_LISTS, CUTS, CW } from './content.js';
import { acronyms, analyzeA } from './scoring.js';
import { save } from './storage.js';
import { sfx } from './audio.js';
import { countdown, ring, pop, wait, countUp, confetti } from './fx.js';
import { show, toast, modal, go, paintRank, promoChips } from './ui.js';
import { drillXP, totalXP, rankOf, badges } from './progress.js';

const has = (t, list) => reFor(list).test(lower(t));
const sCues = [...CW.S[2], ...CW.S[1]];
const N = (ok, t) => ({ ok, t });

function scoreOpener(text) {
  const t = text.trim(), lt = lower(t), n = [];
  const time = /(19|20)\d{2}|grade|last (year|summer|fall|spring|winter)|week|month|season|first|during|when i|at the time|summer/.test(lt);
  n.push(N(time, time ? 'Anchored in time' : 'Add when it happened'));
  const place = /[A-Z][a-z]{2,}/.test(t.slice(1)) || /(team|club|job|store|shift|school|council|game|practice|camp|competition|class|food bank|business)/.test(lt);
  n.push(N(place, place ? 'Names a place or activity' : 'Say where you were'));
  const stakes = has(t, ['problem', 'hard', 'lost', 'losing', 'stopped', 'pulled out', 'quit', 'behind', 'struggl', 'failing', 'cancel', 'short', 'nobody', 'only', 'down to']) || has(t, sCues.filter(c => /problem|hard|point|noticed|nothing/.test(c)));
  n.push(N(stakes, stakes ? 'Raises the stakes' : 'Name the problem'));
  const w = wc(t), len = w >= 12 && w <= 35;
  n.push(N(len, len ? `${w} words, a good length` : w < 12 ? 'A bit thin. Aim for 12 to 35 words' : 'Too long for an opener. Aim for under 35 words'));
  const one = (t.match(/[.!?](\s|$)/g) || []).length <= 1;
  n.push(N(one, one ? 'One sentence' : 'Keep it to one sentence'));
  return n;
}
function scoreBridge(text, item) {
  const t = text.trim(), lt = lower(t), cat = BRIDGE_CATS[item.to], n = [];
  const head = lt.split(/\s+/).slice(0, 8).join(' ');
  const right = cat.cues.some(c => head.includes(c));
  const anyBridge = Object.values(BRIDGE_CATS).some(c => c.cues.some(x => head.includes(x)));
  n.push(N(right, right ? 'Right kind of bridge' : anyBridge ? `That bridge fits a different part. This one is: ${cat.label.toLowerCase()}` : 'Open with a bridge phrase'));
  n.push(N(right || anyBridge, anyBridge ? 'Bridge up front, where it belongs' : 'Put the bridge in the first few words'));
  const mine = /\b(i|my|me)\b/.test(lt);
  n.push(N(mine, mine ? 'Keeps it about you' : 'Use "I" so it stays your story'));
  const w = wc(t), ok = w >= 5 && w <= 25;
  n.push(N(ok, ok ? 'Tight' : w < 5 ? 'Finish the sentence' : 'Trim it under 25 words'));
  n.push(N((t.match(/[.!?](\s|$)/g) || []).length <= 1, 'One sentence'));
  return n;
}
function scoreCut(text, item) {
  const w = wc(text), n = [], lt = lower(text);
  n.push(N(w <= item.target, w <= item.target ? `${w} words, under ${item.target}` : `${w} words. Target is ${item.target}`));
  n.push(N(w <= item.target * 1.1, w <= item.target * 1.1 ? 'Close to target' : 'Keep cutting'));
  const kept = item.keys.filter(k => lt.includes(k)).length, keep = kept / item.keys.length >= 0.75;
  n.push(N(keep, `Kept ${kept} of ${item.keys.length} key details`));
  n.push(N(kept === item.keys.length, kept === item.keys.length ? 'Story fully intact' : 'Some of the story got cut'));
  const left = CUTS.filter(c => reFor([c]).test(lt));
  n.push(N(!left.length, left.length ? `Still has filler: ${left.slice(0, 3).join(', ')}` : 'No filler left'));
  return n;
}
function scoreWe(text, item) {
  const lt = lower(text), lo = lower(item.q), n = [];
  const iv = /\bi (\w+ed|made|built|led|ran|took|gave|wrote|set|got|sold|won|held|came|pitched|trained|planned|organized|decided|noticed|changed|raised)\b/.test(lt);
  n.push(N(iv, iv ? 'Shows an action you took' : 'Start an action with "I" and a verb'));
  const weA = (lo.match(/\b(we|our|us)\b/g) || []).length, weB = (lt.match(/\b(we|our|us)\b/g) || []).length;
  n.push(N(weB < weA, weB < weA ? 'Fewer "we"s' : 'Still as much "we" as before'));
  const num = (item.q.match(/\$?\d[\d,]*/g) || []);
  const keepNum = !num.length || num.every(x => text.includes(x));
  n.push(N(keepNum, keepNum ? 'Kept the key detail' : `Keep the number (${num.join(', ')})`));
  const len = wc(text) <= wc(item.q) * 1.8 && wc(text) >= 5;
  n.push(N(len, len ? 'Still tight' : 'Keep it close to the original length'));
  n.push(N(/\bwe\b|team|group|together|everyone/.test(lt), 'Gives the team credit where it\'s due'));
  return n;
}
function scoreAcro(text) {
  const a = analyzeA(text, []), n = [];
  n.push(N(a.lines >= 4, `${a.lines} activities listed`));
  n.push(N(!a.acr.length, a.acr.length ? `Spell out: ${a.acr.join(', ')}` : 'No acronyms'));
  n.push(N(a.lines && a.dates === a.lines, `${a.dates} of ${a.lines} have dates`));
  n.push(N(a.lines && a.hours === a.lines, `${a.hours} of ${a.lines} have hours per week`));
  n.push(N(a.rows.every(r => r.l.split(/[,(]/)[0].trim().split(/\s+/).length >= 2), 'Names are full, not shorthand'));
  return n;
}
export const DRILLS = {
  opener: { name: 'Opener Sprint', ic: 'spark', blurb: 'Thirty seconds to write one first sentence that sets the scene.', skill: 'Starting fast', items: () => pick(PROMPTS.filter(p => p.d < 3), 3).map(p => ({ q: p.q, sub: 'Write only your first sentence.', sec: 30, pre: '' })), score: scoreOpener },
  bridge: { name: 'Bridge Builder', ic: 'link', blurb: 'Write the next sentence, opening with the right kind of bridge.', skill: 'Flow between parts', items: () => pick(BRIDGES, 3).map(b => ({ q: b.a, sub: BRIDGE_CATS[b.to].label + '. Write the next sentence.', sec: 40, pre: '', to: b.to })), score: scoreBridge },
  cut: { name: 'Cut It Down', ic: 'scissors', blurb: 'Trim a bloated answer to the target without losing the story.', skill: 'Writing under the cap', items: () => pick(CUT_PARAS, 1).map(c => ({ q: `Cut this to ${c.target} words or fewer. Keep the story.`, sub: 'Edit the text in the box.', sec: 120, pre: c.t, target: c.target, keys: c.keys })), score: scoreCut },
  iwe: { name: 'I, Not We', ic: 'user', blurb: 'Rewrite team-voice sentences so your own actions are clear.', skill: 'Owning your actions', items: () => pick(WE_LINES, 3).map(w => ({ q: w, sub: 'Rewrite it so your own part is clear.', sec: 40, pre: '' })), score: scoreWe },
  acro: { name: 'Acronym Hunt', ic: 'search', blurb: 'Fix a messy Part A list: full names, dates and hours per week.', skill: 'A clean Part A', items: () => pick(MESSY_LISTS, 1).map(m => ({ q: 'Fix this Part A list as if it were yours. Invent dates and hours where they\'re missing.', sub: 'Spell out every acronym.', sec: 120, pre: m })), score: scoreAcro }
};

let D = null;
export const drillActive = () => !!(D && !D.done);
export function startDrill(k) {
  const def = DRILLS[k]; if (!def) return;
  D = { k, def, items: def.items(), i: 0, res: [], done: false, state: 'gate' };
  show('drill', true); gate();
}
function gate() {
  D.state = 'gate';
  const it = D.items[D.i];
  $('#d-live').hidden = true; $('#d-res').hidden = true;
  const g = $('#d-gate'); g.hidden = false;
  g.innerHTML = `<p class="kicker">${esc(D.def.name)} · ${D.i + 1} of ${D.items.length}</p><h2 class="gate-h">${esc(D.def.skill)}</h2><div class="gate-t">${mmss(it.sec)}</div><p class="gate-q">${esc(D.def.blurb)}</p><div class="row center"><button id="dg-back">${D.i ? 'Quit drill' : 'Back'}</button><button class="pri big" id="dg-go">${D.i ? 'Next' : 'Start'}</button></div>`;
  $('#dg-go').onclick = () => { g.hidden = true; D.state = 'countdown'; countdown(begin); };
  $('#dg-back').onclick = () => { if (!D.i) { D = null; go('train'); } else leaveDrill('train'); };
  $('#dg-go').focus();
}
function begin() {
  if (!D || D.done) return;
  const it = D.items[D.i];
  D.state = 'live'; D.t0 = performance.now();
  $('#d-live').hidden = false;
  $('#d-mode').textContent = `${D.def.name} · ${D.i + 1} of ${D.items.length}`;
  $('#d-q').textContent = it.q; $('#d-sub').textContent = it.sub;
  const ta = $('#d-text'); ta.value = it.pre; ta.disabled = false; ta.rows = it.pre ? 9 : 3; ta.focus();
  $('#d-wc').textContent = wc(ta.value) + ' words';
  clearInterval(D.iv); D.iv = setInterval(tickD, 200); tickD();
}
function tickD() {
  if (!D || D.state !== 'live') return;
  const it = D.items[D.i], left = it.sec - (performance.now() - D.t0) / 1000;
  $('#d-timer').textContent = mmss(Math.ceil(Math.max(0, left)));
  ring($('#d-ring'), left / it.sec, false);
  $('#d-ringwrap').classList.toggle('low', left <= 10);
  if (left <= 0) submitItem();
}
function submitItem() {
  if (!D || D.state !== 'live') return;
  clearInterval(D.iv);
  const it = D.items[D.i], text = $('#d-text').value, notes = D.def.score(text, it);
  D.res.push({ q: it.q, text, notes, stars: notes.filter(x => x.ok).length });
  $('#d-text').disabled = true;
  if (D.i < D.items.length - 1) { D.i++; gate(); return; }
  finishDrill();
}
async function finishDrill() {
  D.done = true; D.state = 'done';
  const stars = Math.max(0, Math.min(5, Math.round(D.res.reduce((a, r) => a + r.stars, 0) / D.res.length)));
  const st = S.store, beforeXP = totalXP(), beforeB = badges();
  const rec = { id: Date.now(), ts: Date.now(), k: D.k, stars };
  const prevBest = Math.max(0, ...st.drills.filter(d => d.k === D.k).map(d => d.stars));
  st.drills.push(rec); if (st.drills.length > 150) st.drills = st.drills.slice(-150);
  save(); paintRank();
  const afterXP = totalXP(), promo = [];
  if (rankOf(beforeXP).name !== rankOf(afterXP).name) promo.push('Promoted to ' + rankOf(afterXP).name);
  badges().forEach((b, j) => { if (b[3] && !beforeB[j][3]) promo.push('Badge unlocked: ' + b[1]); });
  if (stars > prevBest && st.drills.filter(d => d.k === D.k).length > 1) promo.push('New best in ' + D.def.name);
  $('#d-live').hidden = true; $('#d-gate').hidden = true;
  const r = $('#d-res'); r.hidden = false;
  r.innerHTML = `<div class="mc"><strong>${stars >= 4 ? 'Nailed it' : stars >= 2 ? 'Drill complete' : 'Keep at it'}</strong><span class="stars" id="d-stars" aria-label="${stars} out of 5 stars">${'<i>★</i>'.repeat(5)}</span><span class="xp" id="d-xp">+0 XP</span><div class="promo" id="d-promo"></div></div>
    <div class="items">${D.res.map(x => `<div class="panel item"><p class="small mut">${esc(x.q)}</p><p class="ans">${esc(x.text) || '<span class="mut">(nothing written)</span>'}</p><ul class="checks">${x.notes.map(n => `<li class="${n.ok ? 'ok' : 'no'}">${n.ok ? '✓' : '✗'} ${esc(n.t)}</li>`).join('')}</ul></div>`).join('')}</div>
    <div class="row"><button class="pri" id="d-again">Go again</button><button id="d-back">Back to Train</button></div>`;
  $('#d-again').onclick = () => { const k = D.k; D = null; startDrill(k); };
  $('#d-back').onclick = () => { D = null; go('train'); };
  const sEls = [...r.querySelectorAll('#d-stars i')];
  for (let i = 0; i < 5; i++) { await wait(220); if (i < stars) { sEls[i].classList.add('lit'); pop(sEls[i], 'starpop'); sfx.star(i); } }
  countUp($('#d-xp'), drillXP(rec));
  await wait(500);
  if (promo.length) { $('#d-promo').innerHTML = promoChips(promo); sfx.fanfare(); if (promo.some(p => /Promoted|New best/.test(p))) confetti(); } else sfx.sting();
}
export function leaveDrill(to) {
  if (D.state !== 'live' && D.i === 0 && !D.res.length) { clearInterval(D.iv); D = null; show(to); return; }
  modal('Quit this drill?', 'Your answers so far won\'t be scored.', [{ label: 'Keep going' }, { label: 'Quit', pri: 1, fn: () => { clearInterval(D.iv); D = null; go(to); } }]);
}
$('#d-text').addEventListener('input', () => { if (!D || D.state !== 'live') return; $('#d-wc').textContent = wc($('#d-text').value) + ' words'; sfx.tick(); });
['paste', 'drop'].forEach(ev => $('#d-text').addEventListener(ev, e => { e.preventDefault(); toast('Pasting is off in drills too', 'warn'); sfx.err(); }));
$('#d-submit').onclick = () => submitItem();
$('#d-quit').onclick = () => { if (D) leaveDrill('train'); };
