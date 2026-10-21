import { createRng } from '../../math/seededRandom.js';
import { fallSpeedFor, levelForScore, spawnIntervalFor } from '../../math/difficulty.js';
import { resolveTarget, mostDangerous } from './targetResolver.js';
import { AdaptiveTuner } from './adaptive.js';
import {
  BASE_POINTS, DANGER_Y, DEFENSE_Y, POWERUPS, QUESTION_PACING, SPAWN_Y, STARTING_HEARTS, WANDER, WAVES,
} from '../../data/defaults.js';

const DIFFICULTY_ORDER = ['easy', 'medium', 'hard'];
const FIRST_SPAWN_DELAY = 0.8; // spawn grace at round start
const LANE_GAP = 200; // minimum vertical gap before a lane is reused (zombie + label is about 200px tall)
const MAX_DT = 0.1; // never simulate a burst after a stall

/**
 * Pure game rules for ONE player: enemies, movement, spawning, scoring, hearts, streaks,
 * waves, power-ups, statistics and the result. Phaser only renders this state.
 */
export class RoundController {
  /**
   * @param {object} o
   * @param {number} o.id player index
   * @param {'classic'|'practice'} o.mode
   * @param {object} o.profile DifficultyProfile
   * @param {object} o.questionService
   */
  constructor(o) {
    this.id = o.id ?? 0;
    this.mode = o.mode ?? 'classic';
    this.profile = o.profile;
    this.questions = o.questionService;
    this.band = o.band ?? 'explorer';
    this.baseDifficulty = o.difficulty ?? 'medium';
    this.targetScore = o.targetScore ?? 0;
    this.maxHearts = o.startingHearts ?? STARTING_HEARTS;
    this.lanes = o.lanes ?? 5;
    this.powerUpsEnabled = !!o.powerUps;
    this.wavesEnabled = !!o.waves;
    this.questionCount = o.questionCount ?? 0; // practice only
    this.focusedPractice = !!o.focusedPractice;
    this.spawnY = o.spawnY ?? SPAWN_Y;
    this.defenseY = o.defenseY ?? DEFENSE_Y;
    this.dangerY = o.dangerY ?? DANGER_Y;
    this.laneRng = createRng(((o.seed ?? 1) ^ 0x51ed270b) >>> 0);
    this.wanderSeed = ((o.seed ?? 1) ^ 0xa341316c) >>> 0;
    this.wanderBounds = o.wanderBounds ?? [0.08, 0.92];
    this.wanderSeparationX = o.wanderSeparationX ?? 0.17;
    this.tuner = o.adaptive ? new AdaptiveTuner() : null;
    this.listeners = [];
    this.reset();
  }

  reset() {
    this.wanderRng = createRng(this.wanderSeed);
    this.score = 0;
    this.hearts = this.maxHearts;
    this.level = 1;
    this.streak = 0;
    this.shield = false;
    this.slowTime = 0;
    this.time = 0;
    this.enemies = [];
    this.nextId = 1;
    this.spawnedTotal = 0;
    this.destroyedTotal = 0;
    this.result = null;
    this.wave = 1;
    this.waveState = 'spawning'; // spawning -> clearing -> break
    this.spawnedInWave = 0;
    this.breakTimer = 0;
    this.wrongInRow = 0;
    this.answerDelay = 0;
    this.spawnTimer = Math.max(0, this.currentSpawnInterval() - FIRST_SPAWN_DELAY);
    this.stats = {
      correct: 0, attempts: 0, missedEnemies: 0, bestStreak: 0,
      totalResponseTime: 0, responseSamples: 0, topicBreakdown: {}, weakFacts: {}, factResults: {},
    };
  }

  on(fn) { this.listeners.push(fn); return () => { this.listeners = this.listeners.filter((l) => l !== fn); }; }
  emit(type, data = {}) { const e = { type, playerId: this.id, ...data }; for (const l of this.listeners) l(e); }

  get isPractice() { return this.mode === 'practice'; }
  get finished() { return this.result !== null; }
  get bestStreak() { return this.stats.bestStreak; }

