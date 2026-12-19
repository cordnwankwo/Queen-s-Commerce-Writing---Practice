// Screens, overlays and the results report.
import { S } from './state.js';
import { $, $$, esc, wc, mmss, secs, fmtDate, icon, dayKey } from './util.js';
import { PROMPTS, QUAL, DIFF, SLOTS, PASSAGE } from './content.js';
import { analysisOf, signals, starsFor, fixNext, markup, PARTS, PNAME, CAP, acronyms, budgetFor } from './scoring.js';
import { save, saveSoon, getReplay, pack, unpack, COACH_PREFIX, SAVE_PREFIX, fresh, migrate, clearReplays } from './storage.js';
import { totalXP, rankOf, roundXP, records, newRecords, badges, missions, recommended, dailyIndex, dailyDone, liveStreak, RANKS } from './progress.js';
import { sfx, unlockAudio } from './audio.js';
import { pop, confetti, countUp, wait, applyPrefs, motionOK } from './fx.js';
import { mountReplay } from './replay.js';
import { startRound, roundActive, leaveRound, MODES } from './engine.js';
import { startDrill, drillActive, leaveDrill, DRILLS } from './drills.js';

// ---------- navigation ----------
const RENDER = {};
export function go(v) {
  if (roundActive()) { leaveRound(v); return; }
  if (drillActive()) { leaveDrill(v); return; }
  show(v);
}
export function show(v, internal) {
  S.view = v;
  $$('[data-view]').forEach(s => { const on = s.dataset.view === v; s.hidden = !on; if (on) pop(s, 'enter'); });
  $$('.nav [data-go]').forEach(b => b.dataset.go === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  paintRank();
  if (!internal && RENDER[v]) RENDER[v]();
  window.scrollTo(0, 0);
}
document.addEventListener('click', e => {
  unlockAudio();
  const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); sfx.click(); go(g.dataset.go); return; }
  const r = e.target.closest('[data-round]'); if (r) { e.preventDefault(); sfx.click(); startRound(r.dataset.round, { prompt: r.dataset.prompt != null ? +r.dataset.prompt : -1 }); return; }
  const d = e.target.closest('[data-drill]'); if (d) { e.preventDefault(); sfx.click(); startDrill(d.dataset.drill); return; }
  const t = e.target.closest('.tip'); if (t) { e.preventDefault(); openTip(t); return; }
  if (!e.target.closest('#tipbox')) closeTip();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeTip(); if (!$('#modal').hidden && modal.cancel) { $('#modal').hidden = true; modal.cancel(); } } });
export function runDrillKey(k) {
  if (k === 'prep') go('prep'); else if (/^l\d$|^sprint$/.test(k)) startRound(k); else startDrill(k);
}

// ---------- small UI pieces ----------
export function toast(msg, kind = '') {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast ' + kind; t.hidden = false; pop(t, 'toastin');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.hidden = true, 2800);
}
export function modal(title, body, btns) {
  $('#m-title').textContent = title; $('#m-body').textContent = body;
  const b = $('#m-btns'); b.innerHTML = '';
  modal.cancel = () => { };
  btns.forEach((x, i) => { const e = document.createElement('button'); e.textContent = x.label; if (x.pri) e.className = 'pri'; e.onclick = () => { $('#modal').hidden = true; x.fn && x.fn(); }; b.appendChild(e); if (i === 0 && !x.fn) modal.cancel = () => { }; });
  $('#modal').hidden = false; pop($('#modal .box'), 'enter');
  b.firstChild && b.firstChild.focus();
}
function openTip(btn) {
  const box = $('#tipbox'); box.textContent = btn.dataset.tip; box.hidden = false;
  const r = btn.getBoundingClientRect();
  box.style.top = (r.bottom + scrollY + 8) + 'px';
  box.style.left = Math.max(12, Math.min(innerWidth - 292, r.left + scrollX - 130)) + 'px';
  pop(box, 'enter');
}
function closeTip() { const b = $('#tipbox'); if (b) b.hidden = true; }
const tip = t => `<button class="tip" type="button" data-tip="${esc(t)}" aria-label="What's this?">?</button>`;
export const promoChips = list => (list.length > 4 ? list.slice(0, 3).concat([`+${list.length - 3} more on your Progress page`]) : list).map(p => `<span class="promo-chip">${icon(/Badge/.test(p) ? 'trophy' : /record|best/i.test(p) ? 'star' : 'bolt')}${esc(p)}</span>`).join('');
const starRow = (n, lit = true) => `<span class="stars" aria-label="${n} out of 5 stars">${[0, 1, 2, 3, 4].map(i => `<i class="${lit && i < n ? 'lit' : ''}">★</i>`).join('')}</span>`;

// ---------- header ----------
export function paintRank() {
  if (!S.store) return;
  const xp = totalXP(), r = rankOf(xp), pct = r.next ? Math.round((xp - r.floor) / (r.next[0] - r.floor) * 100) : 100;
  $('#rank').innerHTML = `<span class="rk">${esc(r.name)}</span><span class="xb" aria-hidden="true"><i style="width:${pct}%"></i></span><span class="xpn">${xp} XP</span>`;
  $('#rank').setAttribute('aria-label', `Rank ${r.name}, ${xp} XP`);
  const snd = $('#snd'); snd.innerHTML = icon(S.store.settings.sound ? 'sound' : 'mute'); snd.setAttribute('aria-label', S.store.settings.sound ? 'Mute sound' : 'Turn sound on'); snd.setAttribute('aria-pressed', !S.store.settings.sound);
}
$('#snd').onclick = () => { S.store.settings.sound = !S.store.settings.sound; save(); paintRank(); if (S.store.settings.sound) { unlockAudio(); sfx.click(); } toast(S.store.settings.sound ? 'Sound on' : 'Sound off'); };

