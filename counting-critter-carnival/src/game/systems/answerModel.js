import { MAX_ENTRY_DIGITS } from '../../data/defaults.js';

/**
 * Signed numeric input for one player. Max five digits plus an optional leading minus;
 * no embedded minus. Empty and lone-minus submissions do nothing.
 */
export class AnswerModel {
  constructor(maxDigits = MAX_ENTRY_DIGITS) {
    this.maxDigits = maxDigits;
    this.text = '';
  }

  get negative() { return this.text.startsWith('-'); }
  get digits() { return this.negative ? this.text.slice(1) : this.text; }

  pressDigit(d) {
    if (!Number.isInteger(d) || d < 0 || d > 9) return this.text;
    if (this.digits === '0') {
      this.text = (this.negative ? '-' : '') + String(d);
    } else if (this.digits.length < this.maxDigits) {
      this.text += String(d);
    }
    return this.text;
  }

  toggleNegative() {
    this.text = this.negative ? this.text.slice(1) : `-${this.text}`;
    return this.text;
  }

  backspace() {
    this.text = this.text.slice(0, -1);
    return this.text;
  }

  clear() { this.text = ''; return this.text; }

  /** Returns the numeric answer, or null if the entry is empty / a lone minus. */
  get value() {
    if (this.digits.length === 0) return null;
    return Number(this.text);
  }

  /** Fire: returns the value (or null for nothing to submit) and clears after a real submission. */
  submit() {
    const v = this.value;
    if (v === null) return null;
    this.text = '';
    return v;
  }
}
