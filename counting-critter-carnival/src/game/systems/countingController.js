import { validateAnswer } from '../../math/answerValidation.js';
import { BASE_POINTS } from '../../data/defaults.js';
import { COUNTING, hintSeconds, resolveSeconds } from '../../data/counting.js';

const COUNT_TOPIC = 'count';
const NO_ENEMIES = Object.freeze([]);

/**
 * Pure rules for ONE player's Count & Bubble round. No Phaser, no DOM.
 *
 * Phases: 'idle' (empty tray) -> 'counting' (one group on the tray) -> 'resolving' (correct answer
 * committed, bubbles in flight) -> 'idle' ... until `groups` groups are resolved.
 *
 * - A correct answer commits ONE reward and ONE statistics update, however many bubbles it sends.
 * - The group leaves `this.group` the instant it resolves, so it can never reappear or resolve twice.
 * - Submissions outside the 'counting' phase are ignored and do not count as attempts.
 * - The resolve window is time-based and driven only by update(dt): pausing stops it, a new
 *   controller (restart) discards it, and animation state never feeds back into the rules.
 * - The final result is deferred until the last resolve window ends, so results never overlap bubbles.
 *
 * The public surface mirrors RoundController where the HUD reads it (score, streak, hearts, level,
 * enemies, stats, result, on/emit), so the shared panel and summary code work unchanged.
 */
export class CountingRoundController {
  /**
   * @param {object} o
   * @param {number} [o.id] player index
   * @param {'classic'|'practice'} [o.mode]
   * @param {{ next: Function }} o.questionService counting service (see createCountingService)
   * @param {number} [o.groups] groups to resolve before the round ends
   * @param {boolean} [o.hints] practice counting hints (automatic after repeated wrong answers, or on request)
   */
  constructor(o) {
    this.id = o.id ?? 0;
    this.kind = 'count';
    this.mode = o.mode ?? 'classic';
    this.questions = o.questionService;
    this.groups = o.groups ?? COUNTING.groupsPerRound;
    this.hintsEnabled = !!o.hints;
    this.listeners = [];
    this.reset();
  }

  reset() {
    this.score = 0;
    this.streak = 0;
    this.time = 0;
    this.phase = 'idle';
    this.delay = COUNTING.firstGroupDelay;
    this.group = null;
    this.groupStart = 0;
    this.resolution = null; // last committed resolution; persists until the next one
    this.resolveTimer = 0;
    this.resolutionCount = 0;
    this.shownTotal = 0;
    this.resolvedTotal = 0;
    this.pendingResult = null;
    this.result = null;
    this.wrongInRow = 0;
    this.hintUntil = 0;
    this.stats = {
      correct: 0, attempts: 0, missedEnemies: 0, bestStreak: 0, hintsUsed: 0,
      totalResponseTime: 0, responseSamples: 0, topicBreakdown: {}, weakFacts: {}, factResults: {},
    };
  }

  on(fn) { this.listeners.push(fn); return () => { this.listeners = this.listeners.filter((l) => l !== fn); }; }
  emit(type, data = {}) { const e = { type, playerId: this.id, ...data }; for (const l of this.listeners) l(e); }

  // ---- HUD-facing fields shared with RoundController ---------------------------------------
  get isPractice() { return this.mode === 'practice'; }
  get finished() { return this.result !== null; }
  get bestStreak() { return this.stats.bestStreak; }
  get enemies() { return NO_ENEMIES; }
  get destroyedTotal() { return this.resolvedTotal; }
  get hearts() { return 0; }
  get maxHearts() { return 0; }
  get level() { return 1; }
  get slowTime() { return 0; }
  get shield() { return false; }
  get wavesEnabled() { return false; }
  get wave() { return 1; }

  // ---- simulation --------------------------------------------------------------------------
  update(dt) {
    if (this.result) return;
    const step = Math.min(Math.max(dt, 0), 0.1);
    this.time += step;
    if (this.phase === 'idle') {
      this.delay -= step;
      if (this.delay <= 0 && this.shownTotal < this.groups) this.showGroup();
    } else if (this.phase === 'resolving') {
      this.resolveTimer -= step;
      if (this.resolveTimer <= 0) {
        this.phase = 'idle';
        this.delay = COUNTING.betweenGroupsDelay;
        if (this.pendingResult) this.finish(this.pendingResult);
      }
    }
  }

