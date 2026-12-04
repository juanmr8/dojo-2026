'use client';

/* ─────────────────────────────────────────────────────────────────────
   PropLanes — an open row's props as After Effects lanes (keyframes.ts
   reads and applies). One grid row per prop, on the panel's columns:
   label — the prop and its value at the playhead, live as it plays
           (the element's own value between keys). Drag scrubs the
           number, click types (fields.tsx's ValueField). On a key it
           edits that key (before the bar: the first, after: the last);
           between keys, editing adds a key at the playhead, as After
           Effects does. × takes the prop out where props.ts allows.
   track — diamonds at the keys' times on the shared axis, a faint line
           over the bar's active span. Click a diamond to select it and
           park the playhead on it; drag one in between to move it (1%
           snap, Shift free; ends stay at 0 and 1, the bar retimes
           those); click empty space in the first iteration to add a key
           with the value there. Delete or Backspace drops the selected
           key — one selection across every open row; an end goes only
           while three keys are left, and its neighbour takes its place.
   + prop — opens PropDialog (prop-dialog.tsx): every prop the row can
           gain, most used first, searchable, or a custom one (`prop` or
           `prop: to`): two keys, the element's value now → to. A removed
           original comes back as the code had it.
   Live like every edit: drags apply without saving, release saves.
   Read-only rows show the same lanes without the editing.
   ──────────────────────────────────────────────────────────────────── */

import {
	useEffect,
	useId,
	useRef,
	useState,
	type PointerEvent as ReactPointerEvent,
} from 'react';
import { Plus, X } from 'lucide-react';
import { cn } from '@/ui/utils';
import { active, now, type Bar } from './capture';
import { editable, type Change, type Edit } from './edit';
import { follow, grab, ValueField } from './fields';
import { PropDialog } from './prop-dialog';
import {
	currentValue,
	lanesOf,
	overrides,
	valueAt,
	type Frames,
	type Key,
	type Lane,
} from './keyframes';
import {
	camel,
	canEditProps,
	canRemoveProp,
	sameProp,
	typedValue,
} from './props';

// Inline, not arbitrary classes: Turbopack's Tailwind pass chokes on var().
const COLUMNS = { gridTemplateColumns: 'var(--label) 1fr' };
/** Under this a press is a click, not a drag. */
const CLICK_PX = 3;
/** Closest two keys may sit (fraction of an iteration). */
const MIN_GAP = 0.005;

const clamp = (n: number, lo: number, hi: number) =>
	Math.min(hi, Math.max(lo, n));
const percent = (at: number) => `${Math.round(at * 100)}%`;
const secs = (ms: number) => `${(ms / 1000).toFixed(2)}s`;

/** Clips a zoomed axis, but lets a diamond on either edge show whole. */
const CLIP = { clipPath: 'inset(0 -6px)' };
/** The playhead counts as on a key this close (fraction of an iteration). */
const ON_KEY = 0.006;
/** Selecting a key in one row clears the others: Delete acts on one. */
const SELECT_EVENT = 'timeline:key-select';

const isTyping = (t: EventTarget | null) =>
	t instanceof HTMLElement &&
	(t.isContentEditable || t.closest('input, textarea, select') !== null);

/* ── the playhead in a bar ─────────────────────────────────────────── */

/** Before the bar, after it, or progress 0..1 through the current iteration. */
type Spot = number | 'before' | 'after';

function spotAt(bar: Bar, t: number): Spot {
	const local = (t - bar.begin) / (bar.duration || 1);
	if (local < 0) return 'before';
	if (local >= bar.iterations) return 'after';
	const p = local % 1;
	const back = bar.yoyo && Math.floor(local) % 2 === 1;
	return +(back ? 1 - p : p).toFixed(3);
}

