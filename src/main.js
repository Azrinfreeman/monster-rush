import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/accessibility.css';
import { storage } from './storage/store.js';
import { AudioEngine } from './game/audio.js';
import { GameSession } from './game/session.js';
import { SCREENS } from './ui/screens.js';
import { setDialogHost } from './ui/dialogs.js';
import { setLocale } from './ui/i18n.js';
import { clear } from './ui/dom.js';

const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);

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
    root.classList.toggle('reduced-motion', s.reducedMotion);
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
    this.storage.setSetup(setup);
    this.setup = { ...this.storage.setup };
    this.screensHost.hidden = true;
    clear(this.screensHost);
    this.endSession();
    const seedParam = params.get('seed');
    this.session = new GameSession(this, this.setup, seedParam ? { seed: Number(seedParam) >>> 0 } : {});
  },

  /** Called by the game session: 'menu' | 'rematch' | 'rules'. */
  exit(kind) {
    const setup = this.setup;
    this.endSession();
    if (kind === 'rematch') { this.startRound(setup); return; }
    this.history = [];
    this.currentScreen = 'title';
    if (kind === 'rules') { this.draft = { ...setup }; this.go(setup.mode === 'practice' ? 'difficulty' : 'players'); return; }
    this.go('title', { replace: true });
  },
};

setLocale('en');
setDialogHost($('dialogs'));
app.applySettings();
// Web Audio may only start after a user activation (pointerup/click/keydown), never on pointerdown.
for (const type of ['pointerup', 'click', 'keydown', 'touchend']) {
  document.addEventListener(type, () => app.audio.unlock(), { capture: true });
}
// The game surface must not select text, drag images or open context menus.
$('shell-host').addEventListener('contextmenu', (e) => e.preventDefault());

if (params.get('test') === '1') window.__mg = { app };
if (import.meta.env.DEV && params.has('dev')) import('./ui/devOverlay.js').then((m) => m.mountDevOverlay(app));

app.go('title', { replace: true });

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => { /* offline support is optional */ });
  });
}
