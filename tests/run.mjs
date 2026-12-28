// Synthetic tests: Karplus-Strong plucked strings → detectors. Run: npm test
import { detectPitch } from '../js/pitch.js';
import { powerSpectrum } from '../js/fft.js';
import { analyzeStrum, diagnoseString } from '../js/analyzer.js';
import { CHORDS } from '../js/chords-data.js';
import { STRINGS, midiToFreq, freqToMidi } from '../js/notes.js';

const SR = 48000;
let seed = 1;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

function pluck(freq, len, out, offset = 0, amp = 0.3) {
  const n = Math.round(SR / freq + 0.5);
  const line = new Float64Array(n).map(() => rand() * amp);
  let idx = 0;
  for (let t = offset; t < out.length && t < offset + len; t++) {
    const next = (idx + 1) % n;
    const v = line[idx];
    line[idx] = 0.4985 * (v + line[next]);
    out[t] += v;
    idx = next;
  }
  return SR / (n - 0.5); // true pitch of the synthesized string
}

// Render a strum: frets per string (-1 = silent / muted).
function strum(frets, dur = 0.6) {
  const out = new Float64Array(Math.round(SR * dur));
  frets.forEach((f, i) => {
    if (f == null || f < 0) return;
    pluck(midiToFreq(STRINGS[i].midi + f), out.length, out, Math.round(i * 0.012 * SR));
  });
  for (let i = 0; i < out.length; i++) out[i] += rand() * 0.002;
  return out;
}

function spectrumOf(sig) {
  const N = 16384;
  const a = powerSpectrum(sig.subarray(sig.length - N));
  return a;
}

let pass = 0, fail = 0;
function check(name, cond, info = '') {
  if (cond) pass++; else { fail++; console.log('FAIL', name, info); }
}

// 1. Pitch detection on every open string and some fretted notes
for (const m of [40, 45, 50, 55, 59, 64, 43, 48, 57, 76, 84]) {
  const sig = new Float64Array(SR);
  const truth = freqToMidi(pluck(midiToFreq(m), SR, sig));
  const r = detectPitch(Float32Array.from(sig.subarray(4800, 4800 + 4096)), SR);
  const got = r.freq ? freqToMidi(r.freq) : NaN;
  check(`pitch midi ${m}`, Math.abs(got - truth) < 0.05, `got ${got.toFixed(2)} clarity ${r.clarity.toFixed(2)}`);
}

// 2. String-by-string diagnosis
const C = CHORDS.C;
check('diag ok', diagnoseString(C, 1, 48.05).status === 'ok');
check('diag octave fold ok', diagnoseString(C, 1, 60).status === 'ok');
check('diag not pressed', /isn't pressing/.test(diagnoseString(C, 1, 45).message));
check('diag wrong fret', /fret 2\. Move it toward the body to fret 3/.test(diagnoseString(C, 1, 47).message), diagnoseString(C, 1, 47).message);
check('diag open string fretted', /should ring open/i.test(diagnoseString(C, 3, 56).message));
check('diag barre', /barre/.test(diagnoseString(CHORDS.F, 4, 59).message));

// 3. Strum analysis
function strumCase(name, chordId, played, expectBad) {
  const chord = CHORDS[chordId];
  const res = analyzeStrum(spectrumOf(strum(played)), SR / 16384, chord);
  const bad = res.strings.map((s, i) => (s.status === 'bad' ? i : null)).filter((x) => x != null);
  const ok = res.heard && JSON.stringify(bad) === JSON.stringify(expectBad);
  check(`strum ${name}`, ok, `bad=${JSON.stringify(bad)} ` + res.strings.map((s, i) => `\n   ${i}: ${s.status} ${s.message}`).join(''));
}

for (const id of Object.keys(CHORDS)) strumCase(`${id} correct`, id, CHORDS[id].frets, []);
strumCase('C, A-string finger lifted', 'C', [-1, 0, 2, 0, 1, 0], [1]);
strumCase('C, low E not muted', 'C', [0, 3, 2, 0, 1, 0], [0]);
strumCase('C, D-string wrong fret', 'C', [-1, 3, 3, 0, 1, 0], [2]);
strumCase('G, low E silent', 'G', [-1, 2, 0, 0, 0, 3], [0]);
strumCase('Am, D-string open', 'Am', [-1, 0, 0, 2, 1, 0], [2]);
strumCase('E5, A string not pressed', 'E5', [0, 0, 2, -1, -1, -1], [1]);
strumCase('F, barre misses low E', 'F', [-1, 3, 3, 2, 1, 1], [0]);
strumCase('D, A string ringing', 'D', [-1, 0, 0, 2, 3, 2], [1]);

// 4. Silence
check('silence not heard', !analyzeStrum(spectrumOf(new Float64Array(16384).map(() => rand() * 0.001)), SR / 16384, C).heard);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
