import { h } from '../ui/dom.js';
import { t, factLabelText } from '../ui/i18n.js';
import { createPlayerPanel } from '../ui/playerPanel.js';
import { openModal } from '../ui/dialogs.js';
import { buildHint } from '../ui/hints.js';
import { createPhaserGame } from './config.js';
import { RoundController } from './systems/roundController.js';
import { CountingRoundController } from './systems/countingController.js';
import { MatchController } from './systems/matchController.js';
import { buildSummary } from './systems/summary.js';
import { createFocusedQuestionService, createPlayerServices, createQuestionService } from '../math/questionService.js';
import { createCountingService } from '../math/countingService.js';
import { createCountingA11y } from '../ui/countingA11y.js';
import { COUNTING } from '../data/counting.js';
import { randomSeed } from '../math/seededRandom.js';
import { buildProfile, WANDER_LAYOUT } from '../data/defaults.js';
import { AppState } from './appState.js';
import { REDUCED_MOTION_QUERY, effectiveSettings } from './motion.js';

const COUNTDOWN_SECONDS = 3;
const BUBBLE_ARRIVAL_SECONDS = 0.26; // presentation flight time; sounds are timed to the arrival of each bubble

/**
 * One playable round (solo, practice or local multiplayer). Owns the controllers, DOM panels, Phaser game
 * and lifecycle. `app` supplies audio, storage and navigation callbacks.
 */
export class GameSession {
  constructor(app, setup, { seed } = {}) {
    this.app = app;
    this.setup = setup;
    this.settings = effectiveSettings(app.storage.settings);
    this.destroyed = false;
    this.scene = null;
    this.timers = new Set();
    this.state = new AppState('setup');

    this.kind = setup.activity === 'count' ? 'count' : 'arithmetic'; // Count & Bubble is solo/practice only
    this.playerCount = this.kind === 'count' ? 1 : setup.players;
    this.mode = this.playerCount > 1 ? 'classic' : setup.mode;
    this.seed = seed ?? randomSeed();
    this.teacher = app.storage.teacher;

    this.buildRules();
    this.buildDom();
    this.bindEvents();
    this.game = createPhaserGame(this.gameHost, this);
    this.countdown = COUNTDOWN_SECONDS;
    this.lastCount = 0;
    this.state.go('countdown');
    this.showCountdown(COUNTDOWN_SECONDS);
    this.panels.forEach((p) => p.renderHud(this.rounds[p.index ?? 0]));
  }

  // ---- setup ------------------------------------------------------------------------------
  buildRules() {
    const { setup, teacher, seed } = this;
    if (this.kind === 'count') {
      const tutorial = !!setup.tutorial; // guided first lesson: one fixed group, hints always on
      this.practiceTotal = this.mode === 'practice' ? setup.practiceCount : 0;
      this.rounds = [new CountingRoundController({
        id: 0, mode: this.mode, groups: setup.practiceCount, hints: tutorial || teacher.hints,
        questionService: createCountingService({
          seed, max: setup.countMax, sequence: tutorial ? COUNTING.tutorialQuantities : null,
        }),
      })];
      this.match = null;
      return;
    }
    const profile = buildProfile(setup.difficulty, teacher);
    const qcfg = {
      topic: setup.topic, band: setup.band, difficulty: setup.difficulty,
      maxNumber: teacher.maxNumber, enabledOps: teacher.enabledOps,
    };
    const focusQuestions = setup.focusQuestions ?? this.app.storage.progress.practiceQuestions;
    const services = this.playerCount > 1
      ? createPlayerServices(qcfg, seed, this.playerCount)
      : [setup.focusedPractice
        ? createFocusedQuestionService({ ...qcfg, seed }, focusQuestions)
        : createQuestionService({ ...qcfg, seed })];
    const solo = this.playerCount === 1;
    const classicSolo = solo && this.mode === 'classic';
    const wanderLayout = WANDER_LAYOUT[this.playerCount] ?? WANDER_LAYOUT[1];
    this.practiceTotal = this.mode === 'practice' ? setup.practiceCount : 0;
    this.rounds = services.map((svc, i) => new RoundController({
      id: i, mode: this.mode, profile, questionService: svc, band: setup.band, difficulty: setup.difficulty,
      targetScore: classicSolo ? (teacher.roundTarget ?? setup.target) : 0,
      startingHearts: teacher.lives, lanes: solo ? 5 : 3, seed: seed + i * 101,
      wanderBounds: wanderLayout.bounds, wanderSeparationX: wanderLayout.separationX,
      powerUps: classicSolo, waves: classicSolo, adaptive: solo && !!setup.adaptive,
      questionCount: this.practiceTotal, focusedPractice: !!setup.focusedPractice,
    }));
    const matchOptions = this.playerCount === 4 ? { teams: [[0, 1], [2, 3]] } : {};
    this.match = solo ? null : new MatchController(this.rounds, (result) => this.onMatchEnd(result), matchOptions);
  }

