# Record

Continual-improvement journal, harvested into the vault. An entry earns
its place when it would change how the next piece is built: a
frustration with the setup, a tool that got in the way, a way of tuning
motion that worked. Not a status log.

## Entries

### 2026-10-04 — piece 02, blur text

- The first component was piece-shaped: text constant inside, Tuner
  imported directly, `<main>` rendered by the component. Grilling it
  into a long-term component took longer than the effect itself. Next
  piece: decide "demo or primitive" in the first five minutes.
- React Compiler lint rules reject `createElement` with a ref and
  setState inside a layout effect. The second is the legitimate
  measure-then-render pattern (lines); scoped disable with the reason.
- jsdom has no `document.fonts`, so "initial" state is gone before
  `render` returns. `renderToString` is the right tool for server-HTML
  assertions. Recorded in `docs/testing.md`.
- Chrome windows driven by the extension can be throttled to one frame
  a second; verify motion in the foreground window, verify contracts
  in tests.

### 2026-10-04 — piece 02, drivers and preset

- The `active` boolean I first sketched for "in view" could not drive
  a scrub. Designing the contract with two consumers (InView, Scrub)
  before writing either gave `attach(timeline)`, which both fit.
  Rule: a context contract needs two consumers before it is a contract.
- A child's layout effect runs before the parent's ref is attached.
  The drivers silently created nothing until they waited for the
  root's `ready`. The jsdom test caught it; the browser would have too,
  later and louder.
- Scroll mode has no scrub bar, so the motion was tuned in load mode
  first and the trigger in scroll mode after. Two sessions, two modes;
  that order worked.
- TypeSplit became the first foundation (`foundations/typesplit`) the
  same day it was written: root, drivers and the reference effect in
  one installable folder, the preset left in the piece. Installing at
  the app root (not under `app/`) is what makes `@/typesplit` resolve
  with the default alias; the first attempt under `app/` did not.

### 2026-10-04 — piece 01, masked text

- "Replace the existing component with Motion" was read as "rewrite
  the dojo to Motion" and an agent was launched on it. Juan meant the
  opposite: replace the Motion component in the client repo with the
  GSAP one. Caught after six files, reverted in one checkout. Rule: a
  sentence that names a library and a direction gets read back as a
  question before any agent starts.
- `useTargets` read the DOM inside `useMemo`, during render. Word-only
  roots never noticed; the first line-level effect (MaskIn) got the
  nodes from before the lines existed and animated nothing. Fixed by
  querying in a layout effect, with a line-split test. Lesson: a
  foundation is only proven by its second effect family, and anything
  that reads the DOM reads it after commit.
- Briefing the agent to stop and report rather than change the root
  paid off twice: it proved the fix on a throwaway copy and the
  decision stayed here. Cheap to accept, nothing to untangle.
- Chrome windows driven by the extension can be fully hidden, not only
  throttled: `document.hidden` true, zero animation frames, GSAP
  frozen at the from state. Geometry (mask bleed versus word offset)
  was verified by script; the motion is Juan's to judge in the
  foreground, as the Tuner intends.

### 2026-10-10 — piece 03, scroll image scale

- Lenis was added by hand mid-session (`pnpm add lenis`, a
  `SmoothScroll` wrapper around `ReactLenis root` in `page.tsx`, the
  Lenis CSS in `globals.css`, `scrollLerp` in the Tuner, skipped under
  reduced motion). It works, but it was improvised: the next piece
  that wants smooth scroll will improvise it again, differently.
  Wanted: one established, deterministic way to put Lenis in a piece —
  installed by a script (new-piece.sh flag or a foundation), same file,
  same place in the tree, same reduced-motion rule, its lerp exposed
  to tweakit by default, and a written rule for how it sits with
  scroll drivers (Motion `useScroll` reads window scroll as is; GSAP
  ScrollTrigger needs `lenis.on('scroll', ScrollTrigger.update)` and
  the GSAP ticker). Ready for lab pieces without a second thought.

### 2026-11-18 — piece 06, home hero (AD-527)

- `pnpm build` failed out of the box: Tailwind's source scan follows
  the `docs/coding-standards.md` symlink out of the app and Turbopack
  refuses files outside its root. `@source not '../docs'` in
  `globals.css` fixes it; it belongs in `new-piece.sh`, not in every
  piece by hand.
- Importing `@/typesplit` registers ScrollTrigger as a side effect
  (via `drivers/in-view`), which breaks jsdom; every piece's test must
  mock `gsap/ScrollTrigger` the way the foundation's own tests do. A
  lazy registration or a separate entry point would spare load-only
  pieces the plugin too.
- `typesplit/INSTALL.md` is printed by the installer but not copied,
  so an agent reading the installed folder learns the API from the
  sources. Either copy it or point the SKILL at the source README.
- `pnpm pkg set scripts.test:watch=…` rejects the colon; write the
  scripts with a node one-liner or in the scaffold.
