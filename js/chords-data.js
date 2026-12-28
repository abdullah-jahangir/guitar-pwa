// Shapes are written low E → high E. "x" = don't play, digit = fret.
// Fingers: 0 open, 1 index, 2 middle, 3 ring, 4 pinky.
const parse = (s) => [...s].map((c) => (c === 'x' ? -1 : Number(c)));

function chord(id, frets, fingers, extra = {}) {
  return { id, name: extra.name || id, frets: parse(frets), fingers: parse(fingers), ...extra };
}

const list = [
  chord('C', 'x32010', 'x32010'),
  chord('A', 'x02220', 'x01230', { tip: 'Three fingers squeezed into fret 2. Keep the high E ringing open.' }),
  chord('G', '320003', '210003'),
  chord('E', '022100', '023100'),
  chord('D', 'xx0232', 'xx0132', { tip: 'Strum from the D string down. Skip the two low strings.' }),

  chord('Am', 'x02210', 'x02310'),
  chord('Em', '022000', '023000', { tip: 'The easiest chord to start with: two fingers, every string rings.' }),
  chord('Dm', 'xx0231', 'xx0231'),

  chord('E5', '022xxx', '012xxx', { tip: 'Power chord. Play only the three low strings. Rest your picking palm lightly on the others.' }),
  chord('A5', 'x022xx', 'x012xx', { tip: 'Power chord. Let your index fingertip touch the low E so it stays quiet.' }),
  chord('D5', 'xx023x', 'xx013x'),
  chord('G5', '355xxx', '134xxx', { tip: 'Movable shape: slide it anywhere on the low E string.' }),
  chord('C5', 'x355xx', 'x134xx', { tip: 'Movable shape: same as G5, one string over.' }),
  chord('F5', '133xxx', '134xxx'),

  chord('A7', 'x02020', 'x02030'),
  chord('B7', 'x21202', 'x21304'),
  chord('C7', 'x32310', 'x32410'),
  chord('D7', 'xx0212', 'xx0213'),
  chord('E7', '020100', '020100'),
  chord('G7', '320001', '320001'),
  chord('Am7', 'x02010', 'x02010'),
  chord('Em7', '020000', '020000'),
  chord('Fmaj7', 'xx3210', 'xx3210', { tip: 'A friendly stepping stone toward the full F barre chord.' }),

  chord('Asus2', 'x02200', 'x01200'),
  chord('Asus4', 'x02230', 'x01230'),
  chord('Dsus2', 'xx0230', 'xx0130'),
  chord('Dsus4', 'xx0233', 'xx0134'),
  chord('Esus4', '022200', '023400'),
  chord('Cadd9', 'x32033', 'x21034'),

  chord('F', '133211', '134211', { barre: { fret: 1, from: 0, to: 5 }, tip: 'Index finger lies flat across all six strings at fret 1. Roll it slightly onto its bony edge.' }),
  chord('Bm', 'x24432', 'x13421', { barre: { fret: 2, from: 1, to: 5 } }),
];

export const CHORDS = Object.fromEntries(list.map((c) => [c.id, c]));

export const GROUPS = [
  ['Open major', ['C', 'A', 'G', 'E', 'D']],
  ['Open minor', ['Am', 'Em', 'Dm']],
  ['Power chords', ['E5', 'A5', 'D5', 'G5', 'C5', 'F5']],
  ['Sevenths', ['A7', 'B7', 'C7', 'D7', 'E7', 'G7', 'Am7', 'Em7', 'Fmaj7']],
  ['Sus & add', ['Asus2', 'Asus4', 'Dsus2', 'Dsus4', 'Esus4', 'Cadd9']],
  ['Barre', ['F', 'Bm']],
];
