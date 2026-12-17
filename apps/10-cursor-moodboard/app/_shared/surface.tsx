/* The surface every page renders: the dark pointer surface (main) with
   the field's canvas over it, viewport-sized and click-through, and the
   index of pages. The canvas carries the muted grey as its text colour
   so a page can read the token back (getComputedStyle) instead of
   repeating it. Under prefers-reduced-motion the canvas is hidden:
   no field, just the dark page and the index. */

import { type RefObject } from 'react';

import { RouteList, type RouteName } from './routes';

export function Surface({
	ref,
	current,
}: {
	ref: RefObject<HTMLElement | null>;
	current: RouteName;
}) {
	return (
		<main ref={ref} className='bg-bg fixed inset-0'>
			<canvas
				aria-hidden
				className='text-muted pointer-events-none fixed inset-0 z-20 size-full motion-reduce:hidden'
			/>
			<RouteList current={current} />
		</main>
	);
}
