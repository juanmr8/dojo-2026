shadcn/ui for the dojo's dev tools (Tuner, Timeline), never for the piece
itself. Install with this folder's own script, not the generic one (it
adds the npm deps and the CSS import):

  bash foundations/ui/install.sh <slug>            # --quiet from other installers

Copies into apps/<slug>/ui/, adds radix-ui, class-variance-authority, cn,
lucide-react, tw-animate-css (pinned), and puts `@import "../ui/ui.css";`
after `@import "tailwindcss";` in app/globals.css. Re-runs are no-ops;
existing files are never overwritten.

Import each component from '@/ui/<name>':

  import { Button } from '@/ui/button';
  import { Slider } from '@/ui/slider';
  import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/ui/tooltip';

Wrap the tool's root in `dojo-ui` — the theme only exists inside it, so
the piece keeps its own look:

  <aside className='dojo-ui fixed …'>
    <TooltipProvider>…</TooltipProvider>
  </aside>

Dark only. Tooltip and Select content portal to <body>; ui.css themes
them anyway and lifts them above the tools (z 2147483647). Another
portaled component (Popover, Dialog…) needs its content slot added to
the selectors in ui.css. cn(): '@/ui/utils'.

New component: `pnpm dlx shadcn@latest add <name>` in apps/00-temp
(after `init -b radix -p nova`), copy components/ui/<name>.tsx here,
make `@/components/ui/*` imports relative, add any new dep to DEPS in
install.sh, run prettier with the root config.
