'use client';

/* Mounts @juan/tweakit around the page (from app/layout.tsx). A client
   file because the page's gsap instance must reach the Timeline, and a
   server layout can't pass a module across to a client component (gsap
   doesn't set window.gsap on its own). Tuner controls for the piece go
   here too (controls={CONTROLS}); the page reads them with useTuner().
   In production / without the tweakit folder, Tweakit is the stub.
   Written by tweakit/scripts/install.sh; edit freely, it is never
   overwritten (a re-run only updates the mode and adds the draft
   stylesheet's import when it is missing). The draft stylesheet holds
   Layout mode's Drafts (ADR 0013), imported unlayered so its rules beat
   the utilities. */

import { type Controls, Tweakit } from '@juan/tweakit';
import gsap from 'gsap';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import './_tweakit/drafts.css';
import { CONTROLS as DRIFT } from './controls';
import { CONTROLS as BURST } from './burst/controls';
import { CONTROLS as GLASS } from './glass/controls';
import { CONTROLS as STILL } from './still/controls';
import { CONTROLS as TYPE } from './type/controls';

/* One page, one CONTROLS: the Tuner takes the open route's, and is
   keyed by the route so a client-side move between pages remounts it
   with that page's defaults and saved values (stored per path). */
const BY_ROUTE: Record<string, Controls> = {
	'/still': STILL,
	'/type': TYPE,
	'/burst': BURST,
	'/glass': GLASS,
};

const controlsFor = (path: string) => BY_ROUTE[path] ?? DRIFT;

export function TweakitDev({ children }: { children: ReactNode }) {
	const path = usePathname();
	return (
		<Tweakit key={path} mode='load' gsap={gsap} controls={controlsFor(path)}>
			{children}
		</Tweakit>
	);
}
