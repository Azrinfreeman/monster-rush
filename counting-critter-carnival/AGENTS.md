# AGENTS.md - Counting Critter Carnival

Independent app (own package, ports 5174 dev / 4174 preview+e2e, save key `ccc:save:v1`, cache prefix `ccc-`).
Never import parent source or assets. Vanilla JS + Phaser 4.2.1 + Vite. Plan: `docs/implementation-plan.md`.
Ownership: Codex = characters, art, UI/UX, styles, generator artwork. Claude = rules, controllers, session, storage, tests, wiring.

- Rules stay pure JS in `src/game/systems` and `src/math` (no Phaser, no DOM).
- Never hand-edit `public/assets/`; edit `scripts/generate-assets.mjs`, run `npm run assets`.
- Text goes in `src/data/localization.js` via `t('key')`.
- Test hook: `?test=1` exposes `window.__mg.app`; `?seed=N` fixes the seed; keep `data-key="fire"` selector.
- Checks: `npm test` (pure rules), `npx playwright test -g "<name>"` (targeted), then full `npm run test:e2e` and `npm run build` once at the end.
