# Counting Critter Carnival — implementation plan

Status: proposal only. No implementation, asset generation, project copying, or agent delegation has started.

## 1. Outcome and proposed direction

Create a second, independently runnable game in `counting-critter-carnival/` inside this repository. Keep the existing game and its current working files intact.

Working title: **Counting Critter Carnival**. A sunny garden carnival hosted by friendly animals and cute imaginary creatures. Children count objects and solve math to send playful bubbles toward carnival props. Animals are guides and spectators; they are never shot, hurt, defeated, or removed as targets.

This is a new presentation and counting experience built from the current game's foundation, rather than a replacement of its zombie sprites alone. Codex owns character design, art, visual direction, and all UI/UX. Claude Code owns architecture, gameplay logic, integration, persistence, tooling, and automated tests. Both roles remain inactive until implementation is requested.

Default interpretation of “counting how many need to shoot”: count a visible group, enter the quantity, then launch that many bubbles toward the objects. This is a proposed product choice, not an existing mechanic. The existing arithmetic loop remains available as a separate mode.

## 2. Current foundation and reuse

Verified from the current source:

- Vanilla JavaScript, Phaser 4.2.1, and Vite; no server backend. “Backend” ownership here means the pure game logic and supporting infrastructure.
- Numeric answer entry and submission already exist. Correct arithmetic answers resolve targets and trigger visual projectiles.
- The project includes solo, practice, two-player, and four-player team flows, adaptive questions, teacher tools, accessibility settings, local saves, and offline support.
- Art is generated from `scripts/generate-assets.mjs`; the current renderer also uses `src/game/background/GraveyardBackdrop.js`.
- Save data currently uses `mgmr:save`. Offline caching needs special attention because the current service worker removes other cache names on its origin.
- There are substantial uncommitted changes. The future copy must use the working tree at implementation time, including required untracked source files, rather than assuming the last commit represents the current game.

Reuse proven math, input, multiplayer, pooling, and session behavior where compatible. Do not introduce a framework, server, accounts, analytics, or new dependencies without a concrete need. Existing documented test counts are historical; establish actual counts when implementation begins.

## 3. Gameplay specification

### Count & Bubble — new entry mode

1. A friendly guide presents one group of objects on a floating tray, such as six felt stars.
2. The child counts the objects, enters `6`, and presses **Send bubbles**.
3. A correct answer commits one successful submission and awards points once. Six bubbles then visit six distinct objects, which turn into collectible sparkles or float into a basket.
4. The guide celebrates, the group clears, and the next group arrives.
5. A wrong answer gives gentle feedback such as “Let's count together.” No bubbles launch, no points are lost, and the objects stay available to count.

Use a proposed initial range of 1–5 for the introductory tier and 1–10 for the next tier. Store the ranges in data, with final tuning reviewed during the playable slice. Lay out objects without overlap; use a ten-frame arrangement for larger groups. Do not mix decorative objects into the countable region.

For the first release, Count & Bubble supports solo and practice. Existing multiplayer remains available through arithmetic modes. Counting multiplayer is deferred to avoid making simultaneous counting groups unreadable in small panels.

Counting rules:

- A group contains exactly `N` countable objects, has the numeric answer `N`, and resolves at most once.
- Bubble quantity is `N`, but scoring and statistics record one question, not `N` correct answers.
- Resolve correctness in pure rules. Bubble travel is presentation; it cannot award points or mutate question state.
- Ignore repeated submissions while a group is resolving. Pause, restart, and disposal cancel pending animation safely without replaying a reward.
- A valid completed group must never reappear because an animation was interrupted.
- Count & Bubble uses positive quantities only. Zero can be a later explicit “empty tray” lesson; negative quantities do not generate bubbles.
- Do not show equations or number badges that reveal the answer before submission. Provide an accessible countable-object list and a deliberate counting hint rather than announcing the total automatically.

### Arithmetic carnival — preserve the current learning scope

- Retain addition, subtraction, multiplication, division, mixed, and signed topics with existing ranges and numeric input behavior.
- Replace moving enemies with floating carnival targets carrying equations. A correct answer sends one bubble to the matching target, including answers of zero or negative numbers.
- Keep target selection, scoring, practice, adaptive behavior, waves, power-ups, and solo/multiplayer rules unless a specifically documented change is necessary.
- Translate boss encounters into **Big Parade Challenges**, shown as oversized nonliving floats with several puzzle stages. No health bars or injury reactions; use stage markers.
- Translate hearts into remaining round chances or carnival tickets, with neutral wording. A missed target floats past the collection ribbon; no creature suffers.
- Competitive play uses separate carnival lanes and team stars. Retain current competitive rules while removing battle presentation and language.
- Practice remains calm. Timed arithmetic may retain urgency through progress markers, without frightening faces, alarms, or shame.

## 4. Codex design brief

### Characters and art

Create original, consistent, readable characters:

