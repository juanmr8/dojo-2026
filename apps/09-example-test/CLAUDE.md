# 09-example-test

A dojo-2026 lab piece, a throwaway, born 2026-11-27 by the vault's lab-piece script.
Node: https://www.figma.com/design/ZkXWcocbYdN32M3wk2R6nN/Design-Practice?node-id=747-153&m=dev. Tuning nature: load (docs/tuning.md). Library: gsap
(the other one is installed and stays unused).

The dojo's CLAUDE.md (parent folder) and docs/coding-standards.md apply.

`pnpm check` is the rule: typecheck, lint, format. It passed at birth
and must pass at finish. The lint holds what makes a piece clean and
performant (per-frame values in refs, never in state; transform, opacity,
filter and clip-path animated, never layout; the DOM reached through
refs; the right HTML element; no type escape hatches), each rule with
its reason in `eslint.config.mjs`. A red check is work, not noise; a
disable names one rule and says why.

What no tool checks:

- One idea, this folder only. What is shared is a foundation, installed
  by its script, never copied from another piece.
- Every animated value lives in CONTROLS and is tunable by eye (H opens
  the Tuner). The first value that works is not the answer.
- prefers-reduced-motion jumps to the end state.
- A throwaway, born to be scrapped: /scrap-lab here when done looking (or
  Raycast "Scrap lab piece"). Folder, branch and dev server gone, the dojo
  back on main. /finish-lab would ship it under its 00- number.