// ---------- home ----------
RENDER.home = () => {
  const ms = missions(), nx = ms.find(m => !m.done) || ms[4], xp = totalXP(), r = rankOf(xp);
  const go1 = nx.done ? { k: 'exam', t: 'Another Exam round' } : nx;
  $('#h-cta').innerHTML = `<button class="pri big" id="h-next">${icon('play')} ${nx.done ? 'Another Exam round' : 'Next: ' + esc(nx.t)}</button><button class="ghost" data-go="train">Drills</button>`;
  $('#h-next').onclick = () => missionGo(go1.k);
  const pct = r.next ? Math.round((xp - r.floor) / (r.next[0] - r.floor) * 100) : 100;
  const di = PROMPTS[dailyIndex()], done = dailyDone(), streak = liveStreak();
  $('#h-side').innerHTML = `
    <div class="rankcard"><div class="rc-top"><div><span class="kicker">Rank</span><b class="rc-name">${esc(r.name)}</b></div><div class="rc-xp">${xp}<small>XP</small></div></div>
      <div class="bar"><i style="width:${pct}%"></i></div><p class="small">${r.next ? `${r.next[0] - xp} XP to ${esc(r.next[1])}` : 'Top rank. Keep your streak alive.'}</p></div>
    <div class="dailycard ${done ? 'done' : ''}"><div class="dc-top">${icon('cal')}<div><span class="kicker">Daily Challenge</span><b>${esc(QUAL[di.t])} · ${esc(DIFF[di.d])}</b></div><span class="flame" title="Daily streak">${icon('flame')}${streak}</span></div>
      <p class="small">${done ? 'Done for today. Same time tomorrow keeps the streak going.' : 'One Part B prompt, same for everyone today. No hints.'}</p>
      ${done ? '' : '<button class="pri" data-round="daily">Play today\'s challenge</button>'}</div>
    ${dividendMini()}`;
  $('#h-missions').innerHTML = ms.map(m => `<button class="mission ${m.done ? 'done' : ''} ${m === nx && !m.done ? 'next' : ''}" data-mission="${m.k}"><span class="mtile">${icon(m.ic)}</span><span class="mtxt"><b>${esc(m.t)}</b><span>${esc(m.d)}</span></span><span class="mst">${m.done ? icon('check') + 'Done' : m === nx ? 'Next' : ''}</span></button>`).join('');
  $$('#cap-seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.cap === S.store.settings.capScope));
};
function missionGo(k) { if (k === 'cold') startRound('cold'); else if (k === 'exam') startRound('exam'); else go(k); }
$('#h-missions').addEventListener('click', e => { const b = e.target.closest('[data-mission]'); if (b) { sfx.click(); missionGo(b.dataset.mission); } });
$('#cap-seg').addEventListener('click', e => { const b = e.target.closest('[data-cap]'); if (!b) return; S.store.settings.capScope = b.dataset.cap; save(); RENDER.home(); toast(b.dataset.cap === 'whole' ? 'Counting both parts toward 335 words' : 'Counting Part B only toward 335 words'); });
function dividendMini() {
  const base = S.store.baseline && S.store.baseline.B, last = [...S.store.history].reverse().find(x => x.mode !== 'cold' && x.B);
  const sample = !(base && last);
  const a = sample ? { firstSentence: 74, freezes: 9, think: 318 } : base, b = sample ? { firstSentence: 21, freezes: 2, think: 126 } : last.B;
  const rows = [['First sentence', a.firstSentence, b.firstSentence, secs], ['Freezes', a.freezes, b.freezes, x => x == null ? '—' : String(x)], ['Time stuck', a.think, b.think, secs]];
  return `<div class="divmini"><span class="kicker">${sample ? 'Cold vs. prepared (sample)' : 'You vs. your Cold Open'}</span>${rows.map(([l, x, y, f]) => { const mx = Math.max(x || 0, y || 0, 1); return `<div class="dm"><b>${l}</b><span class="dmr"><em>Cold</em><span class="f"><i class="c" style="width:${(x || 0) / mx * 100}%"></i></span><span>${f(x)}</span></span><span class="dmr"><em>Now</em><span class="f"><i class="p" style="width:${(y || 0) / mx * 100}%"></i></span><span>${f(y)}</span></span></div>`; }).join('')}</div>`;
}

// ---------- warm-up ----------
const PW = PASSAGE.split(' '); let WU = null;
RENDER.warmup = () => { if (!WU || WU.done) resetWarm(); paintPassage(); };
function resetWarm() { clearInterval(WU && WU.iv); WU = { start: null, iv: null, done: false }; const i = $('#wu-in'); i.value = ''; i.disabled = false; $('#wu-time').textContent = '1:00'; $('#wu-res').hidden = true; paintPassage(); }
function paintPassage() { const typed = ($('#wu-in').value.trim().match(/\S+/g) || []); $('#wu-pass').innerHTML = PW.map((w, i) => i < typed.length ? `<span class="${typed[i] === w ? 'ok' : 'bad'}">${esc(w)}</span>` : (i === typed.length ? `<span class="cur">${esc(w)}</span>` : esc(w))).join(' '); }
$('#wu-in').addEventListener('paste', e => { e.preventDefault(); toast('Paste is off here too', 'warn'); });
$('#wu-in').addEventListener('input', () => {
  if (!WU) resetWarm(); if (WU.done) return;
  if (!WU.start) { WU.start = Date.now(); WU.iv = setInterval(tickWarm, 200); }
  sfx.tick(); paintPassage();
  if (($('#wu-in').value.trim().match(/\S+/g) || []).length >= PW.length && /\s$|[.]$/.test($('#wu-in').value)) endWarm();
});
function tickWarm() { const el = (Date.now() - WU.start) / 1000; $('#wu-time').textContent = mmss(60 - el); if (el >= 60) endWarm(); }
function endWarm() {
  clearInterval(WU.iv); WU.done = true; const el = Math.min(60, Math.max(1, (Date.now() - WU.start) / 1000));
  const typed = ($('#wu-in').value.trim().match(/\S+/g) || []), ok = typed.filter((w, i) => w === PW[i]).length;
  const wpm = Math.round(ok / (el / 60)), acc = typed.length ? Math.round(ok / typed.length * 100) : 0;
  $('#wu-in').disabled = true; const first = !S.store.wpm; S.store.wpm = { wpm, acc, ts: Date.now() }; save(); paintRank();
  const ten = wpm * 10;
  const line = ten >= CAP ? `At ${wpm} WPM, ten minutes is about ${ten} words. The cap is ${CAP}. Typing isn't your limit. Thinking is, and prep shrinks thinking time.` : `At ${wpm} WPM, ten minutes is about ${ten} words, under the ${CAP}-word cap. Typing speed matters for you, so warm up a few times a week, and use prep so none of those minutes go to deciding what to say.`;
  $('#wu-res').innerHTML = `<div class="score3"><div><b>${wpm}</b><span>words per minute</span></div><div><b>${acc}%</b><span>accuracy</span></div></div><p class="math">${esc(line)}</p><div class="row"><button class="pri" id="wu-next">${S.store.baseline ? 'Go to the Prep Room' : 'Next: Cold Open'}</button><button id="wu-again">Again</button></div>`;
  $('#wu-res').hidden = false; pop($('#wu-res'), 'enter'); sfx.sting();
  if (first) toast('+20 XP for warming up');
  $('#wu-next').onclick = () => S.store.baseline ? go('prep') : startRound('cold');
  $('#wu-again').onclick = resetWarm;
}
$('#wu-reset').onclick = resetWarm;

// ---------- prep room ----------
RENDER.prep = () => {
  $('#vault').innerHTML = S.store.vault.map((v, i) => `<div class="panel va" data-i="${i}">
    <div class="g"><label>Activity ${i + 1}, full name<input id="v${i}-name" data-f="name" value="${esc(v.name)}" placeholder="${i === 0 ? 'e.g. Senior Varsity Football, team captain' : ''}"></label><label>Start<input id="v${i}-start" data-f="start" value="${esc(v.start)}" placeholder="${i === 0 ? 'Sept 2023' : ''}"></label><label>End<input id="v${i}-end" data-f="end" value="${esc(v.end)}" placeholder="${i === 0 ? 'Present' : ''}"></label><label>Hours per week<input id="v${i}-hours" data-f="hours" value="${esc(v.hours)}" inputmode="decimal" placeholder="${i === 0 ? '6' : ''}"></label></div>
    <div class="s"><label>The moment<input id="v${i}-moment" data-f="moment" value="${esc(v.moment)}" placeholder="${i === 0 ? 'When it got hard' : ''}"></label><label>Your choice<input id="v${i}-choice" data-f="choice" value="${esc(v.choice)}" placeholder="${i === 0 ? 'What you decided to do' : ''}"></label><label>The result<input id="v${i}-result" data-f="result" value="${esc(v.result)}" placeholder="${i === 0 ? 'What changed, with a number' : ''}"></label><label>The lesson<input id="v${i}-lesson" data-f="lesson" value="${esc(v.lesson)}" placeholder="${i === 0 ? 'What you took from it' : ''}"></label></div>
    <div class="flags" id="v${i}-flags"></div></div>`).join('');
  S.store.vault.forEach((v, i) => paintFlags(i));
  $('#kit').innerHTML = SLOTS.map(s => { const sel = S.store.kit[s.k] || [], cus = S.store.custom[s.k] || []; return `<div class="panel" data-k="${s.k}"><h3>${s.p ? `<span class="tag t${s.p}">${s.p}</span>` : `<span class="tag tX">+</span>`}${esc(s.label)}</h3><p class="small mut">${esc(s.hint)}</p><div class="chips">${s.ph.concat(cus).map(p => `<button class="chip" data-ph="${esc(p)}" aria-pressed="${sel.includes(p) || cus.includes(p)}">${esc(p)}</button>`).join('')}</div><div class="row nowrap"><input id="c-${s.k}" placeholder="Write your own" aria-label="Your own phrase for ${esc(s.label)}"><button data-add="${s.k}">Add</button></div></div>`; }).join('');
  paintPrepMeter();
};
function paintPrepMeter() {
  const v = S.store.vault, ready = v.filter(x => x.name.trim() && x.start.trim() && x.end.trim() && x.hours.trim() && !acronyms(x.name).length).length;
  const kitN = SLOTS.filter(s => (S.store.kit[s.k] || []).length || (S.store.custom[s.k] || []).length).length;
  $('#prep-meter').innerHTML = `<div><b>${ready}/5</b><span>activities ready for Part A</span></div><div><b>${kitN}/${SLOTS.length}</b><span>phrase rows picked</span></div>`;
}
function paintFlags(i) {
  const v = S.store.vault[i], f = [];
  if (!v.name.trim()) { $(`#v${i}-flags`).innerHTML = ''; return; }
  const ac = acronyms(v.name);
  if (ac.length) f.push(`<span class="flag">Spell out ${esc(ac.join(', '))}</span>`);
  if (!v.start.trim() || !v.end.trim()) f.push('<span class="flag">Add start and end dates</span>');
  if (!v.hours.trim()) f.push('<span class="flag">Add hours per week</span>');
  if (!v.moment.trim() || !v.lesson.trim()) f.push('<span class="flag">Add a moment and a lesson</span>');
  if (!f.length) f.push(`<span class="flag good">${icon('check')}Ready for Part A and Part B</span>`);
  $(`#v${i}-flags`).innerHTML = f.join('');
}
$('#vault').addEventListener('input', e => { const c = e.target.closest('.va'); if (!c || !e.target.dataset.f) return; const i = +c.dataset.i; S.store.vault[i][e.target.dataset.f] = e.target.value; paintFlags(i); paintPrepMeter(); saveSoon(); });
$('#kit').addEventListener('click', e => {
  const add = e.target.closest('[data-add]');
  if (add) { const k = add.dataset.add, inp = $('#c-' + k), val = inp.value.trim(); if (!val) return; S.store.custom[k] = S.store.custom[k] || []; if (!S.store.custom[k].includes(val)) S.store.custom[k].push(val); save(); RENDER.prep(); sfx.click(); toast('Added to your kit'); return; }
  const ch = e.target.closest('.chip'); if (!ch) return; const k = ch.closest('[data-k]').dataset.k, p = ch.dataset.ph, cus = S.store.custom[k] || [];
  if (cus.includes(p)) { S.store.custom[k] = cus.filter(x => x !== p); save(); RENDER.prep(); return; }
  const sel = S.store.kit[k] = S.store.kit[k] || [], on = sel.includes(p);
  if (on) S.store.kit[k] = sel.filter(x => x !== p); else { if (sel.length >= 2) { toast('Two per row keeps them memorable. Unpick one first.', 'warn'); sfx.err(); return; } sel.push(p); }
  ch.setAttribute('aria-pressed', !on); pop(ch); sfx.click(); save(); paintPrepMeter();
});
$('#kit').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id && e.target.id.startsWith('c-')) { e.preventDefault(); e.target.nextElementSibling.click(); } });

