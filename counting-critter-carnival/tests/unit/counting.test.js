import { describe, it, expect } from 'vitest';
import { createCountingService } from '../../src/math/countingService.js';
import { createQuestionService } from '../../src/math/questionService.js';
import { validateAnswer } from '../../src/math/answerValidation.js';
import { CountingRoundController } from '../../src/game/systems/countingController.js';
import { buildSummary } from '../../src/game/systems/summary.js';
import { _parseForTests } from '../../src/storage/store.js';
import { BASE_POINTS } from '../../src/data/defaults.js';
import {
  COUNTING, COUNT_OBJECT_TYPES, TRAY, hintSeconds, resolveSeconds,
} from '../../src/data/counting.js';

const take = (svc, n) => Array.from({ length: n }, () => svc.next());

/** Advance the controller until a group is on the tray. */
function showGroup(round) {
  for (let i = 0; i < 40 && !round.group; i++) round.update(0.1);
  return round.group;
}
/** Advance past the current resolve window. */
function finishResolve(round) {
  for (let i = 0; i < 100 && round.phase === 'resolving'; i++) round.update(0.1);
}

const makeRound = (o = {}) => new CountingRoundController({
  mode: 'classic', questionService: createCountingService({ seed: 7, max: 10 }), groups: 3, ...o,
});

