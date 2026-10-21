import { test, expect, openApp, waitPlaying, typeAnswer, fire } from './helpers.js';

/** A hand-built six-object group, so tests do not depend on the seed. Matches the counting question contract. */
const SIX = {
  kind: 'count', id: 'six', quantity: 6, numericAnswer: 6, objectType: 'felt-star', layout: 'tenFrame',
  factKey: 'count:6', topic: 'counting', difficultyValue: 6,
  items: [0, 1, 2, 3, 4, 5].map((n) => ({
    id: `six-${n + 1}`, col: n % 5, row: Math.floor(n / 5), x: ((n % 5) + 0.5) / 5, y: (Math.floor(n / 5) + 0.5) / 2,
  })),
};

/** Menu -> Count & Bubble -> Play/Practice. Optionally forces every group to the six-object group. */
async function startCount(page, { mode = 'play', max = 5, groups = 10, six = true, seed = 12345 } = {}) {
  await openApp(page, seed);
  await page.click('[data-action=count]');
  await page.click(`[data-count-max="${max}"]`);
  await page.click(`[data-choice=count-${mode}]`);
  await page.waitForFunction(() => !!window.__mg.app.session);
  await page.evaluate(([sixGroup, n, useSix]) => {
    const round = window.__mg.app.session.rounds[0];
    round.groups = n;
    if (useSix) {
      let k = 0;
      round.questions.next = () => ({ ...sixGroup, id: `six${++k}`, items: sixGroup.items.map((i) => ({ ...i, id: `six${k}-${i.id}` })) });
    }
  }, [SIX, groups, six]);
  await waitPlaying(page);
  await page.waitForFunction(() => window.__mg.app.session.rounds[0].phase === 'counting');
}

const round = (page) => page.evaluate(() => {
  const s = window.__mg.app.session;
  const r = s.rounds[0];
  return {
    score: r.score, correct: r.stats.correct, attempts: r.stats.attempts, phase: r.phase, result: r.result, streak: r.streak,
    groupId: r.group?.id ?? null, quantity: r.group?.quantity ?? null, resolved: r.resolvedTotal,
    bubbles: r.resolution?.bubbleCount ?? 0, destinations: r.resolution?.itemIds.length ?? 0,
    layer: { ...s.scene.counting.stats, items: s.scene.counting.items.size, transient: s.scene.counting.transient.size },
  };
});