// ---------- train ----------
const LEVELS = [
  { k: 'l1', t: 'Level 1: Guided', d: 'Your phrases sit beside the box. Click one to drop it in. The timer won\'t cut you off.', ic: 'kit' },
  { k: 'l2', t: 'Level 2: Assisted', d: 'Phrases visible, but you type them. Pasting off, real timer.', ic: 'bolt' },
  { k: 'l3', t: 'Level 3: Recall', d: 'No phrases. Just S, T, A and R lighting up as you go.', ic: 'spark' },
  { k: 'sprint', t: 'Part A Sprint', d: 'Five minutes to type your activity list from memory.', ic: 'flag' }
];
RENDER.train = () => {
  const rec = recommended(), dr = S.store.drills;
  const best = k => Math.max(0, ...dr.filter(d => d.k === k).map(d => d.stars));
  const q = $('#t-q').value || '', d = $('#t-d').value || '';
  $('#t-prompt').innerHTML = '<option value="-1">Random prompt</option>' + PROMPTS.map((p, i) => ({ p, i })).filter(x => (!q || x.p.t === q) && (!d || String(x.p.d) === d)).map(({ p, i }) => `<option value="${i}">${esc(DIFF[p.d])} · ${esc(QUAL[p.t])}: ${esc(p.q)}</option>`).join('');
  const recName = DRILLS[rec] ? DRILLS[rec].name : (LEVELS.find(l => l.k === rec) || {}).t || 'Add details in the Prep Room';
  $('#t-rec').innerHTML = `${icon('spark')}<span><b>Recommended next: ${esc(recName)}</b><span class="small">${S.store.history.some(x => x.textB) ? 'Picked from the weakest signal in your last round.' : 'Start here to warm up your opening.'}</span></span>`;
  const card = (k, t, dsc, ic, isRound, stars) => `<div class="mcard ${k === rec ? 'rec' : ''}">${k === rec ? '<span class="ribbon">Recommended</span>' : ''}<span class="mtile">${icon(ic)}</span><h3>${esc(t)}</h3><p>${esc(dsc)}</p>${stars != null ? `<div class="mfoot">${starRow(stars)}<span class="small mut">${stars ? 'best' : 'new'}</span></div>` : ''}<button class="pri" ${isRound ? `data-lv="${k}"` : `data-drill="${k}"`}>Play</button></div>`;
  $('#levels').innerHTML = LEVELS.map(l => card(l.k, l.t, l.d, l.ic, true, null)).join('');
  $('#drills').innerHTML = Object.entries(DRILLS).map(([k, x]) => card(k, x.name, x.blurb, x.ic, false, best(k))).join('');
  const n = Object.values(S.store.kit).reduce((a, x) => a + x.length, 0) + Object.values(S.store.custom).reduce((a, x) => a + x.length, 0);
  $('#t-kitnote').textContent = n < 4 ? 'Tip: pick a few phrases in the Prep Room first. Level 1 uses them.' : '';
};
$('#t-q').onchange = $('#t-d').onchange = () => RENDER.train();
$('#levels').addEventListener('click', e => { const b = e.target.closest('[data-lv]'); if (!b) return; const k = b.dataset.lv; if (k === 'sprint' && !S.store.vault.some(v => v.name.trim())) { toast('Add your activities in the Prep Room first', 'warn'); go('prep'); return; } sfx.click(); startRound(k, { prompt: +$('#t-prompt').value }); });

