import { DEFENSE_Y } from '../../src/data/defaults.js';
import { ASSET_KEYS_FOR_TEST } from './assetKeys.js';
import {
  test, expect, openApp, startSolo, startTwoPlayer, spawn, typeAnswer, fire, roundState, waitPlaying, freezeSpawns,
} from './helpers.js';

test.describe('solo Classic', () => {
  test('every zombie and Halloween image loads as a texture', async ({ page }) => {
    await startSolo(page);
    const missing = await page.evaluate((keys) => keys.filter((k) => !window.__mg.app.session.scene.textures.exists(k)), ASSET_KEYS_FOR_TEST);
    expect(missing).toEqual([]);
  });

  test('title -> solo gameplay -> back to menu, canvas and keypad visible', async ({ page }) => {
    await startSolo(page);
    await expect(page.locator('.game-host canvas')).toBeVisible();
    await expect(page.locator('.panel[data-player="0"] .key')).toHaveCount(13);
    await page.click('.pause-btn');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.click('[data-action=menu]');
    await expect(page.locator('[data-screen="title"]')).toBeVisible();
    await expect(page.locator('.shell')).toHaveCount(0);
  });

  test('at least two creatures are active with readable, independent movement (natural spawning)', async ({ page }) => {
    await openApp(page);
    await page.click('[data-action=play]');
    await page.click('[data-choice=players-1]');
    await page.click('[data-choice=difficulty-medium]');
    await page.click('[data-choice=target-100]');
    await page.click('[data-choice=topic-addition]');
    await waitPlaying(page);
    await page.waitForFunction(() => window.__mg.app.session.rounds[0].enemies.length >= 2, null, { timeout: 15000 });
    const ys = await page.evaluate(() => window.__mg.app.session.rounds[0].enemies.map((e) => e.y));
    expect(new Set(ys.map((y) => Math.round(y))).size).toBe(ys.length); // different heights
  });

  test('correct answer destroys the most dangerous matching creature and adds exactly 10', async ({ page }) => {
    await startSolo(page);
    const far = await spawn(page, 4321, 150);
    const near = await spawn(page, 4321, 300);
    await typeAnswer(page, 4321);
    await expect(page.locator('.panel[data-player="0"] .entry')).toHaveText('4321');
    await fire(page);
    const s = await roundState(page);
    expect(s.score).toBe(10);
    expect(s.enemies.map((e) => e.id)).toContain(far);
    expect(s.enemies.map((e) => e.id)).not.toContain(near);
    await expect(page.locator('.hud-stat b').first()).toHaveText('10');
    await expect(page.locator('.panel[data-player="0"] .feedback')).toContainText('Great');
    await expect(page.locator('.panel[data-player="0"] .entry')).toHaveText('');
  });

  test('wrong answer gives gentle feedback, clears entry, keeps hearts and score', async ({ page }) => {
    await startSolo(page);
    await spawn(page, 4321, 150);
    await typeAnswer(page, 99);
    await fire(page);
    const s = await roundState(page);
    expect(s.hearts).toBe(3);
    expect(s.score).toBe(0);
    expect(s.enemies.length).toBe(1);
    await expect(page.locator('.panel[data-player="0"] .feedback')).toContainText('Try again');
    await expect(page.locator('.panel[data-player="0"] .entry')).toHaveText('');
  });

  test('negative toggle, backspace and empty/lone-minus fire behave', async ({ page }) => {
    await startSolo(page);
    await spawn(page, -12, 150);
    await fire(page); // empty: nothing happens
    await typeAnswer(page, '-');
    await fire(page); // lone minus: nothing happens
    expect((await roundState(page)).enemies.length).toBe(1);
    await typeAnswer(page, '19');
    await page.click('[data-player="0"] [data-key="back"]');
    await typeAnswer(page, '2');
    await expect(page.locator('.panel[data-player="0"] .entry')).toHaveText('−12');
    await fire(page);
    expect((await roundState(page)).score).toBe(10);
  });

  test('creature crossing the line removes exactly one heart and is recycled', async ({ page }) => {
    await startSolo(page);
    await spawn(page, 4321, DEFENSE_Y - 2);
    await page.waitForTimeout(500);
    const s = await roundState(page);
    expect(s.hearts).toBe(2);
    expect(s.enemies.length).toBe(0);
    await page.waitForTimeout(600);
    const pooled = await page.evaluate(() => window.__mg.app.session.scene.creatures.free.length);
    expect(pooled).toBeGreaterThan(0);
    expect((await roundState(page)).hearts).toBe(2);
  });

  test('pause freezes movement and timers; resume continues', async ({ page }) => {
    await startSolo(page);
    await spawn(page, 4321, 150);
    await page.click('.pause-btn');
    const before = await roundState(page);
    const t0 = await page.evaluate(() => window.__mg.app.session.rounds[0].time);
    await page.waitForTimeout(700);
    const after = await roundState(page);
    expect(after.enemies[0].y).toBe(before.enemies[0].y);
    expect(await page.evaluate(() => window.__mg.app.session.rounds[0].time)).toBe(t0);
    await page.click('[data-action=resume]');
    await page.waitForTimeout(500);
    expect((await roundState(page)).enemies[0].y).toBeGreaterThan(before.enemies[0].y);
  });

  test('victory at the score target disables input and Rematch restarts', async ({ page }) => {
    await startSolo(page, { target: 100 });
    await page.evaluate(() => { window.__mg.app.session.rounds[0].score = 90; });
    await spawn(page, 4321, 150);
    await typeAnswer(page, 4321);
    await fire(page);
    await expect(page.locator('.result-card[data-result="victory"]')).toBeVisible();
    await expect(page.locator('.panel[data-player="0"] .key').first()).toBeDisabled();
    await page.click('[data-action=rematch]');
    await expect(page.locator('.result-card')).toHaveCount(0);
    await waitPlaying(page);
    expect((await roundState(page)).score).toBe(0);
  });

  test('defeat at zero hearts shows an encouraging overlay', async ({ page }) => {
    await startSolo(page);
    await page.evaluate(() => { window.__mg.app.session.rounds[0].hearts = 1; });
    await spawn(page, 4321, DEFENSE_Y - 2);
    const card = page.locator('.result-card[data-result="defeat"]');
    await expect(card).toBeVisible();
    await expect(card).toContainText('Good try');
    await page.click('[data-action=menu]');
    await expect(page.locator('[data-screen="title"]')).toBeVisible();
  });

  test('every operation generates playable questions through the UI', async ({ page }) => {
    for (const topic of ['subtraction', 'multiplication', 'division', 'mixed', 'signed']) {
      await startSolo(page, { topic, difficulty: 'easy' });
      await page.evaluate(() => { const r = window.__mg.app.session.rounds[0]; r.spawnTimer = 1e6; });
      const txt = await page.evaluate(() => {
        const r = window.__mg.app.session.rounds[0];
        const e = r.spawnEnemy(0);
        return e.question.displayText;
      });
      expect(txt).toMatch(/[+−×÷]/);
    }
  });
});

