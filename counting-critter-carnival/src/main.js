import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/accessibility.css';
import { storage } from './storage/store.js';
import { AudioEngine } from './game/audio.js';
import { GameSession } from './game/session.js';
import { REDUCED_MOTION_QUERY, prefersReducedMotion } from './game/motion.js';
import { SCREENS } from './ui/screens.js';
import { setDialogHost } from './ui/dialogs.js';
import { setLocale, t } from './ui/i18n.js';
import { clear } from './ui/dom.js';

const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
let reloadForUpdate = false;

function startSplash() {
  const splash = $('startup-splash');
  const appRoot = $('app');
  if (!splash || !appRoot) return;

  splash.setAttribute('aria-label', t('splash.label'));
  $('splash-title').textContent = t('app.title');
  $('splash-subtitle').textContent = t('app.subtitle');
  $('splash-loading').textContent = t('splash.loading');
  $('splash-skip').textContent = t('splash.skip');

  let closing = false;
  const reduced = document.documentElement.classList.contains('reduced-motion')
    || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const startedAt = performance.now();
  let autoTimer;

  const close = () => {
    if (closing) return;
    closing = true;
    clearTimeout(autoTimer);
    document.removeEventListener('keydown', requestClose);
    splash.classList.add('is-leaving');
    splash.setAttribute('aria-hidden', 'true');
    appRoot.removeAttribute('inert');
    appRoot.removeAttribute('aria-hidden');
    app.screensHost.querySelector('h1')?.focus({ preventScroll: true });
    setTimeout(() => splash.remove(), reduced ? 0 : 420);
  };

  const requestClose = () => {
    const minimum = reduced ? 0 : 550;
    setTimeout(close, Math.max(0, minimum - (performance.now() - startedAt)));
  };

  splash.addEventListener('pointerup', requestClose, { once: true });
  document.addEventListener('keydown', requestClose, { once: true });

  // Test runs bypass the presentation unless they explicitly exercise it.
  // `?splash=1` keeps the normal auto-close; `?splash=hold` stays up until dismissed, so tests never race the timer.
  const splashMode = params.get('splash');
  if (params.get('test') === '1' && splashMode !== '1' && splashMode !== 'hold') {
    close();
    return;
  }
  if (splashMode === 'hold') return;
  autoTimer = setTimeout(close, reduced ? 160 : 1850);
}

function showUpdate(registration) {
  if (document.querySelector('.update-toast')) return;
  const toast = h('div', { class: 'update-toast', role: 'status' },
    h('p', {}, t('update.ready')),
    h('button', {
      type: 'button', class: 'btn small primary',
      onclick: () => { reloadForUpdate = true; registration.waiting?.postMessage({ type: 'SKIP_WAITING' }); },
    }, t('update.reload')));
  document.body.append(toast);
}

const app = {
  storage,
  audio: new AudioEngine(() => storage.settings),
  shellHost: $('shell-host'),
  screensHost: $('screens'),
  session: null,
  draft: { ...storage.setup },
  history: [],
  currentScreen: 'title',

  applySettings() {
    const s = storage.settings;
    const root = document.documentElement;
    root.classList.toggle('hc', s.highContrast);
    root.classList.toggle('reduced-motion', s.reducedMotion || prefersReducedMotion());
    root.style.setProperty('--text-scale', String(s.textScale));
    this.audio.applySettings();
  },

  /** Navigate to a menu screen. */
  go(name, { replace = false } = {}) {
    if (this.session) this.endSession();
    if (!replace && this.currentScreen && this.currentScreen !== name) this.history.push(this.currentScreen);
    this.currentScreen = name;
    this.screensHost.hidden = false;
    clear(this.screensHost).append(SCREENS[name](this));
    this.screensHost.querySelector('h1')?.focus({ preventScroll: true });
  },

  back() {
    const prev = this.history.pop() ?? 'title';
    this.go(prev, { replace: true });
  },

  endSession() {
    this.session?.destroy();
    this.session = null;
  },

  startRound(setup) {
    const persist = !setup.tutorial;
    if (persist) this.storage.setSetup(setup);
    // `activity` (arithmetic | count) is a per-round choice and is not persisted with the setup.
    this.setup = persist ? { ...this.storage.setup, activity: setup.activity ?? 'arithmetic' } : { ...setup };
    this.screensHost.hidden = true;
    clear(this.screensHost);
    this.endSession();
    const seedParam = params.get('seed');
    this.session = new GameSession(this, this.setup, seedParam ? { seed: Number(seedParam) >>> 0 } : {});
  },

  startTutorial() {
    this.startRound({
      ...this.storage.setup, players: 1, mode: 'practice', difficulty: 'easy', topic: 'addition', band: 'starter',
      practiceCount: 1, adaptive: false, focusedPractice: true, tutorial: true,
      focusQuestions: [{
        op: 'add', displayText: '2 + 3', numericAnswer: 5, difficultyValue: 5,
        factKey: 'add:2+3', factLabel: { kind: 'expr', text: '2 + 3' },
        explanation: { kind: 'add', a: 2, b: 3 }, topic: 'addition',
      }],
    });
  },

  /** Guided Count & Bubble lesson: one fixed group of three, hints available, not saved as a session. */
  startCountTutorial() {
    this.startRound({
      ...this.storage.setup, activity: 'count', players: 1, mode: 'practice', countMax: 5,
      practiceCount: 1, adaptive: false, focusedPractice: false, tutorial: true,
    });
  },

  startFocusedPractice() {
    if (!this.storage.progress.practiceQuestions.length) return;
    this.startRound({
      ...this.storage.setup, players: 1, mode: 'practice', practiceCount: this.storage.teacher.practiceCount,
      adaptive: false, focusedPractice: true,
    });
  },

  /** Called by the game session: 'menu' | 'rematch' | 'rules'. */
  exit(kind) {
    const setup = this.setup;
    this.endSession();
    if (kind === 'rematch') { this.startRound(setup); return; }
    this.history = [];
    this.currentScreen = 'title';
    if (kind === 'rules') {
      this.draft = { ...setup };
      this.go(setup.activity === 'count' ? 'countSetup' : (setup.mode === 'practice' ? 'difficulty' : 'players'));
      return;
    }
    this.go('title', { replace: true });
  },
};

setLocale('en');
setDialogHost($('dialogs'));
app.applySettings();
globalThis.matchMedia?.(REDUCED_MOTION_QUERY).addEventListener?.('change', () => app.applySettings());
// Web Audio may only start after a user activation (pointerup/click/keydown), never on pointerdown.
for (const type of ['pointerup', 'click', 'keydown', 'touchend']) {
  document.addEventListener(type, () => app.audio.unlock(), { capture: true });
}
// The game surface must not select text, drag images or open context menus.
$('shell-host').addEventListener('contextmenu', (e) => e.preventDefault());

if (params.get('test') === '1') window.__mg = { app };
if (import.meta.env.DEV && params.has('dev')) import('./ui/devOverlay.js').then((m) => m.mountDevOverlay(app));

app.go('title', { replace: true });
startSplash();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloadForUpdate) location.reload(); });
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).then((registration) => {
      if (registration.waiting) showUpdate(registration);
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) showUpdate(registration);
        });
      });
    }).catch(() => { /* offline support is optional */ });
  });
}
