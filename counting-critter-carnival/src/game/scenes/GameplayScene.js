import Phaser from 'phaser';
import { CreatureView } from '../entities/CreatureView.js';
import { Effects } from '../effects/bursts.js';
import { PoolService } from '../systems/poolService.js';
import { DEFENSE_Y, GAME_H, GAME_W, SPAWN_Y } from '../../data/defaults.js';
import { drawGraveyardBackdrop } from '../background/GraveyardBackdrop.js';
import { CountingLayer, drawCountingPlaceholderBackdrop } from './CountingLayer.js';

const PROJECTILE_LENGTH = 38;
const PROJECTILE_COLORS = [
  { glow: 0xffc45c, edge: 0xff7a1a },
  { glow: 0xffed8a, edge: 0xd99521 },
  { glow: 0x65e5ff, edge: 0x287fc4 },
  { glow: 0xf2a2ff, edge: 0x9a48d0 },
];

function makeProjectile(scene) {
  const glow = scene.add.ellipse(0, 0, 50, 50, 0xbcebd5, 0.18);
  const tail = scene.add.ellipse(6, 9, 14, 5, 0xd9c7f3, 0.55);
  const shell = scene.add.ellipse(0, 0, 36, 36, 0xddf4ff, 0.6).setStrokeStyle(2, 0x176b60);
  const core = scene.add.ellipse(-6, -9, 9, 5, 0xffffff, 1);
  const bolt = scene.add.container(0, 0, [glow, tail, shell, core]);
  bolt.setName('answer-projectile').setDepth(55).setVisible(false);
  bolt.parts = { glow, tail, shell, core };
  return bolt;
}

/** Renders every player's arena. All rules live in RoundController; this scene only draws them. */
export class GameplayScene extends Phaser.Scene {
  constructor() { super('Gameplay'); }

  create() {
    this.session = this.registry.get('session');
    const s = this.session;
    this.players = s.playerCount;
    this.fourPlayer = this.players === 4;
    this.arenaW = GAME_W / this.players;
    this.lanes = this.players === 1 ? 5 : 3;
    this.maxLabelW = this.players === 1 ? 230 : (this.fourPlayer ? 190 : 196);
    this.frameNo = 0;
    this.highContrast = s.settings.highContrast;

    this.drawBackground();
    this.fx = new Effects(this, s);
    this.counting = s.kind === 'count' ? new CountingLayer(this, s) : null; // Count & Bubble tray and bubbles
    this.creatures = new PoolService(
      () => new CreatureView(this),
      () => {},
      (v) => v.hide(),
    );
    this.views = Array.from({ length: this.players }, () => new Map());
    this.projectiles = new PoolService(
      () => makeProjectile(this),
      (o) => o.setVisible(true).setAlpha(1).setScale(1).setRotation(0),
      (o) => { o.setVisible(false); this.tweens.killTweensOf(o); },
    );
    this.edgeFlashes = [];
    for (let i = 0; i < this.players; i++) {
      const v = this.viewport(i);
      const r = this.add.rectangle(v.x + v.w / 2, v.y + v.h / 2, v.w - 6, v.h - 6)
        .setStrokeStyle(10, 0xd9b779).setDepth(70).setAlpha(0);
      this.edgeFlashes.push(r);
    }
    this.syncFns = this.views.map((map, i) => (view, id) => {
      if (view.stamp !== this.frameNo) { map.delete(id); this.creatures.release(view); }
    });
    s.attachScene(this);
    this.events.on('shutdown', () => { this.counting?.destroy(); s.detachScene(this); });
  }

  /** Larger equations when the canvas is displayed small (short phone screens). */
  labelBoost() {
    const k = this.scale.displayScale?.x || 1;
    return Math.min(1.8, Math.max(1, 0.62 * k) * this.session.settings.textScale); // displayScale = game units per screen px
  }

  viewport(i) {
    if (this.fourPlayer) {
      return {
        x: i * (GAME_W / 4), y: 0,
        w: GAME_W / 4, h: GAME_H, scale: 1, localW: GAME_W / 4,
      };
    }
    return { x: i * this.arenaW, y: 0, w: this.arenaW, h: GAME_H, scale: 1, localW: this.arenaW };
  }

  arenaX(i) { return this.viewport(i).x; }

  toWorld(i, x, y) {
    const v = this.viewport(i);
    return { x: v.x + x * v.scale, y: v.y + y * v.scale };
  }

  laneX(i, lane) {
    const v = this.viewport(i);
    const margin = this.players === 1 ? 150 : (this.fourPlayer ? 52 : 100);
    const span = v.localW - margin * 2;
    return this.toWorld(i, margin + (span * lane) / (this.lanes - 1), 0).x;
  }

  enemyX(i, normalizedX, lane = 0) {
    if (!Number.isFinite(normalizedX)) return this.laneX(i, lane);
    const v = this.viewport(i);
    return this.toWorld(i, v.localW * Math.max(0, Math.min(1, normalizedX)), 0).x;
  }

  cannonPos(i) {
    const v = this.viewport(i);
    return this.toWorld(i, v.localW / 2, DEFENSE_Y + 36);
  }

