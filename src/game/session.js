import { h } from '../ui/dom.js';
import { t, factLabelText } from '../ui/i18n.js';
import { createPlayerPanel } from '../ui/playerPanel.js';
import { openModal } from '../ui/dialogs.js';
import { buildHint } from '../ui/hints.js';
import { createPhaserGame } from './config.js';
import { RoundController } from './systems/roundController.js';
import { MatchController } from './systems/matchController.js';
import { buildSummary } from './systems/summary.js';
import { createPairedServices, createQuestionService } from '../math/questionService.js';
import { randomSeed } from '../math/seededRandom.js';
import { buildProfile } from '../data/defaults.js';
import { AppState } from './appState.js';

const COUNTDOWN_SECONDS = 3;

/**
 * One playable round (solo, practice or two-player). Owns the controllers, DOM panels, Phaser game
 * and lifecycle. `app` supplies audio, storage and navigation callbacks.
 */
export class GameSession {
  constructor(app, setup, { seed } = {}) {
    this.app = app;
    this.setup = setup;
    this.settings = app.storage.settings;
    this.destroyed = false;
    this.scene = null;
    this.timers = new Set();
    this.state = new AppState('setup');

    this.playerCount = setup.players;
    this.mode = this.playerCount === 2 ? 'classic' : setup.mode;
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
    const profile = buildProfile(setup.difficulty, teacher);
    const qcfg = {
      topic: setup.topic, band: setup.band, difficulty: setup.difficulty,
      maxNumber: teacher.maxNumber, enabledOps: teacher.enabledOps,
    };
    const services = this.playerCount === 2
      ? createPairedServices(qcfg, seed)
      : [createQuestionService({ ...qcfg, seed })];
    const solo = this.playerCount === 1;
    const classicSolo = solo && this.mode === 'classic';
    this.practiceTotal = this.mode === 'practice' ? setup.practiceCount : 0;
    this.rounds = services.map((svc, i) => new RoundController({
      id: i, mode: this.mode, profile, questionService: svc, band: setup.band, difficulty: setup.difficulty,
      targetScore: classicSolo ? (teacher.roundTarget ?? setup.target) : 0,
      startingHearts: teacher.lives, lanes: solo ? 5 : 3, seed: seed + i * 101,
      powerUps: classicSolo, waves: classicSolo, adaptive: solo && !!setup.adaptive,
      questionCount: this.practiceTotal,
    }));
    this.match = solo ? null : new MatchController(this.rounds, ({ winner }) => this.onMatchEnd(winner));
  }

