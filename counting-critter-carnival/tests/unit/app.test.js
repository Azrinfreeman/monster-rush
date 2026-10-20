import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { LOCALES } from '../../src/data/localization.js';
import { _parseForTests, _defaultsForTests } from '../../src/storage/store.js';
import { DEFAULT_SETTINGS, buildProfile, sanitizeProfile } from '../../src/data/defaults.js';
import { equationToSpeech } from '../../src/ui/speech.js';
import { AppState } from '../../src/game/appState.js';
import { DIFFICULTIES, TOPICS, GRADE_BANDS, OPS } from '../../src/data/topics.js';

function walk(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out); else if (p.endsWith('.js')) out.push(p);
  }
  return out;
}

describe('localization', () => {
  const en = LOCALES.en;
  it('defines every literal t("key") used in the source', () => {
    const missing = [];
    for (const file of walk('src').filter((f) => !f.endsWith('i18n.js'))) {
      const src = readFileSync(file, 'utf8');
      for (const m of src.matchAll(/\bt\(\s*'([\w.]+)'/g)) if (!(m[1] in en)) missing.push(`${file}: ${m[1]}`);
    }
    expect(missing).toEqual([]);
  });
  it('defines the dynamic key families', () => {
    const need = [];
    for (const d of DIFFICULTIES) need.push(`difficulty.${d}`, `difficulty.${d}Hint`);
    for (const k of TOPICS) need.push(`topic.${k}`);
    for (const b of GRADE_BANDS) need.push(`band.${b}`);
    for (const o of [...OPS, 'count']) need.push(`op.${o}`);
    for (const o of ['felt-star', 'fruit-token', 'paper-flower', 'floating-shape']) need.push(`count.object.${o}`);
    for (const n of [5, 10]) need.push(`count.tier${n}`);
    for (const r of ['victory', 'defeat', 'complete', 'draw']) need.push(`results.${r}`);
    for (const p of ['calm', 'classroom', 'fast', 'custom']) need.push(`teacher.${p}`);
    for (const n of ['100', '250', '500']) need.push(`target.${n}`);
    expect(need.filter((k) => !(k in en))).toEqual([]);
  });
});

describe('storage', () => {
  it('falls back to defaults for corrupt, missing or future-version data', () => {
    expect(_parseForTests('not json')).toEqual(_defaultsForTests());
    expect(_parseForTests('{"v":99}')).toEqual(_defaultsForTests());
    expect(_parseForTests('null')).toEqual(_defaultsForTests());
  });
  it('clamps and validates stored values', () => {
    const d = _parseForTests(JSON.stringify({
      v: 1, settings: { musicVolume: 42, textScale: 3, shake: 'yes' }, setup: { players: 5, difficulty: 'nope' },
      teacher: { lives: -3, enabledOps: ['xyz'] }, sessions: [{ score: 'a' }, 7],
    }));
    expect(d.settings.musicVolume).toBe(1);
    expect(d.settings.textScale).toBe(1);
    expect(d.settings.shake).toBe(DEFAULT_SETTINGS.shake);
    expect(d.setup.players).toBe(1);
    expect(d.setup.difficulty).toBe('medium');
    expect(d.teacher.lives).toBe(1);
    expect(d.teacher.enabledOps.length).toBeGreaterThan(0);
    expect(d.sessions.length).toBe(1);
    expect(d.v).toBe(2);
    expect(d.progress.tutorialComplete).toBe(false);
  });
  it('migrates version 1 data without losing valid settings or history', () => {
    const d = _parseForTests(JSON.stringify({
      v: 1, settings: { musicOn: false }, setup: { topic: 'division' }, teacher: { lives: 5 },
      sessions: [{ date: '2026-01-02', score: 40, accuracy: 75 }],
    }));
    expect(d.v).toBe(2);
    expect(d.settings.musicOn).toBe(false);
    expect(d.setup.topic).toBe('division');
    expect(d.teacher.lives).toBe(5);
    expect(d.sessions).toHaveLength(1);
    expect(d.progress).toEqual({ tutorialComplete: false, practiceQuestions: [] });
  });
  it('accepts four players as a persisted setup', () => {
    const d = _parseForTests(JSON.stringify({ v: 2, setup: { players: 4 } }));
    expect(d.setup.players).toBe(4);
  });
  it('sanitizes focused-practice questions', () => {
    const d = _parseForTests(JSON.stringify({
      v: 2, progress: { tutorialComplete: true, practiceQuestions: [
        { op: 'add', displayText: '2 + 3', numericAnswer: 5, factKey: 'add:2+3', factLabel: { kind: 'expr', text: '2 + 3' }, explanation: { kind: 'add', a: 2, b: 3 }, topic: 'addition' },
        { op: 'bad', displayText: 'unsafe', numericAnswer: 1, factKey: 'bad' },
      ] },
    }));
    expect(d.progress.tutorialComplete).toBe(true);
    expect(d.progress.practiceQuestions).toHaveLength(1);
    expect(d.progress.practiceQuestions[0].numericAnswer).toBe(5);
  });
});

describe('config and helpers', () => {
  it('teacher overrides feed the difficulty profile and stay sane', () => {
    const p = buildProfile('medium', { spawnInterval: 5, fallSpeed: 18 });
    expect(p.initialSpawnInterval).toBe(5);
    expect(p.baseFallSpeed).toBe(18);
    expect(p.minimumSpawnInterval).toBeLessThanOrEqual(p.initialSpawnInterval);
    expect(sanitizeProfile({ initialSpawnInterval: NaN, baseFallSpeed: 9999 }).baseFallSpeed).toBe(120);
  });
  it('speaks equations naturally', () => {
    expect(equationToSpeech('7 × 8')).toBe('7 times 8');
    expect(equationToSpeech('(−3) + 5')).toBe('minus 3 plus 5');
  });
  it('AppState blocks illegal transitions', () => {
    const s = new AppState('menu');
    expect(s.go('results')).toBe(false);
    expect(s.go('countdown')).toBe(true);
    expect(s.go('playing')).toBe(true);
    expect(s.go('paused')).toBe(true);
    expect(s.go('playing')).toBe(true);
  });
});

describe('asset manifest', () => {
  it('lists 24 zombie frames plus the props, and every file exists and is a valid svg', async () => {
    const { assetManifest, ZOMBIE_VARIANTS } = await import('../../src/game/assets.js');
    const { existsSync, readFileSync } = await import('node:fs');
    const list = assetManifest();
    expect(list.filter((a) => a.key.startsWith('z-')).length).toBe((ZOMBIE_VARIANTS.length + 1) * 4);
    expect(new Set(list.map((a) => a.key)).size).toBe(list.length);
    for (const a of list) {
      const path = `public/assets/${a.file}`;
      expect(existsSync(path), path).toBe(true);
      expect(readFileSync(path, 'utf8').startsWith('<svg')).toBe(true);
    }
  });
});