// ---------- exam ----------
RENDER.exam = () => {
  const b = S.store.baseline, di = PROMPTS[dailyIndex()], done = dailyDone();
  $('#x-cards').innerHTML = `
    <div class="mcard"><span class="mtile">${icon('snow')}</span><h3>Cold Open</h3><p>${b ? `Your before photo is from ${fmtDate(b.ts)}. Redoing it replaces it.` : 'Do this before you prep. It\'s your before photo.'}</p><button class="pri" data-round="cold">${b ? 'Redo Cold Open' : 'Start Cold Open'}</button></div>
    <div class="mcard rec"><span class="ribbon">The real thing</span><span class="mtile">${icon('flag')}</span><h3>Exam round</h3><p>Five minutes of Part A, ten of Part B. No hints, no pasting, no restarts.</p><button class="pri" data-round="exam">Start Exam round</button></div>
    <div class="mcard"><span class="mtile">${icon('cal')}</span><h3>Daily Challenge</h3><p>${esc(QUAL[di.t])} · ${esc(DIFF[di.d])}. ${done ? 'Done for today.' : 'Part B only, same prompt for everyone today.'}</p>${done ? `<span class="flag good">${icon('check')}Streak: ${liveStreak()}</span>` : '<button class="pri" data-round="daily">Play today\'s challenge</button>'}</div>`;
};

