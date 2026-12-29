import * as audio from './audio.js';
import * as settings from './settings.js';
import { ROOTS, QUALITIES, COMMON, BY_ID, voicingsFor, findByName } from './chords-data.js';
import { renderDiagram } from './diagram.js';
import { analyzeStrum, diagnoseString } from './analyzer.js';
import { powerSpectrum } from './fft.js';
import { waitForOnset, readPitch, sleep } from './listen.js';
import { STRINGS, TUNINGS, noteName, noteNameFlat } from './notes.js';

const STORE_KEY = 'fret.chord.v2';
const load = () => { try { return localStorage.getItem(STORE_KEY); } catch { return null; } };
const save = (v) => { try { localStorage.setItem(STORE_KEY, v); } catch { /* private mode */ } };

function chipRow(parent, items) {
  const wrap = document.createElement('div');
  wrap.className = 'chips';
  const out = items.map(({ text, onClick, small }) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = small ? 'chip small' : 'chip';
    b.textContent = text;
    b.addEventListener('click', onClick);
    wrap.appendChild(b);
    return b;
  });
  parent.appendChild(wrap);
  return out;
}

function heading(parent, text) {
  const h = document.createElement('h2');
  h.textContent = text;
  parent.appendChild(h);
}

export function initChords(root) {
  const $ = (id) => root.querySelector(id);
  const nameEl = $('#c-name'), notesEl = $('#c-notes'), diagramEl = $('#c-diagram'), tipEl = $('#c-tip');
  const voicingsEl = $('#c-voicings'), posEl = $('#c-pos'), warnEl = $('#c-warn');
  const strumBtn = $('#c-strum'), eachBtn = $('#c-each'), stopBtn = $('#c-stop');
  const statusEl = $('#c-status'), resultsEl = $('#c-results'), pickerEl = $('#c-picker');

  let current = BY_ID[load()] || findByName('Em');
  let marks = {};
  let token = null;

  // ── Picker ──────────────────────────────────────────────────
  heading(pickerEl, 'Common');
  const commonChips = chipRow(pickerEl, COMMON.map((n) => ({ text: n, onClick: () => pick(findByName(n)) })));
  heading(pickerEl, 'Root');
  const rootChips = chipRow(pickerEl, ROOTS.map((r, pc) => ({
    text: r,
    onClick: () => pick(voicingsFor(pc, current.quality)[0] || voicingsFor(pc, 'maj')[0]),
  })));
  heading(pickerEl, 'Type');
  const typeChips = chipRow(pickerEl, QUALITIES.map((q) => ({
    text: q.label,
    onClick: () => { const v = voicingsFor(current.root, q.id)[0]; if (v) pick(v); },
  })));

  function pick(v, scroll = true) {
    if (!v) return;
    cancel();
    current = v;
    save(v.id);
    marks = {};
    resultsEl.replaceChildren();
    statusEl.textContent = '';
    render();
    if (scroll) window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ── Render ──────────────────────────────────────────────────
  const draw = () => diagramEl.replaceChildren(renderDiagram(current, marks));

  function render() {
    const c = current;
    nameEl.textContent = c.name;
    const names = [];
    // Flat keys are spelled with flats: B♭m7 = B♭ · F · A♭ · D♭, not A♯ · F · G♯ · C♯.
    const minorish = ['m', 'm7', 'm6', 'dim'].includes(c.quality);
    const useFlats = [3, 5, 8, 10].includes(c.root) || (minorish && [0, 2, 7].includes(c.root));
    const spell = useFlats ? noteNameFlat : noteName;
    c.frets.forEach((f, i) => { if (f >= 0) { const n = spell(STRINGS[i].midi + f); if (!names.includes(n)) names.push(n); } });
    notesEl.textContent = names.join(' · ');
    tipEl.textContent = c.tip || '';
    tipEl.hidden = !c.tip;

    // Shapes for this chord
    const all = voicingsFor(c.root, c.quality);
    voicingsEl.replaceChildren();
    if (all.length > 1) {
      const chips = chipRow(voicingsEl, all.map((v) => ({ text: c.quality === 'slash' ? v.name : v.label, small: true, onClick: () => pick(v, false) })));
      chips.forEach((b, i) => b.setAttribute('aria-pressed', String(all[i] === c)));
    }
    posEl.textContent = all.length > 1 ? `Shape ${all.indexOf(c) + 1} of ${all.length} · ${c.quality === 'slash' ? c.name : c.label}` : c.label;

    commonChips.forEach((b, i) => b.setAttribute('aria-pressed', String(COMMON[i] === c.name)));
    rootChips.forEach((b, pc) => b.setAttribute('aria-pressed', String(pc === c.root)));
    typeChips.forEach((b, i) => {
      const q = QUALITIES[i];
      b.setAttribute('aria-pressed', String(q.id === c.quality));
      b.disabled = voicingsFor(c.root, q.id).length === 0;
    });

    const t = settings.get('tuning');
    warnEl.hidden = t === 'standard';
    if (t !== 'standard') {
      const name = (TUNINGS.find((x) => x.id === t) || {}).name || t;
      warnEl.textContent = `Shapes and checks assume standard tuning. Your tuner is set to ${name}.`;
    }
    draw();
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
    title.textContent = STRINGS[i].label.replace(/^./, (ch) => ch.toUpperCase());
    const msg = document.createElement('div');
    msg.className = 'r-msg';
    msg.textContent = message;
    body.append(title, msg);
    li.append(mark, body);
    resultsEl.appendChild(li);
  }

  // ── Checks ──────────────────────────────────────────────────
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
    if (token) { token.cancelled = true; end(token); }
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

      const res = analyzeStrum(spec, audio.sampleRate() / 16384, current, settings.get('a4'));
      if (!res.heard) { statusEl.textContent = 'Too quiet to analyse. Strum harder or move closer.'; return; }
      res.strings.forEach((r, i) => {
        addResult(i, r.status, r.message);
        if (r.status === 'ok' || r.status === 'bad') marks[i] = r.status;
      });
      draw();
      summary(res.strings);
      if (res.strings.every((r) => r.status !== 'bad')) statusEl.textContent += ' For exact feedback, try String by string.';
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
      const c = current;
      for (let i = 0; i < 6 && !t.cancelled; i++) {
        if (c.frets[i] < 0) { addResult(i, 'skip', 'Don’t play this one.'); continue; }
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
          const midi = await readPitch(t, settings.get('a4'));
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
  // Cancel only when the mic actually goes from on to off (not on start-up state changes).
  let wasOn = audio.isOn();
  audio.onChange((on) => { if (wasOn && !on) cancel(); wasOn = on; });
  settings.onChange((k) => { if (k === 'tuning') render(); });

  render();
  return { deactivate: cancel };
}
