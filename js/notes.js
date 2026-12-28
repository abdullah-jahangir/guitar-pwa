export const NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

// Standard tuning, index 0 = low E (6th string) … 5 = high E (1st string)
export const STRINGS = [
  { name: 'E', midi: 40, label: 'low E string (6th)' },
  { name: 'A', midi: 45, label: 'A string (5th)' },
  { name: 'D', midi: 50, label: 'D string (4th)' },
  { name: 'G', midi: 55, label: 'G string (3rd)' },
  { name: 'B', midi: 59, label: 'B string (2nd)' },
  { name: 'E', midi: 64, label: 'high E string (1st)' },
];

export const FINGERS = ['', 'index', 'middle', 'ring', 'pinky'];

export const midiToFreq = (m, a4 = 440) => a4 * 2 ** ((m - 69) / 12);
export const freqToMidi = (f, a4 = 440) => 69 + 12 * Math.log2(f / a4);
export const pitchClass = (m) => ((Math.round(m) % 12) + 12) % 12;
export const noteName = (m) => NOTE_NAMES[pitchClass(m)];
export const octave = (m) => Math.floor(Math.round(m) / 12) - 1;

export function median(arr) {
  const s = [...arr].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