| Character | Role | Visual direction |
| --- | --- | --- |
| Pip the rabbit | Main counting guide | Rounded silhouette, long soft ears, small festival vest |
| Tilly the turtle | Hint and practice guide | Rounded shell with simple spots, patient expression |
| Momo the cloud puff | Celebration companion | Soft cloud body, tiny hands, gentle smile |
| Bird friends | Multiplayer guides | Distinct silhouettes and player badges in addition to color |

Characters appear in the menu hero, tutorial, hints, and results. Countable targets are nonliving objects: felt stars, wooden fruit tokens, paper flowers, and floating shapes. Avoid realistic food being fired at animals, animal-shaped targets, weapons, crosshairs, pain sounds, graves, monsters, and Halloween imagery.

Use generated SVG assets consistent with the existing pipeline. Codex owns the generator artwork and asset specifications; generated files are never hand-edited. Raster artwork is unnecessary for this initial direction.

### Visual system

- Bright garden setting with sky, distant hills, soft clouds, bunting, booths, and a collection ribbon.
- Proposed palette: cream `#FFF8E7`, sky `#DDF4FF`, mint `#BCEBD5`, lavender `#D9C7F3`, coral `#F29C88`, and ink `#23354A`. Check actual text and control contrast; pastel colors are primarily surfaces.
- Rounded cards, clear hierarchy, generous touch areas, system sans-serif text, and plain equation typography.
- Player identity combines color, shape, and a label. Correctness uses text and an icon alongside color.
- Soft bubble pops and cheerful tones. Reduced motion replaces travel and bouncing with brief static confirmation; avoid flashing effects.

### UI deliverables

Codex designs and implements the visual layer for:

1. Title screen with illustrated guides and clear Count & Bubble / Math Carnival entry choices.
2. Mode, player, topic, difficulty, and round-goal selection with progressive disclosure.
3. Counting arena, arithmetic arena, HUD, answer display, keypad, Send bubbles control, and pause control.
4. Tutorial, counting hints, feedback, countdown, challenge banners, results, and rematch.
5. Settings, teacher tools, adult gate, dialogs, credits, loading, and offline presentation.
6. Responsive solo, two-player, and four-player compositions; high contrast, text scaling, keyboard focus, and reduced motion.

Design artifacts live in the new app's `docs/design/`: `design-spec.md`, `asset-spec.md`, and `ui-contract.md`. Include screen states, spacing/type/color tokens, character expressions, asset dimensions and anchors, and motion timings. Codex supplies localized copy and accessible names; Claude validates localization coverage.

## 5. Separate project and data boundaries

Planned layout; create it only during implementation:

```text
counting-critter-carnival/
  AGENTS.md
  README.md
  package.json
  package-lock.json
  index.html
  vite.config.js
  playwright.config.js
  docs/design/
  scripts/generate-assets.mjs
  public/assets/
  public/icon.svg
  public/manifest.webmanifest
  public/sw.js
  src/data/
  src/math/
  src/game/systems/
  src/game/scenes/
  src/game/entities/
  src/game/background/
  src/game/effects/
  src/ui/
  src/styles/
  src/storage/
  tests/unit/
  tests/e2e/
```

Claude creates an explicit source/config/document allowlist for the copy. Include required entry points and untracked source dependencies. Exclude `.git`, dependencies, build outputs, reports, temporary files, media references, releases, local secrets, the destination itself, and generated Android build artifacts. Copy the dependency lockfile without inspecting its contents; update package identity using normal package tooling. Generate the new theme's assets from its own generator.

The new app must not import parent source or load parent assets. Use its own package identity, saves such as `ccc:save:v1`, manifest identity, icons, and service-worker cache prefix. Do not migrate or clear the existing game's saves.

Use proposed development port 5174 and preview/e2e port 4174, with matching strict-port and test configuration. Run and deploy the games on separate origins for the initial release: the parent's existing cache cleanup can delete sibling caches on a shared origin. Within the new app, restrict cache cleanup to its own prefix and service-worker registration to its own base URL. Same-origin cohosting requires separate compatibility work and is outside the first release.

Web/PWA is the first deliverable. Android packaging is a later phase if requested: use a separate app ID and regenerate icons/splash assets; never overwrite or reuse the original app's identity or release files.

## 6. Ownership and integration contract

| Owner | Primary responsibility | Files / deliverables |
| --- | --- | --- |
| Codex | Product appearance, characters, art, UI/UX, visual code | Design docs, SVG generator artwork, styles, UI markup, backdrop art, view presentation, visual effects |
| Claude Code | Architecture and functional implementation | Project scaffold/config, pure counting/math rules, controllers, session orchestration, input behavior, storage, audio integration, asset loading, offline support, tests |
| Claude Code, using Codex specifications | Wiring design into gameplay | Scene lifecycle, event subscriptions, view pooling, localization integration, mode routing |
| Codex | Visual acceptance review | Screenshots and corrections across modes, viewports, and accessibility settings |

Shared files include `GameplayScene.js`, `CreatureView.js`, `playerPanel.js`, `screens.js`, `assets.js`, localization, and the generator. Assign one writer at a time. Codex supplies or implements presentation changes; Claude wires behavior in a subsequent handoff. Do not make simultaneous edits to the same files.

