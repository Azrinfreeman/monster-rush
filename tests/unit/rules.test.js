import { describe, it, expect } from 'vitest';
import { AnswerModel } from '../../src/game/systems/answerModel.js';
import { resolveTarget } from '../../src/game/systems/targetResolver.js';
import { RoundController } from '../../src/game/systems/roundController.js';
import { MatchController } from '../../src/game/systems/matchController.js';
import { AdaptiveTuner } from '../../src/game/systems/adaptive.js';
import { buildSummary } from '../../src/game/systems/summary.js';
import { levelForScore, spawnIntervalFor } from '../../src/math/difficulty.js';
import { DIFFICULTY_PROFILES, DEFENSE_Y, sanitizeProfile } from '../../src/data/defaults.js';

const fakeQuestions = (answers) => {
  let i = 0;
  return {
    next: () => {
      const a = answers[i++ % answers.length];
      return { id: `f${i}`, op: 'add', displayText: `${a} + 0`, numericAnswer: a, factKey: `k${a}`, factLabel: { kind: 'expr', text: `${a} + 0` } };
    },
    setDifficulty() {},
  };
};

const makeRound = (o = {}) => new RoundController({
  id: 0, mode: 'classic', profile: DIFFICULTY_PROFILES.medium, questionService: fakeQuestions([5, 6, 7, 8]),
  lanes: 5, seed: 1, ...o,
});

/** Step the simulation forward in small increments. */
const run = (r, seconds, step = 0.05) => { for (let t = 0; t < seconds; t += step) r.update(step); };

const put = (r, y, answer, extra = {}) => {
  const e = {
    id: r.nextId++, lane: r.enemies.length, y, boss: false, stage: 0, age: 0, stageStart: 0, danger: false, waiting: false,
    question: { id: 'x', op: 'add', displayText: `${answer} + 0`, numericAnswer: answer, factKey: `k${answer}`, factLabel: { kind: 'expr', text: 'x' } },
    ...extra,
  };
  e.questions = [e.question];
  r.enemies.push(e);
  return e;
};

describe('AnswerModel', () => {
  it('handles digits, minus, backspace and length', () => {
    const m = new AnswerModel();
    m.pressDigit(4); m.pressDigit(2);
    expect(m.value).toBe(42);
    m.toggleNegative();
    expect(m.value).toBe(-42);
    m.toggleNegative();
    expect(m.text).toBe('42');
    m.backspace();
    expect(m.text).toBe('4');
    for (let i = 0; i < 9; i++) m.pressDigit(7);
    expect(m.digits.length).toBe(5);
  });
  it('never embeds a minus and ignores empty or lone-minus submits', () => {
    const m = new AnswerModel();
    expect(m.submit()).toBeNull();
    m.toggleNegative();
    expect(m.text).toBe('-');
    expect(m.submit()).toBeNull();
    expect(m.text).toBe('-');
    m.pressDigit(3);
    m.toggleNegative(); m.toggleNegative();
    expect(m.text.lastIndexOf('-')).toBeLessThanOrEqual(0);
  });
  it('clears after fire and avoids leading zeros', () => {
    const m = new AnswerModel();
    m.pressDigit(0); m.pressDigit(5);
    expect(m.text).toBe('5');
    expect(m.submit()).toBe(5);
    expect(m.text).toBe('');
  });
});

describe('TargetResolver', () => {
  it('chooses the closest-to-bottom enemy among matching answers', () => {
    const r = makeRound();
    const a = put(r, 100, 7);
    const b = put(r, 300, 7);
    put(r, 350, 9);
    expect(resolveTarget(r.enemies, 7)).toBe(b);
    expect(resolveTarget(r.enemies, 7)).not.toBe(a);
    expect(resolveTarget(r.enemies, 1)).toBeNull();
  });
});

describe('RoundController scoring', () => {
  it('awards exactly 10 points and removes the correct target', () => {
    const r = makeRound();
    const far = put(r, 100, 7);
    const near = put(r, 300, 7);
    const res = r.submit(7);
    expect(res.status).toBe('hit');
    expect(r.score).toBe(10);
    expect(r.enemies).toContain(far);
    expect(r.enemies).not.toContain(near);
  });
  it('wrong answer keeps hearts and score, resets streak', () => {
    const r = makeRound();
    put(r, 100, 7);
    r.submit(7); put(r, 100, 8); r.submit(8);
    expect(r.streak).toBe(2);
    put(r, 100, 9);
    expect(r.submit(1).status).toBe('wrong');
    expect(r.hearts).toBe(3);
    expect(r.score).toBe(20);
    expect(r.streak).toBe(0);
  });
  it('levels up every 50 points', () => {
    expect(levelForScore(0)).toBe(1);
    expect(levelForScore(49)).toBe(1);
    expect(levelForScore(50)).toBe(2);
    expect(levelForScore(120)).toBe(3);
    const r = makeRound({ targetScore: 500 });
    for (let i = 0; i < 5; i++) { put(r, 100, 7); r.submit(7); }
    expect(r.level).toBe(2);
  });
  it('spawn interval shrinks 0.2s per level and respects the floor', () => {
    const p = DIFFICULTY_PROFILES.medium;
    expect(spawnIntervalFor(p, 1)).toBeCloseTo(3.0);
    expect(spawnIntervalFor(p, 2)).toBeCloseTo(2.8);
    expect(spawnIntervalFor(p, 100)).toBe(p.minimumSpawnInterval);
    expect(sanitizeProfile({ ...p, minimumSpawnInterval: 99 }).minimumSpawnInterval).toBeLessThanOrEqual(p.initialSpawnInterval);
  });
  it('difficulty presets start at 4s, 3s and 2s', () => {
    expect(DIFFICULTY_PROFILES.easy.initialSpawnInterval).toBe(4);
    expect(DIFFICULTY_PROFILES.medium.initialSpawnInterval).toBe(3);
    expect(DIFFICULTY_PROFILES.hard.initialSpawnInterval).toBe(2);
  });
});

