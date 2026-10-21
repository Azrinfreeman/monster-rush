const ALLOWED = {
  menu: ['setup', 'countdown'],
  setup: ['menu', 'countdown'],
  countdown: ['playing', 'paused', 'menu'],
  playing: ['paused', 'results', 'menu'],
  paused: ['playing', 'countdown', 'menu'],
  results: ['countdown', 'menu', 'setup'],
};

/** Small explicit state machine: menu, setup, countdown, playing, paused, results. */
export class AppState {
  constructor(initial = 'menu') {
    this.current = initial;
    this.listeners = new Set();
  }

  is(state) { return this.current === state; }

  go(next) {
    if (next === this.current) return true;
    if (!ALLOWED[this.current]?.includes(next)) {
      if (import.meta.env?.DEV) console.warn(`[state] blocked transition ${this.current} -> ${next}`);
      return false;
    }
    const prev = this.current;
    this.current = next;
    this.listeners.forEach((fn) => fn(next, prev));
    return true;
  }

  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
}
