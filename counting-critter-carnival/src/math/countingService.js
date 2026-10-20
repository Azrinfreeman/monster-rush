import { createRng } from './seededRandom.js';
import { validateAnswer, KIND_COUNT } from './answerValidation.js';
import {
  COUNT_OBJECT_TYPES, COUNT_RANGES, DEFAULT_COUNT_MAX, TRAY,
} from '../data/counting.js';

/**
 * Pure counting-group generation. Same seed + options => same quantities, object types, ids and layout.
 *
 * Question contract (kind 'count'):
 *   { kind, id, quantity, numericAnswer (= quantity), objectType, layout: 'scatter'|'tenFrame',
 *     items: [{ id, col, row, x, y }], factKey, topic: 'counting', difficultyValue }
 * x/y are normalized 0..1 positions inside the tray. Item ids are deterministic per service:
 * `${idPrefix}${index}-${n}`, so interrupted or restarted rounds can be replayed exactly.
 * Pass `sequence: [3]` for a fixed lesson; the rng still picks object types and scatter slots.
 * There is deliberately no `op`, `displayText` or equation: counting is not an arithmetic operator
 * and nothing in the question text may reveal the answer.
 */
export function createCountingService({ seed, max = DEFAULT_COUNT_MAX, idPrefix = 'c', sequence = null } = {}) {
  const range = COUNT_RANGES[max] ?? COUNT_RANGES[DEFAULT_COUNT_MAX];
  const rng = createRng(((seed ?? 1) ^ 0x2c1b3c6d) >>> 0);
  const quantities = Array.from({ length: range.max - range.min + 1 }, (_, k) => range.min + k);
  let index = 0;
  let previous = 0;

  const slots = [];
  for (let row = 0; row < TRAY.rows; row++) for (let col = 0; col < TRAY.cols; col++) slots.push({ col, row });

  /** Ten-frame order fills the top row before the bottom row; scatter picks distinct random slots. */
  function chooseSlots(quantity, layout) {
    if (layout === 'tenFrame') return slots.slice(0, quantity);
    const pool = [...slots];
    const picked = [];
    for (let k = 0; k < quantity; k++) picked.push(pool.splice(rng.int(0, pool.length - 1), 1)[0]);
    return picked.sort((a, b) => a.row - b.row || a.col - b.col);
  }

  return {
    get max() { return range.max; },
    next() {
      // Never show the same quantity twice in a row when another is available.
      // `sequence` fixes the quantities (used by the guided tutorial) and cycles when exhausted.
      const choices = quantities.filter((q) => q !== previous);
      const quantity = sequence?.length ? sequence[index % sequence.length] : rng.pick(choices.length ? choices : quantities);
      previous = quantity;
      index += 1;
      const id = `${idPrefix}${index}`;
      const layout = quantity > TRAY.cols ? 'tenFrame' : 'scatter';
      const objectType = rng.pick(COUNT_OBJECT_TYPES);
      const items = chooseSlots(quantity, layout).map((slot, n) => ({
        id: `${id}-${n + 1}`, col: slot.col, row: slot.row,
        x: (slot.col + 0.5) / TRAY.cols, y: (slot.row + 0.5) / TRAY.rows,
      }));
      return {
        kind: KIND_COUNT, id, quantity, numericAnswer: quantity, objectType, layout, items,
        factKey: `count:${quantity}`, topic: 'counting', difficultyValue: quantity,
      };
    },
    validate: validateAnswer,
  };
}