  /** Map rule-space progress onto an overhead lane while keeping each zombie a stable size. */
  creaturePose(i, ruleY, view) {
    const progress = Math.max(0, Math.min(1, (ruleY - SPAWN_Y) / (DEFENSE_Y - SPAWN_Y)));
    const scale = this.viewport(i).scale * (this.fourPlayer ? 0.72 : 0.84);
    const shadowOffset = view?.shadow?.y ?? 60;
    const startY = this.fourPlayer ? 152 : 166;
    const endY = DEFENSE_Y - 5 - shadowOffset * scale;
    const y = startY + (endY - startY) * progress;
    return {
      y,
      groundY: y + shadowOffset * scale,
      scale,
      depth: 10 + Math.round(progress * 24),
    };
  }

  /** Top-down graveyard board with per-player defense segments. */
  drawBackground() {
    if (this.session.kind === 'count') { drawCountingPlaceholderBackdrop(this); return; }
    this.backdrop = drawGraveyardBackdrop(this);
  }

  update(_time, delta) {
    const s = this.session;
    if (!s || s.destroyed) return;
    s.tick(Math.min(delta, 100) / 1000);
    this.frameNo++;
    const sway = !s.settings.reducedMotion;
    const t = this.time.now / 1000;
    this.counting?.sync(s.rounds[0]);
    for (let i = 0; i < this.players; i++) {
      const round = s.rounds[i];
      const map = this.views[i];
      for (let k = 0; k < round.enemies.length; k++) {
        const e = round.enemies[k];
        let v = map.get(e.id);
        if (!v) {
          v = this.creatures.acquire();
          v.attach(e.id, e.boss, this.maxLabelW, this.highContrast);
          v.root.setScale(this.viewport(i).scale);
          map.set(e.id, v);
        }
        v.stamp = this.frameNo;
        if (v.qid !== e.question.id) v.setQuestion(e.question, e.stage, e.questions.length, this.labelBoost());
        v.setDanger(e.danger);
        v.setDirection(e.vx);
        v.animate(t, sway && !e.waiting);
        const pose = this.creaturePose(i, e.y, v);
        v.root.setScale(pose.scale).setDepth(pose.depth);
        v.setPosition(this.enemyX(i, e.x, e.lane), pose.y);
      }
      map.forEach(this.syncFns[i]);
    }
  }

  // ---- effects triggered by the session ------------------------------------------------------
  projectileColor(i) {
    return this.highContrast ? { glow: 0xffffff, edge: 0x000000 } : PROJECTILE_COLORS[i % PROJECTILE_COLORS.length];
  }

  paintProjectile(p, color) {
    p.parts.glow.setFillStyle(color.glow, this.highContrast ? 0.5 : 0.28);
    p.parts.tail.setFillStyle(color.edge, 0.55);
    p.parts.shell.setFillStyle(0xddf4ff, 0.65).setStrokeStyle(2, color.edge);
    p.parts.core.setFillStyle(0xffffff, 1).setStrokeStyle(this.highContrast ? 2 : 0, 0x000000, 1);
  }

  launch(i, tx, ty, done) {
    const p = this.projectiles.acquire();
    const viewScale = this.viewport(i).scale;
    const c = this.cannonPos(i);
    const sx = c.x;
    const sy = c.y - 30;
    const dx = tx - sx;
    const dy = ty - sy;
    const angle = Math.atan2(dy, dx);
    const color = this.projectileColor(i);
    this.paintProjectile(p, color);
    p.setPosition(sx, sy).setRotation(angle).setScale(viewScale);
    this.fx.flash(sx, sy, color.glow, false);
    if (this.session.settings.reducedMotion) {
      const distance = Math.hypot(dx, dy);
      p.setPosition(tx, ty).setScale(viewScale).setAlpha(0.85);
      this.tweens.add({
        targets: p, alpha: 0, duration: 90,
        onComplete: () => this.projectiles.release(p),
      });
      done();
      return;
    }
    this.tweens.add({
      targets: p, x: tx, y: ty, duration: 150, ease: 'Quad.easeIn',
      onComplete: () => { this.projectiles.release(p); done(); },
    });
  }

  /** enemy snapshot from a 'hit' event. */
  onHit(i, snap, destroyed) {
    const map = this.views[i];
    const view = map.get(snap.id);
    const tx = this.enemyX(i, snap.x, snap.lane);
    const ty = this.creaturePose(i, snap.y, view).y;
    const color = this.projectileColor(i);
    if (destroyed && view) map.delete(snap.id); // detach so sync does not recycle it early
    this.launch(i, tx, ty, () => {
      this.fx.flash(tx, ty, color.glow, destroyed);
      this.fx.burst(tx, ty, 0x176b60, destroyed ? 16 : 8);
      this.fx.floatText(tx, ty - 80, '+10', '#176B60');
      if (!view) return;
      if (destroyed) {
        if (this.session.settings.reducedMotion) { this.creatures.release(view); return; }
        this.tweens.add({
          targets: view.root, scale: this.viewport(i).scale * 1.5, alpha: 0, duration: 220, ease: 'Back.easeOut',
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
    const v = this.viewport(i);
    const p = this.toWorld(i, v.localW / 2, 200);
    this.fx.burst(p.x, p.y, 0xffd166, this.fourPlayer ? 10 : 18);
    this.fx.floatText(p.x, this.toWorld(i, 0, 170).y, text, '#23354A');
  }

  celebrate(i) {
    const v = this.viewport(i);
    this.fx.confetti(v.x, v.w, this.fourPlayer ? 24 : 45, v.y, v.h);
  }

  pauseVisuals() { this.tweens.pauseAll(); }
  resumeVisuals() { this.tweens.resumeAll(); }
}
