# Grow: squagliati

From `prototypes/squagliati/` (one-shot, never committed) to the web project at the root.
Done by hand following `/prototype` One-shot 5: this session could not run the template's
scripts (`one-shot-grow.sh`, `page-shot.sh`), so each step was done and checked with the
project's own tools and a same-seed replay script outside the repo.

| Step | Result | Seen in |
|---|---|---|
| 1 Reference | same-seed replay of the one-shot, seed 7, 121 sampled rows: `exact yes` (two runs identical) | `reference.png`, `reference.json` |
| 2 Copy | done together with step 3: no separate JavaScript stage was checked | — |
| 3 TypeScript | split into `src/game/` (rules, sim, types, palette), `config.ts`, `screen.ts`, `input.ts`, `audio.ts`, `world.ts`, `main.ts`; `tsc --noEmit` clean, `strict` on; same-seed replay of the build: `match yes` (all 121 rows equal to the reference) | `typescript.png`, `typescript.json` |
| 4 Rules under test | Vitest 10 passed (rules + a whole bot round in Node; broken once on purpose, failed, restored); Playwright 2 passed (`@boot`, scripted run repeats exactly) | — |
| 5 Record | `project.yaml` engine Web 8.3.4; CLAUDE.md stack and engine reference filled; brief Features marked `[x]`; `npm run build`, `npm test`, `npm run smoke` pass | — |

NOT ASSESSED: the template's own `test-run.sh web` check and its `replay` rows (scripts not runnable here); the copy step on its own.
Still `Loose`: nothing (no `any` alias was needed).
Fixed after the grow: "+1 pallina" now sits on a gold tab under its card (story.png); same-seed replay still matches.
Not committed: the clone's origin is the template repository; fork it first.

## After the grow
| Feature | Check |
|---|---|
| HUD tab for "+1 pallina" | replay `match yes` (story.png) |
| Feel: hit-stop, shake, sprinkles, sweat, new sounds | play changed on purpose (hit-stop): replay `match no` from row 1, expected; story-feel.png |
| Full screen at any aspect | fit-*.png at 4:3, phone landscape, portrait, wide: no errors |
| Palloncino + alternating rounds | Vitest bot round (pass, 3 out, one left); story-palloncino.png. 20 bot rounds: median 37.6 s, ~8 passes, nobody flew away (bots pass early: flying away needs a human holding on) |
| Options menu | Playwright: opens, changes, survives a reload; menu-title.png, menu-options.png |

New same-seed baseline after these: `accepted.json` / `accepted.png`.
| Palloncino rebalance (holder faster, pass on touch, bot hesitation) | 20 bot rounds each: passes per round facili 6.7, normali 8.2, tosti 8.8; round ~37 s; still nobody flies away with bots only |
| Cast of 6 + character select | Vitest: bots pick distinct characters, a clash re-picks; Playwright flow join → select → play; cast-select.png, cast-ombra.png, cast-palloncino.png |
