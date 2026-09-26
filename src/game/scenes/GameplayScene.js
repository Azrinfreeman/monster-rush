import Phaser from 'phaser';
import { CreatureView } from '../entities/CreatureView.js';
import { Effects } from '../effects/bursts.js';
import { PoolService } from '../systems/poolService.js';
import { DEFENSE_Y, GAME_H, GAME_W } from '../../data/defaults.js';

const lerpColor = (a, b, t) => Phaser.Display.Color.Interpolate.ColorWithColor(
  Phaser.Display.Color.IntegerToColor(a), Phaser.Display.Color.IntegerToColor(b), 100, Math.round(t * 100));
const toInt = (c) => Phaser.Display.Color.GetColor(c.r, c.g, c.b);

/** Renders every player's arena. All rules live in RoundController; this scene only draws them. */
export class GameplayScene extends Phaser.Scene {
  constructor() { super('Gameplay'); }

  create() {
    this.session = this.registry.get('session');
    const s = this.session;
    this.players = s.playerCount;
    this.arenaW = GAME_W / this.players;
    this.lanes = this.players === 1 ? 5 : 3;
    this.maxLabelW = this.players === 1 ? 230 : 196;
    this.frameNo = 0;
    this.highContrast = s.settings.highContrast;

    this.drawBackground();
    this.fx = new Effects(this, s);
    this.creatures = new PoolService(
      () => new CreatureView(this),
      () => {},
      (v) => v.hide(),
    );
    this.views = Array.from({ length: this.players }, () => new Map());
    this.projectiles = new PoolService(
      () => this.add.circle(0, 0, 11, 0xffd166).setStrokeStyle(3, 0xffffff).setDepth(40).setVisible(false),
      (o) => o.setVisible(true).setAlpha(1).setScale(1),
      (o) => { o.setVisible(false); this.tweens.killTweensOf(o); },
    );
    this.edgeFlashes = [];
    for (let i = 0; i < this.players; i++) {
      const r = this.add.rectangle(this.arenaX(i) + this.arenaW / 2, GAME_H / 2, this.arenaW - 6, GAME_H - 6)
        .setStrokeStyle(10, 0xff6b6b).setDepth(70).setAlpha(0);
      this.edgeFlashes.push(r);
    }
    this.syncFns = this.views.map((map, i) => (view, id) => {
      if (view.stamp !== this.frameNo) { map.delete(id); this.creatures.release(view); }
    });
    s.attachScene(this);
    this.events.on('shutdown', () => s.detachScene(this));
  }

  /** Larger equations when the canvas is displayed small (short phone screens). */
  labelBoost() {
    const k = this.scale.displayScale?.x || 1;
    return Math.min(1.5, Math.max(1, 0.62 * k)); // displayScale = game units per screen px
  }

  arenaX(i) { return i * this.arenaW; }

  laneX(i, lane) {
    const margin = this.players === 1 ? 150 : 100;
    const span = this.arenaW - margin * 2;
    return this.arenaX(i) + margin + (span * lane) / (this.lanes - 1);
  }

  cannonPos(i) { return { x: this.arenaX(i) + this.arenaW / 2, y: DEFENSE_Y + 36 }; }

