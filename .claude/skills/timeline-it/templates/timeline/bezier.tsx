'use client';

/* ─────────────────────────────────────────────────────────────────────
   Bezier — the ease editor in a row's details. A unit square with the
   curve and its two handles, the four numbers, and a preset picker.

   Drag a knob (Shift snaps to 0.05) → onChange per move, onCommit on
   release. Knobs take focus: arrows nudge 0.01 (Shift 0.1) and commit.
   Numbers commit on Enter or blur; a preset commits on pick. x stays in
   [0, 1]; y may overshoot, and the box shows half a unit above and
   below. `original` draws faint behind, for comparison.
   Eases one cubic can't hold (springs, steps, elastic…) get
   EaseReadOnly instead. Pure maths lives in ease.ts.
   ──────────────────────────────────────────────────────────────────── */

import {
	useRef,
	useState,
	type KeyboardEvent as ReactKeyboardEvent,
	type PointerEvent as ReactPointerEvent,
	type SVGProps,
} from 'react';
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectLabel,
	SelectSeparator,
	SelectTrigger,
	SelectValue,
} from '@/ui/select';
import { cn } from '@/ui/utils';
import { EASE_PRESETS, presetName, type Curve, type EaseGroup } from './ease';

/** px per unit; the box spans y from Y_TOP down to Y_TOP − Y_SPAN. */
const UNIT = 132;
const PAD_X = 28;
const PAD_Y = 8;
const Y_TOP = 1.35;
const Y_SPAN = 1.7;
const W = UNIT + PAD_X * 2;
const H = UNIT * Y_SPAN + PAD_Y * 2;
/** Drag limits for y; presets like back.inOut sit a hair outside the box. */
const Y_MIN = -0.6;
const Y_MAX = 1.6;
const SNAP = 0.05;
/** Above the dock (z 2147483646); the select's portal would sit under it. */
const ON_TOP = { zIndex: 2147483647 };

const px = (x: number) => PAD_X + x * UNIT;
const py = (y: number) => PAD_Y + (Y_TOP - y) * UNIT;
const clamp = (v: number, lo: number, hi: number) =>
	Math.min(hi, Math.max(lo, v));
const round = (v: number) => Math.round(v * 1000) / 1000;
const num = (v: number) => String(round(v));

const path = ([x1, y1, x2, y2]: Curve) =>
	`M${px(0)} ${py(0)} C${px(x1)} ${py(y1)} ${px(x2)} ${py(y2)} ${px(1)} ${py(1)}`;

/** Handle `i` (0 or 1) moved to (x, y), kept in range. */
function withHandle(c: Curve, i: 0 | 1, x: number, y: number): Curve {
	const next: Curve = [...c];
	next[i * 2] = round(clamp(x, 0, 1));
	next[i * 2 + 1] = round(clamp(y, Y_MIN, Y_MAX));
	return next;
}

type Props = {
	value: Curve;
	/** Live, while a handle drags. */
	onChange: (c: Curve) => void;
	/** On release, preset pick, numeric edit or keyboard nudge. */
	onCommit: (c: Curve) => void;
	/** Drawn faint behind, for comparison. */
	original?: Curve | null;
};

export function BezierEditor({ value, onChange, onCommit, original }: Props) {
	const commit = (c: Curve) => {
		onChange(c);
		onCommit(c);
	};
	return (
		<div className='flex items-start gap-3 text-[11px]'>
			<Plot
				value={value}
				original={original}
				onChange={onChange}
				onCommit={commit}
			/>
			<div className='flex w-44 flex-col gap-2'>
				<Numbers value={value} onCommit={commit} />
				<Presets value={value} onCommit={commit} />
			</div>
		</div>
	);
}

/* ── the plot ──────────────────────────────────────────────────────── */