// ---------- report ----------
let lastReport = null, coachCode = null, rp = null;
export async function showReport(s, o = {}) {
  lastReport = { s, o }; coachCode = null;
  if (rp) { rp.stop(); rp = null; }
  show('report', true);
  const an = analysisOf(s), coach = !!o.coach;
  const base = coach ? (o.base || null) : (s.mode === 'cold' ? null : (S.store.baseline && S.store.baseline.B));
  const sigs = an ? signals(an, s.B, s.A, s.cap) : null, stars = starsFor(s), xp = coach ? 0 : roundXP(s);
  const title = coach ? 'Coach view' : s.mode === 'cold' ? 'Before photo taken' : 'Mission complete';
  $('#rep-mc').innerHTML = `<strong>${esc(title)}</strong>${starRow(stars, !o.fresh)}${coach ? '' : `<span class="xp" id="rep-xp">+${o.fresh ? 0 : xp} XP</span>`}<div class="promo" id="rep-promo"></div>`;
  $('#rep-meta').textContent = `${MODES[s.mode] ? MODES[s.mode].label : s.mode} · ${fmtDate(s.ts)}${s.pi != null && PROMPTS[s.pi] ? ` · ${QUAL[PROMPTS[s.pi].t]} · ${DIFF[PROMPTS[s.pi].d]}` : ''}`;
  $('#rep-hidden').hidden = !(s.hidden >= 2); $('#rep-hidden').textContent = `The tab was hidden for ${s.hidden}s during this round. The clock kept running, just like the real thing.`;
  const dv = dividend(s, base, coach);
  $('#rep-div').innerHTML = `<h2>${esc(dv.h)}</h2><p>${esc(dv.p)}</p>`;
  // fix next
  if (an && sigs) {
    const fx = fixNext(an, sigs, s.B);
    $('#rep-fix').innerHTML = `<div class="fix-ic">${icon('spark')}</div><div><span class="kicker">Fix this next</span><h3>${esc(fx.title)}</h3><p>${esc(fx.tip)}</p></div>${coach ? '' : `<button class="pri" id="rep-fixgo">${esc(fx.drill.label)}</button>`}`;
    $('#rep-fix').hidden = false;
    if (!coach) $('#rep-fixgo').onclick = () => runDrillKey(fx.drill.k);
  } else $('#rep-fix').hidden = true;
  // scoreboard
  const B = s.B;
  const delta = (cur, old, lowGood, f) => { if (old == null || cur == null) return ''; const d = cur - old; if (Math.abs(d) < (f === secs ? 3 : 1)) return '<em class="mut">same as Cold Open</em>'; const good = lowGood ? d < 0 : d > 0; return `<em class="${good ? 'up' : 'down'}">${d > 0 ? '+' : '−'}${f(Math.abs(d))} vs Cold Open</em>`; };
  if (B && an) {
    const k = [['First sentence', B.firstSentence, base && base.firstSentence, true, secs, 'Seconds from the start of Part B until your first full sentence. Prep makes this drop fast.'], ['Freezes', B.freezes, base && base.freezes, true, x => String(Math.round(x)), 'Pauses of 5 seconds or more with no typing.'], ['Time stuck', B.think, base && base.think, true, secs, 'Time before your first key plus every freeze. The rest of the clock went to writing.'], ['Words', an.words, base && base.words, false, x => String(Math.round(x)), `Out of ${budgetFor(s.cap, s.A)} available.`]];
    $('#rep-kpis').innerHTML = k.map(([l, c, o2, lg, f, t]) => `<div class="kpi"><span>${l} ${tip(t)}</span><b>${c == null ? '—' : f(c)}</b>${delta(c, o2, lg, f)}</div>`).join('');
    $('#rep-kpis').hidden = false; $('#rep-tlbox').hidden = false; drawTimeline();
    const LV = { strong: [5, 'Strong', 'var(--ok)'], ok: [3, 'Getting there', 'var(--warn)'], work: [1, 'Work on this', 'var(--acc)'] };
    $('#rep-sigs').innerHTML = sigs.map(x => { const [n, l, c] = LV[x.lvl]; return `<div class="sig"><b>${x.name}</b><span class="meter" role="img" aria-label="${l}">${[1, 2, 3, 4, 5].map(i => `<i style="background:${i <= n ? c : 'var(--dim)'}"></i>`).join('')}</span><span class="lvl" style="color:${c}">${l}</span><p>${esc(x.why)}</p></div>`; }).join('');
    $('#rep-sigbox').hidden = false;
    $('#rep-ans').innerHTML = markup(s.textB, an);
    $('#rep-legend').innerHTML = `<span><b class="sl sl-s">S</b>Situation</span><span><b class="sl sl-t">T</b>Task</span><span><b class="sl sl-a">A</b>Action</span><span><b class="sl sl-r">R</b>Result</span><span><b class="sl sl-r">L</b>Lesson</span><span><mark class="m-num">12</mark>number</span><span><mark class="m-name">Name</mark>name</span><span><u class="m-we">we</u>team voice</span><span><s class="m-cut">basically</s>cut it</span>${an.becauseA ? '' : '<span class="flag">No "because" in your Action</span>'}`;
    $('#rep-ansbox').hidden = false;
  } else { $('#rep-kpis').hidden = true; $('#rep-tlbox').hidden = true; $('#rep-sigbox').hidden = true; $('#rep-ansbox').hidden = true; }
  // replay
  const mine = coach ? o.replay : getReplay(s.id), baseRp = coach ? o.baseReplay : (s.mode !== 'cold' && S.store.baseline ? getReplay(S.store.baseline.id) : null);
  if (mine && mine.events && mine.events.length) {
    const panes = []; if (baseRp && baseRp.events && baseRp.events.length) panes.push({ label: 'Cold Open', events: baseRp.events, dur: baseRp.dur }); panes.push({ label: s.mode === 'cold' ? 'Cold Open' : 'This round', events: mine.events, dur: mine.dur });
    $('#rep-rpbox').hidden = false;
    $('#rep-rpnote').textContent = panes.length > 1 ? 'Both answers being written at the same speed. Watch where each one freezes.' : 'Your answer being written, sped up. Freezes show as pauses.';
    rp = mountReplay($('#rep-rp'), panes, () => { });
  } else { $('#rep-rpbox').hidden = !B; $('#rep-rpnote').textContent = 'Replays are recorded for rounds you play from now on.'; $('#rep-rp').innerHTML = ''; }
  // part A
  const A = s.A;
  if (A) {
    const bits = [`${A.lines} activit${A.lines === 1 ? 'y' : 'ies'} in ${mmss(A.submitted)}`, `${A.dates} with dates`, `${A.hours} with hours per week`];
    const clean = A.lines && A.dates === A.lines && A.hours === A.lines && !A.acr.length;
    $('#rep-a').innerHTML = `<h3>Part A</h3><p>${esc(bits.join(', '))}.${A.acr.length ? ' Spell out: ' + esc(A.acr.join(', ')) + '.' : ' No acronyms.'}${A.named ? ` You recalled ${A.recall} of the ${A.named} activities in your Vault.` : ''}</p><p class="small mut">${clean ? 'Clean list. With a ready Vault, Part A is a warm-up, not a scramble.' : 'Every line needs a full name, dates and hours per week. Keep them ready in your Vault.'}</p>`;
    $('#rep-a').hidden = false;
  } else $('#rep-a').hidden = true;
  $('#rep-prompt').textContent = s.textB ? s.prompt : '';
  $('#rep-atext').hidden = !s.textA; $('#rep-atext').textContent = s.textA ? 'Part A\n' + s.textA : '';
  if (!s.textB && s.textA) { $('#rep-ansbox').hidden = false; $('#rep-ans').textContent = ''; $('#rep-legend').innerHTML = ''; }
  $('#rep-actions').hidden = coach; $('#rep-coachback').hidden = !coach;
  $('#rep-copybox').hidden = true;
  if (!coach) makeCoachCode(s);
  if (o.fresh) await reveal(s, stars, xp, o.before);
  else if (!coach) $('#rep-xp').textContent = `+${xp} XP`;
}
async function reveal(s, stars, xp, before) {
  const sEls = [...$$('#rep-mc .stars i')];
  for (let i = 0; i < 5; i++) { await wait(230); if (i < stars) { sEls[i].classList.add('lit'); pop(sEls[i], 'starpop'); sfx.star(i); } }
  countUp($('#rep-xp'), xp);
  await wait(650);
  const promo = [];
  if (before) {
    const r0 = rankOf(totalXP(before.history, before.drills)).name, r1 = rankOf(totalXP()).name;
    if (r0 !== r1) promo.push('Promoted to ' + r1);
    const b0 = badges(before.history, before.drills), b1 = badges();
    b1.forEach((b, j) => { if (b[3] && !b0[j][3]) promo.push('Badge unlocked: ' + b[1]); });
    newRecords(records(before.history, before.drills), records()).forEach(r => promo.push('New record: ' + r));
  }
  if (promo.length) { $('#rep-promo').innerHTML = promoChips(promo); $$('#rep-promo .promo-chip').forEach((c, i) => setTimeout(() => pop(c, 'starpop'), i * 120)); sfx.fanfare(); if (promo.some(p => /Promoted|record/.test(p))) confetti(); }
  else sfx.sting();
  paintRank();
}
function dividend(s, base, coach) {
  if (s.mode === 'cold') return { h: 'This is your before photo', p: 'Build your kit in the Prep Room, train a few rounds, then come back and beat these numbers.' };
  if (!base || !s.B) return { h: 'Round complete', p: coach ? 'No Cold Open came with this code, so there\'s nothing to compare against.' : 'Do a Cold Open to see how much sooner, calmer and clearer you write once you\'ve prepped.' };
  const b = base, c = s.B, bits = [];
  if (b.firstSentence != null && c.firstSentence != null) { const d = Math.round(b.firstSentence - c.firstSentence); if (d >= 5) bits.push(`your first sentence came ${d} seconds sooner`); else if (d <= -5) bits.push(`your first sentence came ${-d} seconds later`); }
  if (c.freezes !== b.freezes) bits.push(`you froze ${c.freezes} time${c.freezes === 1 ? '' : 's'} instead of ${b.freezes}`);
  const ps = x => Math.round(x.think / Math.max(1, x.submitted) * 100);
  if (Math.abs(ps(b) - ps(c)) >= 5) bits.push(`${ps(c)}% of your time went to being stuck instead of ${ps(b)}%`);
  if (!bits.length) return { h: 'About level with your Cold Open', p: 'Same pace as your before photo. Pick your story and first sentence before you press Start, and watch the first number move.' };
  const txt = bits.join(', ').replace(/, ([^,]*)$/, ' and $1');
  return { h: 'You vs. your Cold Open', p: txt.charAt(0).toUpperCase() + txt.slice(1) + '.' };
}
const roTl = new ResizeObserver(() => drawTimeline()); roTl.observe($('#rep-tl'));
function drawTimeline() {
  const svg = $('#rep-tl'), s = lastReport && lastReport.s; if (!s || !s.B || svg.closest('[hidden]')) return;
  const B = s.B, an = analysisOf(s), W = svg.clientWidth || 600, H = 130, pad = 24, top = 20, bot = H - 24, dur = Math.max(B.dur, B.submitted || 0), x = t => pad + (t / dur) * (W - pad * 2);
  const mx = Math.max(10, ...B.samples.filter(v => v != null));
  const pts = B.samples.map((v, i) => [x(Math.min(i * 5, dur)), bot - ((v || 0) / mx) * (bot - top)]);
  let h = '';
  h += B.pauses.map(p => `<rect x="${x(p.s)}" y="${top}" width="${Math.max(2, x(p.s + p.d) - x(p.s))}" height="${bot - top}" fill="currentColor" opacity=".13"/>`).join('');
  if (B.firstKey != null && B.firstKey >= 5) h += `<rect x="${x(0)}" y="${top}" width="${x(B.firstKey) - x(0)}" height="${bot - top}" fill="currentColor" opacity=".13"/>`;
  h += `<line x1="${pad}" y1="${bot}" x2="${W - pad}" y2="${bot}" stroke="currentColor" opacity=".3"/>`;
  h += `<polyline fill="none" stroke="#ffc857" stroke-width="3" points="${pts.map(p => p.join(',')).join(' ')}"/>`;
  PARTS.forEach((p, i) => { const t = B.partT[p]; if (t == null) return; const xx = x(t); h += `<line x1="${xx}" y1="${top - 4}" x2="${xx}" y2="${bot}" style="stroke:var(--${p.toLowerCase()})" stroke-width="2"/><text x="${xx + 4}" y="${top + 8 + i * 14}" font-size="13" font-weight="700" style="fill:var(--${p.toLowerCase()})">${p}</text>`; });
  [0, 0.25, 0.5, 0.75, 1].forEach(f => { h += `<text x="${x(f * dur)}" y="${H - 5}" font-size="12" text-anchor="${f === 0 ? 'start' : f === 1 ? 'end' : 'middle'}" fill="currentColor" opacity=".6">${mmss(f * dur)}</text>`; });
  h += `<text x="${W - pad}" y="${top - 6}" font-size="12" text-anchor="end" fill="currentColor" opacity=".6">${an ? an.words : B.words} words</text>`;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = h;
}
function summaryText(s) {
  const an = analysisOf(s), L = [`QComm Written Practice: ${MODES[s.mode] ? MODES[s.mode].label : s.mode}, ${new Date(s.ts).toLocaleString()}`];
  if (s.A) L.push(`Part A: ${s.A.lines} activities in ${mmss(s.A.submitted)}, ${s.A.dates} with dates, ${s.A.hours} with hours, acronyms: ${s.A.acr.join(', ') || 'none'}`);
  if (s.B && an) {
    L.push(`Part B: ${an.words} words. First sentence: ${secs(s.B.firstSentence)}. Freezes: ${s.B.freezes}. Time stuck: ${secs(s.B.think)}. STAR: ${an.found.join('') || 'none'}${an.ordered ? '' : ' (jumbled)'}. Lesson at the end: ${an.lessonPos >= 0.6 ? 'yes' : 'no'}.`);
    const g = signals(an, s.B, s.A, s.cap); L.push('Signals: ' + g.map(x => `${x.name} ${x.lvl === 'strong' ? 'strong' : x.lvl === 'ok' ? 'getting there' : 'work on this'}`).join('; '));
    L.push('Fix next: ' + fixNext(an, g, s.B).title);
  }
  if (s.textB) L.push('', 'Prompt: ' + s.prompt);
  if (s.textA) L.push('', 'PART A', s.textA);
  if (s.textB) L.push('', 'PART B', s.textB);
  return L.join('\n');
}
async function makeCoachCode(s) {
  const base = S.store.baseline && s.mode !== 'cold' ? S.store.baseline : null;
  const payload = { v: 1, s: { id: s.id, ts: s.ts, mode: s.mode, pi: s.pi, prompt: s.prompt, cap: s.cap, textA: s.textA, textB: s.textB, A: s.A, B: s.B, hidden: s.hidden }, r: getReplay(s.id), base: base && base.B ? { firstSentence: base.B.firstSentence, freezes: base.B.freezes, think: base.B.think, submitted: base.B.submitted, words: base.B.words } : null, br: base ? getReplay(base.id) : null };
  try { coachCode = await pack(COACH_PREFIX, payload); } catch (e) { coachCode = null; }
}
$('#rep-copy').onclick = async () => {
  const s = lastReport.s; if (!coachCode) await makeCoachCode(s);
  const t = summaryText(s) + (coachCode ? `\n\nCoach code (paste into Coach View):\n${coachCode}` : '');
  try { await navigator.clipboard.writeText(t); toast('Copied. Paste it into a message to your coach.'); sfx.click(); }
  catch (e) { const b = $('#rep-copybox'); b.value = t; b.hidden = false; b.focus(); b.select(); toast('Select all and copy the text below'); }
};
$('#rep-again').onclick = () => { const m = lastReport && lastReport.s.mode; if (m === 'cold' || m === 'exam' || m === 'daily') go('train'); else startRound(m); };
$('#rep-coachback-btn').onclick = () => go('coach');

