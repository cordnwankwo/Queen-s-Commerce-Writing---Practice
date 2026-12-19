// Typing replay: a compact recorder (diff events) and a time-lapse player.
import { esc, mmss } from './util.js';
import { motionOK } from './fx.js';

// Event: [deciseconds, position, deleted count, inserted text]
export function recorder() {
  let prev = '', ev = [];
  return {
    reset() { prev = ''; ev = []; },
    push(sec, val) {
      if (val === prev) return;
      const a = prev, b = val, max = Math.min(a.length, b.length);
      let p = 0; while (p < max && a[p] === b[p]) p++;
      let s = 0; while (s < max - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
      const del = a.length - p - s, ins = b.slice(p, b.length - s);
      ev.push(ins ? [Math.round(sec * 10), p, del, ins] : [Math.round(sec * 10), p, del]);
      prev = val;
    },
    get events() { return ev; }
  };
}
export function textAt(events, ds) {
  let t = '';
  for (const e of events) { if (e[0] > ds) break; t = t.slice(0, e[1]) + (e[3] || '') + t.slice(e[1] + e[2]); }
  return t;
}
export function gaps(events, dur) {
  const g = []; let last = 0;
  for (const e of events) { const t = e[0] / 10; if (t - last >= 5) g.push([last, t - last]); last = t; }
  return g;
}

// A synced set of panes driven by one transport bar.
export function mountReplay(root, panes, onWatch) {
  const dur = Math.max(...panes.map(p => p.dur), 1);
  root.innerHTML = `
    <div class="rp-panes ${panes.length > 1 ? 'two' : ''}">
      ${panes.map((p, i) => `<div class="rp-pane"><div class="rp-head"><b>${esc(p.label)}</b><span class="rp-frz" id="rp-frz-${i}" aria-live="off"></span></div><div class="rp-text" id="rp-t-${i}"></div></div>`).join('')}
    </div>
    <div class="rp-bar">
      <button class="ib" id="rp-play" aria-label="Play replay"><svg class="i"><use href="#i-play"/></svg></button>
      <div class="rp-track"><input type="range" id="rp-seek" min="0" max="${Math.round(dur * 10)}" value="0" aria-label="Replay position">
        <div class="rp-marks">${panes.map((p, i) => gaps(p.events, p.dur).map(([s, d]) => `<i class="m${i}" style="left:${s / dur * 100}%;width:${Math.max(0.6, d / dur * 100)}%"></i>`).join('')).join('')}</div></div>
      <span class="rp-time" id="rp-time">0:00</span>
      <div class="seg rp-speed" role="group" aria-label="Replay speed">${[4, 8, 16].map(s => `<button data-sp="${s}" aria-pressed="${s === 8}">${s}x</button>`).join('')}</div>
    </div>`;
  let ds = 0, speed = 8, playing = false, last = null, watched = false;
  const seek = root.querySelector('#rp-seek'), play = root.querySelector('#rp-play'), time = root.querySelector('#rp-time');
  const draw = () => {
    panes.forEach((p, i) => {
      const t = textAt(p.events, ds), el = root.querySelector('#rp-t-' + i);
      el.innerHTML = esc(t) + '<span class="caret"></span>';
      const lastE = [...p.events].reverse().find(e => e[0] <= ds), nextE = p.events.find(e => e[0] > ds);
      const idle = lastE && nextE ? (ds - lastE[0]) / 10 : (!lastE && nextE ? ds / 10 : 0);
      root.querySelector('#rp-frz-' + i).textContent = idle >= 5 ? `Frozen ${Math.round(idle)}s` : '';
      el.classList.toggle('frozen', idle >= 5);
    });
    seek.value = ds; time.textContent = mmss(ds / 10);
  };
  const loop = n => {
    if (!playing) return;
    if (last != null) ds = Math.min(dur * 10, ds + (n - last) / 100 * speed);
    last = n; draw();
    if (ds >= dur * 10) { setPlaying(false); return; }
    requestAnimationFrame(loop);
  };
  const setPlaying = v => {
    playing = v; last = null;
    play.innerHTML = `<svg class="i"><use href="#i-${v ? 'pause' : 'play'}"/></svg>`;
    play.setAttribute('aria-label', v ? 'Pause replay' : 'Play replay');
    if (v) { if (ds >= dur * 10) ds = 0; if (!watched) { watched = true; onWatch && onWatch(); } requestAnimationFrame(loop); }
  };
  play.onclick = () => setPlaying(!playing);
  seek.oninput = () => { ds = +seek.value; draw(); };
  root.querySelector('.rp-speed').onclick = e => { const b = e.target.closest('[data-sp]'); if (!b) return; speed = +b.dataset.sp; root.querySelectorAll('[data-sp]').forEach(x => x.setAttribute('aria-pressed', x === b)); };
  ds = motionOK() ? 0 : dur * 10; draw();
  return { stop: () => setPlaying(false) };
}
