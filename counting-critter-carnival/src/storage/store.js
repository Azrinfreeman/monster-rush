import {
  DEFAULT_SETTINGS, DEFAULT_SETUP, DEFAULT_TEACHER, PRESETS,
} from '../data/defaults.js';
import { DIFFICULTIES, GRADE_BANDS, OPS, TOPICS } from '../data/topics.js';
import { COUNT_MAX_OPTIONS, DEFAULT_COUNT_MAX } from '../data/counting.js';
import { KIND_ARITHMETIC, KIND_COUNT } from '../math/answerValidation.js';

const KEY = 'ccc:save:v1';
const VERSION = 2;
const MAX_SESSIONS = 20;
const MAX_PRACTICE_QUESTIONS = 12;

const num = (v, lo, hi, fb) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fb);
const bool = (v, fb) => (typeof v === 'boolean' ? v : fb);
const oneOf = (v, list, fb) => (list.includes(v) ? v : fb);

function sanitizeSettings(s = {}) {
  const d = DEFAULT_SETTINGS;
  return {
    musicOn: bool(s.musicOn, d.musicOn), sfxOn: bool(s.sfxOn, d.sfxOn),
    musicVolume: num(s.musicVolume, 0, 1, d.musicVolume), sfxVolume: num(s.sfxVolume, 0, 1, d.sfxVolume),
    shake: bool(s.shake, d.shake), particles: bool(s.particles, d.particles), haptics: bool(s.haptics, d.haptics),
    highContrast: bool(s.highContrast, d.highContrast), reducedMotion: bool(s.reducedMotion, d.reducedMotion),
    textScale: oneOf(s.textScale, [1, 1.25, 1.5], 1), readAloud: bool(s.readAloud, d.readAloud),
  };
}

function sanitizeSetup(s = {}) {
  const d = DEFAULT_SETUP;
  return {
    players: oneOf(s.players, [1, 2, 4], d.players), mode: oneOf(s.mode, ['classic', 'practice'], d.mode),
    difficulty: oneOf(s.difficulty, DIFFICULTIES, d.difficulty), target: oneOf(s.target, [100, 250, 500], d.target),
    topic: oneOf(s.topic, TOPICS, d.topic), band: oneOf(s.band, GRADE_BANDS, d.band),
    practiceCount: oneOf(s.practiceCount, [10, 20], d.practiceCount), adaptive: bool(s.adaptive, false),
    focusedPractice: bool(s.focusedPractice, false),
    countMax: oneOf(s.countMax, COUNT_MAX_OPTIONS, DEFAULT_COUNT_MAX),
  };
}

function sanitizeTeacher(t = {}) {
  const d = DEFAULT_TEACHER;
  const ops = Array.isArray(t.enabledOps) ? t.enabledOps.filter((o) => OPS.includes(o)) : d.enabledOps;
  const opt = (v, lo, hi) => (v === null || v === undefined ? null : num(v, lo, hi, null));
  return {
    preset: oneOf(t.preset, Object.keys(PRESETS), d.preset),
    lives: Math.round(num(t.lives, 1, 10, d.lives)),
    spawnInterval: opt(t.spawnInterval, 1, 10), fallSpeed: opt(t.fallSpeed, 8, 80),
    maxNumber: opt(t.maxNumber, 5, 500), roundTarget: opt(t.roundTarget, 10, 2000),
    enabledOps: ops.length ? ops : d.enabledOps,
    hints: bool(t.hints, d.hints), practiceCount: oneOf(t.practiceCount, [10, 20], d.practiceCount),
  };
}

function sanitizeSessions(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((s) => s && typeof s === 'object').slice(-MAX_SESSIONS).map((s) => ({
    kind: oneOf(s.kind, [KIND_ARITHMETIC, KIND_COUNT], KIND_ARITHMETIC),
    date: typeof s.date === 'string' ? s.date : '', mode: String(s.mode ?? ''), topic: String(s.topic ?? ''),
    players: Number(s.players) || 1, result: String(s.result ?? ''), score: Number(s.score) || 0,
    accuracy: Number(s.accuracy) || 0, correct: Number(s.correct) || 0, attempts: Number(s.attempts) || 0,
    hints: Math.max(0, Math.round(Number(s.hints) || 0)),
  }));
}

