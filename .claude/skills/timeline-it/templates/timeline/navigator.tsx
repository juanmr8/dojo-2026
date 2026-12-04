'use client';

/* The time navigator: a thin bar over the ruler showing which slice of
   the full axis the tracks show (After Effects' navigator). Drag an end
   to set it, drag the window to pan, double-click for the whole axis.
   The numbers live in zoom.ts. */

import { useState, type PointerEvent as ReactPointerEvent } from 'react';
import { cn } from '@/ui/utils';
import { isFull, minSpanOf, panBy, type Zoom } from './zoom';

type Grip = 'from' | 'to' | 'body';

const LABEL = 'Zoom: drag the ends, drag to pan, double-click for all';

export function Navigator({
	total,
	zoom,
	onZoom,
}: {
	total: number;
	zoom: Zoom;
	onZoom: (z: Zoom | null) => void;
}) {
	const [dragging, setDragging] = useState(false);
	const emit = (z: Zoom) => onZoom(isFull(z) ? null : z);

	const grab = (grip: Grip) => (e: ReactPointerEvent<HTMLElement>) => {
		if (e.button !== 0) return;
		e.preventDefault();
		e.stopPropagation();
		const rail = e.currentTarget.closest('[data-navigator-rail]');
		const width = rail?.getBoundingClientRect().width;
		if (!width) return;
		const start = zoom;
		const x0 = e.clientX;
		const min = minSpanOf(total);
		setDragging(true);
		follow(
			e,
			ev => {
				const d = (ev.clientX - x0) / width;
				if (grip === 'body') return emit(panBy(start, d));
				if (grip === 'from')
					return emit({
						from: Math.min(Math.max(start.from + d, 0), start.to - min),
						to: start.to,
					});
				emit({
					from: start.from,
					to: Math.max(Math.min(start.to + d, 1), start.from + min),
				});
			},
			() => setDragging(false)
		);
	};

	return (
		<div
			data-navigator-rail
			role='group'
			aria-label={LABEL}
			title={LABEL}
			onDoubleClick={() => onZoom(null)}
			className='bg-muted relative h-3 w-full touch-none rounded-sm select-none'
		>
			<div
				onPointerDown={grab('body')}
				className={cn(
					'bg-primary/25 ring-primary/50 absolute inset-y-0 rounded-sm ring-1 ring-inset',
					dragging ? 'cursor-grabbing' : 'cursor-grab'
				)}
				style={{
					left: `${zoom.from * 100}%`,
					width: `${(zoom.to - zoom.from) * 100}%`,
				}}
			>
				<Handle side='from' onPointerDown={grab('from')} />
				<Handle side='to' onPointerDown={grab('to')} />
				{dragging && (
					<span className='text-foreground pointer-events-none absolute inset-0 flex items-center justify-center font-mono text-[9px] leading-none tabular-nums'>
						{(((zoom.to - zoom.from) * total) / 1000).toFixed(2)}s
					</span>
				)}
			</div>
		</div>
	);
}

/** One end of the window; sits just inside it so both stay grabbable at 0 and 1. */
function Handle({
	side,
	onPointerDown,
}: {
	side: 'from' | 'to';
	onPointerDown: (e: ReactPointerEvent<HTMLElement>) => void;
}) {
	return (
		<span
			aria-label={side === 'from' ? 'Zoom start' : 'Zoom end'}
			onPointerDown={onPointerDown}
			className={cn(
				'bg-primary/70 hover:bg-primary absolute inset-y-0 z-1 w-1.5 cursor-ew-resize transition-colors',
				side === 'from' ? 'left-0 rounded-l-sm' : 'right-0 rounded-r-sm'
			)}
		/>
	);
}

/* ── pointer ───────────────────────────────────────────────────────── */

/** Follows one pointer from its pointerdown until capture ends; a copy of
    timeline.tsx's helper, kept local so this module stands alone. */
function follow(
	e: ReactPointerEvent<HTMLElement>,
	onMove: (ev: PointerEvent) => void,
	onEnd: () => void
) {
	const el = e.currentTarget;
	const id = e.pointerId;
	const handleMove = (ev: PointerEvent) => {
		if (ev.buttons & 1) return onMove(ev);
		if (el.hasPointerCapture(id)) el.releasePointerCapture(id);
		else handleEnd();
	};
	const handleEnd = () => {
		el.removeEventListener('pointermove', handleMove);
		el.removeEventListener('lostpointercapture', handleEnd);
		onEnd();
	};
	el.setPointerCapture(id);
	el.addEventListener('pointermove', handleMove);
	el.addEventListener('lostpointercapture', handleEnd);
}
