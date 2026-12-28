import { STRINGS } from './notes.js';

const NS = 'http://www.w3.org/2000/svg';
function el(tag, attrs, parent, text) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text != null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

// marks: { [stringIndex]: 'ok' | 'bad' | 'current' }
export function renderDiagram(chord, marks = {}) {
  const W = 260, H = 330, L = 45, R = 215, top = 62, fh = 46, sx = (R - L) / 5;
  const fretted = chord.frets.filter((f) => f > 0);
  const maxF = fretted.length ? Math.max(...fretted) : 0;
  const base = maxF > 5 ? Math.min(...fretted) : 1;
  const cls = (name, i) => (marks[i] ? `${name} is-${marks[i]}` : name);
  const yOf = (fret) => top + (fret - base + 0.5) * fh;

  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${chord.name} chord diagram` });

  for (let k = 0; k <= 5; k++) {
    const y = top + k * fh;
    el('line', { x1: L, x2: R, y1: y, y2: y, class: k === 0 && base === 1 ? 'nut' : 'fret' }, svg);
  }
  for (let i = 0; i < 6; i++) {
    const x = L + i * sx;
    el('line', { x1: x, x2: x, y1: top, y2: top + 5 * fh, class: cls('string', i) }, svg);
  }
  if (base > 1) el('text', { x: L - 14, y: yOf(base), class: 'basefret' }, svg, `${base}fr`);

  const b = chord.barre;
  if (b) {
    const y = yOf(b.fret);
    el('rect', { x: L + b.from * sx - 15, y: y - 15, width: (b.to - b.from) * sx + 30, height: 30, rx: 15, class: 'dot' }, svg);
    el('text', { x: L + b.from * sx, y, class: 'finger' }, svg, '1');
  }

  chord.frets.forEach((f, i) => {
    const x = L + i * sx;
    if (f < 0) {
      el('text', { x, y: top - 22, class: cls('marker', i) }, svg, '×');
    } else if (f === 0) {
      el('circle', { cx: x, cy: top - 22, r: 7, class: cls('open', i) }, svg);
    } else {
      const barred = b && i >= b.from && i <= b.to && f === b.fret;
      if (barred && !marks[i]) return;
      el('circle', { cx: x, cy: yOf(f), r: barred ? 9 : 15, class: cls('dot', i) }, svg);
      if (!barred) el('text', { x, y: yOf(f), class: 'finger' }, svg, String(chord.fingers[i] || ''));
    }
  });

  STRINGS.forEach((s, i) => el('text', { x: L + i * sx, y: top + 5 * fh + 26, class: 'sname' }, svg, s.name));
  return svg;
}
