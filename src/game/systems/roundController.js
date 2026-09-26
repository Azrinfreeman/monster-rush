import { createRng } from '../../math/seededRandom.js';
import { fallSpeedFor, levelForScore, spawnIntervalFor } from '../../math/difficulty.js';
import { resolveTarget, mostDangerous } from './targetResolver.js';
import { AdaptiveTuner } from './adaptive.js';
import {
  BASE_POINTS, DANGER_Y, DEFENSE_Y, POWERUPS, SPAWN_Y, STARTING_HEARTS, WAVES,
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
    this.spawnY = o.spawnY ?? SPAWN_Y;
    this.defenseY = o.defenseY ?? DEFENSE_Y;
    this.dangerY = o.dangerY ?? DANGER_Y;
    this.laneRng = createRng(((o.seed ?? 1) ^ 0x51ed270b) >>> 0);
    this.tuner = o.adaptive ? new AdaptiveTuner() : null;
    this.listeners = [];
    this.reset();
  }

  reset() {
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
    this.spawnTimer = Math.max(0, this.currentSpawnInterval() - FIRST_SPAWN_DELAY);
    this.stats = {
      correct: 0, attempts: 0, missedEnemies: 0, bestStreak: 0,
      totalResponseTime: 0, responseSamples: 0, topicBreakdown: {}, weakFacts: {},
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
    return base * (this.tuner ? this.tuner.spawnMultiplier : 1);
  }

  currentSpeed(enemy) {
    let s = fallSpeedFor(this.profile, this.level);
    if (this.tuner) s *= this.tuner.speedMultiplier;
    if (this.slowTime > 0) s *= POWERUPS.slowTimeFactor;
    if (enemy?.boss) s *= WAVES.bossSpeedFactor;
    return s;
  }

  currentCap() {
    if (this.isPractice) return 2;
    let cap = this.profile.maxActiveEnemies + (this.tuner ? this.tuner.capDelta : 0);
    if (this.band === 'starter') cap = Math.min(cap, this.level); // one creature at first
    return Math.max(1, cap);
  }

  // ---- simulation --------------------------------------------------------------------------
  update(rawDt) {
    if (this.result) return;
    const dt = Math.min(Math.max(rawDt, 0), MAX_DT);
    this.time += dt;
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

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.age += dt;
      if (e.waiting) continue;
      e.y += this.currentSpeed(e) * dt;
      if (!e.danger && e.y >= this.dangerY) {
        e.danger = true;
        this.emit('danger', { enemy: this.snapshot(e) });
      }
      if (e.y >= this.defenseY) {
        if (this.isPractice) {
          // Practice: creatures wait at the line instead of costing a heart.
          e.y = this.defenseY - 2;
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
    (w[q.factKey] ??= { count: 0, label: q.factLabel }).count += 1;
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
      for (const e of this.enemies) {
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
    this.enemies.push(e);
    this.spawnedTotal += 1;
    this.spawnedInWave += 1;
    this.emit('spawn', { enemy: this.snapshot(e) });
    return e;
  }

  snapshot(e) {
    return { id: e.id, lane: e.lane, y: e.y, boss: e.boss, question: e.question, stage: e.stage, stages: e.questions.length };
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
    if (danger) this.recordWeak(danger.question);
    if (this.tuner) this.tuner.record(false);
    this.emit('wrong', { consecutive: this.wrongInRow, streak: 0, hintFor: danger ? this.snapshot(danger) : null });
    return { status: 'wrong', consecutive: this.wrongInRow };
  }

  onHit(e) {
    const q = e.question;
    this.wrongInRow = 0;
    this.score += BASE_POINTS;
    this.stats.correct += 1;
    this.stats.totalResponseTime += this.time - e.stageStart;
    this.stats.responseSamples += 1;
    const tb = (this.stats.topicBreakdown[q.op] ??= { correct: 0 });
    tb.correct += 1;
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
