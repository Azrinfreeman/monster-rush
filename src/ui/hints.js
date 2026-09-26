import { h } from './dom.js';
import { t } from './i18n.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}) => {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
};

function dots(rows, cols) {
  const grid = h('div', { class: 'hint-dots', 'aria-hidden': 'true', style: `--cols:${cols}` });
  for (let i = 0; i < rows * cols; i++) grid.append(h('span', { class: 'dot' }));
  return grid;
}

/** Number line with a start point and a jump. Only used for small numbers. */
function numberLine(start, delta) {
  const end = start + delta;
  const lo = Math.min(0, start, end);
  const hi = Math.max(start, end, 1);
  const span = hi - lo;
  const W = 400;
  const x = (n) => 20 + ((n - lo) / span) * (W - 40);
  const s = svg('svg', { viewBox: `0 0 ${W} 70`, class: 'hint-line', 'aria-hidden': 'true' });
  s.append(svg('line', { x1: 20, y1: 40, x2: W - 20, y2: 40, stroke: 'currentColor', 'stroke-width': 3 }));
  const every = span > 20 ? 5 : 1;
  for (let n = lo; n <= hi; n++) {
    if ((n - lo) % every !== 0 && n !== start && n !== end) continue;
    s.append(svg('line', { x1: x(n), y1: 34, x2: x(n), y2: 46, stroke: 'currentColor', 'stroke-width': 2 }));
    const label = svg('text', { x: x(n), y: 64, 'text-anchor': 'middle', 'font-size': 12, fill: 'currentColor' });
    label.textContent = String(n);
    s.append(label);
  }
  const cx = (x(start) + x(end)) / 2;
  s.append(svg('path', {
    d: `M ${x(start)} 34 Q ${cx} ${delta === 0 ? 34 : 4} ${x(end)} 34`, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 4,
  }));
  s.append(svg('circle', { cx: x(start), cy: 40, r: 6, fill: 'var(--accent)' }));
  s.append(svg('circle', { cx: x(end), cy: 40, r: 6, fill: 'var(--good)' }));
  return s;
}

/** Builds hint content (text plus a small visual when the numbers are small enough). */
export function buildHint(question, onClose) {
  const ex = question.explanation ?? {};
  const body = h('div', { class: 'hint-body' });
  const text = (key) => h('p', {}, t(key, { a: ex.a, b: ex.b }));
  switch (ex.kind) {
    case 'add':
      body.append(text('hint.add'));
      if (ex.a + ex.b <= 30) body.append(numberLine(ex.a, ex.b));
      break;
    case 'sub':
      body.append(text('hint.sub'));
      if (ex.a <= 30) body.append(numberLine(ex.a, -ex.b));
      break;
    case 'mul':
      body.append(text('hint.mul'));
      if (ex.a * ex.b <= 60) body.append(dots(ex.a, ex.b));
      break;
    case 'div':
      body.append(text('hint.div'));
      if (ex.a <= 60) body.append(dots(ex.a / ex.b, ex.b));
      break;
    default:
      body.append(h('p', {}, t('hint.signed')));
  }
  return h('div', { class: 'hint', role: 'note' },
    h('strong', {}, t('hint.title')), body,
    h('button', { class: 'btn small', type: 'button', onclick: onClose }, t('hint.close')));
}
