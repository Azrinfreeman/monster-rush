import { RANGE_TABLE } from '../data/topics.js';

const MINUS = '−';
const TIMES = '×';
const DIVIDE = '÷';

/** Negative operands are always wrapped in parentheses so signs are never ambiguous. */
function fmt(n) {
  return n < 0 ? `(${MINUS}${Math.abs(n)})` : String(n);
}

/** Resolve numeric limits for a band + difficulty, optionally clamped by a teacher max number. */
export function resolveRanges(band, difficulty, maxNumber = null) {
  const base = RANGE_TABLE[band]?.[difficulty] ?? RANGE_TABLE.explorer.medium;
  const cap = Number.isFinite(maxNumber) && maxNumber >= 2 ? Math.floor(maxNumber) : Infinity;
  let families = base.families.filter((f) => f <= cap);
  if (families.length === 0) families = [2];
  return {
    addMax: Math.max(2, Math.min(base.addMax, cap)),
    families,
    mulMax: Math.max(2, Math.min(base.mulMax, cap)),
    signedMax: Math.max(2, Math.min(base.signedMax, cap)),
  };
}

function question(op, text, answer, extra) {
  return { op, displayText: text, numericAnswer: answer, ...extra };
}

export function genAdd(rng, r) {
  const total = rng.int(2, r.addMax);
  const a = rng.int(1, total - 1);
  const b = total - a;
  return question('add', `${a} + ${b}`, total, {
    difficultyValue: total,
    factKey: `add:${a}+${b}`,
    factLabel: { kind: 'expr', text: `${a} + ${b}` },
    explanation: { kind: 'add', a, b },
  });
}

/** Beginner subtraction: minuend is always larger than the subtrahend, so answers are >= 1. */
export function genSub(rng, r) {
  const a = rng.int(2, r.addMax);
  const b = rng.int(1, a - 1);
  return question('sub', `${a} ${MINUS} ${b}`, a - b, {
    difficultyValue: a,
    factKey: `sub:${a}-${b}`,
    factLabel: { kind: 'expr', text: `${a} ${MINUS} ${b}` },
    explanation: { kind: 'sub', a, b },
  });
}

export function genMul(rng, r) {
  const family = rng.pick(r.families);
  const other = rng.int(1, r.mulMax);
  const [a, b] = rng.next() < 0.5 ? [family, other] : [other, family];
  return question('mul', `${a} ${TIMES} ${b}`, a * b, {
    difficultyValue: a * b,
    factKey: `table:${family}`,
    factLabel: { kind: 'table', n: family },
    explanation: { kind: 'mul', a, b },
  });
}

/** Result and divisor are chosen first, so the division is always exact and never by zero. */
export function genDiv(rng, r) {
  const divisor = rng.pick(r.families);
  const quotient = rng.int(1, r.mulMax);
  const dividend = divisor * quotient;
  return question('div', `${dividend} ${DIVIDE} ${divisor}`, quotient, {
    difficultyValue: dividend,
    factKey: `table:${divisor}`,
    factLabel: { kind: 'table', n: divisor },
    explanation: { kind: 'div', a: dividend, b: divisor },
  });
}

/** Signed integers: at least one operand is negative; negatives are parenthesised. */
export function genSigned(rng, r, op = 'add') {
  const max = r.signedMax;
  const nonZero = () => {
    let n = 0;
    while (n === 0) n = rng.int(-max, max);
    return n;
  };
  let a = nonZero();
  let b = nonZero();
  if (op === 'mul') {
    const lim = Math.min(max, 12);
    a = Math.max(-lim, Math.min(lim, a));
    b = Math.max(-lim, Math.min(lim, b));
  }
  if (a > 0 && b > 0) a = -a;
  let answer;
  let sym;
  if (op === 'sub') { answer = a - b; sym = MINUS; }
  else if (op === 'mul') { answer = a * b; sym = TIMES; }
  else { answer = a + b; sym = '+'; }
  const text = `${fmt(a)} ${sym} ${fmt(b)}`;
  return question(op, text, answer, {
    difficultyValue: Math.max(Math.abs(a), Math.abs(b)),
    signed: true,
    factKey: `signed:${text}`,
    factLabel: { kind: 'expr', text },
    explanation: { kind: 'signed', op, a, b },
  });
}

export const GENERATORS = { add: genAdd, sub: genSub, mul: genMul, div: genDiv };