describe('counting generation', () => {
  it('is reproducible for a seed: quantities, objects, item ids and layout', () => {
    const a = take(createCountingService({ seed: 42, max: 10 }), 40);
    const b = take(createCountingService({ seed: 42, max: 10 }), 40);
    expect(a).toEqual(b);
    expect(take(createCountingService({ seed: 43, max: 10 }), 40)).not.toEqual(a);
  });

  it('shows exactly N distinct, non-overlapping objects within the tier range', () => {
    for (const max of [5, 10]) {
      const seen = new Set();
      for (const q of take(createCountingService({ seed: 9, max }), 300)) {
        seen.add(q.quantity);
        expect(q.quantity).toBeGreaterThanOrEqual(1);
        expect(q.quantity).toBeLessThanOrEqual(max);
        expect(q.items).toHaveLength(q.quantity);
        expect(q.numericAnswer).toBe(q.quantity);
        expect(new Set(q.items.map((i) => i.id)).size).toBe(q.quantity);
        expect(new Set(q.items.map((i) => `${i.col},${i.row}`)).size).toBe(q.quantity);
        q.items.forEach((i) => {
          expect(i.col).toBeLessThan(TRAY.cols);
          expect(i.row).toBeLessThan(TRAY.rows);
        });
      }
      expect(seen.size).toBe(max); // every quantity in range is reachable
    }
  });

  it('keeps item ids unique across the whole round and never repeats a quantity back to back', () => {
    const qs = take(createCountingService({ seed: 3, max: 5 }), 200);
    const ids = qs.flatMap((q) => q.items.map((i) => i.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (let i = 1; i < qs.length; i++) expect(qs[i].quantity).not.toBe(qs[i - 1].quantity);
  });

  it('lays larger groups out as a ten-frame, top row first', () => {
    const big = take(createCountingService({ seed: 5, max: 10 }), 200).filter((q) => q.quantity > TRAY.cols);
    expect(big.length).toBeGreaterThan(0);
    big.forEach((q) => {
      expect(q.layout).toBe('tenFrame');
      expect(q.items.slice(0, TRAY.cols).every((i) => i.row === 0)).toBe(true);
    });
  });

  it('is a distinct question kind: nonliving objects, no equation, no operator', () => {
    const q = createCountingService({ seed: 1 }).next();
    expect(q.kind).toBe('count');
    expect(q.op).toBeUndefined();
    expect(q.displayText).toBeUndefined();
    expect(COUNT_OBJECT_TYPES).toContain(q.objectType);
    expect(COUNT_OBJECT_TYPES.join(' ')).not.toMatch(/rabbit|turtle|bird|cloud|animal|zombie/);
  });
});

describe('question-kind validation', () => {
  const count = { kind: 'count', quantity: 6, numericAnswer: 6, items: [] };

  it('accepts only the exact positive integer quantity for counting', () => {
    expect(validateAnswer(count, 6)).toBe(true);
    for (const wrong of [5, 7, 0, -6, 6.5, NaN, Infinity, '6', null, undefined]) expect(validateAnswer(count, wrong)).toBe(false);
  });

  it('keeps arithmetic validation intact, including zero and negatives', () => {
    expect(validateAnswer({ op: 'add', numericAnswer: 0 }, 0)).toBe(true);
    expect(validateAnswer({ op: 'sub', numericAnswer: -4 }, -4)).toBe(true);
    expect(validateAnswer({ op: 'sub', numericAnswer: -4 }, 4)).toBe(false);
    const svc = createQuestionService({ seed: 1 });
    const q = svc.next();
    expect(svc.validate(q, q.numericAnswer)).toBe(true);
  });

  it('never validates unknown kinds', () => {
    expect(validateAnswer({ kind: 'mystery', numericAnswer: 3, quantity: 3 }, 3)).toBe(false);
  });
});

describe('CountingRoundController', () => {
  it('waits, then shows one group; nothing resolves without a group', () => {
    const r = makeRound();
    expect(r.submit(3)).toEqual({ status: 'ignored', reason: 'busy' });
    expect(r.stats.attempts).toBe(0);
    expect(showGroup(r)).toBeTruthy();
    expect(r.phase).toBe('counting');
    expect(r.enemies).toHaveLength(0);
  });

  it('a correct count of N yields N bubble destinations but one score and one statistics update', () => {
    const r = makeRound();
    const events = [];
    r.on((e) => events.push(e));
    const q = showGroup(r);
    const result = r.submit(q.quantity);
    expect(result.status).toBe('correct');
    expect(result.bubbles).toBe(q.quantity);
    expect(r.resolution.bubbleCount).toBe(q.quantity);
    expect(r.resolution.itemIds).toHaveLength(q.quantity);
    expect(new Set(r.resolution.itemIds).size).toBe(q.quantity);
    expect(r.resolution.itemIds).toEqual(q.items.map((i) => i.id));
    expect(r.score).toBe(BASE_POINTS);
    expect(r.stats.correct).toBe(1);
    expect(r.stats.attempts).toBe(1);
    expect(r.stats.responseSamples).toBe(1);
    expect(r.stats.topicBreakdown.count).toEqual({ shown: 1, correct: 1, escaped: 0 });
    expect(r.streak).toBe(1);
    expect(events.filter((e) => e.type === 'resolve')).toHaveLength(1);
    expect(r.group).toBeNull();
  });

  it('a wrong count launches nothing, loses nothing and keeps the group available', () => {
    const r = makeRound();
    const events = [];
    r.on((e) => events.push(e));
    const q = showGroup(r);
    expect(r.submit(q.quantity + 1).status).toBe('wrong');
    expect(r.submit(0).status).toBe('wrong');
    expect(r.submit(-q.quantity).status).toBe('wrong');
    expect(r.group).toBe(q);
    expect(r.phase).toBe('counting');
    expect(r.score).toBe(0);
    expect(r.resolution).toBeNull();
    expect(r.stats.attempts).toBe(3);
    expect(r.stats.correct).toBe(0);
    expect(events.some((e) => e.type === 'resolve')).toBe(false);
    expect(r.submit(null).status).toBe('ignored');
    expect(r.stats.attempts).toBe(3);
  });

  it('ignores repeated submissions while resolving: one reward only', () => {
    const r = makeRound();
    const q = showGroup(r);
    r.submit(q.quantity);
    const token = r.resolution.token;
    for (let i = 0; i < 5; i++) expect(r.submit(q.quantity)).toEqual({ status: 'ignored', reason: 'busy' });
    r.update(0.05);
    expect(r.submit(q.quantity).status).toBe('ignored');
    expect(r.score).toBe(BASE_POINTS);
    expect(r.stats.correct).toBe(1);
    expect(r.stats.attempts).toBe(1);
    expect(r.resolution.token).toBe(token);
  });

  it('never re-presents a resolved group and keeps ids unique', () => {
    const r = makeRound({ groups: 4 });
    const seen = new Set();
    for (let k = 0; k < 4; k++) {
      const q = showGroup(r);
      expect(seen.has(q.id)).toBe(false);
      seen.add(q.id);
      r.submit(q.quantity);
      finishResolve(r);
    }
    expect(seen.size).toBe(4);
    expect(r.resolvedTotal).toBe(4);
  });

  it('finishes with victory after the last resolve window, never overlapping the bubbles', () => {
    const r = makeRound({ groups: 1 });
    const events = [];
    r.on((e) => events.push(e));
    const q = showGroup(r);
    r.submit(q.quantity);
    expect(r.result).toBeNull();
    expect(r.pendingResult).toBe('victory');
    r.update(resolveSeconds(q.quantity) / 2);
    expect(r.result).toBeNull();
    finishResolve(r);
    expect(r.result).toBe('victory');
    expect(events.filter((e) => e.type === 'end')).toHaveLength(1);
    expect(r.submit(q.quantity).status).toBe('ignored');
    expect(r.group).toBeNull();
  });

  it('practice completes with a calm result and offers hints only after repeated wrong counts', () => {
    const r = makeRound({ mode: 'practice', groups: 1, hints: true });
    const hints = [];
    r.on((e) => { if (e.type === 'wrong') hints.push(e.hint); });
    const q = showGroup(r);
    r.submit(q.quantity + 1);
    r.submit(q.quantity + 2);
    expect(hints[0]).toBeNull();
    expect(hints[1].itemIds).toEqual(q.items.map((i) => i.id));
    r.submit(q.quantity);
    finishResolve(r);
    expect(r.result).toBe('complete');

    const classic = makeRound({ hints: true });
    const none = [];
    classic.on((e) => { if (e.type === 'wrong') none.push(e.hint); });
    const cq = showGroup(classic);
    classic.submit(cq.quantity + 1); classic.submit(cq.quantity + 1); classic.submit(cq.quantity + 1);
    expect(none.every((h) => h === null)).toBe(true);
  });

  it('does not advance while paused (no update calls) and a restart is a clean controller', () => {
    const r = makeRound();
    const q = showGroup(r);
    r.submit(q.quantity);
    const remaining = r.resolveTimer;
    // pause: the session simply stops calling update()
    expect(r.resolveTimer).toBe(remaining);
    r.reset();
    expect(r.score).toBe(0);
    expect(r.phase).toBe('idle');
    expect(r.group).toBeNull();
    expect(r.resolution).toBeNull();
    expect(r.stats.correct).toBe(0);
    expect(r.delay).toBe(COUNTING.firstGroupDelay);
  });

  it('is deterministic for a seed and feeds the shared summary without arithmetic weak facts', () => {
    const play = () => {
      const r = makeRound({ questionService: createCountingService({ seed: 99, max: 10 }), groups: 3 });
      const log = [];
      for (let k = 0; k < 3; k++) {
        const q = showGroup(r);
        log.push(q.quantity);
        r.submit(q.quantity + 1);
        r.submit(q.quantity);
        finishResolve(r);
      }
      return { log, summary: buildSummary(r), r };
    };
    const a = play();
    expect(a.log).toEqual(play().log);
    expect(a.summary).toMatchObject({
      result: 'victory', score: 3 * BASE_POINTS, correct: 3, attempts: 6, accuracy: 50, operations: ['count'],
      practiceAgain: [], practiceQuestions: [],
    });
    expect(a.r.stats.weakFacts).toEqual({});
  });
});


describe('counting hints and tutorial', () => {
  it('fixed sequences drive the guided lesson and still produce valid distinct items', () => {
    const svc = createCountingService({ seed: 5, max: 5, sequence: COUNTING.tutorialQuantities });
    const qs = take(svc, 4);
    expect(qs.map((q) => q.quantity)).toEqual([3, 3, 3, 3]);
    qs.forEach((q) => expect(new Set(q.items.map((i) => i.id)).size).toBe(3));
  });

  it('a requested hint is practice-only, needs teacher hints, counts as used, and never overlaps the previous hint', () => {
    const r = makeRound({ mode: 'practice', hints: true });
    const events = [];
    r.on((e) => events.push(e.type));
    expect(r.requestHint()).toEqual({ status: 'ignored', reason: 'busy' }); // nothing on the tray yet
    const q = showGroup(r);
    const first = r.requestHint();
    expect(first.status).toBe('hint');
    expect(first.hint.itemIds).toEqual(q.items.map((i) => i.id));
    expect(r.requestHint()).toEqual({ status: 'ignored', reason: 'unavailable' }); // still playing
    r.update(0.1);
    expect(r.requestHint().status).toBe('ignored');
    for (let t = 0; t < hintSeconds(q.items.length) + 0.2; t += 0.1) r.update(0.1);
    expect(r.requestHint().status).toBe('hint');
    expect(r.stats.hintsUsed).toBe(2);
    expect(events.filter((e) => e === 'hint')).toHaveLength(2);
    expect(r.score).toBe(0);
    expect(r.stats.attempts).toBe(0);
    expect(buildSummary(r).hints).toBe(2);
  });

  it('hints are unavailable in Play mode, when the teacher turns them off, and after the round ends', () => {
    const play = makeRound({ hints: true });
    showGroup(play);
    expect(play.requestHint().reason).toBe('unavailable');
    const off = makeRound({ mode: 'practice', hints: false });
    showGroup(off);
    expect(off.requestHint().reason).toBe('unavailable');
    const done = makeRound({ mode: 'practice', hints: true, groups: 1 });
    const q = showGroup(done);
    done.submit(q.quantity);
    finishResolve(done);
    expect(done.requestHint().status).toBe('ignored');
  });

  it('automatic hints share the same cooldown, so wrong answers cannot stack overlapping hints', () => {
    const r = makeRound({ mode: 'practice', hints: true });
    const hints = [];
    r.on((e) => { if (e.type === 'wrong') hints.push(e.hint); });
    const q = showGroup(r);
    for (let i = 0; i < 4; i++) r.submit(q.quantity + 1);
    expect(hints.filter(Boolean)).toHaveLength(1); // second wrong triggers it; later ones are blocked while it plays
    expect(r.stats.hintsUsed).toBe(1);
  });
});

describe('counting storage', () => {
  const save = (data) => _parseForTests(JSON.stringify({ v: 2, ...data }));
  const arithmetic = {
    op: 'add', displayText: '2 + 3', numericAnswer: 5, factKey: 'add:2+3', factLabel: { kind: 'expr', text: '2 + 3' },
    explanation: { kind: 'add', a: 2, b: 3 }, topic: 'addition',
  };

  it('never queues counting questions for focused practice but keeps arithmetic ones', () => {
    const counting = { kind: 'count', quantity: 4, numericAnswer: 4, factKey: 'count:4', displayText: '4', op: 'add' };
    const out = save({ progress: { practiceQuestions: [counting, arithmetic, { ...arithmetic, kind: 'mystery' }] } });
    expect(out.progress.practiceQuestions).toHaveLength(1);
    expect(out.progress.practiceQuestions[0].factKey).toBe('add:2+3');
  });

  it('validates the session kind and the count tier', () => {
    const out = save({
      setup: { countMax: 10 },
      sessions: [{ kind: 'count', mode: 'count-classic', topic: 'counting-5' }, { kind: 'bogus' }, { mode: 'classic' }],
    });
    expect(out.sessions.map((s) => s.kind)).toEqual(['count', 'arithmetic', 'arithmetic']);
    expect(save({ sessions: [{ hints: 3.4 }, { hints: -2 }, {}] }).sessions.map((x) => x.hints)).toEqual([3, 0, 0]);
    expect(out.setup.countMax).toBe(10);
    expect(save({ setup: { countMax: 7 } }).setup.countMax).toBe(5);
  });
});
