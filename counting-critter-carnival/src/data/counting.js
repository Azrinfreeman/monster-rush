/** Tuning for Count & Bubble. Pure data: no Phaser, no DOM. */

/** Introductory tier counts 1-5; the next tier counts 1-10. Chosen on the count setup screen. */
export const COUNT_RANGES = Object.freeze({ 5: Object.freeze({ min: 1, max: 5 }), 10: Object.freeze({ min: 1, max: 10 }) });
export const COUNT_MAX_OPTIONS = Object.freeze([5, 10]);
export const DEFAULT_COUNT_MAX = 5;

/** Nonliving carnival objects only. Animals are guides and are never countable targets. */
export const COUNT_OBJECT_TYPES = Object.freeze(['felt-star', 'fruit-token', 'paper-flower', 'floating-shape']);

/** Ten-frame tray: 5 columns x 2 rows. Items occupy distinct slots, so they never overlap. */
export const TRAY = Object.freeze({ cols: 5, rows: 2 });

/** Rules-side timing. The resolve window is derived from the bubble count; presentation fits inside it. */
export const COUNTING = Object.freeze({
  firstGroupDelay: 0.6, // seconds before the first group appears
  betweenGroupsDelay: 0.5, // empty tray after a resolution
  resolveBase: 0.9, // settle time after the last bubble leaves
  resolvePerBubble: 0.28, // stagger between bubbles
  groupsPerRound: 10,
  hintAfterWrong: 2, // consecutive wrong answers before a practice counting hint
  hintBaseSeconds: 0.7, // a hint cannot be re-triggered until the previous one has finished
  hintPerItemSeconds: 0.45,
  tutorialQuantities: Object.freeze([3]), // the guided first lesson counts three objects
});

/** Seconds a counting hint takes to play for `items` objects. */
export const hintSeconds = (items) => COUNTING.hintBaseSeconds + COUNTING.hintPerItemSeconds * items;

/** Seconds a correct answer stays in the 'resolving' phase for `bubbles` bubbles. */
export const resolveSeconds = (bubbles) => COUNTING.resolveBase + COUNTING.resolvePerBubble * bubbles;
