# Counting Critter Carnival — visual specification

Owner: Codex. Baseline: `fe3e816209cab68b25160cfffbc5c5e270834258`. Functional owner: Claude Code. The original game is outside this work.

## Direction

A small summer fair in a sunny garden: cream paper, stitched felt, rounded wooden signs, mint lawns, striped booths and little bubble highlights. Illustration uses rounded ink outlines, warm highlights and simple flat shapes. No external fonts, downloads or raster dependencies. Animals host the fair; every interactive target is a nonliving prop. Decorative flowers stay outside the counting tray.

## Guides

- **Pip**, rabbit: tall soft ears (one tilted), cream fur, coral cheeks, a teal festival vest with a single button. Main welcome and counting guide. Curious, encouraging, celebrating expressions; no angry or hurt expressions.
- **Tilly**, turtle: low oval silhouette, mint head and feet, ochre shell with large simple lavender patches, tiny neck scarf. Practice and hint guide. Patient smile, thinking and pleased expressions.
- **Momo**, cloud puff: scalloped cloud, little mitten hands, lavender shadow and tiny smile. Results and gentle celebrations. No face on targets.
- **Bird guides**: P1 round teal robin with a circle badge; P2 coral long-tailed finch with a diamond; P3 lavender crested bird with a triangle; P4 golden broad-winged bird with a square. Each wears its player number on a badge outside the face. Labels and silhouettes convey identity alongside color.

## Tokens

| Token | Value / purpose |
| --- | --- |
| cream | `#FFF8E7`, page and paper |
| sky | `#DDF4FF`, upper background |
| mint | `#BCEBD5`, secondary surfaces |
| lavender | `#D9C7F3`, selected surfaces |
| coral | `#F29C88`, decorative accents |
| ink | `#23354A`, body, equations and borders |
| muted ink | `#526476`, secondary copy |
| deep teal | `#176B60`, primary buttons with white text |
| success | `#176B47`, with check and explanatory copy |
| retry | `#8B452B`, with retry symbol and gentle copy |
| focus | `#23354A` outer ring with cream separation |

Pastels are surfaces, never low-contrast text on cream. Body text targets WCAG AA 4.5:1; large text/control boundaries 3:1. High contrast uses black surfaces, white text/borders and yellow selection/focus. Use solid equation plates in both modes.

Spacing: 4, 8, 12, 16, 24, 32, 48 px. Cards: 24–32 px corners; controls: 12–18 px; pills: fully rounded. Thin ink outlines and short offset shadows resemble layered paper. Body: system sans-serif, 16 px × user text scale, line-height 1.4. Headings: bold system sans, tight but readable tracking. Equations/digits: Arial/system sans, tabular numbers; no emoji, script type or decorative numerals.

## Screen states and copy

All strings use localization keys; English is the release locale. Copy inventory and wiring requirements are in `ui-contract.md`.

| Surface | Content and states |
| --- | --- |
| Loading/offline | Pip icon, title, loading text. Offline copy is calm and actionable; no faux connection alerts. |
| Welcome | Garden illustration, brand, “A little counting. A lot of wonder.”; Count & Bubble primary, Math Carnival secondary. Practice, How to play, Settings, Grown-up corner, About remain discoverable. |
| Count setup | Felt-star preview, 1–5 / 1–10 range choices, Play / Calm practice. Never imply multiplayer counting is supported. |
| Math setup | Progressively choose players, pace, goal, age band and topic. Guides illustrate choice cards; preserve existing routing. |
| Tutorial | Pip + 3 numbered steps. Counting: look, count, send bubbles. Arithmetic tutorial keeps its existing controller; theme its instructions and props. |
| Count round | Pip outside the tray; one clean tray with up to 10 distinct props. Prompt “How many can you count?” without total or equation. Answer output, Send bubbles, optional deliberate hint. |
| Math round | Floating paper/felt/wood props carry white equation plates. Big Parade Challenge uses stage dots. Collection ribbon replaces the defense wall; bubble station replaces a weapon. |
| Feedback | Success: check + “Lovely counting!” / “You found it!”; retry: circular arrow + “Let's count together.” / “Try another answer.” Empty: invite entry without scolding. |
| Pause/dialogs | Solid paper sheet, clear heading, Resume primary, Menu secondary. Confirmations explain exact scope and retain cancel. Adult gate remains functional. |
| Settings | Grouped controls, descriptive labels, visible selected state. Contrast, motion, text, sound and reading controls retain native behavior. |
| Teacher | Calm dense layout with labelled fields, presets, summaries and local-data controls. Readable tabular values; no decorative art in tables. |
| Results | Momo, neutral title for all outcomes, score/accuracy/learning summary, Rematch and Menu. Never rate a child or invent achievement thresholds. |

## Responsive composition

- 1280×720: menus max 1120 px; illustrated welcome in two columns. Solo canvas above wide keypad; two-player panels in their own halves. Four-player arithmetic uses existing supported arena and four independent panels.
- 1920×1080 / 2560×1600: retain bounded text/control widths, allow artwork/sky to expand. Do not stretch logical canvas aspect or equation glyphs.
- 915×412: solo keypad beside the arena. Two-player panels stay within their halves; reduce decorative padding before label size. Four-player follows Claude's existing minimum-device gate.
- Portrait/narrow: welcome stacks, choice cards wrap, settings/teacher use internally scrollable cards. Gameplay retains canvas fit and available controls.
- 150% text: preserve `--text-scale`; wrap labels; bounded menu/dialog scroll is permitted, document scroll and clipped gameplay keys are not. Never force unscaled text to pass a layout check. Keep controls at least 44 px where available; four-player minimum-size controls require explicit acceptance review.

## Motion

Button press: 80 ms, 2 px shift; hover: 140 ms. Menu transition: 160 ms opacity. Bubble travel: existing controller window, typically 240–400 ms. Pop: 160 ms scale/fade; celebration: small, nonflashing paper dots under 800 ms. No constant bouncing while counting. Hint outlines objects sequentially without decorative distractions.

Reduced motion (setting OR OS): static guides/background, no travel, shaking, confetti or stagger; brief check/outline confirmation. Presentation completion must never award or replay a reward. All callbacks/tweens belong to the existing scene lifecycle and cancellation interfaces.

## Acceptance

Review actual counting (including quantity 10), arithmetic, practice, two-player and four-player; required viewport matrix; 100/125/150% text; high contrast; OS and setting reduced motion; keyboard focus; long labels, teacher forms, dialogs and results. Preserve selectors, public view APIs, seeded hooks and independent pointer input. Record observed results separately from future integration requirements.
