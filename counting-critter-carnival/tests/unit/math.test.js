import { describe, it, expect } from 'vitest';
import { createFocusedQuestionService, createPlayerServices, createQuestionService, createPairedServices } from '../../src/math/questionService.js';
import { createRng } from '../../src/math/seededRandom.js';
import { RANGE_TABLE, GRADE_BANDS, DIFFICULTIES } from '../../src/data/topics.js';
import { resolveRanges } from '../../src/math/generators.js';

const make = (topic, band, difficulty, seed = 1, extra = {}) =>
  createQuestionService({ topic, band, difficulty, seed, ...extra });

describe('focused practice', () => {
  it('spaces saved weak questions between normal questions', () => {
    const weak = {
      op: 'add', displayText: '2 + 3', numericAnswer: 5, factKey: 'add:2+3',
      factLabel: { kind: 'expr', text: '2 + 3' }, explanation: { kind: 'add', a: 2, b: 3 }, topic: 'addition',
    };
    const svc = createFocusedQuestionService({ topic: 'addition', band: 'starter', difficulty: 'easy', seed: 7 }, [weak]);
    expect(svc.next().factKey).toBe('add:2+3');
    expect(svc.next().id).toMatch(/^q/);
    expect(svc.next().factKey).toBe('add:2+3');
    expect(svc.validate(weak, 5)).toBe(true);
  });
});

describe('addition', () => {
  for (const band of GRADE_BANDS) {
    for (const d of DIFFICULTIES) {
      it(`stays within bounds for ${band}/${d}`, () => {
        const svc = make('addition', band, d, 42);
        const max = RANGE_TABLE[band][d].addMax;
        for (let i = 0; i < 300; i++) {
          const q = svc.next();
          const [a, b] = q.displayText.split(' + ').map(Number);
          expect(a).toBeGreaterThanOrEqual(1);
          expect(b).toBeGreaterThanOrEqual(1);
          expect(q.numericAnswer).toBe(a + b);
          expect(q.numericAnswer).toBeLessThanOrEqual(max);
        }
      });
    }
  }
});

describe('subtraction', () => {
  it('never produces a negative result for beginner bands', () => {
    for (const band of GRADE_BANDS) {
      for (const d of DIFFICULTIES) {
        const svc = make('subtraction', band, d, 7);
        for (let i = 0; i < 300; i++) {
          const q = svc.next();
          const [a, b] = q.displayText.split(' − ').map(Number);
          expect(q.numericAnswer).toBe(a - b);
          expect(q.numericAnswer).toBeGreaterThanOrEqual(1);
        }
      }
    }
  });
});

describe('multiplication', () => {
  it('uses only allowed operand families and stays in range', () => {
    for (const band of GRADE_BANDS) {
      for (const d of DIFFICULTIES) {
        const r = RANGE_TABLE[band][d];
        const svc = make('multiplication', band, d, 9);
        for (let i = 0; i < 200; i++) {
          const q = svc.next();
          const [a, b] = q.displayText.split(' × ').map(Number);
          expect(q.numericAnswer).toBe(a * b);
          expect(r.families.includes(a) || r.families.includes(b)).toBe(true);
          expect(Math.max(a, b)).toBeLessThanOrEqual(Math.max(r.mulMax, ...r.families));
        }
      }
    }
  });
  it('starter easy only uses the x2, x5 and x10 families', () => {
    const svc = make('multiplication', 'starter', 'easy', 3);
    for (let i = 0; i < 200; i++) {
      const [a, b] = svc.next().displayText.split(' × ').map(Number);
      expect([2, 5, 10].some((f) => f === a || f === b)).toBe(true);
    }
  });
});

describe('division', () => {
  it('always has an integer answer and never divides by zero', () => {
    for (const band of GRADE_BANDS) {
      for (const d of DIFFICULTIES) {
        const svc = make('division', band, d, 11);
        for (let i = 0; i < 300; i++) {
          const q = svc.next();
          const [a, b] = q.displayText.split(' ÷ ').map(Number);
          expect(b).toBeGreaterThan(0);
          expect(Number.isInteger(q.numericAnswer)).toBe(true);
          expect(a / b).toBe(q.numericAnswer);
        }
      }
    }
  });
});

describe('signed integers', () => {
  it('wraps negatives in parentheses and computes correctly', () => {
    const svc = make('signed', 'challenger', 'hard', 5);
    let sawNegative = false;
    for (let i = 0; i < 300; i++) {
      const q = svc.next();
      if (q.displayText.includes('−')) sawNegative = true;
      // A minus sign may only appear as the operator or inside "(−n)".
      const stripped = q.displayText.replace(/\(−\d+\)/g, 'N');
      const minusCount = (stripped.match(/−/g) || []).length;
      expect(minusCount).toBeLessThanOrEqual(1);
      expect(/^\S+ [+−×] \S+$/.test(q.displayText)).toBe(true);
      expect(Number.isInteger(q.numericAnswer)).toBe(true);
    }
    expect(sawNegative).toBe(true);
  });
});

describe('mixed', () => {
  it('uses several operations and avoids long runs of one operator', () => {
    const svc = make('mixed', 'explorer', 'medium', 21);
    const ops = [];
    for (let i = 0; i < 200; i++) ops.push(svc.next().op);
    expect(new Set(ops).size).toBe(4);
    for (let i = 2; i < ops.length; i++) {
      expect(ops[i] === ops[i - 1] && ops[i] === ops[i - 2]).toBe(false);
    }
  });
  it('respects a teacher-enabled operation list', () => {
    const svc = make('mixed', 'explorer', 'medium', 4, { enabledOps: ['add', 'mul'] });
    for (let i = 0; i < 100; i++) expect(['add', 'mul']).toContain(svc.next().op);
  });
});

describe('seeded generation', () => {
  it('is reproducible for the same seed and differs for another', () => {
    const run = (seed) => {
      const svc = make('mixed', 'challenger', 'hard', seed);
      return Array.from({ length: 30 }, () => svc.next().displayText);
    };
    expect(run(123)).toEqual(run(123));
    expect(run(123)).not.toEqual(run(124));
    const a = createRng(5);
    const b = createRng(5);
    expect([a.next(), a.next()]).toEqual([b.next(), b.next()]);
  });
});

describe('question service extras', () => {
  it('avoids expressions already on screen when practical', () => {
    const svc = make('addition', 'starter', 'easy', 2);
    const first = svc.next().displayText;
    let dupes = 0;
    for (let i = 0; i < 100; i++) if (svc.next([first]).displayText === first) dupes++;
    expect(dupes).toBe(0);
  });
  it('clamps ranges to a teacher max number', () => {
    const r = resolveRanges('challenger', 'hard', 20);
    expect(r.addMax).toBe(20);
    expect(Math.max(...r.families)).toBeLessThanOrEqual(20);
  });
  it('pairs operations across two players', () => {
    const [p0, p1] = createPairedServices({ topic: 'mixed', band: 'explorer', difficulty: 'medium' }, 99);
    for (let i = 0; i < 100; i++) expect(p0.next().op).toBe(p1.next().op);
  });
  it('shares the operation sequence across four independent players', () => {
    const players = createPlayerServices({ topic: 'mixed', band: 'explorer', difficulty: 'medium' }, 99, 4);
    for (let i = 0; i < 100; i++) {
      const ops = players.map((p) => p.next().op);
      expect(new Set(ops).size).toBe(1);
    }
  });
});
