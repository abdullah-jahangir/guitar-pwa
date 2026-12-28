import * as audio from './audio.js';
import { initTuner } from './tuner.js';
import { initChords } from './chords.js';

const tuner = initTuner(document.getElementById('view-tuner'));
const chords = initChords(document.getElementById('view-chords'));
const tabs = [...document.querySelectorAll('nav.tabs button')];

function show(view) {
  tabs.forEach((b) => (b.dataset.view === view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  document.querySelectorAll('.view').forEach((v) => (v.hidden = v.id !== `view-${view}`));
  if (view === 'tuner') tuner.activate(); else tuner.deactivate();
  if (view !== 'chords') chords.deactivate();
}
tabs.forEach((b) => b.addEventListener('click', () => { history.replaceState(null, '', `#${b.dataset.view}`); show(b.dataset.view); }));
show(location.hash === '#chords' ? 'chords' : 'tuner');

const micEl = document.getElementById('mic-state');
audio.onChange((on) => {
  micEl.textContent = on ? 'Mic on' : 'Mic off';
  micEl.classList.toggle('on', on);
});
micEl.addEventListener('click', () => { if (audio.isOn()) audio.stopMic(); });

// Release the microphone whenever the app is in the background.
document.addEventListener('visibilitychange', () => { if (document.hidden) audio.stopMic(); });
window.addEventListener('pagehide', () => audio.stopMic());

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
