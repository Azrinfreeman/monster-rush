# AGENTS.md - Math Guardians: Monster Rush

Vanilla JS + Phaser 4.2.1 + Vite. Read `README.md` only when you need setup, deploy or architecture
details. This file is the short version, tuned to keep sessions cheap.

## Token-efficiency rules (follow these first)

**Look before you read**
- Use Grep/Glob to locate code, then Read only the needed lines (`offset` + `limit`). Do not read whole files "for context".
- Never read or list: `node_modules/`, `dist/`, `package-lock.json`, `test-results/`, `playwright-report/`, `tmp/`, `example.mp4`, the PDF spec.
- Do not re-read a file you just edited; Edit/Write already errors on failure.
- The project map below replaces exploring. Trust it unless a grep proves it wrong.

**Run the cheapest check that proves the change**
1. Pure rules/math change -> `npm test` (about 0.5 s, 50 tests). Usually enough.
2. DOM/Phaser change -> targeted e2e: `npx playwright test -g "<test name>"` (about 5 s each).
3. Full `npm run test:e2e` (about 1.6 min) and `npm run build` only once, at the end of a task.
- Trim command output: `... 2>&1 | tail -20`, or `grep -E "ok|x |passed|failed"`. Never dump full logs.
- Do not start the dev server for checks the e2e suite already covers. If you need a screenshot, use a small Playwright script and view it once, at a reduced size.
- Don't re-run a green suite "to be sure" when nothing changed.

**Work in batches**
- Make independent tool calls in one message (parallel Reads/Greps/Writes).
- Prefer one Write/Edit per file with the full change over many tiny edits.
- Avoid spawning subagents; this repo is small enough to handle inline. Only delegate broad, many-file sweeps.

**Keep output short**
- Report results, not narration: what changed, test result, one open risk. No file dumps, no repeating the diff.
- Don't paste large code blocks back to the user; link `path:line` instead.
- Ask a question only when truly blocked; otherwise choose the sensible default and mention it in one line.

## Project map (don't re-explore)

| Need | Go to |
| --- | --- |
| All tuning numbers (speed, spawn, points, presets, arena size) | `src/data/defaults.js` |
| Number ranges per band/difficulty | `src/data/topics.js` |
| Player-facing strings | `src/data/localization.js` (use `t('key')`) |
| Question generation (pure) | `src/math/{generators,questionService,difficulty,seededRandom}.js` |
| Rules for one player / two-player match (pure, no Phaser/DOM) | `src/game/systems/{roundController,matchController,answerModel,targetResolver,adaptive,summary}.js` |
| One round's lifecycle, pause, results | `src/game/session.js` |
| Rendering: arena, effects | `src/game/scenes/GameplayScene.js`, `src/game/effects/bursts.js` |
| Enemy (zombie) view: frames, danger, label | `src/game/entities/CreatureView.js` |
| Zombie / boss / Halloween prop art (SVG) | edit `scripts/generate-assets.mjs`, then `npm run assets`; keys and sizes in `src/game/assets.js` |
| Halloween background (moon, trees, tombstones, bats, wall) | `GameplayScene.drawBackground()` |
| HUD, entry, keypad (DOM) | `src/ui/playerPanel.js` |
| Menus, settings, teacher panel | `src/ui/screens.js` |
| Styles | `src/styles/*.css` |
| Unit tests | `tests/unit/*.test.js` |
| E2E tests and helpers | `tests/e2e/game.spec.js`, `tests/e2e/helpers.js` (`startSolo`, `spawn`, `typeAnswer`, `fire`) |

## Conventions

- Rules stay pure JS in `src/game/systems` and `src/math` (no Phaser, no DOM); Phaser only renders their state.
- Visual-only changes (art, colors, effects) must not touch rules, tuning or tests. Keep `CreatureView`'s public API
  (`attach`, `setQuestion`, `setDanger`, `animate`, `setPosition`, `hide`, `root`) stable.
- Never hand-edit files in `public/assets/`; change the generator and rerun `npm run assets` (a unit test checks every manifest file exists).
- Geometry lives in `src/data/defaults.js` (`GAME_H`, `SPAWN_Y`, `DEFENSE_Y`); tests import it, so do not hard-code y values.
- New player-facing text goes in `localization.js`; `tests/unit/app.test.js` fails on a missing key.
- Test hook: `?test=1` exposes `window.__mg.app`; `?seed=N` fixes the seed. E2E asserts no console warnings/errors.
- No new dependencies without a clear need. No emoji or decorative fonts in equations.
- Windows + Git Bash: quoting a heredoc that contains stray apostrophes can fail; use the Write tool for files.
- `npm run test:e2e` always rebuilds and starts its own preview server on port 4173 (kill a stale one if the port is busy).

## Definition of done

`npm test` green; relevant e2e test(s) green; full e2e + `npm run build` green once before reporting the task complete.

## UI work handoff

For UI/visual improvement tasks read `docs/UI_HANDOFF.md` (file map, e2e selectors that must not break, ideas, workflow).
