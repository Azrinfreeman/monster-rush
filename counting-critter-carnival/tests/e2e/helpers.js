import { test as base, expect } from '@playwright/test';

/** Every test fails on console errors, page errors or failed/missing asset requests. */
export const test = base.extend({
  problems: [async ({ page }, use) => {
    const problems = [];
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`[${m.type()}] ${m.text()}`); });
    page.on('pageerror', (e) => problems.push(`[pageerror] ${e.message}`));
    page.on('requestfailed', (r) => problems.push(`[requestfailed] ${r.url()}`));
    page.on('response', (r) => { if (r.status() >= 400) problems.push(`[http ${r.status()}] ${r.url()}`); });
    await use(problems);
    expect(problems, 'console/page/network problems').toEqual([]);
  }, { auto: true }],
});
export { expect };

export async function openApp(page, seed = 12345) {
  await page.goto(`/?test=1&seed=${seed}`);
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
}

export async function waitPlaying(page) {
  await page.waitForFunction(() => window.__mg.app.session?.state.current === 'playing', null, { timeout: 15000 });
}

export async function startSolo(page, { topic = 'addition', target = 100, difficulty = 'medium', seed = 12345 } = {}) {
  await openApp(page, seed);
  await page.click('[data-action=play]');
  await page.click('[data-choice=players-1]');
  await page.click(`[data-choice=difficulty-${difficulty}]`);
  await page.click(`[data-choice=target-${target}]`);
  await page.click(`[data-choice=topic-${topic}]`);
  await waitPlaying(page);
  await freezeSpawns(page);
}

export async function startTwoPlayer(page, { topic = 'addition', difficulty = 'medium', seed = 12345 } = {}) {
  await openApp(page, seed);
  await page.click('[data-action=play]');
  await page.click('[data-choice=players-2]');
  await page.click(`[data-choice=difficulty-${difficulty}]`);
  await page.click(`[data-choice=topic-${topic}]`);
  await waitPlaying(page);
  await freezeSpawns(page);
}

export async function startFourPlayer(page, { topic = 'addition', difficulty = 'medium', seed = 12345 } = {}) {
  await openApp(page, seed);
  await page.click('[data-action=play]');
  await page.click('[data-choice=players-4]');
  await page.click(`[data-choice=difficulty-${difficulty}]`);
  await page.click(`[data-choice=topic-${topic}]`);
  await waitPlaying(page);
  await freezeSpawns(page);
}

/** Stop natural spawning and clear anything already on screen so tests are deterministic. */
export async function freezeSpawns(page) {
  await page.evaluate(() => {
    for (const r of window.__mg.app.session.rounds) { r.spawnTimer = -1e6; r.enemies.length = 0; }
  });
}

/** Spawn a creature whose answer is `answer` at height `y` for player `p`. Returns its id. */
export async function spawn(page, answer, y = 150, p = 0) {
  return page.evaluate(([a, yy, pi]) => {
    const r = window.__mg.app.session.rounds[pi];
    const lane = r.pickLane(false);
    const e = r.spawnEnemy(lane < 0 ? 0 : lane);
    e.question = { ...e.question, id: `t${e.id}-${pi}`, displayText: `${a} + 0`, numericAnswer: a };
    e.questions[0] = e.question;
    e.y = yy;
    return e.id;
  }, [answer, y, p]);
}

export async function typeAnswer(page, digits, p = 0) {
  for (const d of String(digits)) {
    if (d === '-') await page.click(`[data-player="${p}"] [data-key="neg"]`);
    else await page.click(`[data-player="${p}"] [data-key="${d}"]`);
  }
}

export async function fire(page, p = 0) {
  await page.click(`.panel[data-player="${p}"] [data-key="fire"]`);
}

export const roundState = (page, p = 0) => page.evaluate((pi) => {
  const r = window.__mg.app.session.rounds[pi];
  return {
    score: r.score, hearts: r.hearts, streak: r.streak,
    enemies: r.enemies.map((e) => ({ id: e.id, x: e.x, vx: e.vx, y: e.y, a: e.question.numericAnswer })),
    result: r.result,
  };
}, p);
