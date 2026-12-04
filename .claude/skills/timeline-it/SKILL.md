---
name: timeline-it
description: Dock a dev-only Gantt timeline at the bottom of a piece, one bar per running animation (GSAP, Motion, CSS), placed by its delay and sized by its duration, with a scrubbable playhead; bars drag to retime live and the edits copy out for code. Use when Juan says "timeline it", "show the timeline", or asks what animates when in a piece.
---

# Timeline it

The x-ray. It shows when each animation starts and how long it runs,
measured at runtime, so Juan can check choreography against intent,
and lets him retime it by dragging. The Tuner owns the piece's values;
the panel's edits are a sketch that ends up in code via Copy.

**Tweakit is the single source of truth for the panel.** The Timeline,
Tree, Tuner, mini view and any future panel live in
`~/dev/3. tools/tweakit/src` and every piece imports them live; a
change to a panel is made there, never in a piece or a template.

## 1. Install

    bash .claude/skills/timeline-it/scripts/install.sh <slug>

Wires `apps/<slug>` to tweakit (`tweakit/scripts/install.sh`, shared
with tune-animation; idempotent, so running both wires once): the
next.config alias, `app/_tweakit-stub.tsx`, the client wrapper
`app/_tweakit.tsx`, `<TweakitDev>` around the page in `app/layout.tsx`,
the tsconfig path, the globals.css `@source` and `ui/ui.css`. Nothing
is copied. Restart `pnpm dev` once (next.config is read at startup).
Production builds and machines without the folder get the stub: no
panel, `track()` a no-op.

## 2. Wire

Nothing to render: the layout mounts the Timeline around the whole
page, outside the Tuner, so a replay opens a fresh session instead of
remounting it. The page's gsap reaches it through `app/_tweakit.tsx`
(`gsap={gsap}`); without GSAP in the piece the wrapper leaves it out.

## 3. Name the rows

Spawn one cheap subagent (Agent tool, `model: "haiku"`) with this brief,
filled in:

> In `apps/<slug>/`, read `app/<piece>.tsx` and the files it imports
> from the piece. For each element that animates (or the closest JSX
> element wrapping generated targets like split words), add
> `data-timeline="<name>"`: two or three plain words a designer would
> say, unique in the piece ("hero title", "card 2 image"). A list
> rendered from an array gets a name from the item (`` `card ${i + 1}` ``).
> Add only that attribute. Touch nothing else: no logic, no classes,
> no formatting, no files outside the piece, never `app/_tweakit.tsx`,
> `app/_tweakit-stub.tsx` or an installed foundation. Report each name and its line.

Check its report against the diff. A row takes the name of its target
or of the closest ancestor carrying one; unnamed rows fall back to
`tag "text…"`.

## 4. Track what the runtime can't see

Discovery covers GSAP (the global timeline, nested; ScrollTrigger
tweens listed apart by trigger) and `document.getAnimations()`, which
holds CSS animations and transitions plus the Motion values that run on
WAAPI: `opacity`, `transform` (string), `filter`, `clipPath`,
`backgroundColor`, springs included. Read the piece's source and find
every **blind** animation, the ones on the JS thread:

- Motion `x y z scale scaleX scaleY rotate rotateX rotateY rotateZ skew`
  and any value not in the WAAPI list (CSS variables, `width`…).
- Any Motion transition with `onUpdate`, `repeatDelay`,
  `repeatType: 'mirror'`, `type: 'inertia'`, or a `transformTemplate`.
- Motion values (`useSpring`, `useTransform`), `requestAnimationFrame`
  loops, R3F `useFrame`.

For each one, call `track(label, { delay, duration, repeat })` (seconds,
`import { track } from '@juan/tweakit'`)
right where it starts: in the same effect, after `animate()`; for a
declarative `<motion.div animate>`, in a mount effect. Use the element's
`data-timeline` name as the label, so clicking the row finds it. Read
the values from the piece's `CONTROLS`/`MOTION` object, never from
fresh literals. A spring's real duration is its settle time, which
WAAPI rows also show:
`parseFloat(spring({ keyframes: [0, 1], ...transition }).toString()) / 1000`
(`spring` from `motion`). Calling it again with the same label replaces
the old row, so StrictMode and replays are safe.

## 5. Verify

Open the page in dev and read the panel against the source. Done when
every animation in the code maps to exactly one row (time bar or
scroll row), and each bar's start equals its delay plus its timeline
position, and its length equals duration × repeats. Click each name:
the red outline must land on the element you meant. GSAP rows are
exact. Motion starts on its own next frame, so its rows can trail the
code by one to a few frames on first load; that is real, not a bug. A
missing row is a blind animation: back to step 4.

