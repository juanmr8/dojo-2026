'use client';

/* ─────────────────────────────────────────────────────────────────────
   EaseLane — an open row's ease as the first lane, on the panel's
   columns like the prop lanes (lanes.tsx):
   label — `ease`, the current ease as a value (preset name, or the
           cubic-bezier), and a chevron that opens the curve editor.
   track — the curve drawn faintly over the bar's first iteration; open,
           the editor (bezier.tsx) sits under it, from the bar's start,
           lined up with the keyframes.
   Live like every edit: a drag applies without saving, release saves.
   An ease the editor can't draw as a cubic shows read-only.
   ──────────────────────────────────────────────────────────────────── */

import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/ui/utils';
import { BezierEditor, EaseReadOnly } from './bezier';
import type { Bar } from './capture';
import type { Change, Edit } from './edit';
import { baseEase, cssEase, presetName, toCurve, type Curve } from './ease';

// Inline, not arbitrary classes: Turbopack's Tailwind pass chokes on var().
const COLUMNS = { gridTemplateColumns: 'var(--label) 1fr' };
/** The editor's width, so a late bar's editor still fits the track. */
const EDITOR_W = '27rem';

const sameCurve = (a: Curve, b: Curve) =>
	a.every((v, i) => Math.abs(v - b[i]) < 1e-3);

const easeText = (c: Curve) => presetName(c) ?? cssEase(c);

/** The curve as an SVG path in a 100×100 box, y up, with room to overshoot. */
function curvePath([x1, y1, x2, y2]: Curve) {
	const at = (t: number, a: number, b: number) =>
		3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
	const y = (v: number) => 100 - ((v + 0.25) / 1.5) * 100;
	const points = Array.from({ length: 33 }, (_, i) => {
		const t = i / 32;
		return `${(at(t, x1, x2) * 100).toFixed(2)},${y(at(t, y1, y2)).toFixed(2)}`;
	});
	return `M${points.join('L')}`;
}

export function EaseLane({
	bar,
	edit,
	pct,
	origin,
	onRestyle,
}: {
	bar: Bar;
	edit?: Edit;
	pct: (ms: number) => string;
	origin: number;
	/** Absent: read-only. */
	onRestyle?: (bar: Bar, change: Change, save: boolean) => void;
}) {
	const [open, setOpen] = useState(false);
	// The curve mid-drag; the saved edit takes over on release.
	const [dragged, setDragged] = useState<Curve | null>(null);
	const code = edit?.fromEase ?? baseEase(bar);
	const original = toCurve(code);
	const curve = dragged ?? edit?.ease ?? original;
	const edited = !!edit?.ease;
	const start = bar.begin - origin;
	const between = {
		left: pct(start),
		width: `calc(${pct(start + bar.duration)} - ${pct(start)})`,
	};
	// Back on the code's curve: restore its real ease, not a cubic stand-in.
	const ease = (c: Curve) => (original && sameCurve(c, original) ? null : c);

	return (
		<div className='flex flex-col text-[11px]'>
			<div className='grid h-6 items-center gap-x-3' style={COLUMNS}>
				<button
					type='button'
					aria-expanded={open}
					aria-label={`Ease curve for ${bar.name}`}
					onClick={() => setOpen(o => !o)}
					className='flex min-w-0 cursor-pointer items-center gap-1.5 text-left'
				>
					<span
						className={cn(
							'shrink-0 font-mono',
							edited ? 'text-foreground' : 'text-muted-foreground'
						)}
					>
						ease
					</span>
					<span className='truncate font-mono text-sky-400'>
						{curve ? easeText(curve) : code}
					</span>
					<ChevronRight
						className={cn(
							'text-muted-foreground size-3 shrink-0 transition-transform',
							open && 'rotate-90'
						)}
					/>
				</button>
				<div className='relative h-full'>
					{curve && (
						<svg
							aria-hidden
							viewBox='0 0 100 100'
							preserveAspectRatio='none'
							className='absolute top-0.5 h-5 overflow-visible'
							style={between}
						>
							<path
								d={curvePath(curve)}
								fill='none'
								stroke='currentColor'
								strokeWidth={1}
								vectorEffect='non-scaling-stroke'
								className={
									edited ? 'text-sky-400/70' : 'text-muted-foreground/50'
								}
							/>
						</svg>
					)}
				</div>
			</div>
			{open && (
				<div className='grid gap-x-3 pb-1.5' style={COLUMNS}>
					<span />
					<div
						style={{
							paddingLeft: `max(0px, min(${pct(start)}, calc(100% - ${EDITOR_W})))`,
						}}
					>
						{!original || !onRestyle ? (
							<EaseReadOnly ease={code} />
						) : (
							<BezierEditor
								value={curve ?? original}
								original={original}
								onChange={c => {
									setDragged(c);
									onRestyle(bar, { ease: ease(c) }, false);
								}}
								onCommit={c => {
									setDragged(null);
									onRestyle(bar, { ease: ease(c) }, true);
								}}
							/>
						)}
					</div>
				</div>
			)}
		</div>
	);
}
