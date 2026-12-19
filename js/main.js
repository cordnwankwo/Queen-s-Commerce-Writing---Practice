// Boot: load or migrate the save, apply preferences, wire the header, then show home (or the walkthrough).
import { S } from './state.js';
import { load, migrate } from './storage.js';
import { applyPrefs } from './fx.js';
import { unlockAudio } from './audio.js';
import { show, onboarding } from './ui.js';
import './engine.js';
import './drills.js';

function start(d) {
  S.store = d && d.store ? migrate(d.store) : load();
  applyPrefs();
  $savebar();
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', applyPrefs);
  const v = d && d.view && !['round', 'drill', 'report'].includes(d.view) ? d.view : 'home';
  show(v);
  if (!S.store.onboarded) onboarding();
  window.claude?.hot?.snapshot?.(() => ({ store: S.store, view: S.view }));
}
function $savebar() { const b = document.getElementById('savebar'); if (b) b.hidden = S.canSave; }
addEventListener('pointerdown', unlockAudio, { once: true });
addEventListener('keydown', unlockAudio, { once: true });
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
