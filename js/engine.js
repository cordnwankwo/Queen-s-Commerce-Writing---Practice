// The timed round, run as a small state machine: gate -> countdown -> live -> (next part gate) -> done.
import { S } from './state.js';
import { $, $$, esc, wc, mmss } from './util.js';
import { PROMPTS, PART_A_Q, PART_B_Q, SLOTS, QUAL, DIFF } from './content.js';
import { classify, analyzeA, PARTS, PNAME, CAP } from './scoring.js';
import { save, putReplay } from './storage.js';
import { sfx } from './audio.js';
import { countdown, ring, pop } from './fx.js';
import { recorder } from './replay.js';
import { dailyIndex, bumpDaily } from './progress.js';
import { show, showReport, toast, modal, go } from './ui.js';

const A_SEC = 300, B_SEC = 600;
export const MODES = {
  cold: { label: 'Cold Open', parts: ['A', 'B'], hard: true, paste: false, live: false, chips: 0, restart: false, oneShot: true },
  exam: { label: 'Exam round', parts: ['A', 'B'], hard: true, paste: false, live: false, chips: 0, restart: false, oneShot: true },
  daily: { label: 'Daily Challenge', parts: ['B'], hard: true, paste: false, live: false, chips: 0, restart: false, oneShot: true },
  l1: { label: 'Level 1: Guided', parts: ['B'], hard: false, paste: true, live: true, chips: 2, restart: true },
  l2: { label: 'Level 2: Assisted', parts: ['B'], hard: true, paste: false, live: true, chips: 1, restart: true },
  l3: { label: 'Level 3: Recall', parts: ['B'], hard: true, paste: false, live: true, chips: 0, restart: true },
  sprint: { label: 'Part A Sprint', parts: ['A'], hard: true, paste: false, live: true, chips: 0, restart: true }
};
let R = null, lastPi = -1;
export const roundActive = () => !!(R && !R.done);
const now = () => performance.now();
const el = () => (now() - R.t0) / 1000;

function pickPrompt(p, mode) {
  if (mode === 'daily') return dailyIndex();
  if (p >= 0) return p;
  let i; do { i = Math.floor(Math.random() * PROMPTS.length); } while (i === lastPi && PROMPTS.length > 1);
  return i;
}
export function startRound(mode, o = {}) {
  if (roundActive()) return;
  const c = MODES[mode];
  R = { mode, c, pi: pickPrompt(o.prompt ?? -1, mode), k: 0, text: { A: '', B: '' }, rec: {}, done: false, state: 'gate', iv: null, events: null, hidden: 0, hiddenAt: null };
  lastPi = R.pi;
  show('round', true);
  showGate();
}
function capFor(part) { if (S.store.settings.capScope === 'partB') return part === 'B' ? CAP : Infinity; return part === 'A' ? CAP : CAP - wc(R.text.A); }

function showGate() {
  R.state = 'gate';
  const part = R.c.parts[R.k], dur = part === 'A' ? A_SEC : B_SEC, first = R.k === 0, p = PROMPTS[R.pi];
  $('#r-live').hidden = true;
  const g = $('#r-gate'); g.hidden = false;
  const intro = R.mode === 'cold' ? "Your before photo. No prep, no hints. Write the way you would today." : R.mode === 'daily' ? "Today's prompt is the same for everyone. Real timing, no hints." : R.c.oneShot ? "Real timing, no hints, no pasting, one attempt." : R.mode === 'sprint' ? "Type your activities from memory. Your Vault stays hidden until you finish." : '';
  g.innerHTML = `<p class="kicker">${esc(R.c.label)}${part === 'B' && p ? ` · ${esc(QUAL[p.t])} · ${esc(DIFF[p.d])}` : ''}</p>
    <h2 class="gate-h">${part === 'A' ? 'Part A' : 'Part B'}</h2>
    <div class="gate-t">${mmss(dur)}</div>
    <p class="gate-q">${part === 'A' ? esc(PART_A_Q) : (R.c.oneShot || R.mode === 'sprint' ? esc(PART_B_Q) : esc(p.q))}</p>
    ${first && intro ? `<p class="mut">${esc(intro)}</p>` : ''}
    <p class="small mut">${part === 'B' && R.c.oneShot ? 'Your prompt appears when the clock starts. ' : ''}A 3-2-1 countdown starts the clock.${R.c.oneShot ? ' Once it starts, you can\'t restart this part.' : ''}</p>
    <div class="row center"><button id="g-back">${first ? 'Back' : 'End round'}</button><button class="pri big" id="g-go">Start ${part === 'A' ? 'Part A' : 'Part B'}</button></div>`;
  $('#g-go').onclick = () => { R.state = 'countdown'; g.hidden = true; countdown(beginPart); };
  $('#g-back').onclick = () => { if (first) { R = null; go('home'); } else leaveRound('home'); };
  $('#g-go').focus();
}