test.describe('two-player split screen', () => {
  test('two independent keypads and simultaneous touches on opposite halves', async ({ page }) => {
    await startTwoPlayer(page);
    await expect(page.locator('.panel')).toHaveCount(2);
    // Two pointers down at the same time on different halves, then released.
    await page.evaluate(() => {
      const press = (sel, pointerId) => {
        const el = document.querySelector(sel);
        el.dispatchEvent(new PointerEvent('pointerdown', { pointerId, pointerType: 'touch', isPrimary: pointerId === 1, bubbles: true, cancelable: true, button: 0 }));
      };
      press('.panel[data-player="0"] [data-key="3"]', 1);
      press('.panel[data-player="1"] [data-key="5"]', 2);
      const up = (sel, pointerId) => document.querySelector(sel).dispatchEvent(new PointerEvent('pointerup', { pointerId, pointerType: 'touch', bubbles: true }));
      up('.panel[data-player="0"] [data-key="3"]', 1);
      up('.panel[data-player="1"] [data-key="5"]', 2);
    });
    await expect(page.locator('.panel[data-player="0"] .entry')).toHaveText('3');
    await expect(page.locator('.panel[data-player="1"] .entry')).toHaveText('5');
    // Independent game state.
    await page.click('[data-player="0"] [data-key="back"]'); // remove the leftover "3"
    await spawn(page, 4321, 150, 0);
    await typeAnswer(page, 4321, 0);
    await fire(page, 0);
    expect((await roundState(page, 0)).score).toBe(10);
    expect((await roundState(page, 1)).score).toBe(0);
    await expect(page.locator('.panel[data-player="1"] .entry')).toHaveText('5');
  });

  test('losing all hearts ends both sides at once with Victory and Defeat overlays', async ({ page }) => {
    await startTwoPlayer(page);
    await page.evaluate(() => { window.__mg.app.session.rounds[0].hearts = 1; });
    await spawn(page, 4321, DEFENSE_Y - 2, 0);
    await expect(page.locator('.result-card[data-result="defeat"][data-player="0"]')).toBeVisible();
    await expect(page.locator('.result-card[data-result="victory"][data-player="1"]')).toBeVisible();
    await expect(page.locator('.panel[data-player="1"] .key').first()).toBeDisabled();
    await expect(page.locator('.panel[data-player="0"] .key').first()).toBeDisabled();
    await page.click('[data-action=rematch]');
    await waitPlaying(page);
    expect((await roundState(page, 0)).hearts).toBe(3);
  });

  test('both players get the same operations for the same question index', async ({ page }) => {
    await startTwoPlayer(page, { topic: 'mixed' });
    const ops = await page.evaluate(() => {
      const [a, b] = window.__mg.app.session.rounds;
      const out = [];
      for (let i = 0; i < 20; i++) out.push([a.questions.next().op, b.questions.next().op]);
      return out;
    });
    for (const [x, y] of ops) expect(x).toBe(y);
  });
});

