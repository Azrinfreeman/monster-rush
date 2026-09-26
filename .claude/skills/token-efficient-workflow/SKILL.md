---
name: token-efficient-workflow
description: Use for any code change, bug fix, test run or review in the Math Guardians project. Keeps the task cheap in tokens - targeted reads, the cheapest sufficient test, batched tool calls, short reports. Also use when the user mentions token usage, cost or being economical.
---

# Token-efficient workflow (Math Guardians)

Follow `AGENTS.md`, plus this checklist for every task.

## 1. Locate, don't browse
- Check the project map in `AGENTS.md` and go straight to the file.
- `Grep` for the symbol, then `Read` with `offset`/`limit` around the match.
- Skip `node_modules`, `dist`, `package-lock.json`, `test-results`, `tmp`, `example.mp4`, the PDF.

## 2. Plan the smallest change
- Prefer editing one function over refactoring a module.
- Visual-only request (art, colors, effects): touch only rendering files. Never change rules, tuning or tests.
- Reuse existing helpers (`h()`, `t()`, `PoolService`, e2e `helpers.js`) instead of writing new ones.

## 3. Verify in escalating cost order
1. `npm test` (about 0.5 s) - after any change to `src/math`, `src/game/systems`, `src/data`, `src/storage`.
2. `npx playwright test -g "<name>"` - the one e2e test that covers the change (about 5 s).
3. Full `npm run test:e2e` plus `npm run build` - once, right before saying "done".
- Always trim output: `| tail -20` or `| grep -E "ok|x |passed|failed"`.
- For a visual check, write one Playwright screenshot script, view the image once (scale it down), then delete the script.

## 4. Batch
- Send independent Reads/Greps/Edits in a single message.
- One full-file Write beats five small Edits when most of a file changes.
- Do not spawn subagents for work that fits in a few calls.

## 5. Report briefly
- Format: what changed (1-3 bullets), test results (exact counts), one remaining risk or next step.
- Link `path:line`; do not paste code or logs back.
- If a decision is reasonable either way, pick it and say so in one line instead of asking.
