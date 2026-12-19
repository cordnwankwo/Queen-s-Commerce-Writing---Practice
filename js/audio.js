// Sound effects synthesized with the Web Audio API. No audio files.
import { S } from './state.js';

let ctx = null, master = null;
function ac() {
  if (!S.store || !S.store.settings.sound) return null;
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0.22; master.connect(ctx.destination); }
    catch (e) { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => { });
  return ctx;
}
function tone(freq, dur, type = 'sine', vol = 0.5, when = 0, slide = 0) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.03);
}
function noise(dur, vol = 0.3, hp = 2000, when = 0) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + when, len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = buf; f.type = 'highpass'; f.frequency.value = hp; g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(master); s.start(t);
}
let lastTick = 0;
export const sfx = {
  tick() { if (!S.store.settings.ticks) return; const n = Date.now(); if (n - lastTick < 45) return; lastTick = n; noise(0.012, 0.16, 3800); },
  stamp() { tone(150, 0.16, 'sine', 0.7, 0, 0.5); noise(0.05, 0.22, 900); tone(700, 0.07, 'square', 0.1, 0.02); },
  beep() { tone(660, 0.12, 'sine', 0.45); },
  go() { tone(880, 0.22, 'triangle', 0.5); tone(1320, 0.22, 'sine', 0.18, 0.02); },
  star(i = 0) { tone(523 * Math.pow(1.19, i), 0.15, 'triangle', 0.4); },
  sting() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.32, i * 0.09)); },
  fanfare() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.3, 'square', 0.1, i * 0.08)); [784, 1047].forEach((f, i) => tone(f, 0.55, 'triangle', 0.3, 0.36 + i * 0.1)); },
  err() { tone(130, 0.18, 'sawtooth', 0.16, 0, 0.8); },
  warn() { tone(990, 0.08, 'sine', 0.3); tone(990, 0.08, 'sine', 0.3, 0.14); },
  click() { tone(1250, 0.03, 'sine', 0.1); }
};
export function unlockAudio() { ac(); }