function beginPart() {
  if (!R || R.done) return;
  const part = R.c.parts[R.k], dur = part === 'A' ? A_SEC : B_SEC, c = R.c;
  R.state = 'live'; R.part = part; R.dur = dur; R.t0 = now(); R.warned = false; R.said = {};
  R.rec[part] = { dur, firstKey: null, firstSentence: null, lastKey: null, pauses: [], samples: [0], partT: { S: null, T: null, A: null, R: null, L: null }, submitted: null, good: '' };
  R.recorder = recorder();
  $('#r-live').hidden = false;
  $('#r-mode').textContent = `${c.label} · ${part === 'A' ? 'Part A' : 'Part B'}`;
  const p = PROMPTS[R.pi];
  $('#r-tag').textContent = part === 'B' && p ? `${QUAL[p.t]} · ${DIFF[p.d]}` : '';
  $('#r-prompt').textContent = part === 'A' ? PART_A_Q : p.q;
  const ta = $('#r-text'); ta.value = ''; ta.disabled = false;
  ta.placeholder = part === 'A' ? 'One activity per line: full name, dates, hours per week' : '';
  $('#r-aref').hidden = !(part === 'B' && R.text.A.trim()); $('#r-aref-t').textContent = R.text.A;
  const side = c.live && part === 'B';
  $('#r-side').hidden = !side; $('#r-grid').classList.toggle('solo', !side);
  $('#r-restart').hidden = !c.restart;
  $('#r-submit').textContent = 'Submit';
  $('#r-foot').textContent = c.oneShot ? 'No hints. One attempt.' : c.paste ? 'Click a phrase to drop it in.' : 'Pasting is off, like the real thing.';
  $('#r-star').innerHTML = PARTS.map(x => `<div id="st-${x}" class="st"><b>${x}</b><span>${PNAME[x]}</span></div>`).join('');
  $('#r-freeze').textContent = '0';
  $('#r-hint').innerHTML = '';
  renderChips(); updateWords(); tick();
  clearInterval(R.iv); R.iv = setInterval(tick, 200);
  ta.focus();
}

function renderChips() {
  const show = R.c.chips > 0 && R.part === 'B';
  $('#r-chipbox').hidden = !show;
  const vault = S.store.vault.filter(v => v.name.trim());
  $('#r-storybox').hidden = !(show && vault.length);
  if (!show) return;
  const mine = SLOTS.map(s => ({ s, list: (S.store.kit[s.k] || []).concat((S.store.custom[s.k] || []).filter(x => !(S.store.kit[s.k] || []).includes(x))) })).filter(x => x.list.length);
  const groups = mine.length ? mine : SLOTS.map(s => ({ s, list: s.ph.slice(0, 1) }));
  $('#r-chiph').textContent = R.c.chips === 2 ? 'Your phrases' : 'Your phrases (type them)';
  $('#r-chips').innerHTML = groups.map(g => `<div class="cg"><div class="small mut">${g.s.p ? `<span class="tag t${g.s.p}">${g.s.p}</span>` : ''}${esc(g.s.label)}</div><div class="chips">${g.list.map(p => R.c.chips === 2 ? `<button class="chip" data-ins="${esc(p)}">${esc(p)}</button>` : `<span class="chip static">${esc(p)}</span>`).join('')}</div></div>`).join('') + (mine.length ? '' : '<p class="small mut">Starter phrases. Pick your own in the Prep Room.</p>');
  $('#r-story').innerHTML = vault.map(v => `<p><b>${esc(v.name)}</b><br>${[v.moment, v.choice, v.result, v.lesson].filter(x => x.trim()).map(esc).join(' → ') || '<span class="mut">No story notes yet</span>'}</p>`).join('');
}