function Plot({ value, original, onChange, onCommit }: Props) {
	const svg = useRef<SVGSVGElement>(null);
	// The handle being dragged and the curve it last produced: release commits it.
	const live = useRef<{ i: 0 | 1; curve: Curve } | null>(null);

	const toUnit = (e: ReactPointerEvent) => {
		const rect = svg.current?.getBoundingClientRect();
		if (!rect) return null;
		const sx = ((e.clientX - rect.left) / rect.width) * W;
		const sy = ((e.clientY - rect.top) / rect.height) * H;
		const snap = (v: number) => (e.shiftKey ? Math.round(v / SNAP) * SNAP : v);
		return {
			x: snap((sx - PAD_X) / UNIT),
			y: snap(Y_TOP - (sy - PAD_Y) / UNIT),
		};
	};

	const end = () => {
		const drag = live.current;
		live.current = null;
		if (drag) onCommit(drag.curve);
	};

	const down = (e: ReactPointerEvent<SVGCircleElement>) => {
		if (e.button !== 0) return;
		e.preventDefault();
		e.currentTarget.setPointerCapture(e.pointerId);
		e.currentTarget.focus();
		live.current = { i: handleOf(e.currentTarget), curve: value };
	};

	const move = (e: ReactPointerEvent<SVGCircleElement>) => {
		const drag = live.current;
		if (!drag) return;
		// A release we never heard of (lost capture, window blur).
		if (e.buttons === 0) return end();
		const p = toUnit(e);
		if (!p) return;
		drag.curve = withHandle(drag.curve, drag.i, p.x, p.y);
		onChange(drag.curve);
	};

	const nudge = (e: ReactKeyboardEvent<SVGCircleElement>) => {
		const i = handleOf(e.currentTarget);
		const step = e.shiftKey ? 0.1 : 0.01;
		const move: Record<string, [number, number]> = {
			ArrowLeft: [-step, 0],
			ArrowRight: [step, 0],
			ArrowUp: [0, step],
			ArrowDown: [0, -step],
		};
		const d = move[e.key];
		if (!d) return;
		e.preventDefault();
		e.stopPropagation();
		onCommit(
			withHandle(value, i, value[i * 2] + d[0], value[i * 2 + 1] + d[1])
		);
	};

	const handlers = {
		onPointerDown: down,
		onPointerMove: move,
		onPointerUp: end,
		onLostPointerCapture: end,
		onKeyDown: nudge,
	};
	const [x1, y1, x2, y2] = value;
	return (
		<svg
			ref={svg}
			width={W}
			height={H}
			viewBox={`0 0 ${W} ${H}`}
			className='bg-muted/30 border-border shrink-0 touch-none overflow-visible rounded-md border select-none'
			role='group'
			aria-label='Ease curve'
		>
			<Grid />
			{original && (
				<path
					d={path(original)}
					fill='none'
					strokeWidth={1.25}
					strokeDasharray='3 3'
					className='stroke-muted-foreground/50'
				/>
			)}
			<line
				x1={px(0)}
				y1={py(0)}
				x2={px(x1)}
				y2={py(y1)}
				strokeWidth={1}
				className='stroke-muted-foreground'
			/>
			<line
				x1={px(1)}
				y1={py(1)}
				x2={px(x2)}
				y2={py(y2)}
				strokeWidth={1}
				className='stroke-muted-foreground'
			/>
			<path
				d={path(value)}
				fill='none'
				strokeWidth={2}
				strokeLinecap='round'
				className='stroke-sky-400'
			/>
			<Knob i={0} x={x1} y={y1} {...handlers} />
			<Knob i={1} x={x2} y={y2} {...handlers} />
		</svg>
	);
}

/** The unit square in quarters, and the linear diagonal. */
function Grid() {
	const quarters = [0.25, 0.5, 0.75];
	return (
		<g strokeWidth={1} className='stroke-border'>
			<rect
				x={px(0)}
				y={py(1)}
				width={UNIT}
				height={UNIT}
				fill='none'
				className='stroke-muted-foreground/40'
			/>
			{quarters.map(q => (
				<g key={q}>
					<line x1={px(q)} y1={py(0)} x2={px(q)} y2={py(1)} />
					<line x1={px(0)} y1={py(q)} x2={px(1)} y2={py(q)} />
				</g>
			))}
			<line
				x1={px(0)}
				y1={py(0)}
				x2={px(1)}
				y2={py(1)}
				strokeDasharray='2 3'
				className='stroke-muted-foreground/40'
			/>
		</g>
	);
}

const handleOf = (el: Element): 0 | 1 =>
	el.getAttribute('data-handle') === '1' ? 1 : 0;

function Knob({
	i,
	x,
	y,
	...handlers
}: {
	i: 0 | 1;
	x: number;
	y: number;
} & SVGProps<SVGCircleElement>) {
	return (
		<circle
			data-handle={i}
			cx={px(x)}
			cy={py(y)}
			r={5}
			strokeWidth={1.5}
			tabIndex={0}
			role='slider'
			aria-label={`Handle ${i + 1}: ${num(x)}, ${num(y)}`}
			aria-valuenow={round(y)}
			className='fill-background cursor-grab stroke-sky-400 outline-none hover:fill-sky-400/40 focus-visible:fill-sky-400 active:cursor-grabbing'
			{...handlers}
		/>
	);
}

