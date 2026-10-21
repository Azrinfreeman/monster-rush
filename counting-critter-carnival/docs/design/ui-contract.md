# UI and integration contract

Codex owns presentation; Claude owns behavior. Baseline `fe3e816209cab68b25160cfffbc5c5e270834258`. Claude's functional slice `56c41a7918f148aae7648b4fc2602679dcb99287` and `docs/counting-core-contract.md` are authoritative for counting data and events. This document specifies integration requirements, not a second rules implementation.

## Writer ownership

Before shared edits, confirm a handoff with Claude. Codex requests exclusive presentation ownership of generator, styles, view art, backdrop, effects, UI markup and localized copy through DESIGN_READY_COMMIT. Claude holds scene lifecycle, routing, input handlers, session, storage, tests and configuration. Shared art-only hunks in scene and asset manifest are handed back explicitly. Any later behavioral change is Claude's responsibility.

## Preserve these surfaces

- `window.__mg.app` under `?test=1`; deterministic `?seed=N`.
- Screen `data-screen`, all existing `data-action`, `data-choice`, `data-band`, `data-setting`, `data-text-scale`, `data-preset`, `data-field`, `data-op` attributes.
- `.panel[data-player]`, `.entry`, `.feedback`, `.key[data-key]`, including internal `fire`, `back`, `neg`; arithmetic has 13 buttons, counting omits sign via supplied option. `.hud-stat b` score first.
- `.game-host canvas`, `.pause-btn`, `.hint`, `.result-card[data-result][data-player]`, `.dialog`, `.dialog-body p`, `.gate-input`, `.gate-msg`, `html.hc`, `--text-scale`.
- Independent pointer handlers and pointerId tracking. No shared multiplayer keypad, changed keyboard routing or math input behavior.
- `CreatureView`: `attach`, `setQuestion`, `setDanger`, `animate`, `setPosition`, `hide`, `root`, plus existing direction/frame hooks. Presentation can use carnival aliases without renaming the pure data model.
- CountingLayer: `sync`, `onResolve`, `onHint`, `cancelAll`, `destroy`, and accurate `{ launched, popped, active, groupsShown }` statistics.

## Counting presentation inputs

Question: `{kind:'count', id, quantity, objectType, layout, items:[{id,col,row,x,y}]}`. Controller decides valid answer, resolution, score, group lifecycle and cancellation boundaries. Presentation places only supplied items. `round.group` null means do not resurrect a group. Resolution supplies `{token,groupId,objectType,bubbleCount,itemIds,items,seconds}`. Use these IDs to animate distinct destinations. No DOM/canvas-derived correctness. A callback never increments score or advances a group.

Group states: awaiting -> counting -> resolving -> next/result, driven by Claude. Wrong leaves all objects available. Counting has no tickets/hearts: hide strip when `maxHearts===0` or `data-kind=count`. No answer total in prompt/equation/badge/automatically announced list. Accessible object spans identify each object, with no announced total; hint remains a deliberate teaching aid. Preserve practice's existing hint trigger until Claude provides a manual hint interface.

## Localized copy inventory

Existing keys retain their names, even where their old theme changes. English is the initial locale; never put new player-facing prose directly in render code.

| Key / family | English visual copy |
| --- | --- |
| `app.title`, `app.subtitle` | Counting Critter / Carnival |
| `app.tagline` | A little counting. A lot of wonder. |
| `menu.play` | Math Carnival |
| `count.title` | Count & Bubble |
| `count.intro` | Count the little treasures, then send them a bubble. |
| `count.prompt` | How many can you count? |
| `count.fire` | Send bubbles |
| `count.feedback.correct` | Lovely counting! |
| `count.feedback.wrong` | Let's count together. |
| `hud.fire` | Send bubble |
| `hud.hearts` | {n} tickets left |
| `hud.boss`, boss banner family | Big Parade Challenge |
| `hud.eliminated` | Player {n} is cheering you on. |
| `feedback.correct`, `feedback.wrong` | You found it! / Try another answer. |
| `tutorial.*` | Three clear arithmetic steps with carnival props; no shooting or enemies |
| `results.*` | Round complete / Look what you learned / Play again |
| `menu.teacher` / teacher title | Grown-up corner |
| guide name keys | Pip the rabbit / Tilly the turtle / Momo the cloud puff |
| bird identity keys | Player {n}, {shape} bird guide |

Review the entire localization file for zombie/Halloween/weapon/injury language, including teacher/help text and competitive results. Stable key names such as `boss` are implementation details. Feedback includes a check or retry symbol plus text, not color alone. Native form controls, semantic headings and dialog focus behavior remain intact.

## Functional handoff requirements (Claude)

1. Wire the counting-specific tutorial/hint experience and readable instructions without routing it through arithmetic lesson rules. Codex supplies illustration and copy; do not invent a new tutorial controller in presentation.
2. Counting teacher reports must use question kind, show counted groups rather than arithmetic facts, and exclude them from weak-fact arithmetic practice.
3. Session countdown, challenge banners, results and HUD should consume the themed localization; static result artwork can be styled without changing summary calculations.
4. Synthesized audio should be gentle bubble/chime tones; remove weapon/alarm character while preserving user sound settings. Claude owns audio wiring.
5. PWA metadata/loading/offline text and icon must use the carnival identity; retain new storage/cache boundaries. Codex generates the icon, Claude owns manifest/service worker/configuration.
6. Reduced-motion setting OR OS preference must reach Phaser effects, counting hints and travel as well as CSS. Preserve pause, restart, disposal and one-reward guards.
7. Keep the four-player minimum-size gate, canvas aspect, per-player areas and independent controls; never introduce hidden rules to fit a design.

## Handoff and acceptance record

Publish DESIGN_CONTRACT_COMMIT before implementation and DESIGN_READY_COMMIT after visual verification. List every shared file changed and remaining unimplemented interfaces. Claude integrates functional and presentation commits; Codex reviews the actual integrated playable counting, arithmetic/practice, 2P and 4P modes and sends focused visual corrections. Automated tests belong to Claude; Codex may run them, record exact results and report obsolete theme assertions without editing tests to conceal failures.