test.describe('Count & Bubble', () => {
  test('menu offers Count & Bubble, with the arithmetic game untouched', async ({ page }) => {
    await openApp(page);
    await expect(page.locator('[data-action=count]')).toBeVisible();
    await expect(page.locator('[data-action=play]')).toBeVisible();
    await page.click('[data-action=count]');
    await expect(page.locator('[data-choice=count-play]')).toBeVisible();
    await expect(page.locator('[data-choice=count-practice]')).toBeVisible();
  });

  test('six objects and the answer 6 send six bubbles but record one score and one statistic', async ({ page }) => {
    await startCount(page);
    const before = await round(page);
    expect(before.quantity).toBe(6);
    expect(before.layer.items).toBe(6);
    await typeAnswer(page, 6);
    await fire(page);
    // Repeated submissions while the bubbles fly are ignored (typed digits are kept, nothing is sent).
    await typeAnswer(page, 6);
    await fire(page);
    await fire(page);
    const s = await round(page);
    expect(s.score).toBe(10);
    expect(s.correct).toBe(1);
    expect(s.attempts).toBe(1);
    expect(s.bubbles).toBe(6);
    expect(s.destinations).toBe(6);
    expect(s.layer.launched).toBe(6);
    await expect(page.locator('.panel[data-player="0"] .feedback')).toContainText('counted');
    await page.waitForFunction(() => window.__mg.app.session.scene.counting.stats.popped === 6);
    await page.waitForFunction(() => window.__mg.app.session.scene.counting.transient.size === 0);
    const after = await round(page);
    expect(after.score).toBe(10);
    expect(after.correct).toBe(1);
    expect(after.layer.active).toBe(0);
    expect(after.layer.transient).toBe(0);
    // The completed group never comes back; the next group is a fresh one.
    await page.waitForFunction(() => window.__mg.app.session.rounds[0].group?.id === 'six2');
    expect((await round(page)).layer.items).toBe(6);
    expect((await round(page)).score).toBe(10);
  });

  test('a wrong count is gentle: no bubbles, no score change, objects stay to count', async ({ page }) => {
    await startCount(page);
    await typeAnswer(page, 5);
    await fire(page);
    const s = await round(page);
    expect(s.score).toBe(0);
    expect(s.correct).toBe(0);
    expect(s.attempts).toBe(1);
    expect(s.phase).toBe('counting');
    expect(s.groupId).toBe('six1');
    expect(s.layer.launched).toBe(0);
    expect(s.layer.items).toBe(6);
    await expect(page.locator('.panel[data-player="0"] .feedback')).toContainText("Let's count together");
    await expect(page.locator('.panel[data-player="0"] .entry')).toHaveText('');
  });

  test('the keypad is positive-only and the send button is labeled for bubbles', async ({ page }) => {
    await startCount(page);
    await expect(page.locator('.panel[data-player="0"] [data-key="neg"]')).toBeHidden();
    await expect(page.locator('.panel[data-player="0"] [data-key="fire"]')).toHaveText('Send bubbles');
    await page.keyboard.press('-');
    await page.keyboard.press('6');
    await expect(page.locator('.panel[data-player="0"] .entry')).toHaveText('6');
  });

  test('accessible object list describes the objects without announcing the total', async ({ page }) => {
    await startCount(page);
    const group = page.locator('[data-count-objects]');
    await expect(group.locator('span')).toHaveCount(6);
    await expect(group.locator('span').first()).toHaveText('felt star');
    expect(await group.getAttribute('role')).toBe('group');
    expect(await group.getAttribute('aria-label')).not.toMatch(/\d/);
  });

  test('practice offers a deliberate counting hint only after repeated wrong counts', async ({ page }) => {
    await startCount(page, { mode: 'practice' });
    await typeAnswer(page, 4);
    await fire(page);
    expect((await round(page)).layer.transient).toBe(0);
    await typeAnswer(page, 3);
    await fire(page);
    expect((await round(page)).layer.transient).toBe(6); // one running-number label per object
    await page.waitForFunction(() => window.__mg.app.session.scene.counting.transient.size === 0, null, { timeout: 8000 });
    expect((await round(page)).phase).toBe('counting');
  });

  test('pause freezes the bubbles and resume completes them without a second reward', async ({ page }) => {
    await startCount(page);
    await page.evaluate(() => {
      const s = window.__mg.app.session;
      s.panels[0].model.pressDigit(6);
      s.fire(0);
      s.pause(false);
    });
    const frozen = await round(page);
    await page.waitForTimeout(700);
    const still = await round(page);
    expect(still.layer.popped).toBe(frozen.layer.popped);
    expect(still.layer.popped).toBe(0);
    expect(still.score).toBe(10);
    await page.click('[data-action=resume]');
    await page.waitForFunction(() => window.__mg.app.session.scene.counting.stats.popped === 6);
    await page.waitForFunction(() => window.__mg.app.session.scene.counting.transient.size === 0);
    const done = await round(page);
    expect(done.score).toBe(10);
    expect(done.correct).toBe(1);
    expect(done.layer.transient).toBe(0);
  });

  test('reduced motion confirms statically: six destinations, no travelling bubbles', async ({ page }) => {
    await startCount(page);
    await page.evaluate(() => { window.__mg.app.session.settings.reducedMotion = true; });
    await typeAnswer(page, 6);
    await fire(page);
    const s = await round(page);
    expect(s.layer.launched).toBe(6);
    expect(s.layer.popped).toBe(6);
    expect(s.layer.active).toBe(0);
    expect(s.score).toBe(10);
  });

  test('finishing a round shows results once, leaves nothing animating, saves a count session, and Rematch restarts', async ({ page }) => {
    await startCount(page, { mode: 'practice', groups: 1 });
    await typeAnswer(page, 6);
    await fire(page);
    await expect(page.locator('.result-card[data-result="complete"]')).toBeVisible({ timeout: 10000 });
    const s = await round(page);
    expect(s.score).toBe(10);
    expect(s.result).toBe('complete');
    expect(s.layer.active).toBe(0);
    expect(s.layer.transient).toBe(0);
    const saved = await page.evaluate(() => ({
      sessions: window.__mg.app.storage.sessions,
      ccc: !!localStorage.getItem('ccc:save:v1'),
      legacy: localStorage.getItem('mgmr:save'),
    }));
    expect(saved.ccc).toBe(true);
    expect(saved.legacy).toBeNull();
    expect(saved.sessions).toHaveLength(1);
    expect(saved.sessions[0]).toMatchObject({ kind: 'count', mode: 'count-practice', topic: 'counting-5', correct: 1, attempts: 1 });
    expect(await page.evaluate(() => window.__mg.app.storage.progress.practiceQuestions.length)).toBe(0);

    await page.click('[data-action=rematch]');
    await page.waitForFunction(() => window.__mg.app.session?.kind === 'count' && window.__mg.app.session.rounds[0].score === 0);
    expect((await page.evaluate(() => window.__mg.app.session.setup.activity))).toBe('count');
  });

  test('leaving mid-resolution cancels the animation cleanly and a new round starts fresh', async ({ page }) => {
    await startCount(page);
    await typeAnswer(page, 6);
    await fire(page);
    await page.evaluate(() => window.__mg.app.exit('menu'));
    await expect(page.locator('[data-screen="title"]')).toBeVisible();
    expect(await page.evaluate(() => window.__mg.app.session)).toBeNull();
    await startCount(page, { six: false });
    const s = await round(page);
    expect(s.score).toBe(0);
    expect(s.quantity).toBeGreaterThanOrEqual(1);
    expect(s.quantity).toBeLessThanOrEqual(5);
    expect(s.layer.items).toBe(s.quantity);
  });

  test('the H key asks for a counting hint in practice, without overlapping hints; Play has none', async ({ page }) => {
    await startCount(page, { mode: 'practice' });
    await page.keyboard.press('h');
    await page.waitForFunction(() => window.__mg.app.session.scene.counting.transient.size === 6);
    await page.keyboard.press('h'); // still playing: ignored
    expect((await round(page)).layer.transient).toBe(6);
    expect(await page.evaluate(() => window.__mg.app.session.rounds[0].stats.hintsUsed)).toBe(1);
    expect((await round(page)).attempts).toBe(0);
    await page.waitForFunction(() => window.__mg.app.session.scene.counting.transient.size === 0, null, { timeout: 8000 });

    await startCount(page, { mode: 'play' });
    await page.keyboard.press('h');
    expect(await page.evaluate(() => window.__mg.app.session.rounds[0].stats.hintsUsed)).toBe(0);
    expect((await round(page)).layer.transient).toBe(0);
  });

  test('the guided tutorial counts three objects, completes once and saves no session', async ({ page }) => {
    await openApp(page);
    await page.evaluate(() => window.__mg.app.startCountTutorial());
    await waitPlaying(page);
    await page.waitForFunction(() => window.__mg.app.session.rounds[0].phase === 'counting');
    const s = await round(page);
    expect(s.quantity).toBe(3);
    expect(s.layer.items).toBe(3);
    await typeAnswer(page, 3);
    await fire(page);
    await expect(page.locator('[data-action=tutorial-done]')).toBeVisible({ timeout: 10000 });
    expect((await round(page)).score).toBe(10);
    const saved = await page.evaluate(() => ({
      sessions: window.__mg.app.storage.sessions.length,
      done: window.__mg.app.storage.progress.tutorialComplete,
    }));
    expect(saved).toEqual({ sessions: 0, done: true });
  });

  test('the OS reduced-motion preference reaches the counting animation without changing the saved setting', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openApp(page);
    await page.evaluate(() => { window.__mg.app.storage.setSettings({ reducedMotion: false }); window.__mg.app.applySettings(); });
    await expect(page.locator('html')).toHaveClass(/reduced-motion/);
    await page.click('[data-action=count]');
    await page.click('[data-choice=count-play]');
    await page.waitForFunction(() => !!window.__mg.app.session);
    await page.evaluate((sixGroup) => {
      window.__mg.app.session.rounds[0].questions.next = () => ({ ...sixGroup, id: 'osm' });
    }, SIX);
    await waitPlaying(page);
    await page.waitForFunction(() => window.__mg.app.session.rounds[0].phase === 'counting');
    expect(await page.evaluate(() => window.__mg.app.session.settings.reducedMotion)).toBe(true);
    expect(await page.evaluate(() => window.__mg.app.storage.settings.reducedMotion)).toBe(false);
    await typeAnswer(page, 6);
    await fire(page);
    const s = await round(page);
    expect(s.layer.popped).toBe(6);
    expect(s.layer.active).toBe(0);
  });

  test('the same seed presents the same counting sequence', async ({ page }) => {
    const sequence = async () => {
      await startCount(page, { six: false, max: 10, seed: 777 });
      const first = (await round(page)).quantity;
      await typeAnswer(page, first);
      await fire(page);
      await page.waitForFunction(() => window.__mg.app.session.rounds[0].phase === 'counting' && window.__mg.app.session.rounds[0].resolvedTotal === 1);
      return [first, (await round(page)).quantity];
    };
    const a = await sequence();
    await page.evaluate(() => window.__mg.app.exit('menu'));
    const b = await sequence();
    expect(b).toEqual(a);
  });
});
