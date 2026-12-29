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

// Tunings for the tuner, low string → high string, as MIDI notes.
export const TUNINGS = [
  { id: 'standard', name: 'Standard (E A D G B E)', notes: [40, 45, 50, 55, 59, 64] },
  { id: 'half-down', name: 'Half step down (E♭)', notes: [39, 44, 49, 54, 58, 63] },
  { id: 'whole-down', name: 'Whole step down (D)', notes: [38, 43, 48, 53, 57, 62] },
  { id: 'drop-d', name: 'Drop D (D A D G B E)', notes: [38, 45, 50, 55, 59, 64] },
  { id: 'drop-c-sharp', name: 'Drop C♯', notes: [37, 44, 49, 54, 58, 63] },
  { id: 'drop-c', name: 'Drop C (C G C F A D)', notes: [36, 43, 48, 53, 57, 62] },
  { id: 'open-g', name: 'Open G (D G D G B D)', notes: [38, 43, 50, 55, 59, 62] },
  { id: 'open-d', name: 'Open D (D A D F♯ A D)', notes: [38, 45, 50, 54, 57, 62] },
  { id: 'open-e', name: 'Open E (E B E G♯ B E)', notes: [40, 47, 52, 56, 59, 64] },
  { id: 'dadgad', name: 'DADGAD', notes: [38, 45, 50, 55, 57, 62] },
];

export const FINGERS = ['', 'index', 'middle', 'ring', 'pinky'];

export const midiToFreq = (m, a4 = 440) => a4 * 2 ** ((m - 69) / 12);
export const freqToMidi = (f, a4 = 440) => 69 + 12 * Math.log2(f / a4);
export const pitchClass = (m) => ((Math.round(m) % 12) + 12) % 12;
export const noteName = (m) => NOTE_NAMES[pitchClass(m)];
export const FLAT_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
export const noteNameFlat = (m) => FLAT_NAMES[pitchClass(m)];
export const octave = (m) => Math.floor(Math.round(m) / 12) - 1;

export function median(arr) {
  const s = [...arr].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
