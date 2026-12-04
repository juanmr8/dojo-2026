#!/usr/bin/env bash
set -euo pipefail

# Usage: install.sh <slug> <load|scroll>
# Copies the nature's guidance into apps/<slug>/docs/tuning.md (never
# overwriting: Juan annotates it), then wires apps/<slug> to tweakit in
# that mode. Tweakit (~/dev/3. tools/tweakit) is the single source of truth for the Tuner and the other
# panels, imported live, never copied. The wiring is
# tweakit/scripts/install.sh, shared with timeline-it and tweak-component;
# idempotent, so running both skills wires once. Prints the usage.

SLUG="${1:?usage: install.sh <slug> <load|scroll>}"
NATURE="${2:?usage: install.sh <slug> <load|scroll>}"
ROOT="$(cd "$(dirname "$0")/../../../.." && pwd)"
SKILL="$ROOT/.claude/skills/tune-animation"
APP="$ROOT/apps/$SLUG"
WIRE="$(dirname "$(dirname "$ROOT")")/3. tools/tweakit/scripts/install.sh"
[ -d "$APP/app" ] || { echo "apps/$SLUG/app not found"; exit 1; }
[ -f "$SKILL/natures/$NATURE.md" ] || { echo "no natures/$NATURE.md (have: $(ls "$SKILL/natures" | sed 's/.md//' | tr '\n' ' '))"; exit 1; }
[ -f "$WIRE" ] || { echo "tweakit not found at ${WIRE%/scripts/install.sh}"; exit 1; }

GUIDE="$APP/docs/tuning.md"
if [ -f "$GUIDE" ]; then
  echo "guidance already in place: $GUIDE"
else
  mkdir -p "$APP/docs"
  cp "$SKILL/natures/$NATURE.md" "$GUIDE"
  echo "guidance: $GUIDE (from natures/$NATURE.md)"
fi

# Natures beyond load/scroll wire as load (the nearest fit).
case "$NATURE" in scroll) MODE=scroll ;; *) MODE=load ;; esac
bash "$WIRE" "$APP" "$MODE"

sed "s/NATURE/$MODE/" <<'EOT'

The Tuner mounts from app/layout.tsx (<TweakitDev>, app/_tweakit.tsx), around the
whole page. Restart pnpm dev once. Wire the piece's controls:

  // app/controls.ts
  export const CONTROLS = {
    duration: { value: 0.8, min: 0.1, max: 3, step: 0.05 },
    stagger:  { value: 0.04, min: 0, max: 0.3, step: 0.005 },
    blur:     { value: 12, min: 0, max: 40, step: 1 },
    fromBelow: true,
  };

  // app/_tweakit.tsx
  import { CONTROLS } from './controls';
  <Tweakit mode='NATURE' gsap={gsap} controls={CONTROLS}>   // scroll: spacer={1.5} too

  // the piece's client component
  import { fromGsap, useTuner } from '@juan/tweakit';
  import type { CONTROLS } from './controls';
  const { values, api } = useTuner<typeof CONTROLS>();

Build the timeline from `values` and hand it over (load mode):
  useEffect(() => { const tl = gsap.timeline(...); api.register(fromGsap(tl)); return () => { tl.kill(); }; }, [values, api]);
EOT