function tick() {
  if (!R || R.done || R.state !== 'live') return;
  const r = R.rec[R.part], t = el(), left = R.dur - t;
  $('#r-timer').textContent = left >= 0 ? mmss(Math.ceil(left)) : '+' + mmss(-left);
  const tw = $('#r-ringwrap'); tw.classList.toggle('low', left <= 60 && left > 0); tw.classList.toggle('over', left < 0);
  ring($('#r-ring'), left / R.dur, left < 0);
  if (left <= 60 && !R.warned && left > 0) { R.warned = true; sfx.warn(); }
  for (const m of [300, 60]) if (left <= m && left > m - 2 && !R.said[m] && R.dur > m) { R.said[m] = 1; $('#r-sr').textContent = m === 60 ? 'One minute left' : 'Five minutes left'; }
  const b = Math.floor(t / 5);
  if (b < 240 && r.samples[b] == null) { const n = wc($('#r-text').value); for (let i = r.samples.length; i <= b; i++) r.samples[i] = n; }
  if (R.c.live && R.part === 'B') {
    $('#r-now').style.left = Math.min(100, t / R.dur * 100) + '%';
    const d = r.partT; let msg = 'Scene and your task in the first third.';
    if (t > R.dur / 3 && d.A == null) msg = 'Move into what you did. Start with "I...".';
    else if (t > R.dur - 120 && d.R == null) msg = 'Land it: the outcome, then your lesson.';
    else if (d.R != null && d.L == null) msg = 'Add one line on what you took from it.';
    else if (d.L != null) msg = 'Ending is in. Tighten or submit.';
    else if (d.A != null) msg = 'Action is the heart of it. Keep going.';
    $('#r-pacetxt').textContent = msg;
    const idle = r.firstKey == null ? t : t - r.lastKey, h = $('#r-hint');
    if ((r.firstKey == null && t >= 15) || (r.firstKey != null && idle >= 8)) {
      const pool = (S.store.custom.recover || []).concat(S.store.kit.recover || []);
      const all = pool.length ? pool : SLOTS[9].ph;
      const line = r.firstKey == null ? all[0] : (left < 120 ? (all.find(x => /looking back/i.test(x)) || all[0]) : (all.find(x => /mattered most/i.test(x)) || all[Math.min(1, all.length - 1)]));
      if (!h.dataset.on) { h.dataset.on = '1'; h.innerHTML = `<b>Stuck?</b> Try: ${esc(line)}`; pop(h); }
    } else if (h.dataset.on) { h.dataset.on = ''; h.innerHTML = ''; }
  }
  if (left <= 0 && R.c.hard) endPart('time');
}
function updateWords() {
  const n = wc($('#r-text').value), lim = capFor(R.part);
  let sub = '';
  if (R.part === 'B' && S.store.settings.capScope === 'whole' && R.text.A.trim()) sub = `Part A used ${wc(R.text.A)}, ${Math.max(0, lim - n)} left`;
  else if (lim !== Infinity) sub = `${Math.max(0, lim - n)} left`; else sub = 'No cap on this part';
  const w = $('#r-words');
  if (w.dataset.n !== String(n)) { w.dataset.n = n; w.innerHTML = `<b>${n}</b>${lim !== Infinity ? ' / ' + lim : ''} words<small>${esc(sub)}</small>`; pop(w.firstChild, 'tickpop'); }
}
function onType(inserted) {
  if (!R || R.done || R.state !== 'live') return;
  const ta = $('#r-text'), r = R.rec[R.part], t = el(), lim = capFor(R.part);
  if (wc(ta.value) > lim) { const p = ta.selectionStart; ta.value = r.good; ta.setSelectionRange(Math.min(p, ta.value.length), Math.min(p, ta.value.length)); toast('Word limit reached', 'warn'); sfx.err(); updateWords(); return; }
  r.good = ta.value;
  R.recorder.push(t, ta.value);
  if (r.firstKey == null) r.firstKey = t; else if (!inserted && t - r.lastKey >= 5) r.pauses.push({ s: r.lastKey, d: t - r.lastKey });
  r.lastKey = t;
  if (!inserted) sfx.tick();
  if (r.firstSentence == null && wc(ta.value) >= 4 && /[a-z0-9)'"][.!?]["')]?(\s|$)/i.test(ta.value)) r.firstSentence = t;
  if (R.part === 'B') {
    const sents = classify(ta.value), has = { S: 0, T: 0, A: 0, R: 0, L: 0 };
    sents.forEach(s => { if (s.lab === '?') return; has[s.lab === 'L' ? 'R' : s.lab] = 1; if (s.lesson) has.L = 1; });
    for (const p of ['S', 'T', 'A', 'R', 'L']) if (has[p] && r.partT[p] == null) {
      r.partT[p] = t;
      if (R.c.live && p !== 'L') { const e = $('#st-' + p); e.classList.add('on'); pop(e, 'stamp'); sfx.stamp(); }
    }
    if (R.c.live) { PARTS.forEach(p => $('#st-' + p).classList.toggle('on', !!has[p])); $('#r-freeze').textContent = r.pauses.length; }
  }
  updateWords();
}
const ta0 = $('#r-text');
ta0.addEventListener('input', () => onType(false));
const blockPaste = e => { if (R && !R.c.paste) { e.preventDefault(); toast('Pasting is off, like the real platform', 'warn'); sfx.err(); } };
ta0.addEventListener('paste', blockPaste); ta0.addEventListener('drop', blockPaste);
ta0.addEventListener('beforeinput', e => { if (R && !R.c.paste && /insertFromPaste|insertFromDrop/.test(e.inputType)) e.preventDefault(); });

