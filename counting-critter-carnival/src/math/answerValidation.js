export const KIND_ARITHMETIC = 'arithmetic';
export const KIND_COUNT = 'count';

/** Arithmetic questions predate `kind`; a missing kind means arithmetic. */
export const questionKind = (q) => q?.kind ?? KIND_ARITHMETIC;

/**
 * One validation entry point for every question kind. Unknown kinds never validate.
 * Count questions accept positive integers only: zero and negatives are always wrong.
 */
export function validateAnswer(question, value) {
  if (!question || typeof value !== 'number' || !Number.isFinite(value)) return false;
  switch (questionKind(question)) {
    case KIND_COUNT: return Number.isInteger(value) && value >= 1 && value === question.quantity;
    case KIND_ARITHMETIC: return question.numericAnswer === value;
    default: return false;
  }
}
