import { h } from './dom.js';
import { t } from './i18n.js';
import { AnswerModel } from '../game/systems/answerModel.js';
import { equationToSpeech, speak } from './speech.js';
import { mostDangerous } from '../game/systems/targetResolver.js';

const KEY_ROWS = [
  ['1', '2', '3', '4', '5', 'back'],
  ['6', '7', '8', '9', '0', 'neg'],
];
const KEY_LABEL = { back: '⌫', neg: '±' };

/**
 * One player's touch controls: entry display + keypad + Fire, and the HUD strip drawn over the arena.
 * Each panel owns its AnswerModel. Buttons use Pointer Events and track pointerId, so two children
 * can press keys on opposite halves at the same moment without interfering.
 */
export function createPlayerPanel({
  index, multiplayer, team = null, canAct, onFire, onKey, getRound, settings,
  allowNegative = true, fireLabelKey = 'keys.fire', onHint = null,
}) {
  const model = new AnswerModel();
  const pointers = new Map(); // pointerId -> button

  // ---- entry + keypad --------------------------------------------------------------------
  const entry = h('output', { class: 'entry empty', 'aria-label': t('hud.answer') }, '');
  const feedback = h('span', { class: 'feedback', role: 'status', 'aria-live': 'polite' });
  const readBtn = h('button', {
    class: 'icon-btn read', type: 'button', 'aria-label': t('common.readAloud'), hidden: !settings().readAloud,
    onclick: () => {
      const e = mostDangerous(getRound().enemies);
      if (e) speak(equationToSpeech(e.question.displayText));
    },
  }, '🔊');
  const entryRow = h('div', { class: 'entry-row' }, entry, feedback, readBtn);
  const closestEl = h('div', { class: 'closest-equation', 'aria-hidden': 'true', hidden: true });
  const questionStatus = h('div', { class: 'sr-only', role: 'status', 'aria-live': 'polite' });
  const activeList = h('ul', { class: 'sr-only', 'aria-label': t('hud.activeEquations') });

  function renderEntry() {
    entry.textContent = model.text.replace('-', '−');
    entry.classList.toggle('empty', model.text === '');
  }

  function act(key) {
    if (!canAct()) return;
    if (key === 'neg' && !allowNegative) return;
    onKey(key);
    if (key === 'back') model.backspace();
    else if (key === 'neg') model.toggleNegative();
    else if (key === 'fire') { onFire(index); return; }
    else model.pressDigit(Number(key));
    renderEntry();
  }

  function makeKey(key) {
    const isFire = key === 'fire';
    const label = isFire ? t(fireLabelKey) : (KEY_LABEL[key] ?? key);
    const aria = key === 'back' ? t('keys.backspace') : key === 'neg' ? t('keys.negative') : isFire ? t(fireLabelKey) : t('keys.digit', { n: key });
    const btn = h('button', {
      type: 'button', class: `key ${isFire ? 'fire' : ''} ${key === 'back' || key === 'neg' ? 'alt' : ''}`,
      dataset: { key }, 'aria-label': aria, hidden: key === 'neg' && !allowNegative,
    }, label);
    btn.addEventListener('pointerdown', (ev) => {
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      ev.preventDefault();
      try { btn.setPointerCapture(ev.pointerId); } catch { /* not all browsers */ }
      pointers.set(ev.pointerId, btn);
      btn.classList.add('pressed');
      act(key);
    });
    const release = (ev) => {
      pointers.delete(ev.pointerId);
      btn.classList.remove('pressed');
    };
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
    // Keyboard activation (Enter/Space on a focused button) arrives as click with detail 0.
    btn.addEventListener('click', (ev) => { if (ev.detail === 0) act(key); });
    return btn;
  }

  const keys = h('div', { class: 'keys' }, KEY_ROWS.flat().map(makeKey));
  const fireBtn = makeKey('fire');
  const hintHost = h('div', { class: 'hint-host' });
  const hintBtn = h('button', { type: 'button', class: 'btn hint-btn', dataset: { action: 'count-hint' }, hidden: allowNegative || !getRound().isPractice || !onHint, 'aria-label': t('count.hintButton'), onclick: () => { if (canAct()) onHint?.(); } }, h('img', { src: `${import.meta.env.BASE_URL}assets/guides/tilly-welcome.svg`, alt: '', 'aria-hidden': 'true' }), h('span', {}, t('hint.title')));
  const panelActions = h('div', { class: 'panel-actions' }, fireBtn, hintBtn);
  const eliminatedEl = h('div', { class: 'eliminated', role: 'status', hidden: true }, t('hud.eliminated', { n: index + 1 }));
  const playerLabel = team === null ? t('hud.player', { n: index + 1 }) : t('hud.teamPlayer', { team: team + 1, n: index + 1 });
  const el = h('section', {
    class: 'panel', dataset: { player: index, ...(team === null ? {} : { team }) }, 'aria-label': multiplayer ? playerLabel : t('hud.answer'),
  }, closestEl, questionStatus, activeList, entryRow, keys, panelActions, eliminatedEl);

  // ---- HUD (over the arena) -----------------------------------------------------------------
  const heartsEl = h('span', { class: 'hud-hearts', role: 'img' });
  const scoreEl = h('b', {}, '0');
  const levelEl = h('b', {}, '1');
  const streakEl = h('span', { class: 'hud-streak' });
  const powerEl = h('span', { class: 'hud-power', hidden: true });
  const waveEl = h('span', { class: 'hud-wave', hidden: true });
  const bannerEl = h('div', { class: 'banner', role: 'status', 'aria-live': 'polite' });
  const hud = h('div', { class: `hud ${index % 2 === 1 ? 'right' : ''}`, dataset: { player: index } },
    multiplayer ? h('span', { class: 'hud-tag' }, h('img', { class: 'player-bird', src: `${import.meta.env.BASE_URL}assets/guides/bird-${index + 1}.svg`, alt: '', 'aria-hidden': 'true' }), playerLabel) : null,
    heartsEl,
    h('span', { class: 'hud-stat' }, h('small', {}, t('hud.score')), scoreEl),
    h('span', { class: 'hud-stat' }, h('small', {}, t('hud.level')), levelEl),
    streakEl, powerEl, waveEl);

  const last = { hearts: -1, max: -1, score: -1, level: -1, streak: -1, power: '', wave: '', questions: '' };
  function renderHud(round, practiceTotal = 0) {
    if (round.hearts !== last.hearts || round.maxHearts !== last.max) {
      const changedDown = last.hearts > round.hearts && last.hearts !== -1;
      heartsEl.replaceChildren(...Array.from({ length: round.maxHearts }, (_, i) =>
        h('span', { class: `heart ${i < round.hearts ? 'full' : 'empty'}` }, i < round.hearts ? '▰' : '▱')));
      heartsEl.setAttribute('aria-label', t('hud.heartsLabel', { n: round.hearts }));
      if (changedDown) { heartsEl.classList.remove('pulse'); void heartsEl.offsetWidth; heartsEl.classList.add('pulse'); }
      last.hearts = round.hearts; last.max = round.maxHearts;
    }
    if (round.score !== last.score) {
      scoreEl.textContent = String(round.score);
      if (last.score !== -1) { scoreEl.classList.remove('score-pop'); void scoreEl.offsetWidth; scoreEl.classList.add('score-pop'); }
      last.score = round.score;
    }
    if (round.level !== last.level) { levelEl.textContent = String(round.level); last.level = round.level; }
    if (round.streak !== last.streak) {
      streakEl.textContent = round.streak > 0 ? `✦ ${round.streak}` : '';
      streakEl.setAttribute('aria-label', `${t('hud.streak')} ${round.streak}`);
      last.streak = round.streak;
    }
    const power = round.slowTime > 0 ? `◷ ${t('hud.slowTime')}` : (round.shield ? `◇ ${t('hud.shield')}` : '');
    if (power !== last.power) { powerEl.textContent = power; powerEl.hidden = !power; last.power = power; }
    const wave = round.isPractice ? (practiceTotal ? t('hud.practice', { done: round.destroyedTotal, total: practiceTotal }) : '')
      : (round.wavesEnabled ? t('hud.wave', { n: round.wave }) : '');
    if (wave !== last.wave) { waveEl.textContent = wave; waveEl.hidden = !wave; last.wave = wave; }
  }

  function renderQuestions(round) {
    const ordered = [...round.enemies].sort((a, b) => b.y - a.y);
    const signature = ordered.map((e) => `${e.id}:${e.question.id}:${e.danger ? 1 : 0}`).join('|');
    if (signature === last.questions) return;
    last.questions = signature;
    activeList.replaceChildren(...ordered.map((e) => h('li', {}, e.question.displayText)));
    const closest = mostDangerous(ordered);
    closestEl.hidden = !closest;
    closestEl.textContent = closest ? t('hud.closest', { equation: closest.question.displayText }) : '';
    questionStatus.textContent = closest ? t('hud.closest', { equation: equationToSpeech(closest.question.displayText) }) : '';
  }

  let bannerTimer = 0;
  function banner(text, kind = 'info') {
    bannerEl.textContent = text;
    bannerEl.dataset.kind = kind;
    bannerEl.classList.remove('show'); void bannerEl.offsetWidth; bannerEl.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => bannerEl.classList.remove('show'), 1600);
  }

  let fbTimer = 0;
  function showFeedback(kind, text) {
    feedback.dataset.kind = kind;
    feedback.textContent = `${kind === 'ok' ? '✓' : '↻'} ${text}`;
    feedback.classList.remove('show'); void feedback.offsetWidth; feedback.classList.add('show');
    clearTimeout(fbTimer);
    fbTimer = setTimeout(() => feedback.classList.remove('show'), 1100);
    if (kind === 'bad') {
      entry.classList.remove('shake', 'flash'); void entry.offsetWidth;
      entry.classList.add('flash');
      if (!settings().reducedMotion && settings().shake) entry.classList.add('shake');
    }
  }

  function setEnabled(on) {
    el.classList.toggle('disabled', !on);
    for (const b of el.querySelectorAll('button.key')) b.disabled = !on;
    hintBtn.disabled = !on;
  }

  function setEliminated(on = true) {
    el.classList.toggle('is-eliminated', on);
    eliminatedEl.hidden = !on;
    if (on) setEnabled(false);
  }

  function setHint(node) { hintHost.replaceChildren(...(node ? [node] : [])); }

  return {
    el, hud, bannerEl, hintHost, model, renderEntry, renderHud, renderQuestions, banner, showFeedback, setEnabled, setEliminated, setHint,
    setReadAloud(on) { readBtn.hidden = !on; },
    destroy() { clearTimeout(bannerTimer); clearTimeout(fbTimer); },
  };
}
