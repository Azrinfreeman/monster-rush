import { describe, it, expect } from 'vitest';
import { AudioEngine } from '../../src/game/audio.js';
import { effectiveSettings } from '../../src/game/motion.js';
import { DEFAULT_SETTINGS } from '../../src/data/defaults.js';

/** Minimal Web Audio double that records every oscillator it is asked to play. */
function fakeEngine(settings = {}) {
  const played = [];
  const param = () => ({ setValueAtTime() {}, exponentialRampToValueAtTime() {}, value: 1 });
  const engine = new AudioEngine(() => ({ ...DEFAULT_SETTINGS, ...settings }));
  engine.ctx = {
    state: 'running', currentTime: 0,
    createOscillator() {
      const osc = { type: 'sine', frequency: param(), connect() {}, start(t) { played.push({ type: osc.type, start: t }); }, stop() {} };
      return osc;
    },
    createGain() { return { gain: param(), connect() {} }; },
  };
  engine.sfxGain = {}; engine.musicGain = {};
  return { engine, played };
}

const SOUNDS = ['click', 'correct', 'bubble', 'pop', 'wrong', 'escape', 'levelUp', 'power', 'victory', 'defeat', 'tick'];

describe('audio character', () => {
  it('uses only soft waveforms: no square or sawtooth tones for any sound', () => {
    const { engine, played } = fakeEngine();
    SOUNDS.forEach((s) => engine.play(s));
    expect(played.length).toBeGreaterThan(SOUNDS.length);
    expect(played.every((p) => p.type === 'sine' || p.type === 'triangle')).toBe(true);
  });

  it('plays one pop per bubble, staggered from the arrival time', () => {
    const { engine, played } = fakeEngine();
    engine.playRepeated('pop', 6, 0.28, 0.26);
    expect(played).toHaveLength(6);
    expect(played.map((p) => Number(p.start.toFixed(2)))).toEqual([0.26, 0.54, 0.82, 1.1, 1.38, 1.66]);
  });

  it('respects the sound-effects setting', () => {
    const { engine, played } = fakeEngine({ sfxOn: false });
    SOUNDS.forEach((s) => engine.play(s));
    expect(played).toHaveLength(0);
  });

  it('ignores unknown sound names, including the removed weapon sound', () => {
    const { engine, played } = fakeEngine();
    engine.play('laser');
    expect(played).toHaveLength(0);
  });
});

describe('reduced motion', () => {
  it('turns on from the OS preference without modifying the saved setting', () => {
    const saved = { ...DEFAULT_SETTINGS, reducedMotion: false };
    const effective = effectiveSettings(saved, true);
    expect(effective.reducedMotion).toBe(true);
    expect(saved.reducedMotion).toBe(false);
    expect(effective).not.toBe(saved);
  });

  it('returns the stored settings object when the OS does not ask, or the setting is already on', () => {
    const saved = { ...DEFAULT_SETTINGS };
    expect(effectiveSettings(saved, false)).toBe(saved);
    const on = { ...DEFAULT_SETTINGS, reducedMotion: true };
    expect(effectiveSettings(on, true)).toBe(on);
    expect(effectiveSettings(on, false).reducedMotion).toBe(true);
  });
});
