// Chord library: hand-written open shapes + movable barre/power shapes generated for all 12 roots.
// Shapes read low E → high E. Frets: -1 = don't play, 0 = open. Fingers: 1 index … 4 pinky.
// Every voicing is checked by tests/run.mjs to contain exactly the right notes.

export const ROOTS = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const PC = Object.fromEntries(ROOTS.map((r, i) => [r, i]));

export const QUALITIES = [
  { id: 'maj', label: 'Major', suffix: '', tones: [0, 4, 7] },
  { id: 'm', label: 'Minor', suffix: 'm', tones: [0, 3, 7] },
  { id: '5', label: 'Power (5)', suffix: '5', tones: [0, 7] },
  { id: '7', label: '7', suffix: '7', tones: [0, 4, 7, 10] },
  { id: 'maj7', label: 'maj7', suffix: 'maj7', tones: [0, 4, 7, 11] },
  { id: 'm7', label: 'm7', suffix: 'm7', tones: [0, 3, 7, 10] },
  { id: 'sus2', label: 'sus2', suffix: 'sus2', tones: [0, 2, 7] },
  { id: 'sus4', label: 'sus4', suffix: 'sus4', tones: [0, 5, 7] },
  { id: '7sus4', label: '7sus4', suffix: '7sus4', tones: [0, 5, 7, 10] },
  { id: 'add9', label: 'add9', suffix: 'add9', tones: [0, 2, 4, 7] },
  { id: '6', label: '6', suffix: '6', tones: [0, 4, 7, 9] },
  { id: 'm6', label: 'm6', suffix: 'm6', tones: [0, 3, 7, 9] },
  { id: '9', label: '9', suffix: '9', tones: [0, 2, 4, 7, 10] },
  { id: 'dim', label: 'dim', suffix: 'dim', tones: [0, 3, 6] },
  { id: 'aug', label: 'aug', suffix: 'aug', tones: [0, 4, 8] },
  { id: 'slash', label: 'Slash', suffix: '', tones: null },
];
export const QUALITY = Object.fromEntries(QUALITIES.map((q) => [q.id, q]));

const parse = (s) => (Array.isArray(s) ? s : [...s].map((c) => (c === 'x' ? -1 : Number(c))));

export const VOICINGS = [];
const seen = new Set();

function add(root, quality, frets, fingers, extra = {}) {
  const f = parse(frets);
  const name = extra.name || root + QUALITY[quality].suffix;
  const key = `${name}@${f.join(',')}`;
  if (seen.has(key)) return;
  seen.add(key);
  VOICINGS.push({
    id: key, name, root: PC[root], quality, frets: f, fingers: parse(fingers),
    label: 'Open', ...extra,
  });
}
const B = (fret, from, to) => ({ barre: { fret, from, to } });

// ── Open shapes ────────────────────────────────────────────────
add('C', 'maj', 'x32010', 'x32010');
add('A', 'maj', 'x02220', 'x01230', { tip: 'Three fingers squeezed into fret 2. Keep the high E ringing open.' });
add('G', 'maj', '320003', '210003');
add('G', 'maj', '320033', '210034', { label: 'Open (rock)' });
add('E', 'maj', '022100', '023100');
add('D', 'maj', 'xx0232', 'xx0132', { tip: 'Strum from the D string down. Skip the two low strings.' });
add('F', 'maj', 'xx3211', 'xx3211', { ...B(1, 4, 5), label: 'Small F', tip: 'A friendly first F: index finger flat across the top two strings.' });

add('A', 'm', 'x02210', 'x02310');
add('E', 'm', '022000', '023000', { tip: 'The easiest chord to start with: two fingers, every string rings.' });
add('D', 'm', 'xx0231', 'xx0231');

add('E', '5', '022xxx', '012xxx', { tip: 'Power chord. Play only the low strings. Rest your picking palm lightly on the others.' });
add('A', '5', 'x022xx', 'x012xx', { tip: 'Power chord. Let your index fingertip touch the low E so it stays quiet.' });
add('D', '5', 'xx023x', 'xx013x');