  buildDom() {
    const n = this.playerCount;
    const canAct = () => this.state.is('playing');
    this.panels = this.rounds.map((round, i) => {
      const panel = createPlayerPanel({
        index: i, multiplayer: n > 1, team: n === 4 ? Math.floor(i / 2) : null,
        canAct, settings: () => this.settings,
        allowNegative: this.kind !== 'count', fireLabelKey: this.kind === 'count' ? 'count.fire' : 'keys.fire',
        onHint: this.kind === 'count' && round.isPractice && this.teacher.hints ? () => this.requestHint(i) : null,
        getRound: () => this.rounds[i],
        onKey: (key) => this.onPanelKey(i, key),
        onFire: (idx) => this.fire(idx),
      });
      panel.index = i;
      return panel;
    });
    this.panels.forEach((p) => p.setEnabled(false));

    this.gameHost = h('div', { class: 'game-host' });
    this.countdownEl = h('div', { class: 'countdown', 'aria-live': 'assertive' });
    this.tutorialCoach = this.setup.tutorial
      ? h('div', { class: 'tutorial-coach', role: 'status', 'aria-live': 'polite' }, this.kind === 'count' ? '' : t('tutorial.watch'))
      : null;
    if (this.kind === 'count') this.coach('watch');
    this.pauseBtn = h('button', {
      type: 'button', class: 'icon-btn pause-btn', 'aria-label': t('hud.pause'), onclick: () => this.pause(false),
    }, '⏸');
    this.resultsHost = h('div', { class: 'results-host' });
    this.countA11y = this.kind === 'count' ? createCountingA11y() : null;
    const hudLayer = h('div', { class: 'hud-layer' }, this.panels.map((p) => p.hud), this.pauseBtn);
    const bannerLayer = h('div', { class: 'banner-layer' }, this.panels.map((p) => p.bannerEl));
    const hintLayer = h('div', { class: 'hint-layer' }, this.panels.map((p) => p.hintHost));
    this.panelsEl = h('div', { class: 'panels' }, this.panels.map((p) => p.el));
    const arenaChildren = [this.gameHost, hudLayer, bannerLayer, hintLayer, this.tutorialCoach, this.countdownEl, this.countA11y?.el];
    if (n === 4) arenaChildren.push(this.panelsEl);
    arenaChildren.push(this.resultsHost);
    this.arenaWrap = h('div', { class: 'arena-wrap' }, arenaChildren);
    this.shell = h('div', { class: 'shell', dataset: { players: n, mode: this.mode, kind: this.kind } },
      this.arenaWrap, n === 4 ? null : this.panelsEl);
    this.shell.style.setProperty('--players', String(n));
    this.app.shellHost.replaceChildren(this.shell);
    this.app.shellHost.hidden = false;
  }