/* ── the numbers ───────────────────────────────────────────────────── */

const FIELDS = ['x1', 'y1', 'x2', 'y2'] as const;

function Numbers({
	value,
	onCommit,
}: {
	value: Curve;
	onCommit: (c: Curve) => void;
}) {
	const set = (i: number, v: number) => {
		const next: Curve = [...value];
		next[i] = round(i % 2 ? clamp(v, Y_MIN, Y_MAX) : clamp(v, 0, 1));
		if (next[i] !== value[i]) onCommit(next);
	};
	return (
		<div className='grid grid-cols-2 gap-x-2 gap-y-1'>
			{FIELDS.map((k, i) => (
				<label key={k} className='flex items-center gap-1'>
					<span className='text-muted-foreground w-4'>{k}</span>
					<NumberInput value={value[i]} onCommit={v => set(i, v)} />
				</label>
			))}
		</div>
	);
}

/** Shows the value; a draft while typing; commits on Enter or blur. */
function NumberInput({
	value,
	onCommit,
}: {
	value: number;
	onCommit: (v: number) => void;
}) {
	const [draft, setDraft] = useState<string | null>(null);
	const done = () => {
		if (draft === null) return;
		const v = Number(draft);
		setDraft(null);
		if (draft.trim() !== '' && Number.isFinite(v)) onCommit(v);
	};
	return (
		<input
			type='text'
			inputMode='decimal'
			value={draft ?? num(value)}
			onChange={e => setDraft(e.target.value)}
			onBlur={done}
			onKeyDown={e => {
				if (e.key === 'Enter') done();
				if (e.key === 'Escape') setDraft(null);
			}}
			className='border-border focus-visible:border-ring w-12 rounded-sm border bg-transparent px-1 py-0.5 font-mono text-[11px] tabular-nums outline-none'
		/>
	);
}

/* ── the presets ───────────────────────────────────────────────────── */

const GROUPS: { group: EaseGroup; label: string }[] = [
	{ group: 'linear', label: 'Linear' },
	{ group: 'gsap', label: 'GSAP' },
	{ group: 'css', label: 'CSS' },
];

function Presets({
	value,
	onCommit,
}: {
	value: Curve;
	onCommit: (c: Curve) => void;
}) {
	const name = presetName(value);
	const pick = (picked: string) => {
		const preset = EASE_PRESETS.find(p => p.name === picked);
		if (preset) onCommit([...preset.curve]);
	};
	return (
		<Select value={name ?? ''} onValueChange={pick}>
			<SelectTrigger
				size='sm'
				className={cn(
					'h-6 w-full font-mono text-[11px]',
					!name && 'text-muted-foreground'
				)}
				aria-label='Ease preset'
			>
				<SelectValue placeholder='custom' />
			</SelectTrigger>
			<SelectContent style={ON_TOP} position='popper'>
				{GROUPS.map(({ group, label }, i) => (
					<SelectGroup key={group}>
						{i > 0 && <SelectSeparator />}
						<SelectLabel className='text-[11px]'>{label}</SelectLabel>
						{EASE_PRESETS.filter(p => p.group === group).map(p => (
							<SelectItem
								key={p.name}
								value={p.name}
								className='font-mono text-[11px]'
							>
								{p.name}
							</SelectItem>
						))}
					</SelectGroup>
				))}
			</SelectContent>
		</Select>
	);
}

/* ── read-only ─────────────────────────────────────────────────────── */

/** Why this ease has no curve to edit. */
function whyNot(ease: string) {
	const s = ease.toLowerCase();
	if (s === '—') return 'tracked — no ease to read';
	if (s.startsWith('step')) return 'steps — not a cubic curve';
	if (/elastic|bounce|rough|slow|wiggle/.test(s))
		return `${s.split(/[.(]/)[0]} — not a cubic curve`;
	return 'spring / custom — not a cubic curve';
}

/** For eases toCurve() can't represent: the string and why. */
export function EaseReadOnly({ ease }: { ease: string }) {
	return (
		<span className='flex min-w-0 items-baseline gap-1.5 text-[11px]'>
			<span className='truncate font-mono'>{ease}</span>
			<span className='text-muted-foreground shrink-0'>{whyNot(ease)}</span>
		</span>
	);
}
