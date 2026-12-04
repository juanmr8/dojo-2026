import { useContext, useLayoutEffect, useState } from 'react';
import { TypeSplitContext, type Level } from './context';

/* ─────────────────────────────────────────────────────────────────────
   useTargets(level) — the one way an effect gets its DOM nodes.
   Returns null until the root is ready (mounted, fonts loaded, lines
   measured), then the nodes of that level in document order. A new
   array is returned when the root rebuilds its lines, so an effect that
   must survive a resize keys off `generation` from the context.

   The query runs in a layout effect, not during render: the render in
   which `ready` flips is also the render that wraps words into lines,
   so a query made during render would see the DOM from before it and
   hand back nodes React is about to throw away (or no lines at all).
   Reading after commit costs one extra synchronous render before paint.
   ──────────────────────────────────────────────────────────────────── */
export function useTargets(level: Level): HTMLElement[] | null {
	const ctx = useContext(TypeSplitContext);
	if (!ctx) {
		throw new Error('useTargets must be used inside <TypeSplit>');
	}
	if (process.env.NODE_ENV !== 'production' && !ctx.split.includes(level)) {
		console.warn(
			`[TypeSplit] an effect targets "${level}" but the root only split ${JSON.stringify(ctx.split)}. Add it to the split prop.`
		);
	}

	const { root, ready, generation } = ctx;
	const [targets, setTargets] = useState<HTMLElement[] | null>(null);
	useLayoutEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect
		setTargets(
			ready && root.current
				? Array.from(
						root.current.querySelectorAll<HTMLElement>(`[data-unit="${level}"]`)
					)
				: null
		);
		// generation is the signal that the DOM was rebuilt.
	}, [ready, generation, level, root]);
	return targets;
}