add('A', '7', 'x02020', 'x02030');
add('B', '7', 'x21202', 'x21304');
add('C', '7', 'x32310', 'x32410');
add('D', '7', 'xx0212', 'xx0213');
add('E', '7', '020100', '020100');
add('G', '7', '320001', '320001');

add('C', 'maj7', 'x32000', 'x32000');
add('D', 'maj7', 'xx0222', 'xx0111', B(2, 3, 5));
add('A', 'maj7', 'x02120', 'x02130');
add('E', 'maj7', '021100', '031200');
add('G', 'maj7', '320002', '320001');
add('F', 'maj7', 'xx3210', 'xx3210', { tip: 'A stepping stone toward the full F barre chord.' });

add('A', 'm7', 'x02010', 'x02010');
add('E', 'm7', '020000', '020000');
add('E', 'm7', '022030', '012030', { label: 'Open (full)' });
add('D', 'm7', 'xx0211', 'xx0211', B(1, 4, 5));
add('B', 'm7', 'x20202', 'x10203');

add('A', 'sus2', 'x02200', 'x01200');
add('D', 'sus2', 'xx0230', 'xx0130');
add('C', 'sus2', 'x30013', 'x30014');

add('A', 'sus4', 'x02230', 'x01230');
add('D', 'sus4', 'xx0233', 'xx0134');
add('E', 'sus4', '022200', '023400');
add('C', 'sus4', 'x33011', 'x34011', B(1, 4, 5));
add('G', 'sus4', '330013', '230014');

add('E', '7sus4', '020200', '020300');
add('A', '7sus4', 'x02030', 'x02030');
add('D', '7sus4', 'xx0213', 'xx0214');

add('C', 'add9', 'x32033', 'x21034');
add('A', 'add9', 'x02420', 'x01420');
add('E', 'add9', '024100', '024100');
add('G', 'add9', '300203', '200103');

add('A', '6', 'x02222', 'x01111', B(2, 2, 5));
add('C', '6', 'x32210', 'x42310');
add('G', '6', '320000', '210000');
add('D', '6', 'xx0202', 'xx0102');
add('E', '6', '022120', '023140');

add('A', 'm6', 'x02212', 'x02314');
add('E', 'm6', '022020', '012030');
add('D', 'm6', 'xx0201', 'xx0201');

add('E', '9', '020132', '020143');

add('D', 'dim', 'xx0131', 'xx0142');

add('C', 'aug', 'x32110', 'x43120');
add('E', 'aug', '032110', '043120');
add('A', 'aug', 'x03221', 'x04231');
add('G', 'aug', '321003', '321004');

// Slash chords: a chord over a different bass note.
const slash = (root, base, bass, frets, fingers, extra = {}) =>
  add(root, 'slash', frets, fingers, { name: `${root}${QUALITY[base].suffix}/${bass}`, base, bass: PC[bass], label: `${root}${QUALITY[base].suffix}/${bass}`, ...extra });
slash('G', 'maj', 'B', 'x20033', 'x10034');
slash('D', 'maj', 'F♯', '200232', '200143');
slash('D', 'maj', 'A', 'x00232', 'x00132');
slash('C', 'maj', 'G', '332010', '342010');
slash('C', 'maj', 'E', '032010', '032010');
slash('F', 'maj', 'C', 'x33211', 'x34211', B(1, 4, 5));
slash('A', 'maj', 'E', '002220', '001230');

