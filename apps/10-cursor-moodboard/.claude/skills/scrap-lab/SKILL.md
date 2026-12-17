---
name: scrap-lab
description: Throw this piece (10-cursor-moodboard) away, a quick experiment not meant to ship: the vault's scrap script stops the dev server, removes this folder, deletes the branch and leaves the dojo on main. Use when Juan says scrap it, throw it away, delete this piece, or /scrap-lab.
---

# Scrap 10-cursor-moodboard

Nothing of the piece survives, so one line first: what goes (this folder,
branch piece/10-cursor-moodboard, any dev server) and that it cannot be recovered. Then
run once, in the foreground:

    bash ~/vault/.claude/skills/lab-piece/scripts/scrap-lab.sh 10-cursor-moodboard --force

(--force skips the script's own confirm; Juan already said yes here.)
Read only its closing `=== SCRAP LAB ===` block. If the run is denied
by permissions, hand Juan the same line to type with the `!` prefix,
without --force, and stop. If the script stops, hand Juan its last line.

Reply in one line: gone, the dojo is on main, close this window (its
folder no longer exists). Nothing else runs.
