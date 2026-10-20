/** Minimal object pool: reuse creatures, projectiles, particles and floating text. */
export class PoolService {
  constructor(factory, onAcquire = () => {}, onRelease = () => {}) {
    this.factory = factory;
    this.onAcquire = onAcquire;
    this.onRelease = onRelease;
    this.free = [];
    this.created = 0;
  }

  acquire() {
    let o = this.free.pop();
    if (!o) { o = this.factory(); this.created += 1; }
    this.onAcquire(o);
    return o;
  }

  release(o) {
    this.onRelease(o);
    this.free.push(o);
  }
}
