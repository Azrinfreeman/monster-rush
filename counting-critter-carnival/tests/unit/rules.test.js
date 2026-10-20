import { describe, it, expect } from 'vitest';
import { AnswerModel } from '../../src/game/systems/answerModel.js';
import { resolveTarget } from '../../src/game/systems/targetResolver.js';
import { RoundController } from '../../src/game/systems/roundController.js';
import { MatchController } from '../../src/game/systems/matchController.js';
import { AdaptiveTuner } from '../../src/game/systems/adaptive.js';
import { buildSummary } from '../../src/game/systems/summary.js';
import { levelForScore, spawnIntervalFor } from '../../src/math/difficulty.js';
import { DIFFICULTY_PROFILES, DEFENSE_Y, QUESTION_PACING, WANDER_LAYOUT, sanitizeProfile } from '../../src/data/defaults.js';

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

describe('free-roaming zombie movement', () => {
  it('spawns with normalized movement state and exposes it in snapshots', () => {
    const r = makeRound();
    const e = r.spawnEnemy(2);
    expect(e.x).toBeCloseTo(0.5);
    expect(e.targetX).toBeGreaterThanOrEqual(0.08);
    expect(e.targetX).toBeLessThanOrEqual(0.92);
    expect(r.snapshot(e)).toMatchObject({ x: e.x, vx: 0, lane: 2 });
  });

  it('wanders horizontally while preserving downward progress', () => {
    const r = makeRound({ defenseY: 10000 });
    const e = r.spawnEnemy(2);
    const start = { x: e.x, y: e.y };
    run(r, 2);
    expect(Math.abs(e.x - start.x)).toBeGreaterThan(0.02);
    expect(e.y).toBeGreaterThan(start.y);
  });

  it('stays inside its configured arena bounds during a long simulation', () => {
    const r = makeRound({ defenseY: 100000, wanderBounds: [0.24, 0.76] });
    const e = r.spawnEnemy(1);
    for (let i = 0; i < 1200; i++) {
      r.update(0.05);
      expect(e.x).toBeGreaterThanOrEqual(0.24);
      expect(e.x).toBeLessThanOrEqual(0.76);
    }
  });

  it('replays the same path for the same seed and differs for another seed', () => {
    const makePath = (seed) => {
      const r = makeRound({ seed, defenseY: 10000 });
      const e = r.spawnEnemy(2);
      const path = [];
      for (let i = 0; i < 80; i++) { r.update(0.05); path.push(Number(e.x.toFixed(5))); }
      return path;
    };
    expect(makePath(17)).toEqual(makePath(17));
    expect(makePath(17)).not.toEqual(makePath(18));
  });

  it('uses soft separation when nearby zombies converge', () => {
    const r = makeRound({ defenseY: 10000 });
    const a = r.spawnEnemy(1);
    const b = r.spawnEnemy(3);
    for (const e of [a, b]) Object.assign(e, { x: 0.5, vx: 0, targetX: 0.8, retargetIn: 100, wanderSpeed: 0.1, y: 220 });
    r.update(0.1);
    expect(a.x).toBeLessThan(0.5);
    expect(b.x).toBeGreaterThan(0.5);
    expect(a.y).toBeCloseTo(b.y);
  });

  it('stops lateral movement while waiting in practice mode', () => {
    const r = makeRound({ mode: 'practice', questionCount: 5 });
    const e = r.spawnEnemy(2);
    e.y = DEFENSE_Y - 1;
    run(r, 0.2);
    const stoppedX = e.x;
    expect(e.waiting).toBe(true);
    expect(e.vx).toBe(0);
    run(r, 1);
    expect(e.x).toBe(stoppedX);
  });
});

