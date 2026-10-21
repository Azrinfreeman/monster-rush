import { DEFENSE_Y, SPAWN_Y } from '../../src/data/defaults.js';
import { ASSET_KEYS_FOR_TEST } from './assetKeys.js';
import {
  test, expect, openApp, startSolo, startTwoPlayer, startFourPlayer, spawn, typeAnswer, fire, roundState, waitPlaying, freezeSpawns,
} from './helpers.js';

test('startup splash presents the brand and can be skipped', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/?test=1&splash=hold'); // held open: the 1.85 s auto-close cannot race a slow first load
  const splash = page.locator('#startup-splash');
  await expect(splash).toBeVisible();
  await expect(splash.locator('#splash-title')).toHaveText('Counting Critter');
  await expect(splash.locator('#splash-subtitle')).toHaveText('Carnival');
  await page.screenshot({ path: 'test-results/startup-splash-1920x1080.png' });
  await splash.click({ position: { x: 20, y: 20 } });
  await expect(splash).toBeHidden();
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
});

test('the held splash survives a slow asset load and still closes on request', async ({ page }) => {
  // Reproduces the cold-start race: the load event arrives well after the 1.85 s auto-close.
  await page.route('**/icon.svg', async (route) => { await new Promise((r) => setTimeout(r, 2600)); await route.continue(); });
  await page.goto('/?test=1&splash=hold');
  const splash = page.locator('#startup-splash');
  await expect(splash).toBeVisible();
  await page.waitForTimeout(2200);
  await expect(splash).toBeVisible();
  await splash.click({ position: { x: 20, y: 20 } });
  await expect(splash).toBeHidden();
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
});

test('two-player background uses one continuous top-down map', async ({ page }) => {
  await startTwoPlayer(page);
  const layers = await page.evaluate(() => {
    const list = window.__mg.app.session.scene.children.list;
    const count = (name) => list.filter((child) => child.name === name).length;
    return {
      grounds: count('graveyard-ground'),
      paths: count('zombie-walking-paths'),
      walls: count('defense-wall'),
      dividers: count('arena-dividers'),
    };
  });
  expect(layers).toEqual({ grounds: 1, paths: 1, walls: 1, dividers: 1 });
});

test('background supports high contrast with reduced motion', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => {
    const app = window.__mg.app;
    app.storage.setSettings({ highContrast: true, reducedMotion: true });
    app.applySettings();
  });
  await startSolo(page);
  await expect(page.locator('html')).toHaveClass(/hc/);
  await expect(page.locator('html')).toHaveClass(/reduced-motion/);
  const background = await page.evaluate(() => {
    const scene = window.__mg.app.session.scene;
    return {
      highContrast: scene.backdrop.highContrast,
      still: scene.backdrop.still,
      grounds: scene.children.list.filter((child) => child.name === 'graveyard-ground').length,
    };
  });
  expect(background).toEqual({ highContrast: true, still: true, grounds: 1 });
});