// ── Movable shapes, generated for every root ───────────────────
// rel: frets relative to the root fret r on the 6th (E) or 5th (A) string.
const X = -1;
const SHAPES = [
  { q: 'maj', s: 6, rel: [0, 2, 2, 1, 0, 0], fin: [1, 3, 4, 2, 1, 1], barre: [0, 5] },
  { q: 'm', s: 6, rel: [0, 2, 2, 0, 0, 0], fin: [1, 3, 4, 1, 1, 1], barre: [0, 5] },
  { q: '7', s: 6, rel: [0, 2, 0, 1, 0, 0], fin: [1, 3, 1, 2, 1, 1], barre: [0, 5] },
  { q: 'm7', s: 6, rel: [0, 2, 0, 0, 0, 0], fin: [1, 3, 1, 1, 1, 1], barre: [0, 5] },
  { q: 'sus4', s: 6, rel: [0, 2, 2, 2, 0, 0], fin: [1, 2, 3, 4, 1, 1], barre: [0, 5] },
  { q: '7sus4', s: 6, rel: [0, 2, 0, 2, 0, 0], fin: [1, 3, 1, 4, 1, 1], barre: [0, 5] },
  { q: '5', s: 6, rel: [0, 2, 2, X, X, X], fin: [1, 3, 4, X, X, X] },
  { q: 'maj', s: 5, rel: [X, 0, 2, 2, 2, 0], fin: [X, 1, 2, 3, 4, 1], barre: [1, 5] },
  { q: 'm', s: 5, rel: [X, 0, 2, 2, 1, 0], fin: [X, 1, 3, 4, 2, 1], barre: [1, 5] },
  { q: '7', s: 5, rel: [X, 0, 2, 0, 2, 0], fin: [X, 1, 3, 1, 4, 1], barre: [1, 5] },
  { q: 'm7', s: 5, rel: [X, 0, 2, 0, 1, 0], fin: [X, 1, 3, 1, 2, 1], barre: [1, 5] },
  { q: 'maj7', s: 5, rel: [X, 0, 2, 1, 2, 0], fin: [X, 1, 3, 2, 4, 1], barre: [1, 5] },
  { q: 'sus2', s: 5, rel: [X, 0, 2, 2, 0, 0], fin: [X, 1, 3, 4, 1, 1], barre: [1, 5] },
  { q: 'sus4', s: 5, rel: [X, 0, 2, 2, 3, 0], fin: [X, 1, 2, 3, 4, 1], barre: [1, 5] },
  { q: 'dim', s: 5, rel: [X, 0, 1, 2, 1, X], fin: [X, 1, 2, 4, 3, X] },
  { q: '5', s: 5, rel: [X, 0, 2, 2, X, X], fin: [X, 1, 3, 4, X, X] },
];
const BARRE_TIP = 'Index finger lies flat across the strings. Roll it slightly onto its bony edge and keep your thumb behind the neck.';

for (let pc = 0; pc < 12; pc++) {
  for (const sh of SHAPES) {
    const r = (pc - (sh.s === 6 ? 4 : 9) + 12) % 12;
    if (r === 0) continue; // that's an open chord, covered above
    const frets = sh.rel.map((x) => (x < 0 ? -1 : x + r));
    const kind = sh.barre ? 'barre' : 'root';
    add(ROOTS[pc], sh.q, frets, sh.fin, {
      label: `${sh.s === 6 ? '6th' : '5th'}-string ${kind} · fret ${r}`,
      ...(sh.barre ? { barre: { fret: r, from: sh.barre[0], to: sh.barre[1] }, tip: BARRE_TIP } : {}),
    });
  }
}

// Order: within each chord, open shapes first, then by position up the neck.
const lowest = (v) => Math.min(...v.frets.filter((f) => f >= 0));
VOICINGS.sort((a, b) => (a.label.startsWith('Open') ? 0 : 1) - (b.label.startsWith('Open') ? 0 : 1) || lowest(a) - lowest(b));

export const BY_ID = Object.fromEntries(VOICINGS.map((v) => [v.id, v]));

export function voicingsFor(rootPc, quality) {
  return VOICINGS.filter((v) => v.root === rootPc && v.quality === quality);
}
export function findByName(name) {
  return VOICINGS.find((v) => v.name === name);
}
// Pitch classes (relative to root) a voicing is allowed to contain.
export function tonesOf(v) {
  if (v.quality !== 'slash') return QUALITY[v.quality].tones;
  return [...QUALITY[v.base].tones, (v.bass - v.root + 12) % 12];
}

// Quick picks for beginners.
export const COMMON = ['Em', 'E', 'Am', 'A', 'D', 'Dm', 'G', 'C', 'E5', 'A5', 'G5', 'F'];
