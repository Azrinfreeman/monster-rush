# Math Guardians: Monster Rush

A kid-first HTML5 math arcade game (ages 6-12). Math problems ride on falling creatures; the child
solves one, types the answer on a large keypad and fires before it reaches the defense line.
Solo score-target mode, Practice mode, and simultaneous local two-player split screen.
Static web app: no accounts, ads, analytics or backend. Everything is stored on the device.

## Versions used

| Tool | Version |
| --- | --- |
| Node.js | 24.19.0 |
| npm | 12.0.2 |
| Phaser | 4.2.1 (pinned exactly) |
| Vite | 8.3.1 |
| Vitest | 5.0.2 |
| Playwright (`@playwright/test`) | 1.63.0 |

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
```

Add `?dev` to the dev URL for a developer overlay (seed, spawn interval, fall speed, score, hearts,
forced question). It is compiled out of production builds. `?seed=123` replays a round with a fixed
seed in any build.

## How to play

1. **Title** -> **Play** (or **Practice**).
2. Choose **1 Player / 2 Players**, **difficulty**, **score target** (solo: 100 / 250 / 500), then
   **topic** (addition, subtraction, multiplication, division, mixed, signed numbers) and an optional
   **grade band** (Starter 6-7, Explorer 7-9, Challenger 9-12). Optional *Adaptive challenge* for solo.
3. Type the answer with the keypad (`1-9`, `0`, `±` negative toggle, `⌫` backspace) and press **FIRE**.
   The matching creature closest to the defense line is destroyed for **+10 points**.
   A wrong answer never costs a heart; it clears the entry with a gentle retry cue.
   A creature that crosses the line costs exactly one heart. You start with 3 hearts.
4. Every 50 points the level rises and creatures arrive slightly faster.

| Mode | Rules |
| --- | --- |
| Solo Classic | Reach the score target to win; lose when hearts hit zero. Waves with a short break, a boss every 3rd wave (two answers), Slow Time at a 5-streak and a one-hit shield at a 10-streak. |
| Two-player | Vertical split screen, independent playfield, keypad, score and hearts per side. Both sides get the same topic, difficulty and operation sequence. First to lose all hearts is defeated; the other wins immediately. No streak power-ups (symmetric rules). |
| Practice | No defeat and no time pressure: creatures wait at the line. Hints (number line / groups of dots / worked idea) appear after two misses in a row. Fixed 10 or 20 questions, then a friendly summary. |

**Controls.** Mouse and touch on the on-screen keypad (each keypad tracks its own pointers, so two
children can press at once). Desktop shortcuts drive **Player 1 in solo/practice only**: digits,
`-`, `Backspace`, `Enter`/`Space` to fire, `Esc` to pause. Two-player uses the on-screen keypads only.

The game pauses automatically when the tab is hidden, the window loses focus or the page is hidden,
and never spends a heart while paused.

## Accessibility and child safety

High-contrast mode, text size (normal/large/extra large), reduced motion (also honours the OS
setting), separate music and effects volume, optional read-aloud buttons (behind a replaceable
speech interface), screen shake / particles / vibration toggles, plain sans-serif equations,
distinct operator symbols, correctness shown with icon + text + motion (never color alone), no
gore, no jump scares, no shaming language.
Only settings, the last setup and small session summaries are stored (`localStorage`, key
`mgmr:save`). **Reset Local Data** and the Teacher/Parent panel are behind a simple arithmetic gate.

## Teacher / Parent panel

Title screen -> Teacher / Parent -> solve the grown-ups gate. Presets (Calm Practice, Classroom
Standard, Fast Challenge, Custom) and overrides for hearts, spawn interval, fall speed, largest
number, score target, practice question count, hints and which operations *Mixed* uses. A list of
recent sessions can be cleared at any time.

## Scripts

```bash
npm test            # Vitest unit tests (pure math/rules; no browser, no Phaser)
npm run test:e2e    # Playwright browser tests against a fresh production build
npm run build       # production build into dist/
npm run preview     # serve dist/ at http://localhost:4173
npm run assets      # regenerate the zombie / Halloween SVGs in public/assets
```

`npm run test:e2e` builds the app, starts `vite preview` on port 4173 and drives the locally installed
**Google Chrome** (`channel: 'chrome'`), so no browser download is required. To use Playwright's own
Chromium instead: `npx playwright install chromium`, then `PW_CHANNEL= npm run test:e2e`.
There is no linter configured (kept to essential tooling); the unit tests include a check that every
`t('key')` used in the source exists in the locale dictionary.

## Build and deploy

`npm run build` outputs a static `dist/` folder. `vite.config.js` sets `base: './'`, so the folder works
from the site root or any sub-path on any static host (GitHub Pages, Netlify, S3, a school web
server, or just opened from a file server). If you need an absolute base path:

```bash
VITE_BASE=/my-repo/ npm run build
```

The production build registers `sw.js` (versioned cache, network-first for the page so updates are
picked up when online) and ships a web app manifest, so it can be installed and replayed offline.
**Bump `CACHE_VERSION` in `public/sw.js` on every release.**

## Architecture

```
index.html
public/                 sw.js, manifest, icon
src/main.js             app bootstrap and navigation (menu screens <-> GameSession)
src/data/               defaults.js (ALL tuning), topics.js (ranges), localization.js (strings)
src/math/               seededRandom, generators, questionService, difficulty  (pure JS)
src/game/systems/       roundController, matchController, answerModel, targetResolver,
                        adaptive, summary, poolService                          (pure JS, testable in Node)
