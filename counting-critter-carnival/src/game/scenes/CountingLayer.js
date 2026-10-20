import { COUNTING } from '../../data/counting.js';
import { GAME_H, GAME_W } from '../../data/defaults.js';
import { t } from '../../ui/i18n.js';

/** Where the tray sits inside the logical arena (solo only). Items use the tray's normalized x/y. */
const TRAY = { x: 640, y: 270, w: 800, h: 300 };
const ITEM_AREA = { x: TRAY.x - 360, y: TRAY.y - 105, w: 720, h: 210 };
const BUBBLE_FLIGHT_MS = 260;
const PLACEHOLDER_COLORS = { 'felt-star': 0xffd166, 'fruit-token': 0xf29c88, 'paper-flower': 0xf7a8c8, 'floating-shape': 0xd9c7f3 };

/**
 * PLACEHOLDER presentation for Count & Bubble. It only draws what the pure rules hand it
 * (a group snapshot, then a resolution with the item ids to visit) and never decides correctness.
 * Codex replaces the drawing in `makeItem`/`makeBubble`; keep the public methods stable:
 *   sync(round)        called every frame; shows a new group when round.group changes
 *   onResolve(res)     one bubble per res.itemIds entry, then the items pop
 *   onHint(hint)       sequential "count together" highlight (practice)
 *   cancelAll()        kills every pending tween and removes bubbles, hint labels and leftover items
 *   stats              { launched, popped, active } counters used by tests
 */
export class CountingLayer {
  constructor(scene, session) {
    this.scene = scene;
    this.session = session;
    this.reduced = () => !!session.settings.reducedMotion;
    this.items = new Map(); // itemId -> game object
    this.transient = new Set(); // bubbles and hint labels, so cancelAll can remove them
    this.groupId = '';
    this.stats = { launched: 0, popped: 0, active: 0, groupsShown: 0 };
    this.tray = scene.add.rectangle(TRAY.x, TRAY.y, TRAY.w, TRAY.h, 0xffffff, 0.8)
      .setStrokeStyle(4, 0x23354a).setDepth(4);
    this.tray.setName('count-tray');
  }

  sync(round) {
    const group = round.group;
    if (group && group.id !== this.groupId) this.showGroup(group);
  }

  itemPosition(item) {
    return { x: ITEM_AREA.x + item.x * ITEM_AREA.w, y: ITEM_AREA.y + item.y * ITEM_AREA.h };
  }

  makeItem(type, x, y) {
    const scene = this.scene;
    const color = PLACEHOLDER_COLORS[type] ?? 0xffffff;
    let obj;
    if (type === 'felt-star') obj = scene.add.star(x, y, 5, 14, 32, color);
    else if (type === 'paper-flower') obj = scene.add.star(x, y, 8, 18, 30, color);
    else if (type === 'floating-shape') obj = scene.add.rectangle(x, y, 52, 52, color).setRotation(0.2);
    else obj = scene.add.circle(x, y, 28, color);
    return obj.setStrokeStyle(3, 0x23354a).setDepth(6);
  }

  showGroup(group) {
    this.cancelAll();
    this.groupId = group.id;
    this.stats.groupsShown += 1;
    for (const item of group.items) {
      const { x, y } = this.itemPosition(item);
      const obj = this.makeItem(group.objectType, x, y);
      obj.setData('itemId', item.id);
      this.items.set(item.id, obj);
      if (!this.reduced()) {
        obj.setScale(0);
        this.scene.tweens.add({ targets: obj, scale: 1, duration: 220, ease: 'Back.easeOut' });
      }
    }
  }

  /** One bubble per destination; the items pop as each bubble arrives. */
  onResolve(res) {
    const scene = this.scene;
    const origin = scene.cannonPos(0);
    const reduced = this.reduced();
    res.itemIds.forEach((id, k) => {
      this.stats.launched += 1;
      const item = this.items.get(id);
      if (!item) { this.stats.popped += 1; return; }
      if (reduced) {
        // Static confirmation: no travel, no stagger.
        this.popItem(id);
        return;
      }
      this.stats.active += 1;
      const bubble = scene.add.circle(origin.x, origin.y - 30, 20, 0xbfe9ff, 0.85)
        .setStrokeStyle(3, 0xffffff).setDepth(40);
      this.transient.add(bubble);
      scene.tweens.add({
        targets: bubble, x: item.x, y: item.y, duration: BUBBLE_FLIGHT_MS,
        delay: k * COUNTING.resolvePerBubble * 1000, ease: 'Quad.easeOut',
        onComplete: () => {
          this.transient.delete(bubble);
          bubble.destroy();
          this.stats.active -= 1;
          this.popItem(id);
        },
      });
    });
  }

  popItem(id) {
    const item = this.items.get(id);
    this.stats.popped += 1;
    if (!item) return;
    this.items.delete(id);
    const { x, y } = item;
    this.scene.fx.burst(x, y, 0xbfe9ff, this.reduced() ? 4 : 10);
    this.scene.tweens.killTweensOf(item);
    if (this.reduced()) { item.destroy(); return; }
    this.transient.add(item);
    this.scene.tweens.add({
      targets: item, scale: 1.4, alpha: 0, duration: 200,
      onComplete: () => { this.transient.delete(item); item.destroy(); },
    });
  }

  /** Deliberate counting hint: highlight each object in turn with a running number. */
  onHint(hint) {
    const scene = this.scene;
    hint.itemIds.forEach((id, k) => {
      const item = this.items.get(id);
      if (!item) return;
      const label = scene.add.text(item.x, item.y, t('count.hintStep', { n: k + 1 }), {
        fontFamily: 'system-ui, sans-serif', fontSize: '30px', fontStyle: 'bold', color: '#23354a',
      }).setOrigin(0.5).setDepth(50).setAlpha(0);
      this.transient.add(label);
      scene.tweens.add({
        targets: label, alpha: 1, duration: 120, delay: k * 450, hold: 380, yoyo: true,
        onComplete: () => { this.transient.delete(label); label.destroy(); },
      });
    });
  }

  /** Remove every pending animation and object so nothing outlives its group, pause, restart or disposal. */
  cancelAll() {
    for (const obj of this.transient) { this.scene.tweens.killTweensOf(obj); obj.destroy(); }
    this.transient.clear();
    for (const obj of this.items.values()) { this.scene.tweens.killTweensOf(obj); obj.destroy(); }
    this.items.clear();
    this.stats.active = 0;
  }

  destroy() {
    this.cancelAll();
    this.tray.destroy();
  }
}

/** Plain sky and grass placeholder backdrop (Codex replaces this with the garden carnival). */
export function drawCountingPlaceholderBackdrop(scene) {
  scene.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0xddf4ff).setDepth(0);
  scene.add.rectangle(GAME_W / 2, GAME_H - 50, GAME_W, 100, 0xbcebd5).setDepth(1);
}
