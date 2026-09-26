import { createRng } from './seededRandom.js';
import { GENERATORS, genSigned, resolveRanges } from './generators.js';
import { TOPIC_OPS } from '../data/topics.js';

/**
 * Deterministic operation order. Two players can share one sequence so each
 * question index has the same operation on both sides (fair pairing).
 */
export function createOpSequence(seed, topic, enabledOps = null) {
  const rng = createRng((seed ^ 0x9e3779b9) >>> 0);
  let ops = TOPIC_OPS[topic] ?? TOPIC_OPS.addition;
  if (topic === 'mixed' && enabledOps?.length) ops = enabledOps;
  const cache = [];
  return {
    ops,
    get(index) {
      while (cache.length <= index) {
        if (ops.length === 1) { cache.push(ops[0]); continue; }
        // Avoid three of the same operator in a row.
        let op = rng.pick(ops);
        const n = cache.length;
        if (n >= 2 && cache[n - 1] === op && cache[n - 2] === op) {
          op = rng.pick(ops.filter((o) => o !== op));
        }
        cache.push(op);
      }
      return cache[index];
    },
  };
}

let idCounter = 0;

/** Pure question generation and validation: no Phaser and no DOM. */
export function createQuestionService({
  seed, topic = 'addition', band = 'explorer', difficulty = 'medium',
  maxNumber = null, enabledOps = null, opSequence = null, idPrefix = 'q',
}) {
  const rng = createRng(seed);
  const seq = opSequence ?? createOpSequence(seed, topic, enabledOps);
  let index = 0;
  let currentDifficulty = difficulty;

  function generateOne() {
    const r = resolveRanges(band, currentDifficulty, maxNumber);
    const op = seq.get(index++);
    const q = topic === 'signed' ? genSigned(rng, r, op) : GENERATORS[op](rng, r);
    q.id = `${idPrefix}${++idCounter}`;
    q.topic = topic;
    return q;
  }

  return {
    /** avoidTexts: expressions already on screen, avoided when practical. */
    next(avoidTexts = []) {
      let q = generateOne();
      for (let tries = 0; tries < 8 && avoidTexts.includes(q.displayText); tries++) {
        index--; // retry the same operation slot to keep pairing aligned
        q = generateOne();
      }
      return q;
    },
    setDifficulty(d) { currentDifficulty = d; },
    get difficulty() { return currentDifficulty; },
    validate: (q, value) => q.numericAnswer === value,
  };
}

/** Two services sharing one operation sequence: comparable content for both players. */
export function createPairedServices(config, seed) {
  const seq = createOpSequence(seed, config.topic, config.enabledOps);
  return [0, 1].map((i) => createQuestionService({
    ...config, seed: (seed + i * 7919) >>> 0, opSequence: seq, idPrefix: `p${i}q`,
  }));
}