  bindEvents() {
    this.rounds.forEach((r, i) => r.on((e) => this.onRoundEvent(i, e)));
    this.onKeyDown = (ev) => this.handleKey(ev);
    this.onHide = () => { if (document.hidden) this.pause(true); };
    this.onBlur = () => this.pause(true);
    document.addEventListener('keydown', this.onKeyDown);
    document.addEventListener('visibilitychange', this.onHide);
    window.addEventListener('pagehide', this.onBlur);
    window.addEventListener('blur', this.onBlur);
    const refreshSettings = () => { this.settings = effectiveSettings(this.app.storage.settings); };
    this.unsubSettings = this.app.storage.subscribe(refreshSettings);
    this.motionQuery = globalThis.matchMedia?.(REDUCED_MOTION_QUERY) ?? null;
    this.motionQuery?.addEventListener?.('change', refreshSettings);
    this.unsubMotion = () => this.motionQuery?.removeEventListener?.('change', refreshSettings);
  }

  attachScene(scene) { this.scene = scene; }
  detachScene(scene) { if (this.scene === scene) this.scene = null; }
  later(fn, ms) {
    const id = setTimeout(() => { this.timers.delete(id); if (!this.destroyed) fn(); }, ms);
    this.timers.add(id);
    return id;
  }

  // ---- per-frame --------------------------------------------------------------------------
  tick(dt) {
    if (this.state.is('countdown')) {
      this.countdown -= dt;
      const n = Math.ceil(this.countdown);
      if (n !== this.lastCount && n > 0) this.showCountdown(n);
      if (this.countdown <= 0) this.beginPlay();
    } else if (this.state.is('playing')) {
      if (this.match) this.match.update(dt); else this.rounds[0].update(dt);
    }
    for (let i = 0; i < this.panels.length; i++) {
      this.panels[i].renderHud(this.rounds[i], this.practiceTotal);
      this.panels[i].renderQuestions(this.rounds[i]);
    }
    this.countA11y?.sync(this.rounds[0]);
  }

  showCountdown(n) {
    this.lastCount = n;
    this.countdownEl.textContent = n > 0 ? String(n) : t('countdown.go');
    this.countdownEl.classList.remove('pop'); void this.countdownEl.offsetWidth; this.countdownEl.classList.add('pop');
    this.countdownEl.dataset.on = '1';
    if (n > 0) this.app.audio.play('tick');
  }

  beginPlay() {
    this.state.go('playing');
    this.countdownEl.textContent = t('countdown.go');
    this.later(() => { this.countdownEl.dataset.on = ''; }, 500);
    this.panels.forEach((p) => p.setEnabled(true));
    this.app.audio.play('levelUp');
    this.app.audio.startMusic();
  }

  // ---- player actions ---------------------------------------------------------------------
  onPanelKey(_i, key) {
    this.app.audio.play('click');
    if (this.setup.tutorial && key !== 'fire' && key !== 'back') {
      if (this.kind === 'count') this.coach('send'); else this.tutorialCoach.textContent = t('tutorial.fire');
    }
  }

  fire(i) {
    if (!this.state.is('playing')) return;
    const panel = this.panels[i];
    // Count & Bubble: keep typed digits while no group is on the tray (between groups or resolving).
    if (this.kind === 'count' && this.rounds[i].phase !== 'counting') return;
    const value = panel.model.submit();
    panel.renderEntry();
    if (value === null) return;
    if (this.match) this.match.submit(i, value); else this.rounds[i].submit(value);
  }

  /** Counting hint on request (button or the H key): practice only; the rules decide if one is available. */
  requestHint(i = 0) {
    if (this.kind !== 'count' || !this.state.is('playing')) return { status: 'ignored' };
    return this.rounds[i].requestHint();
  }

  /** Short coach line for the counting tutorial (copy keys: count.tutorial.<step>); blank until localized. */
  coach(step) {
    if (!this.tutorialCoach) return;
    const key = `count.tutorial.${step}`;
    const text = t(key);
    this.tutorialCoach.textContent = text === key ? '' : text;
  }