Preserve `CreatureView`'s existing public API where feasible (`attach`, `setQuestion`, `setDanger`, `animate`, `setPosition`, `hide`, `root`). It can render carnival props despite the inherited class name. If counting groups need a separate view, add it without forcing a counting-specific signature into the arithmetic view.

Before coding, agree on a small pure-data contract for counting questions, object layout, submission results, and feedback events. Proposed counting fields: a distinct question kind, quantity, deterministic item IDs, and object type. Do not masquerade counting as an arithmetic operator: Claude must audit validation, persistence, summaries, weak-fact practice, and teacher reporting for the new kind.

Keep the existing arithmetic question schema compatible. Seeds must reproduce counting quantities and layout. Question generation and validation stay independent of Phaser and DOM. Presentation receives resolved object IDs and bubble count; it does not inspect the rendered scene to decide correctness.

Keep useful internal test hooks and selectors, including `window.__mg.app` behind `?test=1` and `data-key="fire"`, even when visible labels become Send bubbles. Update tests that intentionally assert graveyard scene names or old themed assets in the new copy. No test edits in the original game.

## 7. Implementation sequence and handoffs

1. **Claude — preserve and isolate.** Record the pre-existing working-tree status, establish an allowlisted working-tree copy, configure independent commands/ports/identity/storage/cache behavior, and run the copied baseline checks. If baseline failures exist, distinguish inherited failures from new changes before proceeding.
2. **Codex — design system and contracts.** Deliver the character sheets, asset inventory, UI states, localized copy, responsive specifications, and presentation contracts. Review the counting interaction at the design level before adding rules.
3. **Claude — functional slice.** Add pure counting generation and resolution, explicit question-kind validation/storage/reporting, mode selection, state transitions, and one playable solo counting round with placeholder props. Preserve the arithmetic regression baseline.
4. **Codex — visual implementation.** Implement original SVG art, the garden background, tokens, menus, keypad/HUD presentation, feedback, and results using the agreed interfaces. Remove inherited zombie imagery and language throughout the new app.
5. **Claude — integration and parity.** Wire assets, effects, audio, tutorial/hints, teacher reporting, practice, accessibility behavior, existing arithmetic multiplayer, and PWA behavior. Implement any remaining state/animation cancellation boundaries.
6. **Codex — visual QA.** Review the actual integrated experience at the required sizes, including the densest counting group, longest labels, high contrast, and 150% text. Hand functional defects to Claude; correct design defects directly.
7. **Claude — final verification.** Run the release checks, document actual results and known device limitations, and verify changes outside the new folder are limited to this planning document or explicitly agreed documentation.

Each handoff includes changed files, interface changes, remaining issues, and relevant check results. This document does not launch either agent or select a model/provider. Future delegated tasks must explicitly assign the design role to Codex and implementation role to Claude Code.

## 8. Verification and acceptance

Use focused checks while iterating. Add tests for new behavior rather than duplicating implementation details.

Counting unit tests must prove seeded reproducibility, exact visible quantity, range limits, distinct object IDs, one reward per group, wrong/empty input behavior, repeated submission handling, interrupted resolution, and validation/storage of the new question kind. Retain arithmetic tests for signed answers, target selection, scoring, adaptive questions, and multiplayer rules.

Browser coverage must prove:

- Six objects plus answer 6 produces six bubble destinations but one score/statistics update; wrong answers produce none.
- Practice hints and accessible descriptions represent the objects accurately without revealing the answer automatically.
- Pause/resume, restart, result transition, and reduced motion do not duplicate rewards or leave pooled views/projectiles active.
- Existing arithmetic solo, practice, two-player, and four-player flows work with the new theme.
- No scroll or clipped keypads at 1280×720, 1920×1080, 2560×1600, and 915×412; preserve logical arena aspect ratio and independent player controls.
- Focus, keyboard input, touch behavior, high contrast, and 100/125/150% text settings remain usable.
- Saves and reset affect only the new app; offline reload and service-worker upgrades use the new identity. Verify original and new app data/cache coexistence on their separate test origins.
- No console warnings/errors, missing assets, zombie/Halloween visuals, weapon effects, or harmful animal interactions. Check copy, tutorial, teacher screens, results, metadata, icon, and manifest as well as gameplay.

From the new app folder, run `npm test`, relevant targeted Playwright tests, then full `npm run test:e2e` and one explicit `npm run build` before completion. Do not claim current passing counts from older documentation. A representative manual multi-touch device check remains separate from automated pointer simulation.

Acceptance: the new folder runs and builds independently; counting works as specified; retained arithmetic modes pass regression coverage; Codex has reviewed the integrated visual experience; the original game's working files and user data remain intact. Record any inherited baseline failures and unresolved limitations explicitly.

## 9. Scope decisions held for later

- Working title, characters, palette, counting ranges, and the counted-bubble interpretation are proposed defaults for review.
- Counting multiplayer, zero-count lessons, additional worlds, new learning topics, and Android packaging are follow-up work.
- No implementation changes or delegation are authorized by this planning deliverable. Begin the phases above only after the user requests implementation.
