---
name: to-lab
description: Publish a finished Dojo 2026 piece (apps/<slug>) as a Lab item on the portfolio (jmr_v2) — port the app into the portfolio's own codebase at /demo/<slug>, bake the Tuner values, capture image + loop, add the registry entry at the centre of the cluster, run the Lab tests, commit both repos. Use when Juan says "to lab", "publish this piece", "add it to the lab", or a piece under apps/ is done.
---

# To Lab

Turns one app under `apps/<slug>` into a Lab item on the portfolio. The
demo is served by the portfolio itself, at `/demo/<slug>`: no Vercel
project per piece (decided 2026-12-18; the one piece deployed that way
was moved in the same day). The portfolio checkout is
`$DEV_PROJECTS/jmr_v2` (the env var is set on both devices); missing
var → stop and hand Juan the export line.

## Procedure

1. **Pull the portfolio.** `git -C "$DEV_PROJECTS/jmr_v2" pull`. Never
   write into an unpulled checkout.

2. **Bake the values Juan sees.** The Tuner persists slider values per
   route in the browser (`localStorage` keys `tuner:/<path>`), so what
   Juan approved on the dev server can differ from `controls.ts`. Read
   those keys from his browser (Chrome tools, or ask him to paste the
   Tuner's values per route), diff them against each `CONTROLS`, and
   write the differences into the dojo's `controls.ts` files first.
   Mind the stage: the tweakit shell previews the page scaled to fit
   (about 0.45 on a laptop), so pixel values tuned by eye in it look
   2.2× bigger at 1:1. Say so, and let Juan choose between keeping
   the numbers and keeping the look (scale px values by the stage
   factor) before porting.

3. **Port into the portfolio** (one opus agent, the build is not the
   desk's). Destination `app/demo/<slug>/`, nested routes for the
   piece's pages, file names and structure kept as in the dojo so the
   two stay diffable. The conventions are in the existing demos
   (`app/demo/08-pixel-transition`, `app/demo/10-cursor-moodboard`):
   - **tweakit goes.** Keep every `controls.ts` verbatim in shape
     (`{ value, min, max, step }` plus comments: they document the
     taste). Replace `useTuner().values` with
     `valuesOf(CONTROLS)` from a local `_shared/values.ts` (copy it
     from `10-cursor-moodboard`), called once at module scope. Drop
     `register`/`fromGsap`, the stub, the Tuner-only effects and any
     Tuner-only demo sweep. No `@juan/tweakit` import may remain.
   - **Assets** to `public/demo/<slug>/`; the piece's image module
     points there.
   - **Styling.** A `layout.tsx` with title/description and a wrapper
     class, a `style.css` scoped to it (`:root:has(.<slug>)` for the
     page background, as `demo.css` does). The portfolio has no `bg-bg`
     or `text-muted` tokens: use the dojo's own colours. `font-mono`
     resolves to Geist Mono in the portfolio; reset `--font-mono` on
     the wrapper when the piece relies on a system mono stack.
   - **The demo banner** sits over the top 36 px. Any fixed UI of the
     piece (a mode switch, a hint) must not collide with it.
   - **Internal links** use the piece's base path `/demo/<slug>`.
   - **Checks in jmr_v2:** `pnpm exec tsc --noEmit`, `pnpm lint`
     (no new errors; warnings are tolerated there), `pnpm build`, then
     open every route on the portfolio dev server at 1:1 and look.
   - **Checks in the dojo:** `pnpm check` still green after the
     values edit.

4. **Capture.** The piece now runs on the portfolio dev server, so
   capture from there: `bash .claude/skills/to-lab/scripts/capture.sh
   <slug> <url> [loop.mp4]` writes `$DEV_PROJECTS/jmr_v2/public/lab/<slug>/image.png`
   at 1600 wide; the loop goes next to it as `video.mp4` (the test
   requires one for every `/lab/` image). A headless screenshot of a
   pointer- or motion-driven piece is a dead first frame: have the
   build agent script the pointer (production build, 1600×1000,
   device scale 2 for the image; a 5 s lap on a slow ellipse,
   H.264 yuv420p, no audio, crossfaded at the seam, for the loop), or
   take Juan's 3–6 s CleanShot loop and `--from-video`.

5. **Registry entry.** Append to `LAB_PIECES` in
   `$DEV_PROJECTS/jmr_v2/app/lab/_utils/lab-data.ts`:

   ```ts
   {
     slug: "<slug>",
     title: "<Title>",              // two or three words
     image: "/lab/<slug>/image.png",
     description: "<one line: what it does, stack>",
     live: "/demo/<slug>",
     code: "https://github.com/juanmr8/dojo-2026/tree/main/apps/<slug>",
     rect: { x, y, w, h },
   },
   ```

   **The new piece is the LAST entry and lands at the centre of the
   cluster** (`CLUSTER` is 3600×2600, centre 1800×1300), never at an
   edge. The Lab opens centred on the last entry on every viewport
   (`lab-canvas` hands its rect to the renderer as `focus`), so the
   order is what puts the newest work on screen first; the central
   rect is what makes the composition around it read whole, on desktop
   where the cluster shows around it and on a phone where the window
   is tighter. Keep the piece's aspect (w ≈ 260–460), place it around
   the centre, and move the neighbours outward to make room, as few as
   possible, keeping ≥ 40 units between every pair including neighbours
   wrapped across the cluster edges, and no new holes at the rim. The
   overlap test is the judge, the 40-unit gap is the rule.

6. **Verify.** In jmr_v2: `pnpm test:run app/lab` then `pnpm lint`.
   Red → fix the entry (usually the rect), never the tests. If the
   piece uses a foundation, `diff -r -x INSTALL.md foundations/<name> apps/<slug>/<name>`
   must be empty: lift the difference back first (`foundations` skill).

7. **Commit both repos.** Portfolio: `git -C "$DEV_PROJECTS/jmr_v2" add
   app/demo/<slug> public/demo/<slug> public/lab/<slug> app/lab/_utils/lab-data.ts
   && git commit -m "Lab: <Title> (<slug>)"`, push. Dojo: the values
   edit ships through `finish-lab` (recreate `piece/<slug>` first if
   the branch is gone). Hand Juan `/lab/<slug>` and `/demo/<slug>` on
   the deployed site to eyeball.

## Not this skill's job

Writing the piece, the explainer, or a challenge — those are the piece
session and the future dojo layer. The skill only publishes.