describe('RoundController hearts and results', () => {
  it('a creature crossing the line removes exactly one heart, once', () => {
    const r = makeRound();
    put(r, DEFENSE_Y - 0.5, 7);
    const events = [];
    r.on((e) => events.push(e.type));
    run(r, 0.5);
    expect(r.hearts).toBe(2);
    expect(r.enemies.find((e) => e.question.numericAnswer === 7)).toBeUndefined();
    expect(events.filter((t) => t === 'escape').length).toBe(1);
  });
  it('defeat at zero hearts and ignores input afterwards', () => {
    const r = makeRound({ startingHearts: 1 });
    put(r, DEFENSE_Y - 0.1, 7);
    run(r, 0.3);
    expect(r.result).toBe('defeat');
    put(r, 100, 9);
    expect(r.submit(9).status).toBe('ignored');
  });
  it('solo victory triggers immediately at the target', () => {
    const r = makeRound({ targetScore: 100 });
    let ends = 0;
    r.on((e) => { if (e.type === 'end') ends++; });
    for (let i = 0; i < 10; i++) { put(r, 100, 7); r.submit(7); }
    expect(r.result).toBe('victory');
    expect(r.score).toBe(100);
    expect(ends).toBe(1);
  });
  it('spawns creatures over time, with two active at once on medium', () => {
    const r = makeRound();
    run(r, 6);
    expect(r.enemies.length).toBeGreaterThanOrEqual(2);
  });
  it('practice creatures wait at the line without costing hearts', () => {
    const r = makeRound({ mode: 'practice', questionCount: 5 });
    put(r, DEFENSE_Y - 1, 7);
    run(r, 1);
    expect(r.hearts).toBe(3);
    expect(r.enemies.some((e) => e.waiting)).toBe(true);
    for (let i = 0; i < 5; i++) { put(r, 100, 7); r.submit(7); }
    expect(r.result).toBe('complete');
  });
  it('shield absorbs one escaped creature, earned through streaks', () => {
    const r = makeRound({ powerUps: true, targetScore: 1000 });
    for (let i = 0; i < 10; i++) { put(r, 100, 7); r.submit(7); }
    expect(r.shield).toBe(true);
    put(r, DEFENSE_Y - 0.1, 9);
    run(r, 0.3);
    expect(r.hearts).toBe(3);
    expect(r.shield).toBe(false);
  });
  it('pause-safe: a huge dt does not burst-spawn or skip past the line', () => {
    const r = makeRound();
    r.update(30);
    expect(r.enemies.length).toBeLessThanOrEqual(1);
  });
});

describe('boss enemies', () => {
  it('need two correct answers in sequence', () => {
    const r = makeRound({ waves: true, targetScore: 1000 });
    const b = r.spawnEnemy(0, true);
    expect(b.questions.length).toBe(2);
    const first = b.question.numericAnswer;
    expect(r.submit(first).status).toBe('hit');
    expect(r.enemies).toContain(b);
    const second = b.question.numericAnswer;
    r.submit(second);
    expect(r.enemies).not.toContain(b);
  });
});

describe('MatchController', () => {
  it('resolves the winner exactly once and blocks further input', () => {
    const a = makeRound({ id: 0, startingHearts: 1 });
    const b = makeRound({ id: 1, startingHearts: 3 });
    let ends = 0;
    const m = new MatchController([a, b], () => { ends++; });
    put(a, DEFENSE_Y - 0.1, 7);
    m.update(0.2); m.update(0.2); m.update(0.2);
    expect(ends).toBe(1);
    expect(m.winner).toBe(1);
    expect(a.result).toBe('defeat');
    expect(b.result).toBe('victory');
    put(b, 100, 9);
    expect(m.submit(1, 9).status).toBe('ignored');
  });
  it('gives independent state to each side', () => {
    const a = makeRound({ id: 0 });
    const b = makeRound({ id: 1 });
    const m = new MatchController([a, b]);
    put(a, 100, 7);
    m.submit(0, 7);
    expect(a.score).toBe(10);
    expect(b.score).toBe(0);
  });
});

describe('AdaptiveTuner', () => {
  it('changes one dimension at a time and eases when accuracy is low', () => {
    const t = new AdaptiveTuner();
    for (let i = 0; i < 5; i++) t.record(false);
    expect(t.tick(1)).toBeNull(); // too soon
    const changed = t.tick(10);
    expect(changed).not.toBeNull();
    const nonZero = Object.values(t.steps).filter((v) => v !== 0).length;
    expect(nonZero).toBe(1);
  });
  it('hardens gently when accuracy is high', () => {
    const t = new AdaptiveTuner();
    for (let i = 0; i < 6; i++) t.record(true);
    expect(t.tick(10)).toBe('spawn');
    expect(t.spawnMultiplier).toBeLessThan(1);
  });
});

describe('summary', () => {
  it('reports accuracy and up to three facts to practise', () => {
    const r = makeRound({ targetScore: 1000 });
    put(r, 100, 7); r.submit(7);
    put(r, 100, 8); r.submit(1); r.submit(1); r.submit(1); r.submit(1);
    const s = buildSummary(r);
    expect(s.correct).toBe(1);
    expect(s.attempts).toBe(5);
    expect(s.accuracy).toBe(20);
    expect(s.practiceAgain.length).toBeLessThanOrEqual(3);
  });
});