  // ---- derived tuning ---------------------------------------------------------------------
  currentSpawnInterval() {
    const base = spawnIntervalFor(this.profile, this.level);
    return Math.max(QUESTION_PACING.minimumSpawnSeconds,
      base * (this.tuner ? this.tuner.spawnMultiplier : 1) + QUESTION_PACING.extraSpawnSeconds);
  }

  currentSpeed(enemy) {
    let s = fallSpeedFor(this.profile, this.level);
    if (this.tuner) s *= this.tuner.speedMultiplier;
    if (this.slowTime > 0) s *= POWERUPS.slowTimeFactor;
    if (enemy?.boss) s *= WAVES.bossSpeedFactor;
    return s;
  }

  currentCap() {
    if (this.focusedPractice) return 1;
    if (this.isPractice) return QUESTION_PACING.practiceMaxActive;
    let cap = this.profile.maxActiveEnemies + (this.tuner ? this.tuner.capDelta : 0);
    if (this.band === 'starter') cap = Math.min(cap, this.level); // one creature at first
    return Math.max(1, Math.min(QUESTION_PACING.maxActive, cap));
  }

  wanderLimits(enemy) {
    const inset = enemy?.boss ? WANDER.bossInset : 0;
    return [this.wanderBounds[0] + inset, this.wanderBounds[1] - inset];
  }

  laneStartX(lane, enemy) {
    const [min, max] = this.wanderLimits(enemy);
    if (this.lanes <= 1) return (min + max) / 2;
    return min + (max - min) * Math.max(0, Math.min(1, lane / (this.lanes - 1)));
  }

  chooseWanderTarget(enemy) {
    const [min, max] = this.wanderLimits(enemy);
    const span = max - min;
    const minimumDelta = Math.min(WANDER.minimumTargetDelta, span / 2);
    let target = min + this.wanderRng.next() * span;
    for (let attempt = 0; attempt < 4 && Math.abs(target - enemy.x) < minimumDelta; attempt++) {
      target = min + this.wanderRng.next() * span;
    }
    if (Math.abs(target - enemy.x) < minimumDelta) target = enemy.x < (min + max) / 2 ? max : min;
    const speed = WANDER.speedMin + this.wanderRng.next() * (WANDER.speedMax - WANDER.speedMin);
    enemy.targetX = target;
    enemy.wanderSpeed = speed * (enemy.boss ? WANDER.bossSpeedFactor : 1);
    enemy.retargetIn = WANDER.targetSecondsMin
      + this.wanderRng.next() * (WANDER.targetSecondsMax - WANDER.targetSecondsMin);
  }

  ensureWanderState(enemy) {
    if (!Number.isFinite(enemy.x)) enemy.x = this.laneStartX(enemy.lane, enemy);
    if (!Number.isFinite(enemy.vx)) enemy.vx = 0;
    if (!Number.isFinite(enemy.targetX) || !Number.isFinite(enemy.retargetIn) || !Number.isFinite(enemy.wanderSpeed)) {
      this.chooseWanderTarget(enemy);
    }
  }