$('#r-chips').addEventListener('click', e => {
  const b = e.target.closest('[data-ins]'); if (!b || !R || R.state !== 'live') return;
  const ta = $('#r-text'), p = b.dataset.ins.replace(/\s*\.\.\.\s*$/, '').replace(/^\.\.\.,?\s*/, '');
  const s = ta.selectionStart ?? ta.value.length, en = ta.selectionEnd ?? s, pre = ta.value.slice(0, s), sep = pre && !/\s$/.test(pre) ? ' ' : '';
  const ins = p + ' ', next = pre + sep + ins + ta.value.slice(en);
  if (wc(next) > capFor('B')) { toast('That would go over the word limit', 'warn'); return; }
  ta.value = next; ta.focus();
  const at = (pre + sep).length, br = ins.search(/\[[^\]]*\]/);
  if (br >= 0) { const m = ins.slice(br).match(/^\[[^\]]*\]/)[0]; ta.setSelectionRange(at + br, at + br + m.length); } else ta.setSelectionRange(at + ins.length, at + ins.length);
  sfx.click(); onType(true);
});

$('#r-leave').onclick = () => { if (R) leaveRound('home'); };
let armed = 0;
$('#r-submit').onclick = () => {
  if (!R || R.state !== 'live') return;
  if (Date.now() - armed > 3000) { armed = Date.now(); $('#r-submit').textContent = 'Click again to submit'; setTimeout(() => { if ($('#r-submit')) $('#r-submit').textContent = 'Submit'; }, 3000); return; }
  armed = 0; endPart('submit');
};
$('#r-restart').onclick = () => {
  if (!R || R.done || !R.c.restart) return;
  modal('Restart this round?', 'You get a fresh prompt and the clock resets. This attempt won\'t be saved.', [{ label: 'Keep writing' }, { label: 'Restart', pri: 1, fn: () => { clearInterval(R.iv); const m = R.mode; R = null; startRound(m); } }]);
};
export function leaveRound(to) {
  const started = R.state === 'live' || R.k > 0, one = R.c.oneShot && started;
  if (!started) { clearInterval(R.iv); R = null; show(to); return; }
  modal(one ? 'End this attempt?' : 'Leave this round?', one ? 'In the real thing you get one attempt. Leaving now ends this round, and nothing is saved.' : 'This round won\'t be saved.', [{ label: 'Keep writing' }, { label: one ? 'End attempt' : 'Leave', pri: 1, fn: () => { clearInterval(R.iv); R = null; go(to); } }]);
}
document.addEventListener('visibilitychange', () => {
  if (!R || R.state !== 'live') return;
  if (document.hidden) R.hiddenAt = now();
  else if (R.hiddenAt != null) { const d = (now() - R.hiddenAt) / 1000; R.hidden += d; R.hiddenAt = null; if (d >= 2) toast(`You left the tab for ${Math.round(d)}s. The clock kept running, like the real thing.`, 'warn'); tick(); }
});