  buildDom() {
    const n = this.playerCount;
    const canAct = () => this.state.is('playing');
    this.panels = this.rounds.map((round, i) => {
      const panel = createPlayerPanel({
        index: i, twoPlayer: n === 2, canAct, settings: () => this.app.storage.settings,
        getRound: () => this.rounds[i],
        onKey: () => this.app.audio.play('click'),
        onFire: (idx) => this.fire(idx),
      });
      panel.index = i;
      return panel;
    });
    this.panels.forEach((p) => p.setEnabled(false));

    this.gameHost = h('div', { class: 'game-host' });
    this.countdownEl = h('div', { class: 'countdown', 'aria-live': 'assertive' });
    this.pauseBtn = h('button', {
      type: 'button', class: 'icon-btn pause-btn', 'aria-label': t('hud.pause'), onclick: () => this.pause(false),
    }, '⏸');
    this.resultsHost = h('div', { class: 'results-host' });
    const hudLayer = h('div', { class: 'hud-layer' }, this.panels.map((p) => p.hud), this.pauseBtn);
    const bannerLayer = h('div', { class: 'banner-layer' }, this.panels.map((p) => p.bannerEl));
    const hintLayer = h('div', { class: 'hint-layer' }, this.panels.map((p) => p.hintHost));
    this.arenaWrap = h('div', { class: 'arena-wrap' }, this.gameHost, hudLayer, bannerLayer, hintLayer, this.countdownEl, this.resultsHost);
    this.panelsEl = h('div', { class: 'panels' }, this.panels.map((p) => p.el));
    this.shell = h('div', { class: 'shell', dataset: { players: n, mode: this.mode } }, this.arenaWrap, this.panelsEl);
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
    this.unsubSettings = this.app.storage.subscribe(() => { this.settings = this.app.storage.settings; });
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
    for (let i = 0; i < this.panels.length; i++) this.panels[i].renderHud(this.rounds[i], this.practiceTotal);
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
  fire(i) {
    if (!this.state.is('playing')) return;
    const panel = this.panels[i];
    const value = panel.model.submit();
    panel.renderEntry();
    if (value === null) return;
    if (this.match) this.match.submit(i, value); else this.rounds[i].submit(value);
  }

  handleKey(ev) {
    if (ev.key === 'Escape' && (this.state.is('playing') || this.state.is('countdown'))) { this.pause(false); return; }
    // Desktop shortcuts drive Player 1 in solo/practice only. Two-player uses the on-screen keypads.
    if (this.playerCount !== 1 || !this.state.is('playing') || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const p = this.panels[0];
    const onButton = ev.target instanceof HTMLElement && ev.target.closest('button');
    if (/^[0-9]$/.test(ev.key)) { p.model.pressDigit(Number(ev.key)); p.renderEntry(); }
    else if (ev.key === '-') { p.model.toggleNegative(); p.renderEntry(); }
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
      case 'hit':
        audio.play('correct');
        audio.buzz(20);
        panel.showFeedback('ok', t('feedback.correct'));
        panel.setHint(null);
        this.scene?.onHit(i, e.enemy, e.destroyed);
        break;
      case 'wrong':
        audio.play('wrong');
        audio.buzz(40);
        panel.showFeedback('bad', t('feedback.wrong'));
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

  onMatchEnd(winner) {
    const results = this.rounds.map((_, i) => (winner === null ? 'draw' : i === winner ? 'victory' : 'defeat'));
    this.endRound(results, winner === null ? 'draw' : 'victory');
  }

  endRound(results, cue) {
    this.state.go('results');
    this.panels.forEach((p) => p.setEnabled(false));
    this.app.audio.stopMusic();
    this.app.audio.play(cue === 'defeat' ? 'defeat' : 'victory');
    results.forEach((r, i) => { if (r === 'victory' || r === 'complete') this.scene?.celebrate(i); });
    if (this.playerCount === 1) this.saveSession(buildSummary(this.rounds[0]));
    this.later(() => this.showResults(results), 850);
  }

  saveSession(s) {
    this.app.storage.addSession({
      date: new Date().toISOString().slice(0, 10), mode: this.mode, topic: this.setup.topic, players: 1,
      result: s.result ?? '', score: s.score, accuracy: s.accuracy, correct: s.correct, attempts: s.attempts,
    });
  }

  showResults(results) {
    const cards = results.length === 1 && this.playerCount === 1
      ? [this.resultCard(0, results[0])]
      : this.rounds.map((_, i) => this.resultCard(i, results[i]));
    const actions = h('div', { class: 'result-actions' },
      h('button', { type: 'button', class: 'btn primary', dataset: { action: 'rematch' }, onclick: () => this.app.exit('rematch') }, t('results.rematch')),
      h('button', { type: 'button', class: 'btn', dataset: { action: 'rules' }, onclick: () => this.app.exit('rules') }, t('results.changeRules')),
      h('button', { type: 'button', class: 'btn', dataset: { action: 'menu' }, onclick: () => this.app.exit('menu') }, t('results.menu')));
    this.resultsHost.replaceChildren(h('div', { class: 'result-cards' }, cards), actions);
    this.resultsHost.dataset.on = '1';
    actions.querySelector('[data-action="rematch"]').focus();
  }

  resultCard(i, result) {
    const s = buildSummary(this.rounds[i]);
    const two = this.playerCount === 2;
    const title = t(`results.${result}`);
    const row = (label, value) => h('div', { class: 'stat' }, h('dt', {}, label), h('dd', {}, String(value)));
    const stats = [
      row(t('results.score'), s.score), row(t('results.accuracy'), `${s.accuracy}%`),
      row(t('results.correct'), `${s.correct}/${s.attempts}`), row(t('results.streak'), s.bestStreak),
    ];
    if (!two) {
      stats.push(row(t('results.avg'), t('results.seconds', { n: s.avgResponse })));
      if (s.operations.length) stats.push(row(t('results.ops'), s.operations.map((o) => t(`op.${o}`)).join(', ')));
    }
    const next = s.practiceAgain.length
      ? s.practiceAgain.map((l) => t('results.nextExpr', { label: factLabelText(l) }))
      : [t('results.nextNone')];
    return h('section', { class: 'result-card', dataset: { result, player: i }, role: 'group', 'aria-label': two ? t('hud.player', { n: i + 1 }) : title },
      two ? h('div', { class: 'result-player' }, t('hud.player', { n: i + 1 })) : null,
      h('h2', { class: 'result-title' }, `${result === 'defeat' ? '💪' : '★'} ${title}`),
      h('dl', { class: 'stats' }, stats),
      two ? null : h('div', { class: 'next' }, next.slice(0, 3).map((n) => h('p', {}, n))));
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
    this.timers.forEach((id) => clearTimeout(id));
    this.pauseModal?.close(true);
    this.panels.forEach((p) => p.destroy());
    this.app.audio.stopMusic();
    try { this.game.destroy(true); } catch { /* already gone */ }
    this.shell.remove();
    this.app.shellHost.hidden = true;
  }
}
