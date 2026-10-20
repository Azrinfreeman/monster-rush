/** Reduced motion is on when the saved setting OR the operating-system preference asks for it. */
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export const prefersReducedMotion = () => !!globalThis.matchMedia?.(REDUCED_MOTION_QUERY).matches;

/**
 * Settings as the game should see them. When only the OS asks for reduced motion this returns a copy with
 * `reducedMotion: true` (the saved setting is never modified); otherwise it returns the stored object itself.
 */
export const effectiveSettings = (settings, osReduced = prefersReducedMotion()) =>
  (osReduced && !settings.reducedMotion ? { ...settings, reducedMotion: true } : settings);
