import * as audio from './audio.js';
import { detectPitch } from './pitch.js';
import { STRINGS, freqToMidi, noteName, octave, median } from './notes.js';

export function initTuner(root) {
  const $ = (id) => root.querySelector(id);
  const noteEl = $('#t-note'), octEl = $('#t-oct'), hzEl = $('#t-hz');
  const needle = $('#t-needle'), centsEl = $('#t-cents'), startBtn = $('#t-start');
  const stringsEl = $('#t-strings'), errEl = $('#t-error'), levelEl = $('#t-level');

  let active = false, raf = 0, last = 0, quiet = 0, target = null;
  const hist = [];

  const buttons = STRINGS.map((s, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = s.name;
    b.setAttribute('aria-label', `Lock to ${s.label}`);
    b.addEventListener('click', () => {
      target = target === i ? null : i;
      buttons.forEach((x, j) => x.classList.toggle('target', j === target));
    });
    stringsEl.appendChild(b);
    return b;
  });

  function idle() {
    root.classList.add('idle');
    root.classList.remove('in-tune');
    centsEl.textContent = audio.isOn() ? 'Play a string' : '';
    hzEl.textContent = ' ';
    buttons.forEach((b) => b.classList.remove('near'));
  }

  function show(midi, freq) {
    root.classList.remove('idle');
    let ref, label;
    if (target != null) {
      ref = STRINGS[target].midi;
      label = STRINGS[target];
    } else {
      ref = Math.round(midi);
    }
    const cents = (midi - ref) * 100;
    const shown = target != null ? ref : Math.round(midi);
    noteEl.firstChild.nodeValue = noteName(shown);
    octEl.textContent = octave(shown);
    hzEl.textContent = `${freq.toFixed(1)} Hz`;
    const clamped = Math.max(-50, Math.min(50, cents));
    needle.style.left = `${50 + clamped}%`;
    const inTune = Math.abs(cents) < 5;
    root.classList.toggle('in-tune', inTune);
    if (inTune) centsEl.textContent = 'In tune';
    else if (Math.abs(cents) >= 50 && label) centsEl.textContent = `Tune ${cents < 0 ? 'up' : 'down'}, ${Math.abs(cents / 100).toFixed(1)} semitones`;
    else centsEl.textContent = `${cents > 0 ? '+' : '−'}${Math.abs(Math.round(cents))}¢ · tune ${cents < 0 ? 'up' : 'down'}`;
    buttons.forEach((b, i) => b.classList.toggle('near', Math.abs(midi - STRINGS[i].midi) < 0.5));
  }

  function loop(t) {
    if (!active || !audio.isListening()) return;
    raf = requestAnimationFrame(loop);
    if (t - last < 33) return;
    last = t;
    const buf = audio.samples(4096);
    if (!buf) return;
    const r = detectPitch(buf, audio.sampleRate());
    // Input level meter: −70 dB … −10 dB → 0 … 100 %
    const db = 20 * Math.log10(r.rms + 1e-9);
    levelEl.style.width = `${Math.max(0, Math.min(100, ((db + 70) / 60) * 100))}%`;
    if (!r.freq || r.clarity < 0.8 || r.rms < 0.0008) {
      if (++quiet > 15) { hist.length = 0; idle(); }
      return;
    }
    quiet = 0;
    hist.push(freqToMidi(r.freq));
    if (hist.length > 5) hist.shift();
    const m = median(hist);
    show(m, 440 * 2 ** ((m - 69) / 12));
  }

  function run() {
    cancelAnimationFrame(raf);
    if (active && audio.isListening()) raf = requestAnimationFrame(loop);
  }

  startBtn.addEventListener('click', async () => {
    errEl.textContent = '';
    try {
      await audio.startMic();
      if (!audio.isListening()) errEl.textContent = 'iOS paused the audio. Tap the button again.';
      run();
    } catch (e) { errEl.textContent = audio.micError(e); }
  });

  audio.onChange((on) => {
    const listening = audio.isListening();
    startBtn.hidden = listening;
    startBtn.textContent = on ? 'Tap to resume listening' : 'Start tuner';
    if (listening) errEl.textContent = '';
    if (!listening) { cancelAnimationFrame(raf); idle(); levelEl.style.width = '0%'; } else { idle(); run(); }
  });

  return {
    activate() { active = true; run(); },
    deactivate() { active = false; cancelAnimationFrame(raf); },
  };
}