test.describe('practice mode', () => {
  test('creatures wait at the line without costing hearts and the round completes', async ({ page }) => {
    await openApp(page);
    await page.click('[data-action=practice]');
    await page.click('[data-choice=difficulty-easy]');
    await page.click('[data-choice=count-10]');
    await page.click('[data-choice=topic-addition]');
    await waitPlaying(page);
    await freezeSpawns(page);
    await spawn(page, 4321, DEFENSE_Y - 2);
    await page.waitForTimeout(700);
    const s = await roundState(page);
    expect(s.hearts).toBe(3);
    expect(s.enemies.length).toBe(1);
    // Two misses in a row show a hint.
    await typeAnswer(page, 7); await fire(page);
    await typeAnswer(page, 8); await fire(page);
    await expect(page.locator('.hint')).toBeVisible();
    // Finish the round.
    for (let i = 0; i < 10; i++) {
      if (i > 0) await spawn(page, 4321, 150);
      await typeAnswer(page, 4321); await fire(page);
    }
    await expect(page.locator('.result-card[data-result="complete"]')).toBeVisible();
  });
});

test.describe('settings, persistence and adult gate', () => {
  test('settings persist across reload and Reset Local Data (behind a gate) restores defaults', async ({ page }) => {
    await openApp(page);
    await page.click('[data-action=settings]');
    await page.check('[data-setting=highContrast]');
    await page.click('[data-text-scale="1.25"]');
    await expect(page.locator('html')).toHaveClass(/hc/);
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/hc/);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--text-scale').trim())).toBe('1.25');
    await page.click('[data-action=settings]');
    await expect(page.locator('[data-setting=highContrast]')).toBeChecked();
    // Reset requires an adult gate then confirmation.
    await page.click('[data-action=reset]');
    const q = await page.locator('.dialog-body p').first().innerText();
    const [, a, b] = q.match(/(\d+)\s*×\s*(\d+)/);
    await page.fill('.gate-input', String(Number(a) * Number(b)));
    await page.click('[data-action=gate-go]');
    await page.click('[data-action=confirm-yes]');
    await expect(page.locator('html')).not.toHaveClass(/hc/);
    await page.reload();
    await expect(page.locator('html')).not.toHaveClass(/hc/);
  });

  test('teacher panel needs the gate, and a wrong answer keeps it closed', async ({ page }) => {
    await openApp(page);
    await page.click('[data-action=teacher]');
    await page.fill('.gate-input', '1');
    await page.click('[data-action=gate-go]');
    await expect(page.locator('.gate-msg')).toContainText('Not quite');
    const q = await page.locator('.dialog-body p').first().innerText();
    const [, a, b] = q.match(/(\d+)\s*×\s*(\d+)/);
    await page.fill('.gate-input', String(Number(a) * Number(b)));
    await page.click('[data-action=gate-go]');
    await expect(page.locator('[data-screen="teacher.title"]')).toBeVisible();
    await page.click('[data-preset=calm]');
    await expect(page.locator('[data-field=lives]')).toHaveValue('5');
    await page.reload();
    await page.click('[data-action=teacher]');
    const q2 = await page.locator('.dialog-body p').first().innerText();
    const [, c, d] = q2.match(/(\d+)\s*×\s*(\d+)/);
    await page.fill('.gate-input', String(Number(c) * Number(d)));
    await page.click('[data-action=gate-go]');
    await expect(page.locator('[data-field=lives]')).toHaveValue('5');
  });
});
