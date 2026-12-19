// Motion: reduced-motion handling, pops, countdown, timer ring and confetti.
import { S } from './state.js';
import { sfx } from './audio.js';

export function motionOK() {
  const m = S.store ? S.store.settings.motion : 'auto';
  if (m === 'reduced') return false;
  if (m === 'full') return true;
  return !matchMedia('(prefers-reduced-motion: reduce)').matches;
}
export function applyPrefs() {
  const r = document.documentElement;
  r.dataset.motion = motionOK() ? 'on' : 'off';
  r.dataset.text = S.store.settings.text || 'm';
}
export function pop(el, cls = 'pop') {
  if (!el || !motionOK()) return;
  el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
}
export function countdown(done) {
  const ov = document.getElementById('cd'), steps = ['3', '2', '1', 'Go'];
  let i = 0; ov.hidden = false;
  const next = () => {
    if (i >= steps.length) { ov.hidden = true; ov.innerHTML = ''; done(); return; }
    ov.innerHTML = `<span class="cdn" aria-live="assertive">${steps[i]}</span>`;
    pop(ov.firstChild, 'cdpop');
    if (i < 3) sfx.beep(); else sfx.go();
    i++; setTimeout(next, i === 4 ? 420 : 650);
  };
  next();
}
// Circular timer ring. frac = share of time left.
export const RING_C = 2 * Math.PI * 44;
export function ring(el, frac, over) {
  if (!el) return;
  const arc = el.querySelector('.arc');
  arc.style.strokeDashoffset = String(RING_C * (1 - Math.max(0, Math.min(1, frac))));
  arc.style.stroke = over ? 'var(--warn)' : frac > 0.5 ? 'var(--s)' : frac > 0.2 ? 'var(--warn)' : 'var(--acc)';
}
export function confetti() {
  if (!motionOK()) return;
  const c = document.createElement('canvas'); c.className = 'confetti'; c.setAttribute('aria-hidden', 'true'); document.body.appendChild(c);
  const W = c.width = innerWidth, H = c.height = innerHeight, x = c.getContext('2d');
  const cols = ['#ff3d8b', '#ff8a3d', '#ffc857', '#19d3c5', '#a77bff'];
  const P = Array.from({ length: 150 }, () => ({ x: W / 2 + (Math.random() - 0.5) * W * 0.4, y: H * 0.3, vx: (Math.random() - 0.5) * 13, vy: -Math.random() * 13 - 4, r: Math.random() * 7 + 4, c: cols[Math.random() * 5 | 0], a: Math.random() * 6, va: (Math.random() - 0.5) * 0.3 }));
  let t0 = null;
  const step = t => {
    if (t0 == null) t0 = t; const k = (t - t0) / 1000;
    x.clearRect(0, 0, W, H);
    P.forEach(p => { p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.a += p.va; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.globalAlpha = Math.max(0, 1 - k / 1.8); x.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); x.restore(); });
    if (k < 1.8) requestAnimationFrame(step); else c.remove();
  };
  requestAnimationFrame(step);
}
export function countUp(el, to, ms = 800, fmt = v => '+' + v + ' XP') {
  if (!el) return;
  if (!motionOK()) { el.textContent = fmt(to); return; }
  let t0 = null;
  const step = n => { if (t0 == null) t0 = n; const k = Math.max(0, Math.min(1, (n - t0) / ms)); el.textContent = fmt(Math.round(to * k)); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
export const wait = ms => new Promise(r => setTimeout(r, motionOK() ? ms : 0));
