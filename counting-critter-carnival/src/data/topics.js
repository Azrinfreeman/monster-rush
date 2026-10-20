export const TOPICS = Object.freeze(['addition', 'subtraction', 'multiplication', 'division', 'mixed', 'signed']);
export const OPS = Object.freeze(['add', 'sub', 'mul', 'div']);
export const DIFFICULTIES = Object.freeze(['easy', 'medium', 'hard']);
export const GRADE_BANDS = Object.freeze(['starter', 'explorer', 'challenger']);

export const TOPIC_OPS = Object.freeze({
  addition: ['add'],
  subtraction: ['sub'],
  multiplication: ['mul'],
  division: ['div'],
  mixed: ['add', 'sub', 'mul', 'div'],
  signed: ['add', 'sub', 'mul'],
});

/**
 * Number ranges per grade band and difficulty.
 * addMax: largest total (addition) or minuend (subtraction).
 * families: allowed multiplication/division factor families. mulMax: largest partner factor.
 * signedMax: largest absolute operand for signed-integer questions.
 */
export const RANGE_TABLE = Object.freeze({
  starter: {
    easy: { addMax: 10, families: [2, 5, 10], mulMax: 10, signedMax: 3 },
    medium: { addMax: 10, families: [2, 3, 5, 10], mulMax: 10, signedMax: 5 },
    hard: { addMax: 20, families: [2, 3, 4, 5, 10], mulMax: 10, signedMax: 8 },
  },
  explorer: {
    easy: { addMax: 20, families: [2, 3, 4, 5, 10], mulMax: 10, signedMax: 5 },
    medium: { addMax: 50, families: [2, 3, 4, 5, 6, 7, 8, 9, 10], mulMax: 10, signedMax: 10 },
    hard: { addMax: 100, families: [2, 3, 4, 5, 6, 7, 8, 9, 10], mulMax: 10, signedMax: 15 },
  },
  challenger: {
    easy: { addMax: 100, families: [2, 3, 4, 5, 6, 7, 8, 9, 10], mulMax: 10, signedMax: 10 },
    medium: { addMax: 200, families: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], mulMax: 12, signedMax: 20 },
    hard: { addMax: 500, families: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], mulMax: 12, signedMax: 30 },
  },
});