function endPart(reason) {
  if (!R || R.done || R.state !== 'live') return;
  clearInterval(R.iv);
  const r = R.rec[R.part], t = Math.min(el(), R.c.hard ? R.dur : el()), ta = $('#r-text');
  r.submitted = t; R.text[R.part] = ta.value;
  const n = wc(ta.value); for (let i = r.samples.length; i <= Math.floor(t / 5); i++) r.samples[i] = n;
  if (reason === 'time' && r.lastKey != null && t - r.lastKey >= 5 && (R.part === 'A' || r.partT.R == null)) r.pauses.push({ s: r.lastKey, d: t - r.lastKey });
  if (R.part === 'B') R.events = R.recorder.events.slice();
  ta.disabled = true;
  if (R.k < R.c.parts.length - 1) { R.k++; if (reason === 'time') toast('Time. On to Part B.'); showGate(); return; }
  R.done = true; R.state = 'done'; finish();
}
function finish() {
  const st = S.store;
  const s = { id: Date.now(), ts: Date.now(), v: 2, mode: R.mode, pi: R.c.parts.includes('B') ? R.pi : null, prompt: R.c.parts.includes('B') ? PROMPTS[R.pi].q : PART_A_Q, cap: st.settings.capScope, textA: R.text.A, textB: R.text.B, hidden: Math.round(R.hidden) };
  if (R.rec.A) s.A = Object.assign({ submitted: R.rec.A.submitted, firstKey: R.rec.A.firstKey }, analyzeA(R.text.A)); if (s.A) delete s.A.rows;
  if (R.rec.B) { const r = R.rec.B; const fk = r.firstKey ?? r.submitted; s.B = { dur: r.dur, firstKey: r.firstKey, firstSentence: r.firstSentence, freezes: r.pauses.length, think: fk + r.pauses.reduce((a, p) => a + p.d, 0), submitted: r.submitted, samples: r.samples, pauses: r.pauses, partT: r.partT, words: wc(R.text.B) }; }
  if (R.mode === 'daily') s.streak = bumpDaily();
  const before = { history: st.history.slice(), drills: st.drills.slice(), daily: Object.assign({}, st.daily) };
  st.history.push(s); if (st.history.length > 80) st.history = st.history.slice(-80);
  if (R.mode === 'cold') st.baseline = s;
  if (R.events) putReplay(s.id, { dur: s.B.submitted, events: R.events });
  save();
  R = null;
  showReport(s, { fresh: true, before });
}