  /** Halloween graveyard: dusk sky, harvest moon, dead trees, tombstones, fog, bats, and a pumpkin-lit wall. */
  drawBackground() {
    const hc = this.highContrast;
    const still = this.session.settings.reducedMotion;
    const sky = this.add.graphics().setDepth(-10);
    const land = this.add.graphics().setDepth(-5);
    const prop = (key, x, y, w, h, origin = [0.5, 1]) => this.add.image(x, y, key).setDisplaySize(w, h).setOrigin(origin[0], origin[1]);
    for (let i = 0; i < this.players; i++) {
      const x0 = this.arenaX(i);
      const W = this.arenaW;
      const bands = 36;
      for (let k = 0; k < bands; k++) {
        const t = k / (bands - 1);
        const c = hc ? 0x000000 : toInt(t < 0.62 ? lerpColor(0x120a2a, 0x3b1455, t / 0.62) : lerpColor(0x3b1455, 0x8a3a22, (t - 0.62) / 0.38));
        sky.fillStyle(c, 1);
        sky.fillRect(x0, (DEFENSE_Y / bands) * k, W, DEFENSE_Y / bands + 1);
      }
      if (!hc) {
        sky.fillStyle(0xffffff, 0.7);
        for (let k = 0; k < 30; k++) sky.fillCircle(x0 + ((k * 137) % W), 70 + ((k * 89) % 220), k % 5 === 0 ? 2.4 : 1.4);
        prop('moon', x0 + W - 100, 108, 130, 130, [0.5, 0.5]).setDepth(-8);
        prop('tree', x0 + 46, DEFENSE_Y + 4, 124, 161).setDepth(-7).setAlpha(0.95);
        prop('tree', x0 + W - 44, DEFENSE_Y + 4, 110, 143).setDepth(-7).setFlipX(true).setAlpha(0.95);
        [[0.2, 'tomb1'], [0.34, 'tomb2'], [0.66, 'tomb1'], [0.79, 'tomb2']].forEach(([f, key]) => {
          prop(key, x0 + W * f, DEFENSE_Y + 6, 46, 60).setDepth(-6);
        });
        for (let k = 0; k < 2; k++) {
          const fog = this.add.ellipse(x0 + W * (0.3 + k * 0.4), DEFENSE_Y - 4, 380, 46, 0xc9b8ff, 0.11).setDepth(-4);
          if (!still) this.tweens.add({ targets: fog, x: fog.x + 70, duration: 7000 + k * 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        }
        if (!still) {
          const count = this.players === 1 ? 3 : 2;
          for (let k = 0; k < count; k++) {
            const bat = prop('bat', x0 - 40, 0, 46, 23, [0.5, 0.5]).setDepth(-2);
            const y0 = 78 + k * 26;
            bat.y = y0;
            const sy = bat.scaleY;
            this.tweens.add({ targets: bat, scaleY: sy * 0.5, duration: 130 + k * 25, yoyo: true, repeat: -1 });
            this.tweens.add({ targets: bat, y: y0 + 16, duration: 1900 + k * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
            this.tweens.add({ targets: bat, x: x0 + W + 40, duration: 13000 + k * 3500, delay: k * 3000, repeat: -1 });
          }
        }
      }
      // ground, stone wall and glowing defense line
      land.fillStyle(hc ? 0x111111 : 0x1c1830, 1);
      land.fillRect(x0, DEFENSE_Y, W, GAME_H - DEFENSE_Y);
      land.fillStyle(hc ? 0x222222 : 0x2f5d3a, 1);
      land.fillRect(x0, DEFENSE_Y, W, 6);
      land.fillStyle(hc ? 0x333333 : 0x5b4f7a, 1);
      land.fillRect(x0, DEFENSE_Y + 8, W, 28);
      for (let m = 0; m < W; m += 44) land.fillRect(x0 + m + 6, DEFENSE_Y - 6, 26, 16);
      land.lineStyle(2, hc ? 0x000000 : 0x3f3559, 1);
      land.lineBetween(x0, DEFENSE_Y + 22, x0 + W, DEFENSE_Y + 22);
      for (let m = 0; m < W; m += 30) {
        land.lineBetween(x0 + m, DEFENSE_Y + 8, x0 + m, DEFENSE_Y + 22);
        land.lineBetween(x0 + m + 15, DEFENSE_Y + 22, x0 + m + 15, DEFENSE_Y + 36);
      }
      land.fillStyle(hc ? 0xffffff : 0xff9e2c, 1);
      for (let m = 0; m < W; m += 28) land.fillRect(x0 + m + 4, DEFENSE_Y + 2, 16, 4);
      if (!hc) {
        (this.players === 1 ? [0.08, 0.92, 0.3, 0.7] : [0.1, 0.9]).forEach((f, k) => {
          const pk = prop('pumpkin', x0 + W * f, DEFENSE_Y + 34, 44, 40).setDepth(-3);
          if (!still) this.tweens.add({ targets: pk, alpha: 0.78, duration: 500 + k * 170, yoyo: true, repeat: -1 });
        });
      }
      // cannon
      const c = this.cannonPos(i);
      land.fillStyle(hc ? 0xffffff : 0x3a3355, 1);
      land.fillRoundedRect(c.x - 12, c.y - 44, 24, 40, 6);
      land.fillStyle(hc ? 0xffffff : 0x2b2540, 1);
      land.fillCircle(c.x, c.y, 26);
      land.fillStyle(0xff9e2c, 1);
      land.fillCircle(c.x, c.y, 10);
    }
    if (this.players === 2) {
      land.fillStyle(hc ? 0xffffff : 0xff9e2c, 1);
      land.fillRect(GAME_W / 2 - 3, 0, 6, GAME_H);
    }
  }

  update(_time, delta) {
    const s = this.session;
    if (!s || s.destroyed) return;
    s.tick(Math.min(delta, 100) / 1000);
    this.frameNo++;
    const sway = !s.settings.reducedMotion;
    const t = this.time.now / 1000;
    for (let i = 0; i < this.players; i++) {
      const round = s.rounds[i];
      const map = this.views[i];
      for (let k = 0; k < round.enemies.length; k++) {
        const e = round.enemies[k];
        let v = map.get(e.id);
        if (!v) {
          v = this.creatures.acquire();
          v.attach(e.id, e.boss, this.maxLabelW, this.highContrast);
          map.set(e.id, v);
        }
        v.stamp = this.frameNo;
        if (v.qid !== e.question.id) v.setQuestion(e.question, e.stage, e.questions.length, this.labelBoost());
        v.setDanger(e.danger);
        v.animate(t, sway && !e.waiting);
        v.setPosition(this.laneX(i, e.lane) + (sway ? Math.sin(t * 2 + e.id) * 6 : 0), e.y);
      }
      map.forEach(this.syncFns[i]);
    }
  }

  // ---- effects triggered by the session ------------------------------------------------------
  launch(i, tx, ty, done) {
    const p = this.projectiles.acquire();
    const c = this.cannonPos(i);
    p.setPosition(c.x, c.y - 30);
    if (this.session.settings.reducedMotion) {
      this.projectiles.release(p);
      done();
      return;
    }
    this.tweens.add({
      targets: p, x: tx, y: ty, duration: 130, ease: 'Quad.easeIn',
      onComplete: () => { this.projectiles.release(p); done(); },
    });
  }

  /** enemy snapshot from a 'hit' event. */
  onHit(i, snap, destroyed) {
    const map = this.views[i];
    const view = map.get(snap.id);
    const tx = this.laneX(i, snap.lane);
    const ty = snap.y;
    if (destroyed && view) map.delete(snap.id); // detach so sync does not recycle it early
    this.launch(i, tx, ty, () => {
      this.fx.burst(tx, ty, 0x9dff5c, destroyed ? 16 : 8);
      this.fx.floatText(tx, ty - 80, '+10', '#B6FF7A');
      if (!view) return;
      if (destroyed) {
        if (this.session.settings.reducedMotion) { this.creatures.release(view); return; }
        this.tweens.add({
          targets: view.root, scale: 1.5, alpha: 0, duration: 220, ease: 'Back.easeOut',
          onComplete: () => this.creatures.release(view),
        });
      } else {
        this.tweens.add({ targets: view.root, alpha: 0.4, yoyo: true, duration: 90 });
      }
    });
  }

  onEscape(i, snap) {
    const map = this.views[i];
    const view = map.get(snap.id);
    if (view) {
      map.delete(snap.id);
      if (this.session.settings.reducedMotion) this.creatures.release(view);
      else {
        this.tweens.add({
          targets: view.root, y: view.root.y + 50, alpha: 0, scale: 0.6, duration: 380, ease: 'Sine.easeIn',
          onComplete: () => this.creatures.release(view),
        });
      }
    }
    const flash = this.edgeFlashes[i];
    this.tweens.killTweensOf(flash);
    flash.setAlpha(0.9);
    this.tweens.add({ targets: flash, alpha: 0, duration: 600 });
    const s = this.session.settings;
    if (s.shake && !s.reducedMotion) this.cameras.main.shake(140, 0.004);
  }

  onMilestone(i, text) {
    const x = this.arenaX(i) + this.arenaW / 2;
    this.fx.burst(x, 200, 0xffd166, 18);
    this.fx.floatText(x, 170, text, '#FFE08A');
  }

  celebrate(i) {
    this.fx.confetti(this.arenaX(i), this.arenaW, 45);
  }

  pauseVisuals() { this.tweens.pauseAll(); }
  resumeVisuals() { this.tweens.resumeAll(); }
}
