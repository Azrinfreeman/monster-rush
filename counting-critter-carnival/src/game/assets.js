/**
 * Asset manifest shared by the game, the asset generator (scripts/generate-assets.mjs) and tests.
 * Pure data + naming helpers: no Phaser, no DOM.
 */
export const ZOMBIE_VARIANTS = Object.freeze(['walker', 'cone', 'mummy', 'witch', 'pumpkin']);
export const BOSS_VARIANT = 'brute';

/** Display size (logical game px) and vertical offset of each sprite inside the creature container. */
export const SPRITE = Object.freeze({
  normal: { w: 104, h: 140, y: -4 },
  boss: { w: 140, h: 170, y: -11 },
});

/** SVGs are rasterized at this multiple of their display size so they stay sharp when scaled up. */
export const RASTER_SCALE = 2;

/** frame: 0 or 1 (two-frame walk cycle). danger: creature close to the defense line. */
export const zombieKey = (variant, danger, frame) => `z-${variant}-${danger ? 'd' : 'n'}${frame}`;
export const zombieFile = (variant, danger, frame) => `floats/${variant}-${danger ? 'd' : 'n'}${frame}.svg`;

export const PROPS = Object.freeze([
  ...['pip', 'tilly', 'momo'].map((name) => ({ key: `guide-${name}`, file: `guides/${name}-welcome.svg`, w: 240, h: 260 })),
  ...[1, 2, 3, 4].map((n) => ({ key: `bird-${n}`, file: `guides/bird-${n}.svg`, w: 160, h: 160 })),
  ...['felt-star', 'fruit-token', 'paper-flower', 'floating-shape'].map((name) => ({ key: `item-${name}`, file: `items/${name}.svg`, w: 100, h: 100 })),
  { key: 'garden-panorama', file: 'garden/panorama.svg', w: 1200, h: 800 },
  { key: 'count-tray', file: 'garden/tray.svg', w: 900, h: 340 },
  { key: 'bubble', file: 'items/bubble.svg', w: 64, h: 64 },
  { key: 'moon', file: 'props/sun.svg', w: 130, h: 130 },
  { key: 'tree', file: 'props/tree.svg', w: 200, h: 260 },
  { key: 'tree2', file: 'props/tree2.svg', w: 200, h: 260 },
  { key: 'tomb1', file: 'props/garden-sign-1.svg', w: 70, h: 90 },
  { key: 'tomb2', file: 'props/garden-sign-2.svg', w: 70, h: 90 },
  { key: 'tomb3', file: 'props/garden-sign-3.svg', w: 70, h: 90 },
  { key: 'tomb4', file: 'props/garden-sign-4.svg', w: 70, h: 90 },
  { key: 'pumpkin', file: 'props/basket.svg', w: 72, h: 64 },
  { key: 'bat', file: 'props/bunting.svg', w: 64, h: 32 },
  { key: 'hill-far', file: 'props/hill-far.svg', w: 640, h: 140 },
  { key: 'village', file: 'props/booths.svg', w: 520, h: 180 },
  { key: 'cloud', file: 'props/cloud.svg', w: 320, h: 90 },
  { key: 'turret', file: 'props/bubble-bowl.svg', w: 120, h: 92 },
  { key: 'grave-plot', file: 'props/garden-patch.svg', w: 70, h: 104 },
  { key: 'tree-canopy', file: 'props/tree-canopy.svg', w: 150, h: 150 },
  { key: 'turret-top', file: 'props/bubble-station.svg', w: 104, h: 104 },
]);

/** Every image the game loads: [{ key, file, w, h }] where w/h are the SVG's native (display) size. */
export function assetManifest() {
  const list = [];
  for (const variant of [...ZOMBIE_VARIANTS, BOSS_VARIANT]) {
    const s = variant === BOSS_VARIANT ? SPRITE.boss : SPRITE.normal;
    for (const danger of [false, true]) {
      for (const frame of [0, 1]) {
        list.push({ key: zombieKey(variant, danger, frame), file: zombieFile(variant, danger, frame), w: s.w, h: s.h });
      }
    }
  }
  for (const p of PROPS) list.push({ ...p });
  return list;
}