  separationSteering() {
    const steering = new Map(this.enemies.map((e) => [e.id, 0]));
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      if (a.waiting) continue;
      this.ensureWanderState(a);
      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j];
        if (b.waiting || Math.abs(a.y - b.y) >= WANDER.separationY) continue;
        this.ensureWanderState(b);
        const dx = a.x - b.x;
        const distance = Math.abs(dx);
        if (distance >= this.wanderSeparationX) continue;
        const direction = dx === 0 ? (a.id < b.id ? -1 : 1) : Math.sign(dx);
        const force = WANDER.separationStrength * (1 - distance / this.wanderSeparationX);
        steering.set(a.id, steering.get(a.id) + direction * force);
        steering.set(b.id, steering.get(b.id) - direction * force);
      }
    }
    return steering;
  }

  updateWander(enemy, dt, separation = 0) {
    this.ensureWanderState(enemy);
    enemy.retargetIn -= dt;
    if (enemy.retargetIn <= 0 || Math.abs(enemy.targetX - enemy.x) <= WANDER.targetEpsilon) {
      this.chooseWanderTarget(enemy);
    }
    const direction = Math.sign(enemy.targetX - enemy.x);
    const desired = Math.max(-enemy.wanderSpeed, Math.min(enemy.wanderSpeed, direction * enemy.wanderSpeed + separation));
    const acceleration = enemy.boss ? WANDER.bossAcceleration : WANDER.acceleration;
    const velocityStep = acceleration * dt;
    enemy.vx += Math.max(-velocityStep, Math.min(velocityStep, desired - enemy.vx));
    const [min, max] = this.wanderLimits(enemy);
    enemy.x = Math.max(min, Math.min(max, enemy.x + enemy.vx * dt));
    if ((enemy.x <= min && enemy.vx < 0) || (enemy.x >= max && enemy.vx > 0)) {
      enemy.vx = 0;
      this.chooseWanderTarget(enemy);
    }
  }

  /** Keep converging labels apart; existing crowding can only improve, never teleport. */
  moveWanderers(dt) {
    const steering = this.separationSteering();
    const previous = new Map(this.enemies.map((e) => [e.id, e.x]));
    for (const e of this.enemies) {
      if (!e.waiting) this.updateWander(e, dt, steering.get(e.id) ?? 0);
    }
    const blocked = new Set();
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j];
        if (Math.abs(a.y - b.y) >= QUESTION_PACING.personalSpaceY) continue;
        const ax = previous.get(a.id), bx = previous.get(b.id);
        const before = Math.abs(ax - bx), after = Math.abs(a.x - b.x);
        if (after >= this.wanderSeparationX || after >= before) continue;
        if ((a.x - ax) * (ax - bx) < 0) blocked.add(a.id);
        if ((b.x - bx) * (bx - ax) < 0) blocked.add(b.id);
      }
    }
    for (const e of this.enemies) {
      if (!blocked.has(e.id)) continue;
      e.x = previous.get(e.id);
      e.vx = 0;
      // Steer away instead of repeatedly walking into the same neighbor.
      const [min, max] = this.wanderLimits(e);
      const neighbor = this.enemies.find((other) => other.id !== e.id
        && Math.abs(other.y - e.y) < QUESTION_PACING.personalSpaceY
        && Math.abs(other.x - e.x) < this.wanderSeparationX);
      if (neighbor) e.targetX = e.x < neighbor.x ? min : max;
    }
  }

  // ---- simulation --------------------------------------------------------------------------
  update(rawDt) {
    if (this.result) return;
    const dt = Math.min(Math.max(rawDt, 0), MAX_DT);
    this.time += dt;
    this.answerDelay = Math.max(0, this.answerDelay - dt);
    if (this.slowTime > 0) {
      this.slowTime = Math.max(0, this.slowTime - dt);
      if (this.slowTime === 0) this.emit('slowTimeEnd');
    }
    if (this.tuner) {
      const changed = this.tuner.tick(dt);
      if (changed) {
        if (changed === 'range') {
          const idx = DIFFICULTY_ORDER.indexOf(this.baseDifficulty) + this.tuner.rangeShift;
          this.questions.setDifficulty(DIFFICULTY_ORDER[Math.min(2, Math.max(0, idx))]);
        }
        this.emit('adapted', { dimension: changed });
      }
    }

    this.moveWanderers(dt);
    const previousY = new Map(this.enemies.map((e) => [e.id, e.y]));
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.age += dt;
      if (e.waiting) continue;
      let nextY = e.y + this.currentSpeed(e) * dt;
      for (const other of this.enemies) {
        if (other.id === e.id || previousY.get(other.id) <= previousY.get(e.id)
          || Math.abs(other.x - e.x) >= this.wanderSeparationX) continue;
        nextY = Math.min(nextY, Math.max(e.y, other.y - QUESTION_PACING.personalSpaceY));
      }
      e.y = nextY;
      if (!e.danger && e.y >= this.dangerY) {
        e.danger = true;
        this.emit('danger', { enemy: this.snapshot(e) });
      }
      if (e.y >= this.defenseY) {
        if (this.isPractice) {
          // Practice: creatures wait at the line instead of costing a heart.
          e.y = this.defenseY - 2;
          e.vx = 0;
          e.waiting = true;
          this.emit('waiting', { enemy: this.snapshot(e) });
        } else {
          this.enemies.splice(i, 1);
          this.onEscape(e);
          if (this.result) return;
        }
      }
    }

    this.updateSpawning(dt);
  }

  onEscape(e) {
    this.stats.missedEnemies += 1;
    this.recordWeak(e.question);
    this.recordFact(e.question, false);
    const tb = (this.stats.topicBreakdown[e.question.op] ??= { shown: 1, correct: 0, escaped: 0 });
    tb.escaped += 1;
    if (this.shield) {
      this.shield = false;
      this.emit('shieldUsed', { enemy: this.snapshot(e) });
      this.emit('escape', { enemy: this.snapshot(e), absorbed: true, hearts: this.hearts });
      return;
    }
    this.hearts -= 1;
    this.emit('escape', { enemy: this.snapshot(e), absorbed: false, hearts: this.hearts });
    if (this.hearts <= 0) this.finish('defeat');
  }

  recordWeak(q) {
    const w = this.stats.weakFacts;
    (w[q.factKey] ??= {
      count: 0, label: q.factLabel,
      question: {
        op: q.op, displayText: q.displayText, numericAnswer: q.numericAnswer, factKey: q.factKey,
        factLabel: q.factLabel, explanation: q.explanation, difficultyValue: q.difficultyValue, topic: q.topic,
      },
    }).count += 2;
  }

  recordStrong(q) {
    const weak = this.stats.weakFacts[q.factKey];
    if (!weak) return;
    weak.count -= 1;
    if (weak.count <= 0) delete this.stats.weakFacts[q.factKey];
  }

  recordShown(q) {
    const tb = (this.stats.topicBreakdown[q.op] ??= { shown: 0, correct: 0, escaped: 0 });
    tb.shown += 1;
  }

  recordFact(q, correct) {
    const result = (this.stats.factResults[q.factKey] ??= { correct: 0, wrong: 0 });
    result[correct ? 'correct' : 'wrong'] += 1;
  }

  updateSpawning(dt) {
    if (this.result) return;
    if (this.wavesEnabled) {
      if (this.waveState === 'break') {
        this.breakTimer -= dt;
        if (this.breakTimer <= 0) {
          this.wave += 1;
          this.waveState = 'spawning';
          this.spawnedInWave = 0;
          this.spawnTimer = Math.max(0, this.currentSpawnInterval() - FIRST_SPAWN_DELAY);
          this.emit('waveStart', { wave: this.wave, boss: this.isBossWave() });
        }
        return;
      }
      if (this.waveState === 'clearing') {
        if (this.enemies.length === 0) {
          this.waveState = 'break';
          this.breakTimer = WAVES.breakSeconds;
          this.emit('waveComplete', { wave: this.wave });
        }
        return;
      }
    }
    if (this.isPractice && this.questionCount > 0 && this.spawnedTotal >= this.questionCount) return;

    this.spawnTimer += dt;
    if (this.answerDelay > 0) return;
    if (this.spawnTimer < this.currentSpawnInterval()) return;
    if (this.enemies.length >= this.currentCap()) return;
    const bossNow = this.wavesEnabled && this.isBossWave() && this.spawnedInWave === WAVES.size - 1;
    const lane = this.pickLane(bossNow);
    if (lane < 0) return;
    this.spawnTimer = 0;
    this.spawnEnemy(lane, bossNow);
    if (this.wavesEnabled && this.spawnedInWave >= WAVES.size) this.waveState = 'clearing';
  }

  isBossWave() { return this.wavesEnabled && this.wave % WAVES.bossEvery === 0; }

  pickLane(forBoss) {
    const free = [];
    for (let l = 0; l < this.lanes; l++) {
      let ok = true;
      const spawnX = this.laneStartX(l, { boss: forBoss });
      for (const e of this.enemies) {
        const actualX = Number.isFinite(e.x) ? e.x : this.laneStartX(e.lane, e);
        if (Math.abs(actualX - spawnX) < this.wanderSeparationX
          && e.y < this.spawnY + QUESTION_PACING.spawnClearanceY) { ok = false; break; }
        if (e.lane !== l) continue;
        if (e.boss || forBoss || e.y < this.spawnY + LANE_GAP) { ok = false; break; }
      }
      if (ok) free.push(l);
    }
    return free.length ? this.laneRng.pick(free) : -1;
  }

  spawnEnemy(lane, boss = false) {
    const onScreen = this.enemies.map((e) => e.question.displayText);
    const questions = boss
      ? [this.questions.next(onScreen), this.questions.next(onScreen)]
      : [this.questions.next(onScreen)];
    const e = {
      id: this.nextId++, lane, y: this.spawnY, boss, question: questions[0], questions,
      stage: 0, age: 0, stageStart: this.time, danger: false, waiting: false,
    };
    e.x = this.laneStartX(lane, e);
    e.vx = 0;
    this.chooseWanderTarget(e);
    this.enemies.push(e);
    this.recordShown(e.question);
    this.spawnedTotal += 1;
    this.spawnedInWave += 1;
    this.emit('spawn', { enemy: this.snapshot(e) });
    return e;
  }

  snapshot(e) {
    return {
      id: e.id, lane: e.lane, x: e.x, vx: e.vx, y: e.y, boss: e.boss,
      question: e.question, stage: e.stage, stages: e.questions.length,
    };
  }

  // ---- player input ------------------------------------------------------------------------
  /** Fire with a numeric answer. Returns {status:'hit'|'wrong'|'ignored', ...}. */
  submit(value) {
    if (this.result || value === null || value === undefined) return { status: 'ignored' };
    this.stats.attempts += 1;
    const target = resolveTarget(this.enemies, value);
    if (!target) return this.onWrong();
    return this.onHit(target);
  }

  onWrong() {
    this.streak = 0;
    this.wrongInRow += 1;
    const danger = mostDangerous(this.enemies);
    if (danger) { this.recordWeak(danger.question); this.recordFact(danger.question, false); }
    if (this.tuner) this.tuner.record(false);
    this.emit('wrong', { consecutive: this.wrongInRow, streak: 0, hintFor: danger ? this.snapshot(danger) : null });
    return { status: 'wrong', consecutive: this.wrongInRow };
  }

  onHit(e) {
    const q = e.question;
    this.answerDelay = QUESTION_PACING.answerDelaySeconds;
    this.wrongInRow = 0;
    this.score += BASE_POINTS;
    this.stats.correct += 1;
    this.stats.totalResponseTime += this.time - e.stageStart;
    this.stats.responseSamples += 1;
    const tb = (this.stats.topicBreakdown[q.op] ??= { shown: 1, correct: 0, escaped: 0 });
    tb.correct += 1;
    this.recordStrong(q);
    this.recordFact(q, true);
    this.streak += 1;
    this.stats.bestStreak = Math.max(this.stats.bestStreak, this.streak);
    if (this.tuner) this.tuner.record(true);

    const snap = this.snapshot(e);
    const destroyed = e.stage >= e.questions.length - 1;
    if (destroyed) {
      this.enemies.splice(this.enemies.indexOf(e), 1);
      this.destroyedTotal += 1;
    } else {
      e.stage += 1;
      e.question = e.questions[e.stage];
      e.stageStart = this.time;
      this.recordShown(e.question);
    }
    this.emit('hit', { enemy: snap, destroyed, points: BASE_POINTS, score: this.score, streak: this.streak });

    if (this.powerUpsEnabled) this.awardPowerUps();
    const level = levelForScore(this.score);
    if (level > this.level) {
      this.level = level;
      this.emit('levelUp', { level });
    }
    if (this.mode === 'classic' && this.targetScore > 0 && this.score >= this.targetScore) this.finish('victory');
    else if (this.isPractice && this.questionCount > 0 && this.destroyedTotal >= this.questionCount) this.finish('complete');
    return { status: 'hit', destroyed, points: BASE_POINTS, enemyId: snap.id };
  }

  /** Rewards are earned by correct maths only: Slow Time at 5, then a shield at 10 (repeating). */
  awardPowerUps() {
    if (this.streak % 10 === POWERUPS.slowTimeAt) {
      this.slowTime = POWERUPS.slowTimeSeconds;
      this.emit('slowTime', { seconds: POWERUPS.slowTimeSeconds });
    } else if (this.streak % POWERUPS.shieldAt === 0 && !this.shield) {
      this.shield = true;
      this.emit('shield');
    }
  }

  finish(result) {
    if (this.result) return;
    this.result = result;
    this.emit('end', { result });
  }

  /** Used by the match controller to force a final result exactly once. */
  forceResult(result) {
    if (this.result === result) return;
    this.result = result;
    this.emit('end', { result });
  }
}
