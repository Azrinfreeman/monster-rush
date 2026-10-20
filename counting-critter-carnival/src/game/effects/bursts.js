import { PoolService } from '../systems/poolService.js';
import { FONT } from '../fontStack.js';
import { GAME_H } from '../../data/defaults.js';

const CONFETTI_COLORS = [0xff9e2c, 0x9dff5c, 0xc77dff, 0xffd166, 0xffffff];

/** Pooled particle bursts, confetti and floating score text. All limited and reused. */
export class Effects {
  constructor(scene, session) {
    this.scene = scene;
    this.session = session;
    this.dots = new PoolService(
      () => scene.add.circle(0, 0, 5, 0xffffff).setDepth(50).setVisible(false),
      (o) => o.setVisible(true).setAlpha(1).setScale(1),
      (o) => { o.setVisible(false); scene.tweens.killTweensOf(o); },
    );
    this.bits = new PoolService(
      () => scene.add.rectangle(0, 0, 10, 6, 0xffffff).setDepth(50).setVisible(false),
      (o) => o.setVisible(true).setAlpha(1).setScale(1).setAngle(0),
      (o) => { o.setVisible(false); scene.tweens.killTweensOf(o); },
    );
    this.texts = new PoolService(
      () => scene.add.text(0, 0, '', {
        fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: '#ffffff', stroke: '#0b1b33', strokeThickness: 5, resolution: 2,
      }).setOrigin(0.5).setDepth(60).setVisible(false),
      (o) => o.setVisible(true).setAlpha(1),
      (o) => { o.setVisible(false); scene.tweens.killTweensOf(o); },
    );
    this.flashes = new PoolService(
      () => scene.add.circle(0, 0, 12, 0xffffff, 0.25).setStrokeStyle(3, 0xffffff, 1).setDepth(54).setVisible(false),
      (o) => o.setVisible(true).setAlpha(1).setScale(1),
      (o) => { o.setVisible(false); scene.tweens.killTweensOf(o); },
    );
    this.active = 0;
  }

  get particlesOn() {
    const s = this.session.settings;
    return s.particles && !s.reducedMotion;
  }

  burst(x, y, color = 0x06d6a0, count = 12) {
    if (!this.particlesOn || this.active > 90) return;
    for (let i = 0; i < count; i++) {
      const d = this.dots.acquire();
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const dist = 40 + Math.random() * 50;
      d.setPosition(x, y).setFillStyle(i % 3 === 0 ? 0xffffff : color);
      this.active++;
      this.scene.tweens.add({
        targets: d, x: x + Math.cos(a) * dist, y: y + Math.sin(a) * dist, alpha: 0, scale: 0.2,
        duration: 420, ease: 'Cubic.easeOut',
        onComplete: () => { this.active--; this.dots.release(d); },
      });
    }
  }

  /** Essential hit cue: remains visible when decorative particles are disabled. */
  flash(x, y, color = 0xffffff, strong = false) {
    const f = this.flashes.acquire();
    const still = this.session.settings.reducedMotion;
    const startScale = strong ? 1.3 : 0.75;
    f.setPosition(x, y).setFillStyle(color, 0.28).setStrokeStyle(3, color, 1).setScale(startScale);
    this.scene.tweens.add({
      targets: f,
      alpha: 0,
      ...(!still && { scale: strong ? 2.6 : 1.7 }),
      duration: still ? 90 : 160,
      ease: 'Cubic.easeOut',
      onComplete: () => this.flashes.release(f),
    });
  }

  confetti(x0, width, count = 40, y0 = 0, height = GAME_H) {
    if (!this.particlesOn) return;
    for (let i = 0; i < count && this.active < 140; i++) {
      const b = this.bits.acquire();
      const x = x0 + Math.random() * width;
      b.setPosition(x, y0 - 10).setFillStyle(CONFETTI_COLORS[i % CONFETTI_COLORS.length]).setAngle(Math.random() * 360);
      this.active++;
      this.scene.tweens.add({
        targets: b, y: y0 + height + 10, x: x + (Math.random() - 0.5) * 120, angle: b.angle + 360, alpha: 0.9,
        duration: 1400 + Math.random() * 1200, delay: Math.random() * 500, ease: 'Sine.easeIn',
        onComplete: () => { this.active--; this.bits.release(b); },
      });
    }
  }

  floatText(x, y, str, color = '#ffffff') {
    const t = this.texts.acquire();
    t.setText(str).setColor(color).setPosition(x, y);
    const rise = this.session.settings.reducedMotion ? 0 : 50;
    this.scene.tweens.add({
      targets: t, y: y - rise, alpha: 0, duration: 800, ease: 'Cubic.easeOut',
      onComplete: () => this.texts.release(t),
    });
  }
}
