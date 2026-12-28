// Pure analysis: no DOM, no audio APIs. Unit-tested in tests/run.mjs.
import { STRINGS, FINGERS, midiToFreq, noteName } from './notes.js';

const cap = (s) => s[0].toUpperCase() + s.slice(1);

function who(chord, i) {
  const b = chord.barre;
  if (b && i >= b.from && i <= b.to && chord.frets[i] === b.fret) return 'your index-finger barre';
  const f = chord.fingers[i];
  return f > 0 ? `your ${FINGERS[f]} finger` : 'a finger';
}

function inBarre(chord, i) {
  const b = chord.barre;
  return !!b && i >= b.from && i <= b.to && chord.frets[i] === b.fret;
}

// Explain what's wrong with string i, given which fret it actually sounded at.
export function explain(chord, i, heardFret, cents = 0) {
  const exp = chord.frets[i];
  const s = STRINGS[i];
  const heardNote = noteName(s.midi + heardFret);
  const expNote = noteName(s.midi + exp);

  if (heardFret === exp) {
    if (Math.abs(cents) > 30) {
      return { status: 'ok', message: `Right note (${expNote}), but ${Math.abs(Math.round(cents))}¢ ${cents > 0 ? 'sharp' : 'flat'}. Check the tuner, or ease off the pressure.` };
    }
    return { status: 'ok', message: `${expNote}, clean.` };
  }
  if (heardFret < 0) {
    return { status: 'bad', message: `Heard ${heardNote}, which is lower than an open ${s.label}. Tune up first.` };
  }
  if (exp === 0) {
    return { status: 'bad', message: `Should ring open (${expNote}), but it sounds fretted (${heardNote}). A finger is leaning on it. Arch your fingers so only the tips touch.` };
  }
  if (heardFret === 0) {
    if (inBarre(chord, i)) {
      return { status: 'bad', message: `Your barre isn't holding this string down. Roll your index finger slightly onto its bony edge and press harder.` };
    }
    return { status: 'bad', message: `${cap(who(chord, i))} isn't pressing this string down. Press firmly, just behind fret ${exp}.` };
  }
  if (Math.abs(heardFret - exp) <= 2) {
    const dir = heardFret > exp ? 'toward the headstock' : 'toward the body';
    return { status: 'bad', message: `${cap(who(chord, i))} is on fret ${heardFret}. Move it ${dir} to fret ${exp}.` };
  }
  return { status: 'bad', message: `Heard ${heardNote} instead of ${expNote}. Make sure you plucked the ${s.label} and ${who(chord, i)} is on fret ${exp}.` };
}

// String-by-string mode: a single detected pitch (as fractional MIDI) for string i.
export function diagnoseString(chord, i, heardMidi) {
  const expMidi = STRINGS[i].midi + chord.frets[i];
  const diff = heardMidi - expMidi;
  let semis = Math.round(diff);
  const cents = (diff - semis) * 100;
  // Pitch trackers sometimes jump an octave; fold back to the nearest plausible fret.
  semis = ((semis % 12) + 12) % 12;
  if (semis > 6) semis -= 12;
  return explain(chord, i, chord.frets[i] + semis, semis === 0 ? cents : 0);
}

// Strum mode: estimate per-string correctness from a power spectrum of a strummed chord.
// This is polyphonic and heuristic: upper strings can be masked by lower strings' overtones.
export function analyzeStrum(power, binHz, chord, a4 = 440) {
  const toDb = (p) => 10 * Math.log10(p + 1e-20);
  const band = (f) => {
    const lo = Math.max(1, Math.floor((f * 0.988) / binHz));
    const hi = Math.min(power.length - 1, Math.ceil((f * 1.012) / binHz));
    let m = 0;
    for (let k = lo; k <= hi; k++) if (power[k] > m) m = power[k];
    return toDb(m);
  };

  const lo = Math.floor(60 / binHz), hi = Math.ceil(1500 / binHz);
  const vals = [];
  let peak = -Infinity;
  for (let k = lo; k <= hi; k++) {
    const d = toDb(power[k]);
    vals.push(d);
    if (d > peak) peak = d;
  }
  vals.sort((a, b) => a - b);
  const floor = vals[vals.length >> 1];
  if (peak - floor < 25) return { heard: false, strings: [] };

  const T = Math.max(floor + 18, peak - 38); // presence threshold
  const freqOf = (midi) => midiToFreq(midi, a4);

  const expected = chord.frets.map((f, i) => (f < 0 ? null : STRINGS[i].midi + f));
  const partialsOf = (skip) => {
    const out = [];
    expected.forEach((m, j) => {
      if (m == null || j === skip) return;
      const f0 = freqOf(m);
      for (let h = 1; h <= 8; h++) out.push(f0 * h);
    });
    return out;
  };
  const all = partialsOf(-1);
  const explained = (f, list = all) => list.some((p) => Math.abs(p - f) / f < 0.02);

  const strings = chord.frets.map((exp, i) => {
    const s = STRINGS[i];
    if (exp < 0) {
      const f = freqOf(s.midi);
      if (!explained(f) && band(f) > T + 4) {
        return { status: 'bad', message: `Should be muted, but it's ringing. Touch it lightly with a spare fingertip, or just don't strum it.` };
      }
      return { status: 'skip', message: 'Muted, good.' };
    }

    const f0 = freqOf(s.midi + exp);
    const others = partialsOf(i);
    let e = band(f0);
    // Phone mics are weak on low fundamentals: also accept the 2nd harmonic if nothing else explains it.
    if (!explained(2 * f0, others)) e = Math.max(e, band(2 * f0) - 3);
    if (e >= T) return { status: 'ok', message: `${noteName(s.midi + exp)}, ringing.` };

    let best = null;
    const cands = new Set([0, exp - 2, exp - 1, exp + 1, exp + 2]);
    for (const c of cands) {
      if (c < 0 || c === exp) continue;
      const fc = freqOf(s.midi + c);
      if (explained(fc)) continue;
      const ec = band(fc);
      if (ec >= T && ec > e + 6 && (!best || ec > best.e)) best = { fret: c, e: ec };
    }
    if (best) return explain(chord, i, best.fret);

    if (exp === 0) {
      return { status: 'bad', message: `Should ring open but it's silent. A finger is probably resting on it. Arch your fingers.` };
    }
    return { status: 'bad', message: `Not ringing. ${cap(who(chord, i))} may not be pressing hard enough, or a neighbouring finger is muting it.` };
  });

  return { heard: true, strings };
}
