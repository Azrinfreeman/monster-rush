/** Single data layer for tuning. Nothing else in the game should hard-code these numbers. */
export const BASE_POINTS = 10;
export const POINTS_PER_LEVEL = 50;
export const STARTING_HEARTS = 3;
export const MAX_ENTRY_DIGITS = 5;
export const SCORE_TARGETS = Object.freeze({ quick: 100, standard: 250, long: 500 });

/** Logical Phaser canvas size. CSS scales it with Scale.FIT; coordinates never change. */
export const GAME_W = 1280;
export const GAME_H = 580;
export const SPAWN_Y = 160; // room above for the equation label; top 56px is the DOM HUD strip
export const DEFENSE_Y = 500;
export const DANGER_Y = 400;

/** Reading time and crowd limits apply even to fast/adaptive classroom presets. */
export const QUESTION_PACING = Object.freeze({
  extraSpawnSeconds: 1.5, minimumSpawnSeconds: 3.5,
  answerDelaySeconds: 1.2, maxActive: 2, practiceMaxActive: 1,
  spawnClearanceY: 220, personalSpaceY: 220,
});

/** Horizontal roaming is normalized to one player's arena (0 = left, 1 = right). */
export const WANDER = Object.freeze({
  speedMin: 0.09, speedMax: 0.16, bossSpeedFactor: 0.7,
  acceleration: 0.45, bossAcceleration: 0.32,
  targetSecondsMin: 1.4, targetSecondsMax: 3.0,
  minimumTargetDelta: 0.1, targetEpsilon: 0.018, bossInset: 0.04,
  separationY: 220, separationStrength: 0.35,
});

export const WANDER_LAYOUT = Object.freeze({
  1: Object.freeze({ bounds: Object.freeze([0.08, 0.92]), separationX: 0.17 }),
  2: Object.freeze({ bounds: Object.freeze([0.15, 0.85]), separationX: 0.30 }),
  4: Object.freeze({ bounds: Object.freeze([0.24, 0.76]), separationX: 0.48 }),
});

export const DIFFICULTY_PROFILES = Object.freeze({
  easy: { initialSpawnInterval: 4.0, minimumSpawnInterval: 2.4, spawnStep: 0.2, baseFallSpeed: 22, speedStep: 1.0, maxActiveEnemies: 3 },
  medium: { initialSpawnInterval: 3.0, minimumSpawnInterval: 1.6, spawnStep: 0.2, baseFallSpeed: 30, speedStep: 1.5, maxActiveEnemies: 4 },
  hard: { initialSpawnInterval: 2.0, minimumSpawnInterval: 1.0, spawnStep: 0.2, baseFallSpeed: 40, speedStep: 2.0, maxActiveEnemies: 6 },
});

export const ADAPTIVE = Object.freeze({ window: 6, minSamples: 4, easeBelow: 0.6, hardenAbove: 0.9, minSecondsBetweenChanges: 6 });

export const POWERUPS = Object.freeze({ slowTimeAt: 5, slowTimeSeconds: 5, slowTimeFactor: 0.5, shieldAt: 10 });

export const WAVES = Object.freeze({ size: 6, breakSeconds: 2, bossEvery: 3, bossSpeedFactor: 0.75 });

export const PRESETS = Object.freeze({
  calm: { lives: 5, spawnInterval: 5, fallSpeed: 18, maxNumber: null },
  classroom: { lives: 3, spawnInterval: null, fallSpeed: null, maxNumber: null },
  fast: { lives: 2, spawnInterval: 2, fallSpeed: 45, maxNumber: null },
  custom: {},
});

export const DEFAULT_SETTINGS = Object.freeze({
  musicOn: true, sfxOn: true, musicVolume: 0.5, sfxVolume: 0.8,
  shake: true, particles: true, haptics: true,
  highContrast: false, reducedMotion: false, textScale: 1, readAloud: false,
});

export const DEFAULT_SETUP = Object.freeze({
  players: 1, mode: 'classic', difficulty: 'medium', target: 100,
  topic: 'addition', band: 'explorer', practiceCount: 10, focusedPractice: false,
});

export const DEFAULT_TEACHER = Object.freeze({
  preset: 'classroom', lives: 3, spawnInterval: null, fallSpeed: null, maxNumber: null,
  enabledOps: ['add', 'sub', 'mul', 'div'], hints: true, practiceCount: 10, roundTarget: null,
});

/** Clamp and validate a difficulty profile; warn during development instead of crashing. */
export function sanitizeProfile(p) {
  const clamp = (v, lo, hi, fb) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fb);
  const out = {
    initialSpawnInterval: clamp(p.initialSpawnInterval, 0.5, 20, 3),
    minimumSpawnInterval: clamp(p.minimumSpawnInterval, 0.4, 20, 1.5),
    spawnStep: clamp(p.spawnStep, 0, 2, 0.2),
    baseFallSpeed: clamp(p.baseFallSpeed, 5, 120, 30),
    speedStep: clamp(p.speedStep, 0, 10, 1.5),
    maxActiveEnemies: Math.round(clamp(p.maxActiveEnemies, 1, 10, 3)),
  };
  if (out.minimumSpawnInterval > out.initialSpawnInterval) out.minimumSpawnInterval = out.initialSpawnInterval;
  if (import.meta.env?.DEV) {
    for (const k of Object.keys(out)) if (out[k] !== p[k]) console.warn(`[config] profile.${k} adjusted to`, out[k]);
  }
  return out;
}

/** Build the effective profile: chosen difficulty plus teacher overrides. */
export function buildProfile(difficulty, teacher = DEFAULT_TEACHER) {
  const base = { ...(DIFFICULTY_PROFILES[difficulty] ?? DIFFICULTY_PROFILES.medium) };
  if (teacher.spawnInterval) {
    base.initialSpawnInterval = teacher.spawnInterval;
    base.minimumSpawnInterval = Math.min(base.minimumSpawnInterval, teacher.spawnInterval);
  }
  if (teacher.fallSpeed) base.baseFallSpeed = teacher.fallSpeed;
  return sanitizeProfile(base);
}
