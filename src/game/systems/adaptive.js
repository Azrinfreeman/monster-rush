import { ADAPTIVE } from '../../data/defaults.js';

/**
 * Optional adaptive pressure. Watches recent accuracy and changes exactly ONE pressure
 * dimension at a time, with a minimum pause between changes, so there are no visible spikes.
 * Classic mode never creates one of these.
 */
export class AdaptiveTuner {
  constructor(cfg = ADAPTIVE) {
    this.cfg = cfg;
    this.samples = [];
    this.sinceChange = 0;
    this.steps = { spawn: 0, speed: 0, cap: 0, range: 0 };
    this.limits = { spawn: [-2, 2], speed: [-2, 2], cap: [-1, 1], range: [-1, 1] };
    this.easeOrder = ['speed', 'spawn', 'cap', 'range'];
    this.hardenOrder = ['spawn', 'speed', 'cap', 'range'];
  }

  get spawnMultiplier() { return 1 - 0.1 * this.steps.spawn; }
  get speedMultiplier() { return 1 + 0.08 * this.steps.speed; }
  get capDelta() { return this.steps.cap; }
  get rangeShift() { return this.steps.range; }

  record(correct) {
    this.samples.push(correct ? 1 : 0);
    if (this.samples.length > this.cfg.window) this.samples.shift();
  }

  /** Returns the dimension that changed (or null). */
  tick(dt) {
    this.sinceChange += dt;
    if (this.sinceChange < this.cfg.minSecondsBetweenChanges || this.samples.length < this.cfg.minSamples) return null;
    const acc = this.samples.reduce((a, b) => a + b, 0) / this.samples.length;
    let dir = 0;
    if (acc < this.cfg.easeBelow) dir = -1;
    else if (acc >= this.cfg.hardenAbove) dir = 1;
    if (dir === 0) return null;
    const order = dir < 0 ? this.easeOrder : this.hardenOrder;
    for (const dim of order) {
      const next = this.steps[dim] + dir;
      const [lo, hi] = this.limits[dim];
      if (next >= lo && next <= hi) {
        this.steps[dim] = next;
        this.sinceChange = 0;
        this.samples.length = 0;
        return dim;
      }
    }
    return null;
  }
}
