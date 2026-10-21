# Count & Bubble: functional contract (Claude, branch `feat/critter-core`)

Pure rules and wiring that presentation code can rely on. Presentation (Codex) must not decide correctness,
scoring or when a group clears; it only renders what these interfaces hand it.

## Question (kind `count`)

Made by `createCountingService({ seed, max })` in `src/math/countingService.js` (tiers `max` 5 or 10, data in `src/data/counting.js`).

```
{ kind: 'count', id, quantity, numericAnswer (= quantity), objectType, layout: 'scatter' | 'tenFrame',
  items: [{ id, col, row, x, y }], factKey: 'count:N', topic: 'counting', difficultyValue }
```

- `objectType` is one of `felt-star | fruit-token | paper-flower | floating-shape` (nonliving only; animals are never targets).
- `x`/`y` are normalized 0..1 inside a ten-frame tray (5 columns x 2 rows). Each item owns a distinct slot, so objects never overlap.
- Item ids are deterministic per service (`c<index>-<n>`); the same seed reproduces quantities, objects, ids and layout.
- No `op`, no `displayText`, no equation, nothing that reveals the answer. Validation: `validateAnswer(q, value)` in `src/math/answerValidation.js` (count answers must be the exact positive integer).

## Controller: `CountingRoundController` (`src/game/systems/countingController.js`)

Phases: `idle` -> `counting` -> `resolving` -> `idle` ... until `groups` are resolved; the result (`victory` for Play, `complete` for Practice) is deferred until the last resolve window ends.

- `round.group`: the group on the tray (null while idle/resolving). `round.resolution`: last committed `{ token, groupId, objectType, bubbleCount, itemIds, items, points, seconds }`.
- `submit(value)` returns `correct | wrong | ignored`. Ignored (not an attempt): empty input, or any phase other than `counting` (this is the repeated-submission guard).
- A correct count of N: N destinations (`resolution.itemIds`), but exactly one score update (+`BASE_POINTS`) and one `stats.correct`.
- Events (via `round.on`): `groupShown {group}`, `resolve {resolution, points, score, streak}`, `wrong {consecutive, hint}`, `end {result}`.
  `hint` is `{ groupId, itemIds }` only in practice after 2 consecutive wrong counts (and only if the teacher hints setting is on), otherwise `null`.
- HUD-compatible fields so the shared panel works unchanged: `score streak level hearts(=0) maxHearts(=0) enemies(=[]) isPractice destroyedTotal slowTime shield wavesEnabled wave`.
  There are no hearts in counting: `maxHearts` is 0, so the hearts strip renders empty (design should hide it for `data-kind="count"`).
- Counting never enters the arithmetic weak-fact queue (`stats.weakFacts` stays empty); `topicBreakdown.count` records shown/correct.

## Session / DOM hooks

- `setup.activity === 'count'` selects Count & Bubble (not persisted; arithmetic is the default). Persisted: `setup.countMax` (5|10). Solo and practice only.
- `session.kind` is `'count' | 'arithmetic'`; the shell root has `data-kind`. Test hooks kept: `?test=1`, `window.__mg.app`, `data-key="fire"`.
- Saved sessions carry `kind` (`count`), `mode` (`count-classic | count-practice`), `topic` (`counting-5 | counting-10`).
- Panel options added to `createPlayerPanel`: `allowNegative` (false hides the sign key) and `fireLabelKey` (`count.fire` = "Send bubbles").
- Screens added: title button `data-action="count"`, screen `countSetup` (`data-count-max`, `data-choice="count-play" | "count-practice"`).
- Accessible object list: `src/ui/countingA11y.js`, a plain group of spans (`[data-count-objects]`), deliberately not a list so the total is not announced.

## Scene hooks (placeholder presentation to replace)

`src/game/scenes/CountingLayer.js` is a placeholder drawn with Phaser primitives. Keep its public methods when replacing the art:

| Method | Called when |
| --- | --- |
| `sync(round)` | every frame; shows a new group when `round.group.id` changes |
| `onResolve(resolution)` | correct answer; one bubble per `itemIds` entry, then the items pop |
| `onHint(hint)` | practice counting hint; highlight objects one by one |
| `cancelAll()` / `destroy()` | new group, scene shutdown; must kill every pending tween and remove bubbles, labels and leftover items |

`layer.stats = { launched, popped, active, groupsShown }` is asserted by `tests/e2e/counting.spec.js`; keep it accurate.
`GameplayScene` edits are limited to constructing the layer, calling `sync`, and `drawCountingPlaceholderBackdrop` (replace with the garden backdrop). Reduced motion: no travel or stagger, static confirmation.

## Shared files touched by this slice (additive, one writer at a time)

`GameplayScene.js` (4 small hooks), `playerPanel.js` (2 options), `screens.js` (title button + `countSetup`), `localization.js` (one `count.*` block; copy is placeholder), `session.js`, `main.js`, `store.js`, `questionService.js`.

## Update: hints, tutorial, reporting, audio, motion (functional, no shared-file markup yet)

Requirements for the presentation pass (Codex implements markup/copy; Claude's behavior is already in place):

- **Manual hint.** `session.requestHint(0)` (also the `H` key) asks for a counting hint. Practice only, only when the teacher allows hints, ignored while a previous hint is still playing. Returns `{status:'hint'|'ignored'}`. Add a hint button (e.g. Tilly the turtle) that calls it, shown only when `session.kind === 'count' && round.isPractice`. The rules emit `hint {hint:{groupId,itemIds}}` (manual) or `wrong {hint}` (automatic after 2 wrong); both call `CountingLayer.onHint`. `stats.hintsUsed` and `summary.hints` count hints; show it in results/teacher view if desired.
- **Counting tutorial.** `app.startCountTutorial()` starts one fixed lesson (three objects, hints on, nothing saved except `tutorialComplete`). Needs a title/How-to entry point (markup) and these localization keys (the coach line stays blank until they exist): `count.tutorial.watch` (lesson start), `count.tutorial.count` (group on tray), `count.tutorial.send` (first digit typed), `count.tutorial.success` (answered). Result screen action stays `data-action="tutorial-done"`.
- **Teacher reports.** Saved sessions have `kind` (`count`|`arithmetic`), `mode` (`count-classic`|`count-practice`), `topic` (`counting-5`|`counting-10`), `correct` (= groups counted), `attempts`, `hints`. The `teacher.session` template should branch on `kind`; for counting show groups counted and hints, not points/accuracy of facts. Counting never enters weak-fact practice.
- **Audio** (done, in `audio.js`): soft sine/triangle only. `laser` is removed (`bubble` replaces it); a `pop` plays per bubble timed to arrival (0.26 s + k x 0.28 s, matching `COUNTING.resolvePerBubble`). Keep `CountingLayer` flight at 260 ms and stagger at `COUNTING.resolvePerBubble` so sounds line up.
- **Reduced motion.** `session.settings.reducedMotion` is now saved setting OR OS preference (live), and `html.reduced-motion` follows the same rule. Read `session.settings`, not `storage.settings`, in scene/layer code.