// ---------- progress ----------
RENDER.progress = () => {
  const h = S.store.history, xp = totalXP(), r = rankOf(xp);
  $('#pg-rank').innerHTML = `<div class="ranks">${RANKS.map((x, i) => `<div class="rstep ${i <= r.i ? 'on' : ''} ${i === r.i ? 'cur' : ''}"><b>${esc(x[1])}</b><span>${x[0]} XP</span></div>`).join('')}</div><p class="lead">${esc(r.name)}, ${xp} XP across ${h.length} round${h.length === 1 ? '' : 's'} and ${S.store.drills.length} drill${S.store.drills.length === 1 ? '' : 's'}.${S.store.wpm ? ` Typing: ${S.store.wpm.wpm} WPM.` : ''}</p>`;
  const rc = records(), f = (v, t) => v == null ? '—' : t === 's' ? secs(v) : t === 't' ? mmss(v) : t === 'star' ? v + '★' : t === 'd' ? v + ' day' + (v === 1 ? '' : 's') : String(v);
  $('#pg-best').innerHTML = Object.values(rc).map(x => `<div class="kpi"><span>${esc(x.label)}</span><b>${esc(f(x.v, x.fmt))}</b></div>`).join('');
  $('#pg-badges').innerHTML = badges().map(([k, t, d, g]) => `<div class="badge ${g ? 'got' : ''}"><span class="bi">${icon(g ? 'trophy' : 'lock')}</span><b>${esc(t)}</b><span class="small">${esc(d)}</span></div>`).join('');
  $('#pg-table').innerHTML = h.length ? `<table class="stack"><thead><tr><th>Date</th><th>Round</th><th>Stars</th><th>First sentence</th><th>Freezes</th><th>Words</th><th>XP</th><th></th></tr></thead><tbody>${[...h].reverse().map(x => { const an = analysisOf(x); return `<tr><td data-l="Date">${fmtDate(x.ts)}</td><td data-l="Round">${esc(MODES[x.mode] ? MODES[x.mode].label : x.mode)}</td><td data-l="Stars">${starsFor(x)}★</td><td data-l="First sentence">${x.B ? secs(x.B.firstSentence) : '—'}</td><td data-l="Freezes">${x.B ? x.B.freezes : '—'}</td><td data-l="Words">${an ? an.words : (x.A ? x.A.words : '—')}</td><td data-l="XP">+${roundXP(x)}</td><td><button class="small" data-open="${x.id}" aria-label="Open ${esc(MODES[x.mode] ? MODES[x.mode].label : x.mode)} from ${fmtDate(x.ts)}">Open</button></td></tr>`; }).join('')}</tbody></table>` : `<div class="empty">${icon('flag')}<p>No rounds yet. Your first one is the Cold Open.</p><button class="pri" data-round="cold">Start Cold Open</button></div>`;
};
$('#pg-table').addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (!b) return; const s = S.store.history.find(x => String(x.id) === b.dataset.open); if (s) showReport(s, {}); });