The panel: chevron opens a row's inspector (source, delay, duration,
ease, repeat, target, props); the name selects the row (a light pill
with a red ring), scrolls the page to the target if it's off screen and
flashes a red outline on it for a second, drawn over the
page, never on the element. Drag the dock's top edge to set its height
(double-click resets); the rows scroll inside it. The thin bar over
the ruler is the zoom (After Effects' navigator): drag its ends to
show less time, its middle to pan, double-click for the whole run;
Alt+wheel zooms around the cursor, horizontal wheel pans. Bars, ticks,
playhead and lanes all scale; the zoom persists per route. Minimize gives a thin
strip of bars, × hides it behind an icon bottom-left; `T` hides and
shows, keeping open or compact. Height and those flags persist per
viewer.

## 6. Use

- **Pick** (crosshair, `P`): hover outlines the element under the
  cursor with the row it resolves to; a click opens, scrolls to and
  flashes that row (opening the dock if needed) and never reaches the
  piece. Stays on for several picks; `Esc` or `P` leaves. **Option+click**
  picks the same way at any time, without turning the mode on.
- **Playhead**: press or drag on the ruler to pause every bar at that
  time (10 ms snap, Shift free); Play/pause or `Space` resumes all in
  sync; Replay restarts every seen bar from its delay, keeping rows.
  track() rows can't be seeked.
- **Drag a bar**: body → delay, right edge → duration per iteration
  (50 ms snap, Shift free), applied live to the tweens / Animations.
  A staggered GSAP group moves as one and stretches as a whole (unit
  duration and stagger scale together). track() and scroll rows are
  read-only.
- **Inspector** (After Effects-style, all live, saved like a bar drag):
  delay / duration are blue values — drag left-right (50 ms snap, Shift
  free, Alt fine), or click and type (`0.45`, `450ms`), arrows step.
  The **ease** is the first lane: its value (preset name or
  cubic-bezier) with a chevron, the curve drawn faintly over the bar;
  the chevron opens the bezier editor in the track column, from the
  bar's start (two handles, the four numbers, presets: GSAP
  power/sine/expo/circ/back, CSS keywords; the code's curve stays as a
  dashed ghost; springs, steps and `linear(…)` stay read-only).
  Each prop gets its own **lane** under it, aligned to the time axis:
  the name, its value at the playhead (live while playing: the
  element's own value between keys) and diamonds at the keyframes. On a
  key the value edits that key (before the bar: the first, after: the
  last); between keys, editing adds a key at the playhead, as After
  Effects does. Drag scrubs the number (keeping its unit), click types.
  Click a diamond to select it and park the playhead on it, drag an
  inner one to move it, click empty lane to add one; Delete or
  Backspace removes the selected key (one selection across rows; an end
  key goes only while three are left, its neighbour takes its place).
  × drops a prop; `+ prop` opens a searchable dialog of every GSAP or
  CSS prop (`tweakit/src/timeline/prop-catalog.ts`), most used first, or a custom `prop: to`,
  running from the element's current value. Keys become GSAP percentage
  keyframes (`easeEach: 'none'`, the tween's ease over the whole run),
  WAAPI keyframes with offsets, Motion `times`. Code-written GSAP
  `keyframes` tweens and removing from a CSS transition stay read-only.
  Live edits on CSS animations detach them from their `@keyframes`
  until reload.
- **Effects**: drag a card from the Tuner's ★ Effects tab onto a row
  (it highlights blue): the effect's props replace same-named ones,
  others join, and its ease and duration apply — one saved edit.
- **New animations** (Rows added by hand): any element can get a Row
  through the Row menu, the Tree or tweakit's `timeline/bridge.ts` (`addRow(el)`; in dev
  also `window.__dojoTimeline`). It starts empty at the playhead, 600 ms,
  ease-out, tagged **new** (a violet bar); fill it with `+ prop` or an
  Effects drop like any row. It runs as a WAAPI Animation, so seek,
  replay and a Tuner remount all carry it. Kept per route in
  `timeline:added:<path>` (element as a selector path, delay, duration;
  its edit under `new|<id>`), so it survives reloads.
- **Row menu**: right-click a Row → Add to / Remove from timeline (only
  New animations remove; captured Rows are the source's), Rename (a
  display name, kept per route; the copy reads it as a `data-timeline`
  name), Flash, Copy reference (component and source once a resolver
  is set via `bridge.setReferenceResolver`, `data-timeline`, selector).
- **Tree** (`E`, kept per viewer; tweakit's `timeline/tree.tsx` + `fiber.ts`,
  mounted with the Timeline): the page's component tree down the left
  edge, read from React's dev fibers — components (`<CampsiteCard>`,
  Server Components included) and HTML elements (`div.first-class`),
  from the page's own components down (Next internals, route entries,
  the dev tools' wrappers and `.dojo-ui` left out). All folded at first;
  fold state survives re-renders and a Tuner replay. Per node: ◎
  outlines it in red (a component: its host roots); a red dot = it has a
  Row (click → highlights the Row); a faint dot on a folded node = Rows
  inside (click → unfolds to them); right-click → the Row menu (a
  component acts through its first host root). A pick (`P` /
  Option+click) unfolds it down to the picked element. It also sets the
  Copy reference resolver: owning component + `file:line` of the
  element's JSX (Server Component frames via Next's dev stack-frame
  endpoint, client ones via the chunk's source map). A new wrapper
  around the page goes in `DEV_TOOLS` in `tweakit/src/timeline/fiber.ts`.
- **Saved edits**: per route in localStorage, keyed by
  kind|name|props|count (the code's props, so an added prop keeps it), re-applied the frame the same animation is
  seen again (reload, rebuild). Matching is by name: renaming a
  `data-timeline` loses the edit. Drift guard: once the code's own
  timing, ease or keyframes differ from the stored originals, the edit is dropped and the
  code wins. An edited row shows a dot; details show `before → after`,
  **Copy** (one paste-ready line: `delay: 0.3, duration: 1.2, add:
  rotate: 15, ease: 'power2.in'`, or the CSS properties) and **Reset**. The header's Copy edits puts every
  edit on the route as Markdown an LLM can apply without seeing the
  page, then renamed Rows and a separate **New animations** section
  (new code to write: element, keys, delay, duration, ease, as WAAPI
  and GSAP / Motion lines); Reset all clears the edits. Paste it into the chat to bake the
  edits into the source, then the drift guard retires them.

The wiring, the names and the `track()` calls stay in the piece; the
`to-lab` capture never shows the panel.