  showGroup() {
    this.group = this.questions.next();
    this.phase = 'counting';
    this.groupStart = this.time;
    this.wrongInRow = 0;
    this.shownTotal += 1;
    this.topic().shown += 1;
    this.emit('groupShown', { group: this.snapshot(this.group) });
  }

  topic() {
    return (this.stats.topicBreakdown[COUNT_TOPIC] ??= { shown: 0, correct: 0, escaped: 0 });
  }

  snapshot(q) {
    return {
      id: q.id, objectType: q.objectType, layout: q.layout,
      items: q.items.map((i) => ({ ...i })),
    };
  }

  // ---- player input ------------------------------------------------------------------------
  /** Returns {status:'correct'|'wrong'|'ignored', ...}. Only one correct submission can win a group. */
  submit(value) {
    if (this.result || value === null || value === undefined) return { status: 'ignored', reason: 'empty' };
    if (this.phase !== 'counting' || !this.group) return { status: 'ignored', reason: 'busy' };
    this.stats.attempts += 1;
    return validateAnswer(this.group, value) ? this.onCorrect() : this.onWrong();
  }

  onWrong() {
    const q = this.group;
    this.streak = 0;
    this.wrongInRow += 1;
    const result = (this.stats.factResults[q.factKey] ??= { correct: 0, wrong: 0 });
    result.wrong += 1;
    const hint = this.wrongInRow >= COUNTING.hintAfterWrong ? this.takeHint(q) : null;
    this.emit('wrong', { consecutive: this.wrongInRow, streak: 0, hintFor: null, hint });
    return { status: 'wrong', consecutive: this.wrongInRow };
  }

  /**
   * A deliberate counting hint: the objects are highlighted one at a time. Practice only, only when the
   * teacher allows hints, and never while a previous hint is still playing. Costs nothing but is recorded.
   */
  takeHint(q) {
    if (!this.isPractice || !this.hintsEnabled || this.time < this.hintUntil) return null;
    this.hintUntil = this.time + hintSeconds(q.items.length);
    this.stats.hintsUsed += 1;
    return { groupId: q.id, itemIds: q.items.map((i) => i.id) };
  }

  /** Player-requested hint (button or key). Returns {status:'hint'|'ignored'}. */
  requestHint() {
    if (this.result || this.phase !== 'counting' || !this.group) return { status: 'ignored', reason: 'busy' };
    const hint = this.takeHint(this.group);
    if (!hint) return { status: 'ignored', reason: 'unavailable' };
    this.emit('hint', { hint });
    return { status: 'hint', hint };
  }

  onCorrect() {
    const q = this.group;
    this.group = null;
    this.phase = 'resolving';
    this.resolveTimer = resolveSeconds(q.quantity);
    this.wrongInRow = 0;

    // Exactly one reward and one statistics update, regardless of the bubble count.
    this.score += BASE_POINTS;
    this.stats.correct += 1;
    this.stats.totalResponseTime += this.time - this.groupStart;
    this.stats.responseSamples += 1;
    this.topic().correct += 1;
    (this.stats.factResults[q.factKey] ??= { correct: 0, wrong: 0 }).correct += 1;
    this.streak += 1;
    this.stats.bestStreak = Math.max(this.stats.bestStreak, this.streak);
    this.resolvedTotal += 1;

    this.resolution = {
      token: ++this.resolutionCount, groupId: q.id, objectType: q.objectType, bubbleCount: q.quantity,
      itemIds: q.items.map((i) => i.id), items: q.items.map((i) => ({ ...i })),
      points: BASE_POINTS, seconds: this.resolveTimer,
    };
    if (this.resolvedTotal >= this.groups) this.pendingResult = this.isPractice ? 'complete' : 'victory';
    this.emit('resolve', {
      resolution: this.resolution, points: BASE_POINTS, score: this.score, streak: this.streak,
    });
    return { status: 'correct', token: this.resolution.token, bubbles: q.quantity, points: BASE_POINTS };
  }

  finish(result) {
    if (this.result) return;
    this.result = result;
    this.emit('end', { result });
  }
}
