#!/usr/bin/env bash
set -euo pipefail

# Usage: install.sh <slug> [--quiet]
# Installs the dojo's shadcn/ui components into apps/<slug>/ui/ (imported
# as `@/ui/<component>`), adds their npm deps pinned, and imports ui.css
# from app/globals.css. Idempotent: never overwrites a file that exists
# (a piece's copy may carry work not lifted back yet), skips deps already
# in package.json, adds the CSS import once. Safe to call from other
# installers (the Tuner's, the Timeline's): exit 0 when already in place.

SLUG="${1:?usage: install.sh <slug> [--quiet]}"
QUIET="${2:-}"
SRC="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$SRC/../.." && pwd)"
APP="$ROOT/apps/$SLUG"
DEST="$APP/ui"
CSS="$APP/app/globals.css"
IMPORT='@import "../ui/ui.css";'

# Pinned to what shadcn@4.21.1 generated these files against.
DEPS=(
  radix-ui@1.6.7
  class-variance-authority@0.7.1
  cn@0.4.0
  lucide-react@1.52.0
  tw-animate-css@1.4.0
)

say() { [ "$QUIET" = "--quiet" ] || echo "$@"; }

[ -d "$APP/app" ] || { echo "ui: apps/$SLUG/app not found" >&2; exit 1; }
[ -f "$CSS" ] || { echo "ui: apps/$SLUG/app/globals.css not found" >&2; exit 1; }
grep -q '"@/\*"' "$APP/tsconfig.json" || {
  echo "ui: apps/$SLUG/tsconfig.json has no \"@/*\" path; add \"@/*\": [\"./*\"]" >&2
  exit 1
}

# 1. Files — one by one, existing ones left alone.
mkdir -p "$DEST"
copied=0
for f in "$SRC"/*; do
  name="$(basename "$f")"
  case "$name" in INSTALL.md | install.sh) continue ;; esac
  if [ -e "$DEST/$name" ]; then
    cmp -s "$f" "$DEST/$name" || say "ui: kept apps/$SLUG/ui/$name (differs from source — diff before replacing)"
  else
    cp "$f" "$DEST/$name"
    copied=$((copied + 1))
  fi
done
say "ui: $copied file(s) copied into apps/$SLUG/ui"

# 2. Deps — only the ones package.json does not list yet.
missing=()
for dep in "${DEPS[@]}"; do
  pkg="${dep%@*}"
  node -e "const p=require(process.argv[1]);process.exit((p.dependencies||{})[process.argv[2]]?0:1)" \
    "$APP/package.json" "$pkg" || missing+=("$dep")
done
if [ ${#missing[@]} -gt 0 ]; then
  say "ui: adding ${missing[*]}"
  (cd "$APP" && pnpm add --save-exact "${missing[@]}" >/dev/null)
else
  say "ui: deps already present"
fi

# 3. CSS — one import, right after Tailwind's (same Tailwind pass).
if grep -qF "$IMPORT" "$CSS"; then
  say "ui: globals.css already imports ui.css"
elif grep -qE '^@import "tailwindcss";' "$CSS"; then
  awk -v line="$IMPORT" '{ print } /^@import "tailwindcss";/ && !done { print line; done = 1 }' \
    "$CSS" > "$CSS.tmp" && mv "$CSS.tmp" "$CSS"
  say "ui: globals.css now imports ui.css"
else
  echo "ui: no '@import \"tailwindcss\";' line in globals.css; add $IMPORT after it by hand" >&2
  exit 1
fi

if [ "$QUIET" != "--quiet" ] && [ -f "$SRC/INSTALL.md" ]; then
  echo
  cat "$SRC/INSTALL.md"
fi