/** Parked: derived. Playing: follows the clock, re-rendering only on change. */
function useSpot(bar: Bar, origin: number, at: number | null): Spot {
	const { begin, duration, iterations, yoyo } = bar;
	const [live, setLive] = useState<Spot>('after');
	useEffect(() => {
		if (at !== null) return;
		const timing = { begin, duration, iterations, yoyo } as Bar;
		let raf = 0;
		const tick = () => {
			setLive(spotAt(timing, now()));
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	}, [at, begin, duration, iterations, yoyo]);
	return at === null ? live : spotAt(bar, origin + at);
}

/** The key the playhead is on, or -1 between keys. */
function keyAt(keys: Key[], spot: Spot) {
	if (spot === 'before') return 0;
	if (spot === 'after') return keys.length - 1;
	return keys.findIndex(k => Math.abs(k.at - spot) < ON_KEY);
}

/** The element's value as a key would write it: rounded, in the keys' unit. */
function liveText(raw: string, keys: Key[]) {
	const rounded = raw.replace(/-?\d*\.\d+/g, m =>
		String(+Number(m).toFixed(2))
	);
	if (rounded === '' || Number.isNaN(Number(rounded))) return rounded;
	const unit = /^-?[\d.]+([a-z%]+)$/i.exec(keys[0]?.value.trim() ?? '')?.[1];
	return unit ? `${rounded}${unit}` : rounded;
}

/** Keys without index i, or null when two are left. An end's neighbour takes its place. */
function dropKey(keys: Key[], i: number): Key[] | null {
	if (keys.length <= 2 || i < 0 || i >= keys.length) return null;
	const rest = keys.filter((_, j) => j !== i);
	if (i === 0) rest[0] = { ...rest[0], at: 0 };
	if (i === keys.length - 1) rest[rest.length - 1] = { ...rest.at(-1)!, at: 1 };
	return rest;
}

/** Keys with a new one at `at`, and its index. */
function insertKey(keys: Key[], at: number, value: string) {
	const next = [...keys, { at, value }].sort((a, b) => a.at - b.at);
	return { keys: next, index: next.findIndex(k => k.at === at) };
}

export function PropLanes({
	bar,
	edit,
	pct,
	origin,
	at,
	onRestyle,
	onSeek,
	readOnly,
}: {
	bar: Bar;
	edit?: Edit;
	pct: (ms: number) => string;
	origin: number;
	/** Parked playhead (ms on the axis), null while playing. */
	at: number | null;
	onRestyle: (bar: Bar, change: Change, save: boolean) => void;
	/** Park the playhead at an absolute time. */
	onSeek?: (at: number) => void;
	readOnly?: boolean;
}) {
	const canEdit = !readOnly && editable(bar) && canEditProps(bar);
	// A gesture's keys until the saved edit catches up on release.
	const [draft, setDraft] = useState<Frames | null>(null);
	const [selected, setSelected] = useState<{
		prop: string;
		index: number;
	} | null>(null);
	const saved = overrides(bar, edit);
	const frames = draft ?? saved;
	const lanes = lanesOf(bar, frames, edit);
	const spot = useSpot(bar, origin, at);
	const id = useId();

	const select = (next: { prop: string; index: number } | null) => {
		setSelected(next);
		if (next) dispatchEvent(new CustomEvent(SELECT_EVENT, { detail: id }));
	};
	useEffect(() => {
		const handle = (e: Event) => {
			if ((e as CustomEvent).detail !== id) setSelected(null);
		};
		addEventListener(SELECT_EVENT, handle);
		return () => removeEventListener(SELECT_EVENT, handle);
	}, [id]);

	// props: null — the old add / remove now lives in frames.
	const send = (next: Frames, save: boolean) => {
		setDraft(save ? null : next);
		onRestyle(bar, { frames: next, props: null }, save);
	};
	const cancel = () => {
		setDraft(null);
		onRestyle(bar, { frames: saved, props: null }, false);
	};
	const remove = (lane: Lane) => {
		const next = { ...frames };
		if (lane.code) next[lane.prop] = [];
		else delete next[lane.prop];
		if (selected?.prop === lane.prop) setSelected(null);
		send(next, true);
	};
	const add = (picked: string, to: string) => {
		const prop = bar.kind === 'gsap' ? picked : camel(picked);
		if (lanes.some(l => sameProp(l.prop, prop))) return;
		const next = { ...frames };
		// A removed original comes back as the code wrote it.
		if (next[prop]?.length === 0) delete next[prop];
		else
			next[prop] = [
				{ at: 0, value: currentValue(bar, prop) },
				{ at: 1, value: typedValue(bar.kind, prop, to) },
			];
		send(next, true);
	};

	/** Drops the selected key; false when there is none to drop. */
	const dropSelected = () => {
		if (!canEdit || !selected) return false;
		const lane = lanes.find(l => l.prop === selected.prop);
		const keys = lane && dropKey(lane.keys, selected.index);
		if (!lane || !keys) return false;
		send({ ...frames, [lane.prop]: keys }, true);
		setSelected(null);
		return true;
	};
	// Delete / Backspace anywhere but a text field drops the selected key.
	const latestDrop = useRef(dropSelected);
	useEffect(() => {
		latestDrop.current = dropSelected;
	});
	useEffect(() => {
		const handle = (e: globalThis.KeyboardEvent) => {
			if (e.key !== 'Delete' && e.key !== 'Backspace') return;
			if (isTyping(e.target) || !latestDrop.current()) return;
			e.preventDefault();
		};
		addEventListener('keydown', handle);
		return () => removeEventListener('keydown', handle);
	}, []);

	return (
		<div className='flex flex-col text-[11px]'>
			{lanes.map(lane => (
				<PropLane
					key={lane.prop}
					bar={bar}
					lane={lane}
					pct={pct}
					origin={origin}
					spot={spot}
					canEdit={canEdit}
					selected={selected?.prop === lane.prop ? selected.index : null}
					onSelect={index =>
						select(index === null ? null : { prop: lane.prop, index })
					}
					onSeek={onSeek}
					onKeys={(keys, save) => send({ ...frames, [lane.prop]: keys }, save)}
					onCancel={cancel}
					onRemove={
						canEdit && (!lane.code || canRemoveProp(bar, lane.prop))
							? () => remove(lane)
							: undefined
					}
				/>
			))}
			{!lanes.length && (
				<span className='text-muted-foreground leading-6'>no props</span>
			)}
			{canEdit && (
				<AddRow kind={bar.kind} present={lanes.map(l => l.prop)} onPick={add} />
			)}
		</div>
	);
}

/* ── one lane ──────────────────────────────────────────────────────── */

const withValue = (keys: Key[], index: number, value: string) =>
	keys.map((k, i) => (i === index ? { ...k, value } : k));
const withAt = (keys: Key[], index: number, at: number) =>
	keys.map((k, i) => (i === index ? { ...k, at } : k));

function PropLane({
	bar,
	lane,
	pct,
	origin,
	spot,
	canEdit,
	selected,
	onSelect,
	onSeek,
	onKeys,
	onCancel,
	onRemove,
}: {
	bar: Bar;
	lane: Lane;
	pct: (ms: number) => string;
	origin: number;
	spot: Spot;
	canEdit: boolean;
	/** The selected key's index in this lane, or null. */
	selected: number | null;
	onSelect: (index: number | null) => void;
	onSeek?: (at: number) => void;
	onKeys: (keys: Key[], save: boolean) => void;
	onCancel: () => void;
	onRemove?: () => void;
}) {
	const { prop, keys } = lane;
	const [drag, setDrag] = useState<number | null>(null);
	// The first iteration: keys sit at 0..1 of its width.
	const span = useRef<HTMLSpanElement>(null);
	const last = keys.length - 1;
	// On a key: edit it. Between keys: show the element's value, add a key on edit.
	const index = keyAt(keys, spot);
	const insertAt = index < 0 && typeof spot === 'number' ? spot : null;
	const shown =
		index >= 0 ? keys[index].value : liveText(currentValue(bar, prop), keys);
	const editAt = (value: string) =>
		insertAt === null
			? { keys: withValue(keys, index, value), index }
			: insertKey(keys, insertAt, value);
	const seekTo = (at: number) => onSeek?.(bar.begin + at * bar.duration);
	const start = bar.begin - origin;
	const between = (a: number, b: number) => ({
		left: pct(a),
		width: `calc(${pct(b)} - ${pct(a)})`,
	});
	const range = Number.isFinite(bar.iterations)
		? between(start, start + active(bar))
		: { left: pct(start), right: 0 };

	const atOf = (clientX: number) => {
		const rect = span.current?.getBoundingClientRect();
		return rect?.width ? (clientX - rect.left) / rect.width : null;
	};

	const startKey = (i: number) => (e: ReactPointerEvent<HTMLSpanElement>) => {
		if (e.button !== 0) return;
		e.preventDefault();
		e.stopPropagation();
		onSelect(i);
		seekTo(keys[i].at);
		if (!canEdit || i === 0 || i === last) return;
		const lo = keys[i - 1].at + MIN_GAP;
		const hi = keys[i + 1].at - MIN_GAP;
		const x0 = e.clientX;
		let to = keys[i].at;
		let moved = false;
		let release = () => {};
		follow(
			e,
			ev => {
				if (!moved && Math.abs(ev.clientX - x0) < CLICK_PX) return;
				if (!moved) release = grab();
				moved = true;
				const at = atOf(ev.clientX);
				if (at === null) return;
				const snapped = ev.shiftKey
					? +at.toFixed(3)
					: Math.round(at * 100) / 100;
				to = clamp(snapped, lo, hi);
				setDrag(to);
				onKeys(withAt(keys, i, to), false);
			},
			cancelled => {
				release();
				setDrag(null);
				if (!moved) return;
				if (cancelled) return onCancel();
				onKeys(withAt(keys, i, to), true);
			}
		);
	};

	const addKey = (e: ReactPointerEvent<HTMLSpanElement>) => {
		if (e.button !== 0 || e.target !== e.currentTarget) return;
		const raw = atOf(e.clientX);
		if (!canEdit || raw === null) return;
		const at = +raw.toFixed(3);
		if (at <= MIN_GAP || at >= 1 - MIN_GAP) return;
		if (keys.some(k => Math.abs(k.at - at) < MIN_GAP)) return;
		const next = [...keys, { at, value: valueAt(keys, at) }].sort(
			(a, b) => a.at - b.at
		);
		onKeys(next, true);
		onSelect(next.findIndex(k => k.at === at));
		seekTo(at);
	};

	const edited =
		!lane.code ||
		lane.code.length !== keys.length ||
		lane.code.some((k, i) => k.at !== keys[i].at || k.value !== keys[i].value);

	return (
		<div className='grid h-6 items-center gap-x-3' style={COLUMNS}>
			<div className='flex min-w-0 items-center gap-1.5'>
				<span
					title={lane.code ? prop : `${prop} (added)`}
					className={cn(
						'shrink-0 truncate font-mono',
						!lane.code
							? 'text-sky-300'
							: edited
								? 'text-foreground'
								: 'text-muted-foreground'
					)}
				>
					{prop}
				</span>
				<ValueField
					label={
						insertAt === null
							? `${prop} at ${percent(keys[index].at)}`
							: `${prop} — editing adds a key at ${percent(insertAt)}`
					}
					value={shown}
					disabled={!canEdit}
					onChange={v => onKeys(editAt(v).keys, false)}
					onCommit={v => {
						const next = editAt(v);
						onKeys(next.keys, true);
						if (insertAt !== null) onSelect(next.index);
					}}
					onCancel={onCancel}
				/>
				{insertAt !== null ? (
					<span
						title='Between keys: editing adds one here'
						className='shrink-0 font-mono text-sky-300/70 tabular-nums'
					>
						+@{percent(insertAt)}
					</span>
				) : (
					index !== last && (
						<span className='text-muted-foreground/70 shrink-0 font-mono tabular-nums'>
							@{percent(keys[index].at)}
						</span>
					)
				)}
				{onRemove && (
					<button
						type='button'
						aria-label={`Remove ${prop}`}
						title={`Remove ${prop}`}
						onClick={onRemove}
						className='text-muted-foreground hover:text-foreground ml-auto shrink-0 cursor-pointer'
					>
						<X className='size-3' />
					</button>
				)}
			</div>
			<div
				aria-label={`${prop} keyframes`}
				className='relative h-full'
				style={CLIP}
			>
				<span
					className='bg-muted-foreground/30 absolute top-1/2 h-px'
					style={range}
				/>
				<span
					ref={span}
					onPointerDown={addKey}
					title={canEdit ? 'Click to add a key' : undefined}
					className={cn('absolute inset-y-0', canEdit && 'cursor-copy')}
					style={between(start, start + bar.duration)}
				>
					{keys.map((k, i) => (
						<span
							key={i}
							role='button'
							aria-label={`${prop} key at ${percent(k.at)}: ${k.value}`}
							aria-pressed={selected === i}
							title={`${k.value} @ ${percent(k.at)}`}
							onPointerDown={startKey(i)}
							className={cn(
								'absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rotate-45 touch-none rounded-xs border',
								selected === i
									? 'border-red-400 bg-red-400 ring-1 ring-red-400/50'
									: 'border-foreground/70 bg-background hover:bg-foreground/40',
								canEdit && i > 0 && i < last
									? 'cursor-ew-resize'
									: 'cursor-pointer'
							)}
							style={{ left: `${k.at * 100}%` }}
						/>
					))}
					{drag !== null && (
						<span
							className='bg-background text-foreground pointer-events-none absolute top-1/2 z-10 ml-2 -translate-y-1/2 rounded-sm border px-1 font-mono text-[10px] whitespace-nowrap tabular-nums'
							style={{ left: `${drag * 100}%` }}
						>
							{secs(drag * bar.duration)} · {percent(drag)}
						</span>
					)}
				</span>
			</div>
		</div>
	);
}

/* ── + prop ────────────────────────────────────────────────────────── */

function AddRow({
	kind,
	present,
	onPick,
}: {
	kind: Bar['kind'];
	present: string[];
	onPick: (prop: string, to: string) => void;
}) {
	const [open, setOpen] = useState(false);
	return (
		<div className='grid h-6 items-center gap-x-3' style={COLUMNS}>
			<button
				type='button'
				aria-haspopup='dialog'
				aria-expanded={open}
				onClick={() => setOpen(true)}
				className={cn(
					'text-muted-foreground hover:text-foreground flex w-fit cursor-pointer items-center gap-1 rounded-sm px-1 font-mono',
					open && 'bg-muted text-foreground'
				)}
			>
				<Plus className='size-3' />
				prop
			</button>
			{open && (
				<PropDialog
					kind={kind}
					present={present}
					onPick={(prop, to) => {
						setOpen(false);
						onPick(prop, to);
					}}
					onClose={() => setOpen(false)}
				/>
			)}
		</div>
	);
}