src/game/session.js     one round: controllers + DOM panels + Phaser game + lifecycle
src/game/scenes/        BootScene (preload hook), GameplayScene (renders arenas)
src/game/entities/      CreatureView (pooled Phaser view of one zombie: 2-frame walk, danger pose, label)
src/game/assets.js      asset manifest (keys, files, sizes) shared by the game, generator and tests
scripts/generate-assets.mjs   generates public/assets/**.svg (zombies, boss, Halloween props) and icon.svg
src/game/effects/       pooled particle bursts, confetti, floating text
src/game/audio.js       Web Audio engine (generated sounds; unlocks on first gesture)
src/ui/                 screens, playerPanel (HUD + keypad), dialogs, hints, speech, i18n, dev overlay
src/storage/store.js    versioned, validated localStorage with safe fallbacks
src/styles/             base, layout, components, accessibility
tests/unit, tests/e2e
```

Phaser owns the real-time canvas; semantic HTML/CSS owns menus, HUD, dialogs and keypads. The rules
live in `RoundController` (one player) and `MatchController` (two players), which know nothing about
Phaser or the DOM; the scene only renders their state and reacts to their events.
The Phaser canvas has a logical size of 1280x540 with `Scale.FIT` and centering; CSS sizes the host.

**Where to tune the game:** `src/data/defaults.js` (spawn intervals, fall speeds, caps, points, level
step, power-ups, waves, adaptive thresholds, presets) and `src/data/topics.js` (number ranges per
grade band and difficulty).

## Third-party packages and licenses

Phaser (MIT), Vite (MIT), Vitest (MIT), Playwright (Apache-2.0). No third-party art, audio or fonts:
all images are SVGs generated by `npm run assets` and all sounds are synthesized with Web Audio.
The reference game that inspired the mechanic was not copied: title, code, art and audio are original.

## Known limitations

- Art is original, generated by `scripts/generate-assets.mjs` as SVG files (hand-authored in code, not painted by an image model), so it is clean and cartoonish rather than painterly. Audio is simple synthesized tones.
- Real-device two-finger simultaneous touch is covered by simulated pointer events in the automated
  tests, but still needs a manual check on an actual touchscreen (see the manual matrix below).
- Read-aloud uses the browser's speech synthesis, whose voices vary by device.
- English only for now (the localization layer is ready for more dictionaries).
- Stretch topics (fractions, decimals, percentages, missing-number equations) are not implemented.
- Very short/wide phones place the keypad beside the arena in solo mode; two-player on such screens
  is playable but tight.

## Manual test matrix (not fully automatable)

- Resolutions: 1280x720, 1920x1080, 2560x1600 and a narrow Android landscape (layout is checked by
  Playwright; eyeball it too).
- Inputs: mouse, single touch, **two simultaneous touches on opposite split-screen halves**.
- Browsers: Chrome/Edge, Firefox, Safari/WebKit, Android Chrome, iPad Safari.
- Persistence: change settings, reload, verify, then Reset Local Data.

## Next recommended improvement

Add real recorded sound (zombie groans, a spooky music loop) and the feature-flagged fraction/decimal topics.
The SVG art can be edited by hand or replaced file-for-file in `public/assets/`.