// ---------- coach view ----------
RENDER.coach = () => { $('#co-err').hidden = true; };
$('#co-open').onclick = async () => {
  const code = $('#co-in').value;
  try {
    const p = await unpack(COACH_PREFIX, code);
    if (!p || !p.s || !p.s.mode) throw new Error('bad');
    showReport(p.s, { coach: true, replay: p.r, base: p.base, baseReplay: p.br });
  } catch (e) { $('#co-err').hidden = false; $('#co-err').textContent = /right kind/.test(e.message) ? 'That isn\'t a coach code. It should start with QCR1.' : 'That code didn\'t open. Ask the student to copy it again.'; sfx.err(); }
};

// ---------- settings ----------
RENDER.settings = () => {
  const st = S.store.settings, seg = (k, opts) => `<div class="seg" data-set="${k}">${opts.map(([v, l]) => `<button data-v="${v}" aria-pressed="${String(st[k]) === String(v)}">${l}</button>`).join('')}</div>`;
  $('#set-body').innerHTML = `
    <div class="setrow"><div><b>Sound effects</b><span class="small mut">Countdown, stamps and results.</span></div>${seg('sound', [[true, 'On'], [false, 'Off']])}</div>
    <div class="setrow"><div><b>Typing ticks</b><span class="small mut">A soft click as you type.</span></div>${seg('ticks', [[true, 'On'], [false, 'Off']])}</div>
    <div class="setrow"><div><b>Motion</b><span class="small mut">Auto follows your device setting.</span></div>${seg('motion', [['auto', 'Auto'], ['reduced', 'Reduced'], ['full', 'Full']])}</div>
    <div class="setrow"><div><b>Text size</b></div>${seg('text', [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']])}</div>
    <div class="setrow"><div><b>Word limit counts</b><span class="small mut">Queen's doesn't say whether the 335 words cover both parts.</span></div>${seg('capScope', [['whole', 'Both parts'], ['partB', 'Part B only']])}</div>`;
};
$('#set-body').addEventListener('click', e => {
  const b = e.target.closest('[data-v]'); if (!b) return; const k = b.closest('[data-set]').dataset.set; let v = b.dataset.v;
  if (v === 'true') v = true; else if (v === 'false') v = false;
  S.store.settings[k] = v; save(); applyPrefs(); RENDER.settings(); paintRank(); sfx.click();
});
$('#set-export').onclick = async () => { const code = await pack(SAVE_PREFIX, S.store); const box = $('#set-code'); box.value = code; box.hidden = false; try { await navigator.clipboard.writeText(code); toast('Save code copied'); } catch (e) { box.focus(); box.select(); toast('Select all and copy the code'); } };
$('#set-import').onclick = async () => {
  try { const d = await unpack(SAVE_PREFIX, $('#set-in').value); modal('Replace your progress?', 'This loads the imported save and replaces everything in this browser.', [{ label: 'Cancel' }, { label: 'Import', pri: 1, fn: () => { S.store = migrate(d); save(); applyPrefs(); toast('Save imported'); go('home'); } }]); }
  catch (e) { toast('That save code didn\'t open', 'warn'); sfx.err(); }
};
$('#set-reset').onclick = () => modal('Clear your saved progress?', 'This removes your activity list, phrase picks, baseline, rounds, drills and streak from this browser.', [{ label: 'Keep it' }, { label: 'Clear everything', pri: 1, fn: () => { S.store = fresh(); S.store.onboarded = true; clearReplays(); save(); applyPrefs(); toast('Progress cleared'); go('home'); } }]);

