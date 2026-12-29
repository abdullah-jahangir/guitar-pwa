import * as audio from './audio.js';
import * as settings from './settings.js';
import { detectPitch } from './pitch.js';
import { TUNINGS, freqToMidi, midiToFreq, noteName, octave, median } from './notes.js';

const ORD = ['6th', '5th', '4th', '3rd', '2nd', '1st'];
const TRACE_MS = 4000;
const IN_TUNE = 5;          // ± cents counted as in tune
const HOLD_MS = 600;        // must stay in tune this long to tick a string off
const DRIFT = 15;           // a ticked string that drifts this far gets unticked

export function initTuner(root) {
  const $ = (id) => root.querySelector(id);
  const noteEl = $('#t-note'), octEl = $('#t-oct'), subEl = $('#t-sub');
  const needle = $('#t-needle'), centsEl = $('#t-cents'), actionEl = $('#t-action');
  const stringsEl = $('#t-strings'), startBtn = $('#t-start'), errEl = $('#t-error');
  const levelEl = $('#t-level'), canvas = $('#t-trace'), hintEl = $('#t-hint');
  const tuningSel = $('#t-tuning'), a4El = $('#a4-val'), toneBtn = $('#t-tone');
  const modeBtns = [...root.querySelectorAll('[data-mode]')];

  let active = false, raf = 0, last = 0, quietSince = 0;
  let locked = null, lastString = null;
  let tuned = new Set();
  let hist = [], smooth = null, lastTarget = null, inTuneSince = 0, driftSince = 0;
  const trace = [];
  let buttons = [];

  const tuning = () => TUNINGS.find((t) => t.id === settings.get('tuning')) || TUNINGS[0];
  const a4 = () => settings.get('a4');
  const label = (m) => `${noteName(m)}${octave(m)}`;

  // ── Controls ────────────────────────────────────────────────
  for (const t of TUNINGS) tuningSel.add(new Option(t.name, t.id));
  tuningSel.value = tuning().id;
  tuningSel.addEventListener('change', () => { settings.set('tuning', tuningSel.value); locked = null; reset(true); buildStrings(); });

  function showA4() { a4El.textContent = `A4 = ${a4()} Hz`; }
  $('#a4-dn').addEventListener('click', () => { settings.set('a4', Math.max(415, a4() - 1)); showA4(); reset(true); });
  $('#a4-up').addEventListener('click', () => { settings.set('a4', Math.min(466, a4() + 1)); showA4(); reset(true); });
  showA4();

  function showMode() {
    modeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === settings.get('mode'))));
    hintEl.dataset.mode = settings.get('mode');
    progress();
  }
  modeBtns.forEach((b) => b.addEventListener('click', () => { settings.set('mode', b.dataset.mode); locked = null; reset(); paintStrings(); showMode(); }));

  function toneTarget() {
    const idx = locked ?? lastString ?? firstUntuned() ?? 0;
    return tuning().notes[idx];
  }
  function showTone() { toneBtn.textContent = `Play ${label(toneTarget())}`; }
  toneBtn.addEventListener('click', () => audio.playTone(midiToFreq(toneTarget(), a4())));

  function buildStrings() {
    stringsEl.replaceChildren();
    buttons = tuning().notes.map((m, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      const n = document.createElement('span');
      n.textContent = noteName(m);
      b.append(n);
      b.setAttribute('aria-label', `${label(m)}, ${ORD[i]} string. Tap to lock.`);
      b.addEventListener('click', () => {
        locked = locked === i ? null : i;
        reset();
        paintStrings();
        showTone();
        progress();
      });
      stringsEl.appendChild(b);
      return b;
    });
    paintStrings();
    showTone();
    progress();
  }

  function paintStrings(near = null) {
    buttons.forEach((b, i) => {
      b.classList.toggle('target', i === locked);
      b.classList.toggle('near', i === near);
      b.classList.toggle('tuned', tuned.has(i));
    });
  }

  function firstUntuned() {
    for (let i = 0; i < 6; i++) if (!tuned.has(i)) return i;
    return null;
  }

  function progress() {
    if (settings.get('mode') === 'chromatic' && locked == null) {
      hintEl.textContent = 'Chromatic: shows the nearest note. Tap a string to lock onto it.';
      return;
    }
    const next = firstUntuned();
    if (next == null) hintEl.textContent = 'All six strings tuned.';
    else if (locked != null) hintEl.textContent = `Locked to the ${ORD[locked]} string (${label(tuning().notes[locked])}). Tap it again to unlock.`;
    else hintEl.textContent = `${tuned.size} of 6 tuned · next: ${ORD[next]} string (${label(tuning().notes[next])})`;
  }

  // clearTicks: only when the tuning or reference pitch changes (old ticks no longer mean anything)
  function reset(clearTicks = false) {
    hist = []; smooth = null; lastTarget = null; inTuneSince = 0; driftSince = 0;
    if (clearTicks) tuned = new Set();
    trace.length = 0;
    idle(true);
    paintStrings();
    showTone();
    progress();
  }

  // ── Display ─────────────────────────────────────────────────
  function idle(clear = false) {
    root.classList.add('idle');
    root.classList.remove('in-tune');
    if (clear) {
      noteEl.firstChild.nodeValue = '–';
      octEl.textContent = '';
      subEl.textContent = ' ';
      needle.style.left = '50%';
    }
    centsEl.textContent = audio.isListening() ? 'Play a string' : '';
    actionEl.textContent = ' ';
    paintStrings();
  }

  function show({ target, heard, cents, freq, stringIdx }) {
    root.classList.remove('idle');
    noteEl.firstChild.nodeValue = noteName(target);
    octEl.textContent = octave(target);
    const where = stringIdx != null ? ` · ${ORD[stringIdx]} string` : '';
    subEl.textContent = `${freq.toFixed(1)} Hz → ${midiToFreq(target, a4()).toFixed(1)} Hz${where}`;
    needle.style.left = `${50 + Math.max(-50, Math.min(50, cents))}%`;

    const inTune = Math.abs(cents) < IN_TUNE;
    root.classList.toggle('in-tune', inTune);
    const abs = Math.abs(cents);
    centsEl.textContent = inTune ? 'In tune' : `${cents > 0 ? '+' : '−'}${abs < 10 ? abs.toFixed(1) : Math.round(abs)}¢`;

    const flat = cents < 0;
    const isString = stringIdx != null;
    const up = isString ? '↑ Tighten' : '↑ Tune up';
    const down = isString ? '↓ Loosen' : '↓ Tune down';
    let action;
    if (inTune) action = isString && tuned.has(stringIdx) ? '✓ Tuned' : 'Hold…';
    else if (abs >= 100) action = `Heard ${label(heard)}, ${(abs / 100).toFixed(1)} semitones ${flat ? 'low' : 'high'}. ${flat ? up : down} a lot.`;
    else if (abs >= 20) action = flat ? up : down;
    else action = `${flat ? up : down} slightly`;
    actionEl.textContent = action;
    paintStrings(stringIdx);
  }

  // ── Pitch trace ─────────────────────────────────────────────
  function drawTrace(now) {
    while (trace.length && trace[0].t < now - TRACE_MS) trace.shift();
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w) return;
    if (canvas.width !== w * dpr) { canvas.width = w * dpr; canvas.height = h * dpr; }
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const css = getComputedStyle(document.documentElement);
    const yOf = (c) => h / 2 - (Math.max(-50, Math.min(50, c)) / 50) * (h / 2 - 2);
    g.fillStyle = css.getPropertyValue('--soft');
    g.fillRect(0, yOf(IN_TUNE), w, yOf(-IN_TUNE) - yOf(IN_TUNE));
    g.strokeStyle = css.getPropertyValue('--line');
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    g.strokeStyle = css.getPropertyValue('--fg');
    g.lineWidth = 1.5;
    g.beginPath();
    let pen = false;
    for (const p of trace) {
      if (p.c == null) { pen = false; continue; }
      const x = ((p.t - (now - TRACE_MS)) / TRACE_MS) * w;
      if (pen) g.lineTo(x, yOf(p.c)); else { g.moveTo(x, yOf(p.c)); pen = true; }
    }
    g.stroke();
  }

  // ── Main loop ───────────────────────────────────────────────
  function frame(now) {
    const buf = audio.samples(4096);
    if (!buf) return;
    const r = detectPitch(buf, audio.sampleRate());
    const db = 20 * Math.log10(r.rms + 1e-9);
    levelEl.style.width = `${Math.max(0, Math.min(100, ((db + 70) / 60) * 100))}%`;

    if (!r.freq || r.clarity < 0.8 || r.rms < 0.0008) {
      if (!quietSince) quietSince = now;
      if (now - quietSince > 1200) { hist = []; smooth = null; lastTarget = null; idle(); }
      trace.push({ t: now, c: null });
      drawTrace(now);
      return;
    }
    quietSince = 0;

    hist.push(freqToMidi(r.freq, a4()));
    if (hist.length > 5) hist.shift();
    const m = median(hist);

    const notes = tuning().notes;
    let target, stringIdx = null;
    if (locked != null) {
      stringIdx = locked; target = notes[locked];
    } else if (settings.get('mode') === 'auto') {
      let best = 0;
      notes.forEach((n, i) => { if (Math.abs(m - n) < Math.abs(m - notes[best])) best = i; });
      if (Math.abs(m - notes[best]) <= 4.5) { stringIdx = best; target = notes[best]; }
      else target = Math.round(m);
    } else {
      target = Math.round(m);
    }

    const cents = (m - target) * 100;
    if (target !== lastTarget) { smooth = cents; lastTarget = target; inTuneSince = 0; driftSince = 0; }
    else smooth += (cents - smooth) * 0.35;

    if (stringIdx != null) {
      lastString = stringIdx;
      if (Math.abs(smooth) < IN_TUNE) {
        driftSince = 0;
        if (!inTuneSince) inTuneSince = now;
        if (now - inTuneSince > HOLD_MS && !tuned.has(stringIdx)) { tuned.add(stringIdx); progress(); }
      } else {
        inTuneSince = 0;
        if (tuned.has(stringIdx) && Math.abs(smooth) > DRIFT) {
          if (!driftSince) driftSince = now;
          if (now - driftSince > 700) { tuned.delete(stringIdx); progress(); }
        } else driftSince = 0;
      }
      showTone();
    }

    show({ target, heard: m, cents: smooth, freq: midiToFreq(m, a4()), stringIdx });
    trace.push({ t: now, c: smooth });
    drawTrace(now);
  }

  function loop(t) {
    if (!active || !audio.isListening()) return;
    raf = requestAnimationFrame(loop);
    if (t - last < 33) return;
    last = t;
    frame(t);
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

  buildStrings();
  showMode();
  idle(true);

  return {
    activate() { active = true; run(); },
    deactivate() { active = false; cancelAnimationFrame(raf); },
  };
}