function sanitizePracticeQuestion(q) {
  // Only arithmetic facts feed focused practice; counting groups (kind 'count') are never queued here.
  if (!q || typeof q !== 'object' || (q.kind && q.kind !== KIND_ARITHMETIC) || !OPS.includes(q.op) || !Number.isFinite(q.numericAnswer)) return null;
  const displayText = typeof q.displayText === 'string' ? q.displayText.slice(0, 80) : '';
  const factKey = typeof q.factKey === 'string' ? q.factKey.slice(0, 100) : '';
  if (!displayText || !factKey) return null;
  const rawLabel = q.factLabel ?? {};
  const factLabel = rawLabel.kind === 'table' && Number.isFinite(rawLabel.n)
    ? { kind: 'table', n: Math.round(rawLabel.n) }
    : { kind: 'expr', text: String(rawLabel.text ?? displayText).slice(0, 80) };
  const rawEx = q.explanation ?? {};
  const explanation = {
    kind: oneOf(rawEx.kind, ['add', 'sub', 'mul', 'div', 'signed'], q.op),
    a: Number.isFinite(rawEx.a) ? rawEx.a : 0,
    b: Number.isFinite(rawEx.b) ? rawEx.b : 0,
    ...(OPS.includes(rawEx.op) ? { op: rawEx.op } : {}),
  };
  return {
    op: q.op, displayText, numericAnswer: q.numericAnswer, factKey, factLabel, explanation,
    difficultyValue: Number.isFinite(q.difficultyValue) ? q.difficultyValue : Math.abs(q.numericAnswer),
    topic: oneOf(q.topic, TOPICS, 'mixed'),
  };
}

function sanitizeProgress(p = {}) {
  const questions = Array.isArray(p.practiceQuestions)
    ? p.practiceQuestions.map(sanitizePracticeQuestion).filter(Boolean).slice(-MAX_PRACTICE_QUESTIONS)
    : [];
  return { tutorialComplete: bool(p.tutorialComplete, false), practiceQuestions: questions };
}

function defaults() {
  return {
    v: VERSION, settings: sanitizeSettings(), setup: sanitizeSetup(), teacher: sanitizeTeacher(), sessions: [], progress: sanitizeProgress(),
  };
}

function migrate(d) {
  if (!d || typeof d !== 'object' || !Number.isInteger(d.v) || d.v < 1 || d.v > VERSION) return null;
  let out = { ...d };
  if (out.v === 1) out = { ...out, v: 2, progress: sanitizeProgress() };
  return out.v === VERSION ? out : null;
}

function parse(raw) {
  try {
    const d = migrate(JSON.parse(raw));
    if (!d) return defaults();
    return {
      v: VERSION, settings: sanitizeSettings(d.settings), setup: sanitizeSetup(d.setup),
      teacher: sanitizeTeacher(d.teacher), sessions: sanitizeSessions(d.sessions), progress: sanitizeProgress(d.progress),
    };
  } catch {
    return defaults();
  }
}

function createStore() {
  let data = defaults();
  let available = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) data = parse(raw);
    else if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) data.settings.reducedMotion = true;
  } catch { available = false; }

  const persist = () => {
    if (!available) return;
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { available = false; }
  };
  const listeners = new Set();
  const notify = () => listeners.forEach((fn) => fn(data));

  return {
    get settings() { return data.settings; },
    get setup() { return data.setup; },
    get teacher() { return data.teacher; },
    get sessions() { return data.sessions; },
    get progress() { return data.progress; },
    setSettings(patch) { data.settings = sanitizeSettings({ ...data.settings, ...patch }); persist(); notify(); },
    setSetup(patch) { data.setup = sanitizeSetup({ ...data.setup, ...patch }); persist(); },
    setTeacher(patch) { data.teacher = sanitizeTeacher({ ...data.teacher, ...patch }); persist(); },
    addSession(entry) {
      data.sessions = sanitizeSessions([...data.sessions, entry]);
      persist();
    },
    clearSessions() { data.sessions = []; persist(); },
    setTutorialComplete(on = true) { data.progress.tutorialComplete = !!on; persist(); },
    setPracticeQuestions(list) { data.progress.practiceQuestions = sanitizeProgress({ practiceQuestions: list }).practiceQuestions; persist(); },
    /** Adult-confirmed reset of everything stored locally. */
    resetAll() {
      data = defaults();
      try { localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
      notify();
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    get available() { return available; },
  };
}

export const storage = createStore();
export { parse as _parseForTests, defaults as _defaultsForTests };
