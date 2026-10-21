/**
 * Web Audio routing with generated sounds (no audio files, so nothing to license).
 * The context is created only after the first user gesture; autoplay rejection is never fatal.
 */
const NOTE = (n) => 440 * 2 ** ((n - 9) / 12); // n = semitones above C4
// Major pentatonic: a bright, gentle garden-carnival loop.
const PENTATONIC = [0, 2, 4, 7, 9, 12, 14];

export class AudioEngine {
  constructor(getSettings) {
    this.getSettings = getSettings;
    this.ctx = null;
    this.master = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.musicTimer = null;
    this.musicStep = 0;
    this.wantMusic = false;
  }

  /** Call from any pointer/key handler. Safe to call repeatedly. */
  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain.connect(this.master);
        this.musicGain.connect(this.master);
        this.master.connect(this.ctx.destination);
        this.applySettings();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      if (this.wantMusic) this.startMusic();
    } catch { /* audio unavailable: play silently */ }
  }

  get ready() { return !!this.ctx && this.ctx.state === 'running'; }

  applySettings() {
    if (!this.ctx) return;
    const s = this.getSettings();
    this.sfxGain.gain.value = s.sfxOn ? s.sfxVolume : 0;
    this.musicGain.gain.value = s.musicOn ? s.musicVolume * 0.35 : 0;
  }

  tone(freq, dur, { type = 'sine', vol = 0.3, slideTo = null, delay = 0, bus = 'sfx' } = {}) {
    if (!this.ready) return;
    const s = this.getSettings();
    if (bus === 'sfx' && !s.sfxOn) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(bus === 'music' ? this.musicGain : this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  play(name, opts = {}) {
    switch (name) {
      case 'click': this.tone(520, 0.05, { type: 'triangle', vol: 0.12 }); break;
      case 'correct':
        this.tone(660, 0.12, { type: 'sine', vol: 0.3 });
        this.tone(990, 0.2, { type: 'sine', vol: 0.3, delay: 0.09 });
        break;
      case 'bubble': this.tone(380, 0.14, { type: 'sine', vol: 0.12, slideTo: 760 }); break; // a soft rising blip
      case 'pop': this.tone(900, 0.09, { type: 'sine', vol: 0.14, slideTo: 1500, delay: opts.delay ?? 0 }); break;
      case 'wrong': this.tone(330, 0.2, { type: 'sine', vol: 0.12, slideTo: 280 }); break; // a gentle "hmm", never a buzzer
      case 'escape': this.tone(520, 0.3, { type: 'sine', vol: 0.12, slideTo: 400 }); break; // ribbon floats past
      case 'levelUp':
        [0, 4, 7, 12].forEach((n, i) => this.tone(NOTE(n + 3), 0.16, { vol: 0.25, delay: i * 0.09 }));
        break;
      case 'power': this.tone(500, 0.3, { type: 'sine', vol: 0.22, slideTo: 1000 }); break;
      case 'victory':
        [0, 4, 7, 12, 16, 19].forEach((n, i) => this.tone(NOTE(n + 3), 0.22, { vol: 0.28, delay: i * 0.11 }));
        break;
      case 'defeat': [0, 4, 7].forEach((n, i) => this.tone(NOTE(n + 3), 0.28, { vol: 0.14, delay: i * 0.16 })); break; // encouraging, not sad
      case 'tick': this.tone(660, 0.08, { type: 'sine', vol: 0.08 }); break;
      default: break;
    }
  }

  /** `count` soft sounds, one per bubble: play(name) delayed by arrival + k * spacing seconds. */
  playRepeated(name, count, spacing, offset = 0) {
    for (let k = 0; k < count; k++) this.play(name, { delay: offset + k * spacing });
  }

  startMusic() {
    this.wantMusic = true;
    if (this.musicTimer || !this.ready) return;
    this.musicTimer = setInterval(() => {
      if (!this.getSettings().musicOn) return;
      const n = PENTATONIC[(this.musicStep * 3 + (this.musicStep >> 2)) % PENTATONIC.length];
      this.tone(NOTE(n - 12), 0.38, { type: 'triangle', vol: 0.5, bus: 'music' });
      if (this.musicStep % 4 === 0) this.tone(NOTE(PENTATONIC[0] - 24), 0.7, { type: 'sine', vol: 0.5, bus: 'music' });
      this.musicStep++;
    }, 480);
  }

  stopMusic() {
    this.wantMusic = false;
    clearInterval(this.musicTimer);
    this.musicTimer = null;
  }

  buzz(ms) {
    const s = this.getSettings();
    if (s.haptics && typeof navigator.vibrate === 'function') navigator.vibrate(ms);
  }
}
