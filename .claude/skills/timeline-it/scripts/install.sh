#!/usr/bin/env bash
set -euo pipefail

# Usage: install.sh <slug>
# Wires apps/<slug> to tweakit
# (~/dev/3. tools/tweakit): the single source of truth for the
# Timeline, Tree, Tuner and mini view, imported live, never copied.
# The wiring is tweakit/scripts/install.sh, shared with tune-animation and
# tweak-component; idempotent, so running both skills wires once. Keeps
# the piece's mode if already wired (default load). Prints the usage.

SLUG="${1:?usage: install.sh <slug>}"
ROOT="$(cd "$(dirname "$0")/../../../.." && pwd)"
APP="$ROOT/apps/$SLUG"
WIRE="$(dirname "$(dirname "$ROOT")")/3. tools/tweakit/scripts/install.sh"
[ -d "$APP/app" ] || { echo "apps/$SLUG/app not found"; exit 1; }
[ -f "$WIRE" ] || { echo "tweakit not found at ${WIRE%/scripts/install.sh}"; exit 1; }

bash "$WIRE" "$APP"

cat <<'EOT'

The Timeline mounts from app/layout.tsx (<TweakitDev>, app/_tweakit.tsx), around
the whole page: render nothing for it in the piece. Restart pnpm dev once.

Name rows on the element or an ancestor:  <section data-timeline="hero title">

Next to each animation the runtime can't see (Motion x/y/scale/rotate, springs on them):
  import { track } from '@juan/tweakit';
  animate(el, { x: [0, 120] }, MOTION.slide);
  track('title x', { delay: MOTION.slide.delay, duration: MOTION.slide.duration });

T hides/shows the panel, E the Tree (every element, right-click to add a Row),
P picks an element, Space plays/pauses; drag bars to retime, Copy edits for code.
Production builds get the stub: no panel, track() is a no-op.
EOT
