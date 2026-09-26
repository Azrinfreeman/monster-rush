import { POINTS_PER_LEVEL } from '../data/defaults.js';

export const levelForScore = (score) => 1 + Math.floor(score / POINTS_PER_LEVEL);

/** Every level shortens the spawn interval by `spawnStep`, never below the profile minimum. */
export const spawnIntervalFor = (profile, level) =>
  Math.max(profile.minimumSpawnInterval, profile.initialSpawnInterval - profile.spawnStep * (level - 1));

/** Fall speed grows with level but is capped so it never becomes unplayable. */
export const fallSpeedFor = (profile, level) =>
  Math.min(profile.baseFallSpeed * 1.8, profile.baseFallSpeed + profile.speedStep * (level - 1));
