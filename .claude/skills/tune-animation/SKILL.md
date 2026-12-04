---
name: tune-animation
description: Wire a piece's animation to the dev-only Tuner panel so Juan can tune it by eye — load mode (replay, loop, scrub timeline) or scroll mode (spacers above and below, auto-scroll), with a slider or toggle per exposed value and Copy values to bake back. Use when Juan says "tune this", "add the tuner", "expose the values", or when a piece's motion needs fine-tuning rather than a first guess.
---

# Tune animation

The taste tool. Tuning is not deterministic, so the rules live per
animation nature: the agent reads the nature's file, exposes the
values it names, wires the panel, Juan tunes by eye, the tuned values
are baked back. This file and `natures/` are the single source of
the guidance.

**Tweakit is the single source of truth for the panel.** The Tuner,
Effects, Timeline, Tree, mini view and any future panel live in
`~/dev/3. tools/tweakit/src` and every piece imports them live; a
change to a panel is made there, never in a piece or a template.

## 1. Name the nature, read its file

- Entrance, on mount, time-driven → `natures/load.md`
- Driven by scroll position → `natures/scroll.md`
- Anything else (hover, pointer, state change) → no file yet: wire
  `load` mode as the nearest fit, note the gap in `docs/RECORD.md`.

Read the file before writing a line of animation code. It says what
to expose, how to build so the panel can drive it, and how to judge.

## 2. Install

    bash .claude/skills/tune-animation/scripts/install.sh <slug> <load|scroll>

Copies the nature's file to `apps/<slug>/docs/tuning.md` (never
overwriting) so Juan has it open while he works, then wires the piece
to tweakit in that mode (`tweakit/scripts/install.sh`, shared with
timeline-it; idempotent, so running both wires once, and a re-run only
moves the mode): the next.config alias, `app/_tweakit-stub.tsx`, the
client wrapper `app/_tweakit.tsx`, `<TweakitDev>` around the page in
`app/layout.tsx`, the tsconfig path, the globals.css `@source` and
`ui/ui.css`. Nothing is copied. Restart `pnpm dev` once. The panel is
scoped under `.dojo-ui`, so the piece's look never changes; production
builds get the stub (no panel, the controls' defaults).

The panel sits top-right (clear of the Timeline's bottom dock), drags
anywhere by its header (double-click it to send it home), compresses
to dense rows, and hides behind a round icon; `H` hides / shows. View
and position persist in localStorage (`dojo:tuner:layout`), values per
piece (`tuner:<pathname>`). It floats above the Timeline dock.

Two tabs (`dojo:tuner:tab`): **Tune**, the controls, and **★ Effects**,
a searchable library of ~28 ready-made effects (entrance, emphasis,
text, exit; tagged GSAP / CSS / Motion by idiom), each with a looping
preview; each group folds from its header (remembered in
`dojo:tuner:effects:folded`, a search opens them all). Drag a card onto a Timeline row to merge its keyframes, ease
and duration into that animation, live and saved like any Timeline
edit (`EffectPayload` in tweakit's `tuner/effects.ts` is shared by shape
with `timeline/keyframes.ts`, keep the two in sync). Stagger on text
effects is preview-only.

## 3. Wire

The layout already mounts the Tuner around the whole page; the piece
hands it its controls and reads the values back:

    // app/controls.ts
    export const CONTROLS = { duration: { value: 0.8, min: 0.1, max: 3, step: 0.05 }, fromBelow: true };

    // app/_tweakit.tsx
    import { CONTROLS } from './controls';
    <Tweakit mode='load' gsap={gsap} controls={CONTROLS}>   // scroll: spacer={1.5} as needed

    // the piece's client component
    import { fromGsap, useTuner } from '@juan/tweakit';
    const { values, api } = useTuner<typeof CONTROLS>();

`controls`: every number the nature file says to expose, as
`{ value, min, max, step }`; every boolean as `true | false`. `values`
is typed `Values<typeof CONTROLS>` (also exported from
`@juan/tweakit`). Build the animation from `values`, re-create it when
they change; load mode hands the timeline over with
`api.register(fromGsap(tl))` (or `fromMotion`). Keep the page a server
component; the piece reading `useTuner()` is a client file.

Rule of the repo, restated once: never ship the first value that
works.

## 4. Bake

When Juan says done: Copy values → paste the numbers as the defaults
in `CONTROLS`, delete the controls the nature file would call
constants (never moved), keep the wiring in the piece. The `to-lab`
capture never shows the panel; production builds get the stub.

## Growing the tool

- A new nature (hover, pointer, timeline markers…) → a new
  `natures/<name>.md` with the same three sections, a line in step 1,
  and whatever the Tuner needs to drive it, in `tweakit/src/tuner/`.
- Juan annotates the piece's `docs/tuning.md` as he tunes. At bake,
  diff it against `natures/<nature>.md` and lift what generalises into
  the nature file; the piece keeps its copy.