  handleKey(ev) {
    if (ev.key === 'Escape' && (this.state.is('playing') || this.state.is('countdown'))) { this.pause(false); return; }
    // Desktop shortcuts drive Player 1 in solo/practice only. Two-player uses the on-screen keypads.
    if (this.playerCount !== 1 || !this.state.is('playing') || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const p = this.panels[0];
    const onButton = ev.target instanceof HTMLElement && ev.target.closest('button');
    if (/^[0-9]$/.test(ev.key)) { p.model.pressDigit(Number(ev.key)); p.renderEntry(); }
    else if (ev.key === '-') { if (this.kind === 'count') return; p.model.toggleNegative(); p.renderEntry(); }
    else if ((ev.key === 'h' || ev.key === 'H') && this.kind === 'count') { this.requestHint(0); return; }
    else if (ev.key === 'Backspace') { p.model.backspace(); p.renderEntry(); }
    else if ((ev.key === 'Enter' || ev.key === ' ') && !onButton) { ev.preventDefault(); this.fire(0); }
    else return;
    if (ev.key === ' ' || ev.key === 'Backspace') ev.preventDefault();
  }

  // ---- events from the rules ----------------------------------------------------------------
  onRoundEvent(i, e) {
    const panel = this.panels[i];
    const audio = this.app.audio;
    switch (e.type) {
      case 'spawn':
        if (this.setup.tutorial) this.tutorialCoach.textContent = t('tutorial.solve');
        break;
      case 'groupShown':
        if (this.setup.tutorial) this.coach('count');
        break;
      case 'hint':
        audio.play('click');
        this.scene?.counting?.onHint(e.hint);
        break;
      case 'hit':
        audio.play('correct');
        audio.play('bubble');
        audio.buzz(20);
        panel.showFeedback('ok', t('feedback.correct'));
        panel.setHint(null);
        if (this.setup.tutorial) {
          this.tutorialCoach.textContent = t('tutorial.success');
          this.app.storage.setTutorialComplete(true);
        }
        this.scene?.onHit(i, e.enemy, e.destroyed);
        break;
      case 'resolve':
        audio.play('correct');
        audio.playRepeated('pop', e.resolution.bubbleCount, COUNTING.resolvePerBubble, BUBBLE_ARRIVAL_SECONDS);
        audio.buzz(20);
        panel.showFeedback('ok', t('count.correct'));
        panel.setHint(null);
        if (this.setup.tutorial) {
          this.coach('success');
          this.app.storage.setTutorialComplete(true);
        }
        this.scene?.counting?.onResolve(e.resolution);
        break;
      case 'wrong':
        audio.play('wrong');
        audio.buzz(40);
        panel.showFeedback('bad', this.kind === 'count' ? t('count.wrong') : t('feedback.wrong'));
        if (e.hint) this.scene?.counting?.onHint(e.hint);
        if (this.mode === 'practice' && this.teacher.hints && e.consecutive >= 2 && e.hintFor) this.showHint(i, e.hintFor.id);
        break;
      case 'escape':
        audio.play('escape');
        audio.buzz(80);
        panel.showFeedback('bad', e.absorbed ? t('feedback.shieldSaved') : t('feedback.escaped'));
        this.scene?.onEscape(i, e.enemy);
        break;
      case 'levelUp':
        audio.play('levelUp');
        panel.banner(t('feedback.levelUp', { n: e.level }), 'level');
        this.scene?.onMilestone(i, t('feedback.levelUp', { n: e.level }));
        break;
      case 'slowTime': audio.play('power'); panel.banner(t('feedback.slowTime'), 'power'); break;
      case 'shield': audio.play('power'); panel.banner(t('feedback.shield'), 'power'); break;
      case 'waveStart':
        panel.banner(e.boss ? t('feedback.boss') : t('feedback.wave', { n: e.wave }), e.boss ? 'boss' : 'info');
        break;
      case 'end':
        if (!this.match) this.finishSolo(e.result);
        else if (this.playerCount === 4 && e.result === 'defeat' && !this.match.ended) panel.setEliminated(true);
        break;
      default: break;
    }
  }

  showHint(i, enemyId) {
    const enemy = this.rounds[i].enemies.find((x) => x.id === enemyId);
    if (!enemy) return;
    this.panels[i].setHint(buildHint(enemy.question, () => this.panels[i].setHint(null)));
  }

  // ---- pause / resume ---------------------------------------------------------------------
  pause(auto) {
    if (this.destroyed || !(this.state.is('playing') || this.state.is('countdown'))) return;
    this.pausedFrom = this.state.current;
    this.state.go('paused');
    this.scene?.pauseVisuals();
    this.app.audio.stopMusic();
    this.pauseModal = openModal({
      title: t('pause.title'),
      body: auto ? h('p', {}, t('pause.auto')) : null,
      dismissible: true,
      onClose: () => this.resume(),
      actions: [
        { id: 'resume', label: t('pause.resume'), primary: true },
        { id: 'menu', label: t('pause.menu'), onClick: () => { this.pauseModal = null; this.app.exit('menu'); return false; } },
      ],
    });
  }

  resume() {
    if (!this.state.is('paused')) return;
    this.pauseModal = null;
    this.state.go(this.pausedFrom ?? 'playing');
    this.scene?.resumeVisuals();
    if (this.state.is('playing') && this.app.storage.settings.musicOn) this.app.audio.startMusic();
  }

  // ---- results ----------------------------------------------------------------------------
  finishSolo(result) {
    this.endRound([result], result);
  }

  onMatchEnd(matchResult) {
    this.matchResult = matchResult;
    const results = this.rounds.map((r) => r.result);
    this.endRound(results, matchResult.isDraw ? 'draw' : 'victory');
  }

  endRound(results, cue) {
    this.state.go('results');
    this.panels.forEach((p) => p.setEnabled(false));
    this.app.audio.stopMusic();
    this.app.audio.play(cue === 'defeat' ? 'defeat' : 'victory');
    results.forEach((r, i) => { if (r === 'victory' || r === 'complete') this.scene?.celebrate(i); });
    this.roundSummaries = this.rounds.map(buildSummary);
    if (this.playerCount === 1 && !this.setup.tutorial) {
      this.saveSession(this.roundSummaries[0]);
      this.updatePracticeQueue(this.roundSummaries[0]);
    }
    this.later(() => this.showResults(results), 850);
  }

  updatePracticeQueue(summary) {
    if (this.setup.focusedPractice) {
      const remaining = this.app.storage.progress.practiceQuestions.filter((q) => {
        const result = summary.factResults[q.factKey];
        return !result || result.wrong > 0 || result.correct < 2;
      });
      const merged = new Map(remaining.map((q) => [q.factKey, q]));
      summary.practiceQuestions.forEach((q) => merged.set(q.factKey, q));
      this.app.storage.setPracticeQuestions([...merged.values()]);
      return;
    }
    const merged = new Map(this.app.storage.progress.practiceQuestions.map((q) => [q.factKey, q]));
    summary.practiceQuestions.forEach((q) => merged.set(q.factKey, q));
    this.app.storage.setPracticeQuestions([...merged.values()]);
  }

  saveSession(s) {
    this.app.storage.addSession({
      kind: this.kind, date: new Date().toISOString().slice(0, 10),
      mode: this.kind === 'count' ? `count-${this.mode}` : (this.setup.focusedPractice ? 'focused-practice' : this.mode),
      topic: this.kind === 'count' ? `counting-${this.setup.countMax}` : this.setup.topic, players: 1,
      result: s.result ?? '', score: s.score, accuracy: s.accuracy, correct: s.correct, attempts: s.attempts,
    });
  }

  showResults(results) {
    const order = this.playerCount === 4 && this.matchResult?.standings
      ? this.matchResult.standings
      : this.rounds.map((_, i) => ({ playerIndex: i, position: i + 1 }));
    const cards = results.length === 1 && this.playerCount === 1
      ? [this.resultCard(0, results[0])]
      : order.map(({ playerIndex, position }) => this.resultCard(playerIndex, results[playerIndex], position));
    const actions = this.setup.tutorial
      ? h('div', { class: 'result-actions' },
        h('button', { type: 'button', class: 'btn primary', dataset: { action: 'tutorial-done' }, onclick: () => this.app.exit('menu') }, t('tutorial.done')))
      : h('div', { class: 'result-actions' },
        this.playerCount === 1 && this.app.storage.progress.practiceQuestions.length
          ? h('button', { type: 'button', class: 'btn weak', dataset: { action: 'practice-weak' }, onclick: () => this.app.startFocusedPractice() }, t('results.practiceWeak'))
          : null,
        h('button', { type: 'button', class: 'btn primary', dataset: { action: 'rematch' }, onclick: () => this.app.exit('rematch') }, t('results.rematch')),
        h('button', { type: 'button', class: 'btn', dataset: { action: 'rules' }, onclick: () => this.app.exit('rules') }, t('results.changeRules')),
        h('button', { type: 'button', class: 'btn', dataset: { action: 'menu' }, onclick: () => this.app.exit('menu') }, t('results.menu')));
    this.resultsHost.replaceChildren(h('div', { class: 'result-cards' }, cards), actions);
    this.resultsHost.dataset.on = '1';
    actions.querySelector('button')?.focus();
  }

  resultCard(i, result, position = null) {
    const s = this.roundSummaries?.[i] ?? buildSummary(this.rounds[i]);
    const multiplayer = this.playerCount > 1;
    const title = t(`results.${result}`);
    const row = (label, value) => h('div', { class: 'stat' }, h('dt', {}, label), h('dd', {}, String(value)));
    const stats = [
      row(t('results.score'), s.score), row(t('results.accuracy'), `${s.accuracy}%`),
      row(t('results.correct'), `${s.correct}/${s.attempts}`), row(t('results.streak'), s.bestStreak),
    ];
    if (!multiplayer) {
      stats.push(row(t('results.avg'), t('results.seconds', { n: s.avgResponse })));
      if (s.operations.length) stats.push(row(t('results.ops'), s.operations.map((o) => t(`op.${o}`)).join(', ')));
    }
    const next = s.practiceAgain.length
      ? s.practiceAgain.map((l) => t('results.nextExpr', { label: factLabelText(l) }))
      : [t('results.nextNone')];
    const starCount = s.accuracy >= 90 ? 3 : s.accuracy >= 70 ? 2 : 1;
    return h('section', { class: 'result-card', dataset: { result, player: i }, role: 'group', 'aria-label': multiplayer ? t('hud.player', { n: i + 1 }) : title },
      multiplayer ? h('div', { class: 'result-player' },
        this.playerCount === 4
          ? t('hud.teamPlayer', { team: Math.floor(i / 2) + 1, n: i + 1 })
          : t('hud.player', { n: i + 1 }),
        position ? ` · ${t('results.position')} ${position}` : '') : null,
      h('h2', { class: 'result-title' }, `${result === 'defeat' ? '💪' : '★'} ${title}`),
      multiplayer ? null : h('div', { class: 'result-stars', 'aria-label': t('results.stars', { n: starCount }) }, `${'★'.repeat(starCount)}${'☆'.repeat(3 - starCount)}`),
      h('dl', { class: 'stats' }, stats),
      multiplayer ? null : h('div', { class: 'next' }, next.slice(0, 3).map((n) => h('p', {}, n))));
  }

  // ---- teardown ---------------------------------------------------------------------------
  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    document.removeEventListener('keydown', this.onKeyDown);
    document.removeEventListener('visibilitychange', this.onHide);
    window.removeEventListener('pagehide', this.onBlur);
    window.removeEventListener('blur', this.onBlur);
    this.unsubSettings?.();
    this.unsubMotion?.();
    this.timers.forEach((id) => clearTimeout(id));
    this.pauseModal?.close(true);
    this.panels.forEach((p) => p.destroy());
    this.app.audio.stopMusic();
    try { this.game.destroy(true); } catch { /* already gone */ }
    this.shell.remove();
    this.app.shellHost.hidden = true;
  }
}
