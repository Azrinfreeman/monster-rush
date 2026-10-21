import { FONT } from '../fontStack.js';
import { BOSS_VARIANT, SPRITE, ZOMBIE_VARIANTS, zombieKey } from '../assets.js';

// Label border color per variant (the label is the readable part; the border only adds flavor).
const BORDER = { walker: 0x7bc67e, cone: 0xff7a1a, mummy: 0xe8dcc0, witch: 0x8e44ff, pumpkin: 0xff9e2c, [BOSS_VARIANT]: 0xb58cff };
const LABEL_GAP = 34; // distance from the top of the sprite to the label center

/** Phaser view for one carnival float (pooled). It only renders state owned by RoundController. */
export class CreatureView {
  constructor(scene) {
    this.scene = scene;
    this.root = scene.add.container(0, 0);
    this.shadow = scene.add.ellipse(0, 60, 70, 12, 0x23354a, 0.12);
    this.sprite = scene.add.image(0, 0, zombieKey(ZOMBIE_VARIANTS[0], false, 0));
    this.pips = scene.add.graphics();
    this.labelBg = scene.add.graphics();
    this.label = scene.add.text(0, -110, '', {
      fontFamily: FONT, fontSize: '36px', fontStyle: 'bold', color: '#23354A', resolution: 2,
    }).setOrigin(0.5);
    this.badge = scene.add.text(50, -56, '!', {
      fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#1b1b1b',
      backgroundColor: '#ffd166', padding: { x: 9, y: 2 }, resolution: 2,
    }).setOrigin(0.5);
    this.root.add([this.shadow, this.sprite, this.pips, this.labelBg, this.label, this.badge]);
    this.root.setVisible(false);
    this.stamp = 0;
    this.qid = null;
    this.danger = false;
    this.boss = false;
    this.variant = ZOMBIE_VARIANTS[0];
    this.spec = SPRITE.normal;
    this.labelY = -110;
    this.stages = 1;
    this.stage = 0;
    this.maxLabelW = 230;
    this.highContrast = false;
    this.curKey = '';
    this.keys = ['', '', '', ''];
  }

  attach(id, boss, maxLabelW, highContrast) {
    this.id = id;
    this.boss = boss;
    this.maxLabelW = maxLabelW;
    this.highContrast = highContrast;
    this.variant = boss ? BOSS_VARIANT : ZOMBIE_VARIANTS[id % ZOMBIE_VARIANTS.length];
    this.spec = boss ? SPRITE.boss : SPRITE.normal;
    this.keys = [zombieKey(this.variant, false, 0), zombieKey(this.variant, false, 1), zombieKey(this.variant, true, 0), zombieKey(this.variant, true, 1)];
    this.danger = false;
    this.qid = null;
    this.stages = 1;
    this.stage = 0;
    this.curKey = '';
    const { w, h, y } = this.spec;
    this.sprite.setDisplaySize(w, h).setY(y).setFlipX(false);
    this.shadow.setPosition(0, y + h / 2 - 6).setSize(w * 0.75, 12);
    this.labelY = y - h / 2 - LABEL_GAP;
    this.label.setY(this.labelY).setColor(highContrast ? '#000000' : '#23354A');
    this.badge.setPosition(w / 2 - 2, y - h / 2 + 28).setVisible(false);
    this.pips.clear();
    this.root.setScale(1).setAlpha(1).setVisible(true);
    this.setFrame(0);
  }

  /** boost > 1 enlarges the equation when the canvas is displayed small (phones), still fitting the lane. */
  setQuestion(q, stage, stages, boost = 1) {
    this.qid = q.id;
    this.stage = stage;
    this.stages = stages;
    this.label.setScale(1).setText(q.displayText);
    const padX = 16;
    const natural = this.label.width + padX * 2;
    const s = Math.min(boost, this.maxLabelW / natural);
    this.label.setScale(s);
    const w = natural * s;
    const hgt = 56 * s;
    this.labelBg.clear();
    this.labelBg.fillStyle(0xffffff, 1);
    this.labelBg.fillRoundedRect(-w / 2, this.labelY - hgt / 2, w, hgt, 14 * s);
    this.labelBg.lineStyle(4, this.highContrast ? 0x000000 : BORDER[this.variant], 1);
    this.labelBg.strokeRoundedRect(-w / 2, this.labelY - hgt / 2, w, hgt, 14 * s);
    this.drawPips();
  }

  /** Boss progress: one pip per answer still needed. */
  drawPips() {
    this.pips.clear();
    if (!this.boss) return;
    const y = this.spec.y + this.spec.h / 2 + 8;
    for (let i = 0; i < this.stages; i++) {
      this.pips.fillStyle(i >= this.stage ? 0xfff8e7 : 0x176b60, 1);
      this.pips.fillCircle((i - (this.stages - 1) / 2) * 18, y, 6);
      this.pips.lineStyle(2, 0x150d22, 1);
      this.pips.strokeCircle((i - (this.stages - 1) / 2) * 18, y, 6);
    }
  }

  setDanger(on) {
    if (on === this.danger) return;
    this.danger = on;
    this.badge.setVisible(on);
    this.setFrame(0);
  }

  setFrame(frame) {
    const key = this.keys[(this.danger ? 2 : 0) + frame];
    if (key !== this.curKey) {
      this.curKey = key;
      this.sprite.setTexture(key);
    }
  }

  /** Two-frame float plus a small bob. Faster when close to the line. `moving` false = still pose. */
  animate(t, moving) {
    if (!moving) { this.setFrame(0); this.sprite.setPosition(0, this.spec.y).setAngle(0); return; }
    const rate = this.danger ? 5.5 : 3;
    this.setFrame((Math.floor(t * rate + this.id) & 1));
    const step = Math.sin(t * (this.danger ? 11 : 6) + this.id);
    this.sprite.setPosition(step * 1.2, this.spec.y + Math.abs(step) * 1.4).setAngle(step * 1.1);
  }

  /** Face the current horizontal travel direction without flipping labels or badges. */
  setDirection(vx) {
    if (Math.abs(vx) >= 0.008) this.sprite.setFlipX(vx < 0);
  }

  setPosition(x, y) { this.root.setPosition(x, y); }

  hide() {
    this.root.setVisible(false);
    this.root.setAlpha(1).setScale(1).setAngle(0);
    this.sprite.setFlipX(false);
  }
}