for (const players of [2, 4]) {
  test(`wandering questions keep readable spacing in ${players}-player gameplay`, async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await (players === 2 ? startTwoPlayer(page) : startFourPlayer(page));
    const first = await spawn(page, 12345, SPAWN_Y + 80);
    const second = await spawn(page, 54321, SPAWN_Y + 80);
    await page.evaluate(([aId, bId]) => {
      const round = window.__mg.app.session.rounds[0];
      const a = round.enemies.find((e) => e.id === aId);
      const b = round.enemies.find((e) => e.id === bId);
      a.x = round.wanderBounds[0];
      b.x = round.wanderBounds[1];
      Object.assign(a, { targetX: b.x, vx: 0.16, wanderSpeed: 0.16, retargetIn: 100 });
      Object.assign(b, { targetX: a.x, vx: -0.16, wanderSpeed: 0.16, retargetIn: 100 });
    }, [first, second]);
    await page.waitForTimeout(1800);
    const spacing = await page.evaluate(([aId, bId]) => {
      const scene = window.__mg.app.session.scene;
      const views = [aId, bId].map((id) => scene.views[0].get(id));
      const halfWidths = views.map((view) => (view.label.displayWidth + 32) * view.root.scaleX / 2);
      return Math.abs(views[0].root.x - views[1].root.x) - halfWidths[0] - halfWidths[1];
    }, [first, second]);
    expect(spacing).toBeGreaterThan(4);
  });
}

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
    await expect(page.locator('.panel[data-player="0"] .closest-equation')).toContainText('4321 + 0');
    await expect(page.locator('.panel[data-player="0"] .sr-only li')).toHaveCount(2);
    await typeAnswer(page, 4321);
    await expect(page.locator('.panel[data-player="0"] .entry')).toHaveText('4321');
    await Promise.all([
      page.waitForFunction(() => {
        const scene = window.__mg.app.session.scene;
        return scene.projectiles.created === 1
          && scene.children.list.some((o) => o.name === 'answer-projectile' && o.visible);
      }),
      fire(page),
    ]);
    const s = await roundState(page);
    expect(s.score).toBe(10);
    expect(s.enemies.map((e) => e.id)).toContain(far);
    expect(s.enemies.map((e) => e.id)).not.toContain(near);
    await expect(page.locator('.hud-stat b').first()).toHaveText('10');
    await expect(page.locator('.panel[data-player="0"] .feedback')).toContainText('You found it!');
    await expect(page.locator('.panel[data-player="0"] .entry')).toHaveText('');
    await page.waitForFunction(() => {
      const pool = window.__mg.app.session.scene.projectiles;
      return pool.created === 1 && pool.free.length === 1;
    });
  });

  test('zombies walk down top-down lanes at a consistent size', async ({ page }) => {
    await startSolo(page);
    const farId = await spawn(page, 8101, SPAWN_Y);
    const nearId = await spawn(page, 8102, DEFENSE_Y - 2);
    const poses = await page.evaluate((ids) => {
      const scene = window.__mg.app.session.scene;
      return ids.map((id) => {
        const view = scene.views[0].get(id);
        return {
          y: view.root.y,
          scale: view.root.scaleX,
          feet: view.root.y + view.shadow.y * view.root.scaleY,
        };
      });
    }, [farId, nearId]);
    expect(poses[0].feet).toBeGreaterThan(190);
    expect(poses[1].feet).toBeLessThanOrEqual(DEFENSE_Y + 2);
    expect(poses[1].y).toBeGreaterThan(poses[0].y);
    expect(Math.abs(poses[1].scale - poses[0].scale)).toBeLessThan(0.01);
  });

  test('zombies roam sideways without leaving the player arena', async ({ page }) => {
    await startSolo(page, { seed: 24680 });
    const id = await spawn(page, 8123, 220);
    const start = await page.evaluate((enemyId) => {
      const scene = window.__mg.app.session.scene;
      const enemy = window.__mg.app.session.rounds[0].enemies.find((e) => e.id === enemyId);
      return { ruleX: enemy.x, viewX: scene.views[0].get(enemyId).root.x };
    }, id);
    await page.waitForTimeout(1800);
    const end = await page.evaluate((enemyId) => {
      const scene = window.__mg.app.session.scene;
      const enemy = window.__mg.app.session.rounds[0].enemies.find((e) => e.id === enemyId);
      return { ruleX: enemy.x, viewX: scene.views[0].get(enemyId).root.x };
    }, id);
    expect(Math.abs(end.ruleX - start.ruleX)).toBeGreaterThan(0.02);
    expect(Math.abs(end.viewX - start.viewX)).toBeGreaterThan(20);
    expect(end.ruleX).toBeGreaterThanOrEqual(0.08);
    expect(end.ruleX).toBeLessThanOrEqual(0.92);
  });

  test('wrong answer gives gentle feedback, clears entry, keeps hearts and score', async ({ page }) => {
    await startSolo(page);
    await spawn(page, 4321, 150);
    await typeAnswer(page, 99);
    const projectilesBefore = await page.evaluate(() => window.__mg.app.session.scene.projectiles.created);
    await fire(page);
    const s = await roundState(page);
    expect(s.hearts).toBe(3);
    expect(s.score).toBe(0);
    expect(s.enemies.length).toBe(1);
    expect(await page.evaluate(() => window.__mg.app.session.scene.projectiles.created)).toBe(projectilesBefore);
    await expect(page.locator('.panel[data-player="0"] .feedback')).toContainText('Try another answer.');
    await expect(page.locator('.panel[data-player="0"] .entry')).toHaveText('');
  });

  test('reduced motion shows the hit cue and recycles the projectile without travel', async ({ page }) => {
    await startSolo(page);
    await page.evaluate(() => { window.__mg.app.session.settings.reducedMotion = true; });
    await spawn(page, 4321, 150);
    await typeAnswer(page, 4321);
    await fire(page);
    expect((await roundState(page)).score).toBe(10);
    await page.waitForFunction(() => {
      const pool = window.__mg.app.session.scene.projectiles;
      return pool.created === 1 && pool.free.length === 1;
    });
    expect(await page.evaluate(() => window.__mg.app.session.scene.fx.flashes.created)).toBeGreaterThanOrEqual(2);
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
    expect(after.enemies[0].x).toBe(before.enemies[0].x);
    expect(await page.evaluate(() => window.__mg.app.session.rounds[0].time)).toBe(t0);
    await page.click('[data-action=resume]');
    await page.waitForTimeout(500);
    const resumed = await roundState(page);
    expect(resumed.enemies[0].y).toBeGreaterThan(before.enemies[0].y);
    expect(Math.abs(resumed.enemies[0].x - before.enemies[0].x)).toBeGreaterThan(0.005);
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
    await expect(card).toContainText('Look what you learned!');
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

test.describe('onboarding and focused practice', () => {
  test('How to play runs one guided question and returns to the menu', async ({ page }) => {
    await openApp(page);
    await page.click('[data-action=tutorial]');
    await expect(page.locator('[data-screen="tutorial.title"]')).toBeVisible();
    await page.click('[data-action=start-tutorial]');
    await waitPlaying(page);
    await page.waitForFunction(() => window.__mg.app.session.rounds[0].enemies.length === 1);
    await expect(page.locator('.tutorial-coach')).toContainText('Solve the equation');
    await typeAnswer(page, 5);
    await expect(page.locator('.tutorial-coach')).toContainText('press Send bubble');
    await fire(page);
    await expect(page.locator('.result-card[data-result="complete"]')).toBeVisible();
    expect(await page.evaluate(() => window.__mg.app.storage.progress.tutorialComplete)).toBe(true);
    await page.click('[data-action=tutorial-done]');
    await expect(page.locator('[data-screen="title"]')).toBeVisible();
  });

  test('saved weak facts can start focused one-at-a-time practice', async ({ page }) => {
    await openApp(page);
    await page.evaluate(() => {
      window.__mg.app.storage.setPracticeQuestions([{
        op: 'add', displayText: '2 + 3', numericAnswer: 5, factKey: 'add:2+3',
        factLabel: { kind: 'expr', text: '2 + 3' }, explanation: { kind: 'add', a: 2, b: 3 }, topic: 'addition',
      }]);
      window.__mg.app.go('title', { replace: true });
    });
    await expect(page.locator('[data-action=practice-weak]')).toBeVisible();
    await page.click('[data-action=practice-weak]');
    await waitPlaying(page);
    await page.waitForFunction(() => window.__mg.app.session.rounds[0].enemies.length === 1);
    const state = await page.evaluate(() => {
      const r = window.__mg.app.session.rounds[0];
      return { focused: r.focusedPractice, cap: r.currentCap(), text: r.enemies[0].question.displayText };
    });
    expect(state).toEqual({ focused: true, cap: 1, text: '2 + 3' });
    await typeAnswer(page, 5);
    await fire(page);
    expect((await roundState(page)).score).toBe(10);
  });
});

test.describe('two-player split screen', () => {
  test('both players can launch and recycle independent projectiles together', async ({ page }) => {
    await startTwoPlayer(page);
    await spawn(page, 1234, 170, 0);
    await spawn(page, 5678, 210, 1);
    await typeAnswer(page, 1234, 0);
    await typeAnswer(page, 5678, 1);
    const bothVisible = page.waitForFunction(() => {
      const scene = window.__mg.app.session.scene;
      const visible = scene.children.list.filter((o) => o.name === 'answer-projectile' && o.visible);
      return scene.projectiles.created === 2 && visible.length === 2;
    });
    await page.evaluate(() => {
      document.querySelector('.panel[data-player="0"] [data-key="fire"]').click();
      document.querySelector('.panel[data-player="1"] [data-key="fire"]').click();
    });
    await bothVisible;
    expect((await roundState(page, 0)).score).toBe(10);
    expect((await roundState(page, 1)).score).toBe(10);
    await page.waitForFunction(() => {
      const pool = window.__mg.app.session.scene.projectiles;
      return pool.created === 2 && pool.free.length === 2;
    });
  });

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

test.describe('four-player 2v2 battle', () => {
  test('four independent keypads accept simultaneous touches and score separately', async ({ page }) => {
    await startFourPlayer(page);
    await expect(page.locator('.panel')).toHaveCount(4);
    await expect(page.locator('.panel .key')).toHaveCount(52);
    for (let i = 0; i < 4; i++) await spawn(page, i + 3, 180 + i * 20, i);
    await page.evaluate(() => {
      for (let i = 0; i < 4; i++) {
        const el = document.querySelector(`.panel[data-player="${i}"] [data-key="${i + 3}"]`);
        el.dispatchEvent(new PointerEvent('pointerdown', { pointerId: i + 1, pointerType: 'touch', bubbles: true, cancelable: true, button: 0 }));
      }
      for (let i = 0; i < 4; i++) {
        const el = document.querySelector(`.panel[data-player="${i}"] [data-key="${i + 3}"]`);
        el.dispatchEvent(new PointerEvent('pointerup', { pointerId: i + 1, pointerType: 'touch', bubbles: true }));
        document.querySelector(`.panel[data-player="${i}"] [data-key="fire"]`).click();
      }
    });
    for (let i = 0; i < 4; i++) {
      expect((await roundState(page, i)).score).toBe(10);
      await expect(page.locator(`.panel[data-player="${i}"] .entry`)).toHaveText('');
    }
  });

  test('a team loses only after both teammates are eliminated', async ({ page }) => {
    await startFourPlayer(page);
    await page.evaluate(() => { window.__mg.app.session.rounds[0].hearts = 1; });
    await spawn(page, 100, DEFENSE_Y - 2, 0);
    await expect(page.locator('.panel[data-player="0"] .eliminated')).toBeVisible();
    await expect(page.locator('.panel[data-player="0"] .key').first()).toBeDisabled();
    await expect(page.locator('.panel[data-player="1"] .key').first()).toBeEnabled();
    expect(await page.evaluate(() => window.__mg.app.session.match.ended)).toBe(false);

    await page.evaluate(() => {
      window.__mg.app.session.rounds[1].hearts = 1;
    });
    await spawn(page, 101, DEFENSE_Y - 2, 1);
    await expect(page.locator('.result-card[data-result="victory"][data-player="2"]')).toBeVisible();
    await expect(page.locator('.result-card[data-result="victory"][data-player="3"]')).toBeVisible();
    await expect(page.locator('.result-card')).toHaveCount(4);
    await expect(page.locator('.result-card[data-player="2"]')).toContainText('Team 2');
    await expect(page.locator('.result-card[data-player="3"]')).toContainText('Place 1');
  });

  test('small landscape screens receive a recoverable size warning', async ({ page }) => {
    await page.setViewportSize({ width: 915, height: 412 });
    await openApp(page);
    await page.click('[data-action=play]');
    await page.click('[data-choice=players-4]');
    await page.click('[data-choice=difficulty-medium]');
    await page.click('[data-choice=topic-addition]');
    await expect(page.locator('[data-screen="players.fourTooSmallTitle"]')).toBeVisible();
    await expect(page.locator('.shell')).toHaveCount(0);
    await page.getByRole('button', { name: 'Play with 2 players' }).click();
    await expect(page.locator('[data-screen="difficulty.title"]')).toBeVisible();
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
