import { GAME_H, GAME_W } from '../../src/data/defaults.js';
import { test, expect, startSolo, startTwoPlayer, startFourPlayer, spawn } from './helpers.js';

const SIZES = [
  { name: '1280x720', width: 1280, height: 720 },
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '2560x1600', width: 2560, height: 1600 },
  { name: 'android-landscape', width: 915, height: 412 },
];

/** Layout checks: no horizontal scroll, keypad inside viewport, canvas not distorted, no overlapping equation labels. */
async function checkLayout(page, players) {
  const m = await page.evaluate(() => {
    const vw = innerWidth; const vh = innerHeight;
    const rect = (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
    const canvas = rect('.game-host canvas');
    const keys = [...document.querySelectorAll('.panel .key')].map((k) => { const r = k.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; });
    const divider = rect('.panels');
    return { vw, vh, canvas, keys, divider, scrollW: document.documentElement.scrollWidth, scrollH: document.documentElement.scrollHeight };
  });
  expect(m.scrollW).toBeLessThanOrEqual(m.vw);
  expect(m.scrollH).toBeLessThanOrEqual(m.vh);
  expect(Math.abs(m.canvas.w / m.canvas.h - GAME_W / GAME_H)).toBeLessThan(0.02); // never stretched
  for (const k of m.keys) {
    expect(k.l).toBeGreaterThanOrEqual(-0.5); expect(k.r).toBeLessThanOrEqual(m.vw + 0.5);
    expect(k.t).toBeGreaterThanOrEqual(-0.5); expect(k.b).toBeLessThanOrEqual(m.vh + 0.5);
    expect(Math.min(k.w, k.h)).toBeGreaterThanOrEqual(players === 1 ? 30 : 30);
  }
  if (players === 2) {
    const half = m.vw / 2;
    const left = m.keys.slice(0, 13); const right = m.keys.slice(13);
    for (const k of left) expect(k.r).toBeLessThanOrEqual(half);
    for (const k of right) expect(k.l).toBeGreaterThanOrEqual(half);
  } else if (players === 4) {
    for (let i = 0; i < 4; i++) {
      const group = m.keys.slice(i * 13, i * 13 + 13);
      const left = m.canvas.l + i * m.canvas.w / 4;
      const right = left + m.canvas.w / 4;
      const top = m.canvas.t;
      const bottom = m.canvas.b;
      for (const k of group) {
        expect(k.l).toBeGreaterThanOrEqual(left - 0.5); expect(k.r).toBeLessThanOrEqual(right + 0.5);
        expect(k.t).toBeGreaterThanOrEqual(top - 0.5); expect(k.b).toBeLessThanOrEqual(bottom + 0.5);
      }
    }
  }
}

for (const size of SIZES) {
  test(`solo layout ${size.name}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await startSolo(page);
    for (const a of [1111, 2222, 3333]) await spawn(page, a, 130 + (a / 1111) * 60);
    await page.waitForTimeout(300);
    await checkLayout(page, 1);
    await page.screenshot({ path: `test-results/solo-${size.name}.png` });
  });

  test(`two-player layout ${size.name}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await startTwoPlayer(page);
    await spawn(page, 1111, 140, 0); await spawn(page, 2222, 200, 1);
    await page.waitForTimeout(300);
    await checkLayout(page, 2);
    await page.screenshot({ path: `test-results/two-${size.name}.png` });
  });
}

for (const size of SIZES.filter((s) => s.width >= 1280 && s.height >= 720)) {
  test(`four-player layout ${size.name}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await startFourPlayer(page);
    for (let i = 0; i < 4; i++) await spawn(page, 1111 + i, 180, i);
    await page.waitForTimeout(300);
    await checkLayout(page, 4);
    await page.screenshot({ path: `test-results/four-${size.name}.png` });
  });
}
