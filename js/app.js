import * as audio from './audio.js';
import { initTuner } from './tuner.js';
import { initChords } from './chords.js';
import { detectPitch } from './pitch.js';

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

// Diagnostics: tap "Fret" to show live audio info (for troubleshooting).
const VERSION = 'v3';
const debugEl = document.getElementById('debug');
let debugTimer = 0;
document.getElementById('brand').addEventListener('click', () => {
  debugEl.hidden = !debugEl.hidden;
  clearInterval(debugTimer);
  if (debugEl.hidden) return;
  const tick = () => {
    const i = audio.info();
    const buf = audio.samples(4096);
    let lines = [`Fret ${VERSION}`, `audio: ${i.context} @ ${i.contextRate ?? '–'} Hz · mic ${i.micRate ?? '?'} Hz · track ${i.track}`];
    if (buf) {
      let sum = 0, peak = 0;
      for (let k = 0; k < buf.length; k++) { sum += buf[k] * buf[k]; peak = Math.max(peak, Math.abs(buf[k])); }
      const rms = Math.sqrt(sum / buf.length);
      const p = detectPitch(buf, audio.sampleRate());
      lines.push(`level: rms ${rms.toFixed(4)} · peak ${peak.toFixed(4)}`);
      lines.push(`pitch: ${p.freq ? p.freq.toFixed(1) + ' Hz' : '–'} · clarity ${p.clarity.toFixed(2)}`);
    } else {
      lines.push('mic not started: tap Start tuner');
    }
    debugEl.textContent = lines.join('\n');
  };
  tick();
  debugTimer = setInterval(tick, 250);
});

if ('serviceWorker' in navigator) {
  // Reload once when an updated version takes over, so fixes apply immediately.
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloaded) { reloaded = true; location.reload(); }
  });
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