describe('question pacing and crowd protection', () => {
  it('adds reading time and keeps fast/adaptive rounds at a safe spawn floor', () => {
    const r = makeRound();
    expect(r.currentSpawnInterval()).toBeCloseTo(4.5);
    r.level = 100;
    expect(r.currentSpawnInterval()).toBe(QUESTION_PACING.minimumSpawnSeconds);
    const fast = makeRound({ profile: { ...DIFFICULTY_PROFILES.hard, initialSpawnInterval: 0.5, minimumSpawnInterval: 0.5 } });
    expect(fast.currentSpawnInterval()).toBe(QUESTION_PACING.minimumSpawnSeconds);
  });

  it('limits each player to two questions and practice to one', () => {
    const r = makeRound({ profile: DIFFICULTY_PROFILES.hard, adaptive: true, defenseY: 10000 });
    r.tuner.steps.cap = 1;
    run(r, 20);
    expect(r.enemies).toHaveLength(2);
    expect(makeRound({ mode: 'practice' }).currentCap()).toBe(1);
  });

  it('waits after a correct answer even when a spawn was already due', () => {
    const r = makeRound();
    const e = r.spawnEnemy(2);
    r.spawnTimer = 100;
    r.submit(e.question.numericAnswer);
    run(r, 0.8);
    expect(r.enemies).toHaveLength(0);
    run(r, 0.5);
    expect(r.enemies).toHaveLength(1);
  });

  it('checks actual roaming positions before picking an entry slot', () => {
    const r = makeRound({ lanes: 3, wanderBounds: [0.15, 0.85], wanderSeparationX: 0.30 });
    const e = r.spawnEnemy(0);
    e.x = r.laneStartX(2, e);
    const chosen = r.pickLane(false);
    expect(chosen).toBe(1);
    e.x = 0.5;
    r.spawnEnemy(2).x = 0.15;
    r.spawnEnemy(1).x = 0.85;
    expect(r.pickLane(false)).toBe(-1);
  });

  it.each([1, 2, 4])('prevents converging labels in the %i-player layout', (players) => {
    const layout = WANDER_LAYOUT[players];
    const r = makeRound({ wanderBounds: layout.bounds, wanderSeparationX: layout.separationX, defenseY: 10000 });
    r.spawnTimer = -1e6;
    const a = r.spawnEnemy(0), b = r.spawnEnemy(4);
    Object.assign(a, { targetX: b.x, retargetIn: 100, y: 230 });
    Object.assign(b, { targetX: a.x, retargetIn: 100, y: 250 });
    for (let i = 0; i < 150; i++) {
      r.update(0.05);
      expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(layout.separationX - 0.000001);
    }
  });

  it('stops a faster follower from catching the question ahead', () => {
    const r = makeRound({ defenseY: 10000 });
    r.spawnTimer = -1e6;
    const follower = r.spawnEnemy(2), leader = r.spawnEnemy(2, true);
    follower.y = 200;
    leader.y = 200 + QUESTION_PACING.personalSpaceY + 1;
    for (const e of [follower, leader]) Object.assign(e, { x: 0.5, targetX: 0.85, retargetIn: 100, wanderSpeed: 0, vx: 0 });
    run(r, 3);
    expect(leader.y - follower.y).toBeGreaterThanOrEqual(QUESTION_PACING.personalSpaceY - 0.000001);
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
  it('keeps a 2v2 match running until both players on one team are eliminated', () => {
    const players = Array.from({ length: 4 }, (_, id) => makeRound({ id, startingHearts: 1 }));
    let result;
    const m = new MatchController(players, (r) => { result = r; }, { teams: [[0, 1], [2, 3]] });
    put(players[0], DEFENSE_Y - 0.1, 7);
    m.update(0.2);
    expect(m.ended).toBe(false);
    expect(m.eliminated.has(0)).toBe(true);
    expect(m.submit(0, 7).status).toBe('ignored');
    expect(players[1].result).toBeNull();

    put(players[2], DEFENSE_Y - 0.1, 7);
    m.update(0.2);
    expect(m.ended).toBe(false);

    put(players[1], DEFENSE_Y - 0.1, 7);
    m.update(0.2);
    expect(m.ended).toBe(true);
    expect(m.winningTeam).toBe(1);
    expect(m.winners).toEqual([2, 3]);
    expect(players[2].result).toBe('victory');
    expect(players[3].result).toBe('victory');
    expect(result.standings.find((s) => s.playerIndex === 3).position).toBe(1);
  });
  it('reports a shared team draw when all four fall together with equal results', () => {
    const players = Array.from({ length: 4 }, (_, id) => makeRound({ id, startingHearts: 1 }));
    const m = new MatchController(players, undefined, { teams: [[0, 1], [2, 3]] });
    players.forEach((p) => put(p, DEFENSE_Y - 0.1, 7));
    m.update(0.2);
    expect(m.winner).toBeNull();
    expect(m.isDraw).toBe(true);
    expect(m.winners).toEqual([0, 1, 2, 3]);
    expect(new Set(m.standings.map((s) => s.position))).toEqual(new Set([1]));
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
    expect(s.practiceQuestions.length).toBe(s.practiceAgain.length);
    expect(s.operations).toContain('add');
  });
});
