import * as audio from './audio.js';
import { CHORDS, GROUPS } from './chords-data.js';
import { renderDiagram } from './diagram.js';
import { analyzeStrum, diagnoseString } from './analyzer.js';
import { powerSpectrum } from './fft.js';
import { waitForOnset, readPitch, sleep } from './listen.js';
import { STRINGS, noteName } from './notes.js';

const STORE_KEY = 'fret.chord';
const load = () => { try { return localStorage.getItem(STORE_KEY); } catch { return null; } };
const save = (v) => { try { localStorage.setItem(STORE_KEY, v); } catch { /* private mode */ } };

export function initChords(root) {
  const $ = (id) => root.querySelector(id);
  const nameEl = $('#c-name'), notesEl = $('#c-notes'), diagramEl = $('#c-diagram'), tipEl = $('#c-tip');
  const strumBtn = $('#c-strum'), eachBtn = $('#c-each'), stopBtn = $('#c-stop');
  const statusEl = $('#c-status'), resultsEl = $('#c-results'), groupsEl = $('#c-groups');

  let current = CHORDS[load()] ? load() : 'Em';
  let marks = {};
  let token = null;
  const chips = {};

  // Chord picker
  for (const [title, ids] of GROUPS) {
    const h = document.createElement('h2');
    h.textContent = title;
    const wrap = document.createElement('div');
    wrap.className = 'chips';
    for (const id of ids) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.textContent = CHORDS[id].name;
      b.addEventListener('click', () => { select(id); window.scrollTo({ top: 0, behavior: 'smooth' }); });
      chips[id] = b;
      wrap.appendChild(b);
    }
    groupsEl.append(h, wrap);
  }

  function chord() { return CHORDS[current]; }

  function draw() {
    diagramEl.replaceChildren(renderDiagram(chord(), marks));
  }

  function render() {
    const c = chord();
    nameEl.textContent = c.name;
    const names = [];
    c.frets.forEach((f, i) => { if (f >= 0) { const n = noteName(STRINGS[i].midi + f); if (!names.includes(n)) names.push(n); } });
    notesEl.textContent = names.join(' · ');
    tipEl.textContent = c.tip || '';
    tipEl.hidden = !c.tip;
    for (const id in chips) chips[id].setAttribute('aria-pressed', String(id === current));
    draw();
  }

  function select(id) {
    cancel();
    current = id;
    save(id);
    marks = {};
    resultsEl.replaceChildren();
    statusEl.textContent = '';
    render();
  }

  function addResult(i, status, message) {
    const li = document.createElement('li');
    li.className = `r-${status}`;
    const mark = document.createElement('span');
    mark.className = 'r-mark';
    mark.textContent = status === 'ok' ? '✓' : status === 'bad' ? '✕' : '–';
    const body = document.createElement('div');
    const title = document.createElement('div');
    title.className = 'r-title';
    title.textContent = STRINGS[i].label.replace(/^./, (c) => c.toUpperCase());
    const msg = document.createElement('div');
    msg.className = 'r-msg';
    msg.textContent = message;
    body.append(title, msg);
    li.append(mark, body);
    resultsEl.appendChild(li);
  }

  function begin() {
    cancel();
    token = { cancelled: false };
    marks = {};
    resultsEl.replaceChildren();
    strumBtn.hidden = eachBtn.hidden = true;
    stopBtn.hidden = false;
    draw();
    return token;
  }

  function end(t) {
    if (token !== t) return;
    token = null;
    strumBtn.hidden = eachBtn.hidden = false;
    stopBtn.hidden = true;
  }

  function cancel() {
    if (token) { token.cancelled = true; const t = token; end(t); }
  }

  function summary(results) {
    const bad = results.filter((r) => r.status === 'bad').length;
    statusEl.textContent = bad === 0 ? 'Clean. Every string sounds right.' : `${bad} string${bad > 1 ? 's' : ''} to fix. Adjust and try again.`;
  }

  async function runStrum() {
    const t = begin();
    try {
      await audio.startMic();
      if (!audio.isListening()) { statusEl.textContent = 'iOS paused the audio. Tap Check strum again.'; return; }
      statusEl.textContent = 'Strum the chord once and let it ring…';
      const heard = await waitForOnset(t);
      if (t.cancelled) return;
      if (!heard) { statusEl.textContent = 'Didn’t hear a strum. Move closer to the amp or phone and try again.'; return; }
      statusEl.textContent = 'Listening…';
      await sleep(330);
      if (t.cancelled) return;
      const spec = powerSpectrum(audio.samples(16384));
      await sleep(220);
      if (t.cancelled) return;
      const spec2 = powerSpectrum(audio.samples(16384));
      for (let k = 0; k < spec.length; k++) spec[k] += spec2[k];

      const res = analyzeStrum(spec, audio.sampleRate() / 16384, chord());
      if (!res.heard) { statusEl.textContent = 'Too quiet to analyse. Strum harder or move closer.'; return; }
      res.strings.forEach((r, i) => {
        if (r.status !== 'skip' || chord().frets[i] < 0) addResult(i, r.status, r.message);
        if (r.status === 'ok' || r.status === 'bad') marks[i] = r.status;
      });
      draw();
      summary(res.strings);
      if (res.strings.every((r) => r.status !== 'bad')) {
        statusEl.textContent += ' For exact feedback, try String by string.';
      }
    } catch (e) {
      statusEl.textContent = audio.micError(e);
    } finally {
      end(t);
    }
  }

  async function runEach() {
    const t = begin();
    const results = [];
    try {
      await audio.startMic();
      if (!audio.isListening()) { statusEl.textContent = 'iOS paused the audio. Tap String by string again.'; return; }
      const c = chord();
      for (let i = 0; i < 6 && !t.cancelled; i++) {
        if (c.frets[i] < 0) {
          addResult(i, 'skip', 'Don’t play this one.');
          continue;
        }
        marks[i] = 'current';
        draw();
        statusEl.textContent = `Pluck the ${STRINGS[i].label}`;
        const heard = await waitForOnset(t);
        if (t.cancelled) break;
        let r;
        if (!heard) {
          r = { status: 'bad', message: 'Didn’t hear it. If you plucked it, it’s fully muted: a finger is probably lying across it.' };
        } else {
          await sleep(100);
          const midi = await readPitch(t);
          if (t.cancelled) break;
          r = midi == null
            ? { status: 'bad', message: 'Sounds dead or buzzy. Press closer to the fret, on your fingertip, and make sure nothing else touches the string.' }
            : diagnoseString(c, i, midi);
        }
        results.push(r);
        marks[i] = r.status;
        addResult(i, r.status, r.message);
        draw();
        await sleep(250);
      }
      if (!t.cancelled) summary(results);
    } catch (e) {
      statusEl.textContent = audio.micError(e);
    } finally {
      end(t);
    }
  }

  strumBtn.addEventListener('click', runStrum);
  eachBtn.addEventListener('click', runEach);
  stopBtn.addEventListener('click', () => { cancel(); statusEl.textContent = ''; marks = {}; draw(); });
  audio.onChange((on) => { if (!on) cancel(); });

  render();
  return { deactivate: cancel };
}
