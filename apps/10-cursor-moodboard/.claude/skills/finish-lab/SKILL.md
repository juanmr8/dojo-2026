---
name: finish-lab
description: Ship this piece (10-cursor-moodboard): pnpm check green, then the vault's finish script (checks, commit of this app only, merge into main, push), then the to-lab line. Use when Juan says finish, ship it, it's done, or /finish-lab.
---

# Finish 10-cursor-moodboard

1. `pnpm check` in this folder, then fix what is red until it is green:
   the lint is the lab's definition of clean and performant, each rule
   with its reason in eslint.config.mjs. A disable is the exception and
   names its reason. Then the two things no lint sees: every effect
   returns its cleanup, every animated value sits in CONTROLS. Report
   the fixes in a few lines, no questions, then the script.
2. Run once, in the foreground, 10-minute timeout:

       bash ~/vault/.claude/skills/finish-lab/scripts/finish-lab.sh 10-cursor-moodboard

   It commits this app only, switches to main, pulls, merges, pushes and
   deletes the branch. Read only its closing `=== FINISH LAB ===` block.
   If it stops, hand Juan its last line.

3. Reply in two lines: main pushed, with the link; and the to-lab line
   from the block, run from the dojo root when the piece is worth
   showing on the portfolio. Nothing else runs.
