# Original SVG asset contract

Owner: Codex. All artwork is authored as SVG shapes in `scripts/generate-assets.mjs`, then generated with `npm run assets`. Never edit generated files. No external imagery, fonts, scripts or remote references.

## Common grammar

Ink `#23354A`, rounded caps/joins, 2–4 px outline at native size. Soft cream highlights, restrained mint/lavender/coral fills. Distinguish material through stitched star edges, wood-grain fruit medallions, folded paper petals and geometric cutouts. Targets have no eyes, limbs, faces or animal silhouettes. Counted props contain no visible quantities or badges. Generators are deterministic; expressions and frames do not use random shape changes.

## Inventory and geometry

| Asset | Native SVG size | Origin / anchor | Safe use |
| --- | --- | --- | --- |
| Pip / Tilly / Momo character sheets | 240×260 | bottom center `(120,246)` | Title, tutorial, hint and results; 12 px safe margin |
| Player birds 1–4 | 160×160 | bottom center `(80,150)` | UI identity; keep numbered shape badge legible |
| Welcome garden panorama | 1200×800 | center | Decorative only, cropped at edges; no copy embedded |
| Felt star | 104×140 | center `(52,70)` | Nonliving arithmetic float; equation plate belongs to view |
| Wooden fruit token | 104×140 | center | Apple emblem on circular wood disc, no face |
| Paper flower | 104×140 | center | Folded petals, no stem/face in target |
| Floating shape | 104×140 | center | Rounded diamond tile, no glyph that reveals count |
| Fifth float variant | 104×140 | center | Ribbon rosette for arithmetic |
| Parade float | 140×170 | center `(70,85)` | Oversized paper hot-air balloon; separate stage dots |
| Sun | 130×130 | center | Sky margin only |
| Garden tree variants | 200×260 | bottom center | Background edges only |
| Booth | 520×180 | bottom center | Distant scenery; no target confusion |
| Hills | 640×140 | bottom center | Far background |
| Clouds | 320×90 | center | Sky only; no motion in reduced mode |
| Bubble station | 120×92 / 104×104 | center | Round bowl/ring, never a barrel or launcher |
| Garden patches/signs | existing prop slot sizes | center | Harmless legacy loading aliases only |
| App icon | 192×192 viewBox | center | Pip face with ears on mint disc; generator also writes `public/icon.svg` |

Arithmetic view sizing (`SPRITE`) and public methods remain stable. Existing internal `zombieKey`/`zombieFile`/variant names may remain compatibility aliases, but generated paths and visible art are carnival props. Do not load inherited zombie graphics, and remove obsolete generated files through the generator's explicit own-directory cleanup.

## Character expressions

Implemented counting assets: `items/{felt-star,fruit-token,paper-flower,floating-shape}.svg` are 100×100 with center anchor `(50,50)`. `garden/tray.svg` is 900×340 with center anchor `(450,170)`; the counting view places it at logical `(730,300)` and reserves the left strip for the guide. `items/bubble.svg` is 64×64 with center anchor `(32,32)`, rendered at 44×44 during travel. Individual guide expression files, rather than a packed sheet, use the 240×260 geometry above.

Pip: welcome, thinking, celebrate. Tilly: welcome, thinking, celebrate. Momo: welcome, thinking, celebrate. Shared fixed eye positions make variants recognizable; celebration changes mouth/hand pose. Neither wrong answers nor misses trigger distress. SVGs contain no user-facing text; HTML supplies localized accessible names. Decorative images use empty alt and `aria-hidden`; meaningful guide portraits use names from localization.

## Counting layout

Claude supplies deterministic item IDs and normalized coordinates. Fit the tray within the logical arena viewport, reserve a separate guide strip, and place each item in its own five-column/two-row slot. Crop/scale the artwork inside its slot with clear gaps. Do not add decorative stars, flowers, bubbles or badges to the tray before submission. Guide and scenery must be outside its boundary. Correct bubbles use item IDs supplied by the committed resolution; art never computes rewards or correctness.

## Motion and loading

Two frame/danger aliases may share the same calm prop drawing; urgency changes a ribbon/outline only. No frightened or damaged target state. Rasterize at the existing 2× manifest scale for Phaser, keep source SVGs for DOM. Bubble highlights use lightweight vector primitives. Reduced motion is static confirmation. Every manifest path must exist after generation; legacy aliases must not introduce missing-asset requests.