// ---------- onboarding ----------
const OB = [
  { h: '15 minutes. Two parts. One shot.', p: 'This trains the timed written response in the Queen\'s Commerce supplementary application: Part A is your activity list in five minutes, Part B is ten minutes on what you learned.' },
  { h: 'Write cold. Prep. Train. Write again.', p: 'Your Cold Open is your before photo. Then you build your kit, run drills, and sit an Exam round. Your report shows exactly what preparation changed.' },
  { h: 'Practice only', p: 'Close this tool before your real assessment. Queen\'s says AI content, unauthorized aids, copying and pasting, and outside help can end your attempt. Everything here stays on this device.' }
];
export function onboarding() {
  let i = 0; const ov = $('#onb'); ov.hidden = false;
  const draw = () => {
    ov.querySelector('.box').innerHTML = `<div class="dots">${OB.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}</div><h2>${esc(OB[i].h)}</h2><p>${esc(OB[i].p)}</p>${i === 2 ? `<div class="setrow"><div><b>Sound effects</b></div><div class="seg" id="ob-snd"><button data-v="1" aria-pressed="${S.store.settings.sound}">On</button><button data-v="0" aria-pressed="${!S.store.settings.sound}">Off</button></div></div>` : ''}<div class="row between"><button id="ob-skip">Skip</button><button class="pri" id="ob-next">${i < 2 ? 'Next' : 'Let\'s go'}</button></div>`;
    pop(ov.querySelector('.box'), 'enter');
    $('#ob-skip').onclick = done; $('#ob-next').onclick = () => { if (i < 2) { i++; sfx.click(); draw(); } else done(); };
    const s = $('#ob-snd'); if (s) s.onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; S.store.settings.sound = b.dataset.v === '1'; save(); draw(); paintRank(); };
    $('#ob-next').focus();
  };
  const done = () => { ov.hidden = true; S.store.onboarded = true; save(); unlockAudio(); show('home'); };
  draw();
}
