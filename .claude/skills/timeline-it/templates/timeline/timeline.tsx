'use client';

/* ─────────────────────────────────────────────────────────────────────
   Timeline — a dev-only Gantt of every animation running on the page.
   Copied into a piece by the timeline-it skill; edit freely here, the
   template in .claude/skills/timeline-it/templates/timeline is the
   source for the NEXT piece. Shown in dev, and in production only with
   ?timeline. Built on the dojo's shadcn/ui (`@/ui/*`).

   <Timeline gsap={gsap} />      // omit gsap if the piece has none
   track('title x', { delay: 0.2, duration: 0.8 })   // what runtime can't see

   Three states: open (rows with details), compact (a thin strip of bars)
   and hidden (an icon, bottom-left). T hides and shows, keeping open or
   compact; both flags persist per viewer. Rescan starts over; Replay
   plays every seen bar again, keeping the rows.
   A row: chevron → inspector; name → selects it (a pill), the page
   scrolls to its element if it's off screen and a red outline flashes
   on it for a second. Inspector, After Effects-style: drag delay /
   duration left-right (or click and type), shape the ease on a bezier
   curve (presets too), and edit each prop on its own keyframe lane
   (values, diamonds to add / move / delete, + prop) — all live, all
   saved like a bar drag. Effects dragged from the Tuner's ★ tab drop
   onto a row. Drag the dock's top edge to set its height (kept per
   viewer; double-click resets); rows scroll. The bar over the ruler
   zooms the time axis (drag its ends / middle, Alt+wheel).
   Pick (P): point at the page, click an element → its row opens and
   flashes; the click never reaches the piece. Esc leaves. Option/Alt+
   click picks the same way at any time, no mode needed.
   Playhead: press or drag on the ruler → everything pauses there (10 ms
   snap, Shift free); Play/pause or Space resumes all in sync.
   Drag a bar's body → delay, its right edge → duration (50 ms snap,
   Shift free), applied live; edits persist per route and re-apply on
   reload until the code's own values change (drift guard). An edited
   row shows a dot; its details give before → after, Copy (paste-ready
   line) and Reset; the header copies every edit as Markdown for an LLM.
   Name a row with data-timeline="name" on the element or an ancestor.
   New animations: any element can get a Row by hand (bridge.addRow, the
   Tree, the Row menu): empty, 600 ms, at the playhead, tagged "new";
   + prop and Effects fill it, Copy lists it apart as new code to write.
   Right-click a Row → its menu (context-menu.tsx): add / remove, rename
   (a display name; the copy reads it as data-timeline), flash, copy
   reference. New animations and names live in added.ts; bridge.ts is
   the Timeline's API for the Tree.
   Tree (E): the page's component tree down the left edge (tree.tsx,
   read from React's fibers in fiber.ts), mounted here with the rest of
   the chrome; a pick also unfolds it down to the picked element.
   Discovery lives in capture.ts, retiming in edit.ts, seeking in
   transport.ts, picking in pick.tsx, the outline in flash.tsx, the
   inspector's parts in fields.tsx, bezier.tsx (+ ease.ts) and
   lanes.tsx (+ keyframes.ts, props.ts), the zoom in navigator.tsx
   (+ zoom.ts).
   ──────────────────────────────────────────────────────────────────── */

import {
	useEffect,
	useRef,
	useState,
	useSyncExternalStore,
	type DragEvent as ReactDragEvent,
	type MouseEvent as ReactMouseEvent,
	type PointerEvent as ReactPointerEvent,
	type ReactNode,
	type RefObject,
} from 'react';
import {
	ChartGantt,
	Check,
	ChevronRight,
	Copy,
	Crosshair,
	Maximize2,
	Minimize2,
	Pause,
	Play,
	RotateCcw,
	SkipBack,
	Undo2,
	X,
} from 'lucide-react';
import { Badge } from '@/ui/badge';
import { Button } from '@/ui/button';
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from '@/ui/collapsible';
import { ScrollArea } from '@/ui/scroll-area';
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from '@/ui/tooltip';
import { cn } from '@/ui/utils';
import {
	active,
	end,
	isBar,
	merge,
	now,
	useCapture,
	type Bar,
	type Capture,
	type GsapLike,
	type Kind,
	type ScrollRow,
} from './capture';
import {
	applyLooks,
	applyStyle,
	applyTiming,
	clearEdits,
	dragLabel,
	dragTo,
	drifted,
	editable,
	editsReport,
	identity,
	MIN_DURATION_MS,
	NEW_KEY,
	nextEdit,
	pasteLine,
	readEdits,
	saveEdit,
	useEdits,
	type Change,
	type DragMode,
	type Edit,
	type Edits,
	type Timing,
} from './edit';
import {
	labelOf,
	namesReport,
	newAnimationsReport,
	useAdded,
	useNewAnimations,
} from './added';
import { connect, openMenu, publishRows, type Host } from './bridge';
import { RowMenu } from './context-menu';
import { EaseLane } from './ease-lane';
import { ScrubField } from './fields';
import { EFFECT_MIME, effectChange, type EffectPayload } from './keyframes';
import { PropLanes } from './lanes';
import { provideGsap } from './props';
import { FlashLayer, resolveTargets, revealTargets, useFlash } from './flash';
import { PickLayer, useAltPick } from './pick';
import { revealInTree, Tree } from './tree';
import { usePref, useSizePref } from './prefs';
import { Navigator } from './navigator';
import {
	FULL,
	useWheelZoom,
	useZoom,
	windowAxis,
	type WindowAxis,
	type Zoom,
} from './zoom';

export { track } from './capture';

const SOURCE: Record<Kind, { label: string; bar: string }> = {
	gsap: { label: 'GSAP', bar: 'bg-emerald-400/70' },
	waapi: { label: 'Motion', bar: 'bg-amber-300/70' },
	css: { label: 'CSS', bar: 'bg-sky-400/70' },
	track: { label: 'tracked', bar: 'bg-fuchsia-400/70' },
};
/** A New animation's look, whatever runs it (WAAPI). */
const NEW = { label: 'New animation', bar: 'bg-violet-400/70' };
const sourceOf = (row: Capture) => (row.added ? NEW : SOURCE[row.kind]);
/** How long a highlighted Row pulses. */
const PULSE_MS = 1200;
const HATCH =
	'bg-[repeating-linear-gradient(135deg,rgba(255,255,255,0.16)_0_4px,transparent_4px_8px)]';
/** Label column width; the ruler, rows and overlay all line up on it. */
// Inline, not arbitrary classes: Turbopack's Tailwind pass choked on them.
const COLUMNS = { gridTemplateColumns: 'var(--label) 1fr' };
const TRACK_LEFT = { left: 'calc(var(--label) + 0.75rem)' };

const s = (ms: number) => `${(ms / 1000).toFixed(2)}s`;
const reps = (b: Bar) =>
	b.iterations === Infinity ? '×∞' : b.iterations > 1 ? `×${b.iterations}` : '';

/** The full run (origin, total) seen through the zoom window: pct/len are
    % of the visible window, unclamped — track cells clip. */
type Axis = WindowAxis & { origin: number; total: number };

function axisOf(bars: Bar[], zoom: Zoom): Axis {
	const finite = bars.filter(b => Number.isFinite(b.iterations));
	const basis = finite.length ? finite : bars;
	const origin = Math.min(...basis.map(b => b.begin - b.delay));
	const total = Math.max(...basis.map(end)) - origin || 1;
	return { origin, total, ...windowAxis(total, zoom) };
}

export function Timeline({ gsap }: { gsap?: GsapLike }) {
	// Lanes, props and eases read the page's gsap through props.ts.
	provideGsap(gsap);
	const enabled = useSyncExternalStore(
		() => () => {},
		() =>
			process.env.NODE_ENV !== 'production' ||
			new URLSearchParams(location.search).has('timeline'),
		() => false
	);
	const [visible, setVisible] = usePref('timeline:open', true);
	const [compact, setCompact] = usePref('timeline:compact', false);
	const [height, setHeight] = useSizePref('timeline:height');
	const [picking, setPicking] = useState(false);
	const [open, setOpen] = useState<ReadonlySet<number>>(() => new Set());
	const [selected, setSelected] = useState<number | null>(null);
	const [pulse, setPulse] = useState<number | null>(null);
	// The axis holds still while a bar is dragged, so px keep meaning the same ms.
	const [frozen, setFrozen] = useState<Axis | null>(null);
	const edits = useEdits();
	const added = useAdded();
	const [zoom, setZoom] = useZoom();
	// Defined below, once retime exists; capture calls it from its frame loop.
	const adoptRef = useRef<(fresh: Bar[]) => void>(() => {});
	const { rows, rescan, moved, replay, paused, seek, play } = useCapture(
		gsap,
		enabled,
		fresh => adoptRef.current(fresh)
	);
	const { flash, show: flashTargets, clear: clearFlash } = useFlash();
	// What the key handler needs from the latest render.
	const keys = useRef({ dock: false, togglePlay: () => {} });
	// The New animation just added: selected and opened once it is a Row.
	const fresh = useRef<string | null>(null);
	// What the bridge's host reads; Timeline state behind each.
	const host = useRef<Pick<Host, 'clock' | 'highlight' | 'flash'>>({
		clock: () => ({ origin: null, at: now() }),
		highlight: () => {},
		flash: () => {},
	});
	const origin = useRef<number | null>(null);
	useNewAnimations(enabled, () => origin.current);

	useEffect(() => {
		if (!enabled) return;
		return connect({
			clock: () => host.current.clock(),
			highlight: row => host.current.highlight(row),
			flash: targets => host.current.flash(targets),
			added: id => {
				fresh.current = id;
			},
		});
	}, [enabled]);

	useEffect(() => {
		if (pulse === null) return;
		const id = setTimeout(() => setPulse(null), PULSE_MS);
		return () => clearTimeout(id);
	}, [pulse]);

	useEffect(() => {
		if (!enabled) return;
		const handleKey = (e: KeyboardEvent) => {
			const el = e.target;
			const typing =
				el instanceof HTMLElement &&
				(el.isContentEditable ||
					['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
			if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
			const key = e.key.toLowerCase();
			if (key === 't') setVisible(v => !v);
			if (key === 'p') setPicking(v => !v);
			if (key === ' ' && keys.current.dock) {
				e.preventDefault();
				keys.current.togglePlay();
			}
		};
		addEventListener('keydown', handleKey);
		return () => removeEventListener('keydown', handleKey);
	}, [enabled, setVisible]);

	// A selected (or pulsed) row out of the dock's view: scroll the dock to it.
	useEffect(() => {
		if (selected === null) return;
		const row = document.querySelector(`.dojo-ui [data-row="${selected}"]`);
		const viewport = row?.closest('[data-slot=scroll-area-viewport]');
		if (!row || !viewport) return;
		const r = row.getBoundingClientRect();
		const v = viewport.getBoundingClientRect();
		if (r.top >= v.top && r.top + 24 <= v.bottom) return;
		viewport.scrollTop += r.top - v.top - v.height / 3;
	}, [selected, pulse]);

	const bars = merge(rows.filter(isBar));
	const scrolls = rows.filter((r): r is ScrollRow => !isBar(r));
	const axis = frozen ?? axisOf(bars, zoom);
	const captured = bars.filter(b => !b.added);
	const label = (row: Capture) => labelOf(row, added.names);

	useEffect(() => {
		if (!enabled) return;
		publishRows([...merge(rows.filter(isBar)), ...rows.filter(r => !isBar(r))]);
	}, [enabled, rows]);

	const handleFlash = (row: Capture) => {
		const targets = resolveTargets(row.targets, row.name);
		revealTargets(targets);
		flashTargets(targets);
	};
	const hide = () => setVisible(false);

	/** Parked playhead on the axis (ms from origin), or null while playing. */
	const at = paused === null ? null : paused - axis.origin;
	const retime = (bar: Bar, to: Timing) => {
		moved(bar.keys, applyTiming(bar, to), to.duration);
		// Parked: re-seek so the page shows the new timing at the playhead.
		if (paused !== null) seek(paused);
	};
	const togglePlay = () => {
		if (at === null) return seek(Math.min(now(), axis.origin + axis.total));
		if (at >= axis.total - 1) replay();
		else play();
	};
	/** Saved edits land on an animation the frame it is first seen; a New
	    animation joins a parked playhead, and the one just added opens. */
	const adopt = (arrived: Bar[]) => {
		const saved = readEdits();
		for (const bar of arrived) {
			const key = identity(bar);
			const edit = saved[key];
			if (!edit || !editable(bar)) continue;
			if (drifted(bar, edit)) saveEdit(key, null);
			else {
				retime(bar, edit);
				applyLooks(bar, edit);
			}
		}
		if (paused !== null && arrived.some(b => b.added)) seek(paused);
		const made = arrived.find(b => b.added && b.added === fresh.current);
		if (!made) return;
		fresh.current = null;
		setOpen(prev => new Set(prev).add(made.id));
		highlight(made);
	};
	const resetRow = (bar: Bar) => {
		const edit = edits[identity(bar)];
		if (!edit) return;
		retime(bar, { delay: edit.fromDelay, duration: edit.fromDuration });
		applyLooks(bar, undefined, edit);
		if (paused !== null) seek(paused);
		saveEdit(identity(bar), null);
	};
	/** Ease / props: live on every change, saved when `save`. */
	const restyle = (bar: Bar, change: Change, save: boolean) => {
		const key = identity(bar);
		applyStyle(bar, change);
		if (paused !== null) seek(paused);
		if (save) saveEdit(key, nextEdit(bar, change, edits[key]));
	};
	/** An effect from the Tuner: its timing retimes, its props and ease restyle, one saved edit. */
	const dropEffect = (bar: Bar, effect: EffectPayload) => {
		if (!editable(bar)) return;
		const key = identity(bar);
		const from = { delay: bar.delay, duration: bar.duration };
		const change = effectChange(bar, effect);
		if (change.duration) retime(bar, { ...from, duration: change.duration });
		applyStyle(bar, change);
		if (paused !== null) seek(paused);
		saveEdit(key, nextEdit(bar, change, edits[key], from));
		setSelected(bar.id);
	};
	const editing: Editing = {
		edits,
		onDrag: retime,
		onDrop: (bar, from, to) =>
			saveEdit(identity(bar), nextEdit(bar, to, edits[identity(bar)], from)),
		onRestyle: restyle,
		onEffect: dropEffect,
		onSeek: seek,
		onFreeze: on => setFrozen(on ? axis : null),
		onReset: resetRow,
	};
	const report = () =>
		[
			Object.keys(edits).some(k => !k.startsWith(NEW_KEY)) &&
				editsReport(location.pathname, edits, bars),
			namesReport(added.names, [...bars, ...scrolls]),
			newAnimationsReport(location.pathname, added.rows, added.names, edits, bars),
		]
			.filter(Boolean)
			.join('\n\n');
	const handleResetAll = () => {
		bars.forEach(resetRow);
		clearEdits();
	};
	const handlePick = (row: Capture) => {
		setVisible(true);
		setCompact(false);
		setOpen(prev => new Set(prev).add(row.id));
		setSelected(row.id);
		handleFlash(row);
	};
	const handleSelect = (row: Capture) => {
		setSelected(row.id);
		handleFlash(row);
	};
	/** The bridge's highlight: dock open, row selected, scrolled to, pulsing. */
	const highlight = (row: Capture) => {
		setVisible(true);
		setCompact(false);
		setSelected(row.id);
		setPulse(row.id);
	};
	/** The playhead (absolute ms), clamped to the run as the clock shows it. */
	const playhead = () =>
		paused ?? (bars.length ? Math.min(now(), axis.origin + axis.total) : now());
	const handleOpen = (id: number, on: boolean) => {
		if (on) setSelected(id);
		setOpen(prev => {
			const next = new Set(prev);
			if (on) next.add(id);
			else next.delete(id);
			return next;
		});
	};

	useAltPick([...bars, ...scrolls], handlePick, enabled, revealInTree);

	useEffect(() => {
		keys.current = { dock: visible && !compact, togglePlay };
		adoptRef.current = adopt;
		origin.current = captured.length ? axisOf(captured, FULL).origin : null;
		host.current = {
			clock: () => ({ origin: bars.length ? axis.origin : null, at: playhead() }),
			highlight,
			flash: targets => {
				revealTargets(targets);
				flashTargets(targets);
			},
		};
	});

	if (!enabled) return null;
	return (
		<div className='dojo-ui contents'>
			<TooltipProvider>
				{!visible ? (
					<Launcher onShow={() => setVisible(true)} />
				) : compact ? (
					<Strip
						bars={bars}
						scrolls={scrolls}
						label={label}
						axis={axisOf(bars, FULL)}
						onFlash={handleFlash}
						at={at}
						onExpand={() => setCompact(false)}
						onHide={hide}
					/>
				) : (
					<Dock
						bars={bars}
						scrolls={scrolls}
						axis={axis}
						onFlash={handleSelect}
						at={at}
						onScrub={t => seek(axis.origin + t)}
						zoom={zoom}
						onZoom={setZoom}
						onTogglePlay={togglePlay}
						onRescan={rescan}
						onCompact={() => setCompact(true)}
						onHide={hide}
						height={height}
						onHeight={setHeight}
						open={open}
						selected={selected}
						onOpen={handleOpen}
						picking={picking}
						onPickToggle={() => setPicking(v => !v)}
						onReplay={replay}
						editing={editing}
						onResetAll={handleResetAll}
						canCopy={
							Object.keys(edits).length > 0 ||
							added.rows.length > 0 ||
							Object.keys(added.names).length > 0
						}
						onCopyAll={() => navigator.clipboard.writeText(report())}
						label={label}
						pulse={pulse}
					/>
				)}
				{picking && (
					<PickLayer
						rows={[...bars, ...scrolls]}
						onPick={handlePick}
						onExit={() => setPicking(false)}
						onElement={revealInTree}
					/>
				)}
				{flash && (
					<FlashLayer
						key={flash.id}
						targets={flash.targets}
						onDone={clearFlash}
					/>
				)}
				<RowMenu />
				<Tree />
			</TooltipProvider>
		</div>
	);
}

/* ── states ────────────────────────────────────────────────────────── */

type View = {
	bars: Bar[];
	scrolls: ScrollRow[];
	axis: Axis;
	/** Parked playhead (ms on the axis), null while playing. */
	at: number | null;
	onFlash: (row: Capture) => void;
	onHide: () => void;
	/** The name a row shows (its rename, else the captured one). */
	label: (row: Capture) => string;
};

/** What the dock needs to retime rows; Timeline owns the state. */
type Editing = {
	edits: Edits;
	/** Live, on every pointer move. */
	onDrag: (bar: Bar, to: Timing) => void;
	/** Once, on release: persist. */
	onDrop: (bar: Bar, from: Timing, to: Timing) => void;
	onFreeze: (frozen: boolean) => void;
	onReset: (bar: Bar) => void;
	onRestyle: (bar: Bar, change: Change, save: boolean) => void;
	onEffect: (bar: Bar, effect: EffectPayload) => void;
	/** Park the playhead at an absolute time (performance.now() ms). */
	onSeek: (at: number) => void;
};

// Above Next's dev indicator, which owns the very corner.
function Launcher({ onShow }: { onShow: () => void }) {
	return (
		<Tip label='Timeline (T)' side='right'>
			<Button
				variant='outline'
				size='icon-sm'
				aria-label='Show timeline'
				onClick={onShow}
				className='bg-background/90 dark:bg-background/90 fixed bottom-16 left-5 z-2147483646 rounded-full shadow-lg backdrop-blur'
			>
				<ChartGantt />
			</Button>
		</Tip>
	);
}

function Strip({
	bars,
	scrolls,
	label,
	axis,
	at,
	onFlash,
	onExpand,
	onHide,
}: View & { onExpand: () => void }) {
	return (
		<aside
			data-timeline-dock
			className='bg-background/90 fixed inset-x-0 bottom-0 z-2147483646 flex items-center gap-2 border-t px-3 py-1.5 backdrop-blur'
		>
			<div className='relative flex max-h-20 min-w-0 flex-1 flex-col gap-0.5 overflow-hidden py-0.5'>
				{!bars.length && !scrolls.length && (
					<span className='text-muted-foreground text-xs'>
						Nothing captured yet
					</span>
				)}
				{bars.map(b => (
					<div key={b.id} className='relative h-1.5 shrink-0'>
						<Tip label={`${label(b)} · ${s(b.duration)}`}>
							<button
								aria-label={`Flash ${label(b)}`}
								onClick={() => onFlash(b)}
								className={cn(
									'absolute inset-y-0 min-w-0.5 rounded-full',
									sourceOf(b).bar
								)}
								style={span(b, axis)}
							/>
						</Tip>
					</div>
				))}
				{scrolls.map(r => (
					<Tip key={r.id} label={`${label(r)} · scroll ${r.range}`}>
						<button
							aria-label={`Flash ${label(r)}`}
							onClick={() => onFlash(r)}
							className={cn('h-1.5 w-full shrink-0 rounded-full', HATCH)}
						/>
					</Tip>
				))}
				{bars.length > 0 && <Playhead axis={axis} at={at} />}
			</div>
			<IconButton label='Expand' onClick={onExpand}>
				<Maximize2 />
			</IconButton>
			<IconButton label='Hide (T)' onClick={onHide}>
				<X />
			</IconButton>
		</aside>
	);
}

function Dock({
	bars,
	scrolls,
	axis,
	at,
	onScrub,
	zoom,
	onZoom,
	onTogglePlay,
	onFlash,
	onRescan,
	onCompact,
	onHide,
	height,
	onHeight,
	open,
	selected,
	onOpen,
	picking,
	onPickToggle,
	onReplay,
	editing,
	onResetAll,
	onCopyAll,
	canCopy,
	label,
	pulse,
}: View & {
	onScrub: (t: number) => void;
	zoom: Zoom;
	onZoom: (z: Zoom | null) => void;
	onTogglePlay: () => void;
	onRescan: () => void;
	onCompact: () => void;
	/** px, or null for the default (content up to 34vh). */
	height: number | null;
	onHeight: (px: number | null) => void;
	open: ReadonlySet<number>;
	selected: number | null;
	onOpen: (id: number, on: boolean) => void;
	picking: boolean;
	onPickToggle: () => void;
	onReplay: () => void;
	editing: Editing;
	onResetAll: () => void;
	onCopyAll: () => Promise<void>;
	/** Anything to copy: edits, New animations or names. */
	canCopy: boolean;
	/** The row pulsing after a bridge highlight. */
	pulse: number | null;
}) {
	const empty = !bars.length && !scrolls.length;
	const content = useRef<HTMLDivElement>(null);
	const rulerTrack = useRef<HTMLDivElement>(null);
	useWheelZoom(content, zoom, onZoom, { total: axis.total, track: rulerTrack });
	const hasEdits = Object.keys(editing.edits).length > 0;
	const rowProps = (row: Capture) => ({
		row,
		label: label(row),
		onFlash,
		open: open.has(row.id),
		selected: selected === row.id,
		pulse: pulse === row.id,
		onOpenChange: (on: boolean) => onOpen(row.id, on),
	});
	return (
		<aside
			data-timeline-dock
			className='bg-background/95 fixed inset-x-0 bottom-0 z-2147483646 flex flex-col border-t text-xs backdrop-blur [--label:9rem] sm:[--label:13rem]'
			style={height === null ? undefined : { height }}
		>
			<ResizeEdge onHeight={onHeight} />
			<header className='flex h-9 shrink-0 items-center gap-3 px-3'>
				<span className='font-medium'>Timeline</span>
				{bars.length > 0 && (
					<span className='text-muted-foreground font-mono tabular-nums'>
						<Clock axis={axis} at={at} /> / {s(axis.total)}
					</span>
				)}
				<span className='flex-1' />
				<IconButton
					label='Pick element (P · or Option+click)'
					onClick={onPickToggle}
					pressed={picking}
				>
					<Crosshair />
				</IconButton>
				<IconButton label='Play / pause (Space)' onClick={onTogglePlay}>
					{at === null ? <Pause /> : <Play />}
				</IconButton>
				<IconButton label='Replay' onClick={onReplay}>
					<SkipBack />
				</IconButton>
				{canCopy && (
					<CopyButton label='Copy edits for code' onCopy={onCopyAll} />
				)}
				{hasEdits && (
					<IconButton label='Reset all edits' onClick={onResetAll}>
						<Undo2 />
					</IconButton>
				)}
				<IconButton label='Rescan: forget and capture again' onClick={onRescan}>
					<RotateCcw />
				</IconButton>
				<IconButton label='Compact' onClick={onCompact}>
					<Minimize2 />
				</IconButton>
				<IconButton label='Hide (T)' onClick={onHide}>
					<X />
				</IconButton>
			</header>

			{empty ? (
				<p className='text-muted-foreground px-3 pb-3'>
					Nothing captured yet. Replay or reload the piece; JS-thread Motion
					values need track().
				</p>
			) : (
				<ScrollArea
					className={
						height === null
							? '[&>[data-slot=scroll-area-viewport]]:max-h-[34vh]'
							: 'min-h-0 flex-1'
					}
				>
					<div ref={content} className='relative px-3 pb-3'>
						{bars.length > 0 && (
							<>
								<Ruler
									axis={axis}
									at={at}
									onScrub={onScrub}
									trackRef={rulerTrack}
									navigator={
										<Navigator total={axis.total} zoom={zoom} onZoom={onZoom} />
									}
								/>
								{bars.map(b => {
									const edit = editing.edits[identity(b)];
									return (
										<Row
											key={b.id}
											{...rowProps(b)}
											edited={!!edit}
											onEffect={
												editable(b) ? fx => editing.onEffect(b, fx) : undefined
											}
											track={<BarTrack bar={b} axis={axis} editing={editing} />}
											details={
												<>
													<Details row={b} edit={edit} editing={editing} />
													<EaseLane
														bar={b}
														edit={edit}
														pct={axis.pct}
														origin={axis.origin}
														onRestyle={
															editable(b) ? editing.onRestyle : undefined
														}
													/>
													<PropLanes
														bar={b}
														edit={edit}
														pct={axis.pct}
														origin={axis.origin}
														at={at}
														onRestyle={editing.onRestyle}
														onSeek={editing.onSeek}
													/>
												</>
											}
										/>
									);
								})}
								<div
									className='pointer-events-none absolute inset-y-0 right-3 overflow-hidden'
									style={TRACK_LEFT}
								>
									<Playhead axis={axis} at={at} />
								</div>
							</>
						)}
						{scrolls.length > 0 && (
							<>
								<p className='text-muted-foreground mt-2 mb-1 border-t pt-2 text-[11px]'>
									Scroll-driven · not on the time axis
								</p>
								{scrolls.map(r => (
									<Row
										key={r.id}
										{...rowProps(r)}
										track={<ScrollTrack row={r} />}
										details={<Details row={r} />}
									/>
								))}
							</>
						)}
					</div>
				</ScrollArea>
			)}
		</aside>
	);
}

const MIN_DOCK = 96;
const MAX_DOCK = 0.85;

/** The dock's top edge: drag to set its height, double-click for the default. */
function ResizeEdge({ onHeight }: { onHeight: (px: number | null) => void }) {
	const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
		if (e.button !== 0) return;
		e.preventDefault();
		follow(
			e,
			ev =>
				onHeight(
					Math.min(
						Math.max(innerHeight - ev.clientY, MIN_DOCK),
						innerHeight * MAX_DOCK
					)
				),
			() => {}
		);
	};
	return (
		<div
			role='separator'
			aria-orientation='horizontal'
			aria-label='Resize timeline (double-click to reset)'
			onPointerDown={handlePointerDown}
			onDoubleClick={() => onHeight(null)}
			className='hover:bg-primary/40 absolute inset-x-0 -top-1 z-20 h-2 cursor-ns-resize touch-none transition-colors'
		/>
	);
}

/* ── rows ──────────────────────────────────────────────────────────── */

const SCRUB_SNAP_MS = 10;

/** Ticks, and the scrub zone: press anywhere to park the playhead there, drag to scrub. */
function Ruler({
	axis,
	at,
	onScrub,
	trackRef,
	navigator,
}: {
	axis: Axis;
	at: number | null;
	onScrub: (t: number) => void;
	trackRef: RefObject<HTMLDivElement | null>;
	navigator: ReactNode;
}) {
	const handleDown = (e: ReactPointerEvent<HTMLElement>) => {
		if (e.button !== 0) return;
		e.preventDefault();
		const rect = e.currentTarget.getBoundingClientRect();
		const scrub = (x: number, free: boolean) => {
			const t = Math.min(
				axis.total,
				Math.max(0, axis.msAt((x - rect.left) / rect.width))
			);
			onScrub(free ? t : Math.round(t / SCRUB_SNAP_MS) * SCRUB_SNAP_MS);
		};
		scrub(e.clientX, e.shiftKey);
		follow(
			e,
			ev => scrub(ev.clientX, ev.shiftKey),
			() => {}
		);
	};
	return (
		<div
			className='bg-background/95 sticky top-0 z-10 grid gap-x-3 pt-1'
			style={COLUMNS}
		>
			<span />
			{navigator}
			<span />
			<div
				ref={trackRef}
				onPointerDown={handleDown}
				className='text-muted-foreground relative h-6 cursor-ew-resize touch-none overflow-hidden font-mono text-[10px] tabular-nums select-none'
			>
				{axis.ticks.map(t => (
					<span
						key={t}
						className='absolute top-1 -translate-x-1/2 first:translate-x-0'
						style={{ left: axis.pct(t) }}
					>
						{+(t / 1000).toFixed(2)}s
					</span>
				))}
				{axis.ticks.map(t => (
					<span
						key={`l${t}`}
						className='bg-border absolute bottom-0 h-1.5 w-px'
						style={{ left: axis.pct(t) }}
					/>
				))}
				<Playhead axis={axis} at={at} handle />
			</div>
		</div>
	);
}

function Row({
	row,
	label,
	track,
	details,
	open,
	selected,
	pulse,
	edited = false,
	onOpenChange,
	onFlash,
	onEffect,
}: {
	row: Capture;
	label: string;
	track: ReactNode;
	details: ReactNode;
	open: boolean;
	selected: boolean;
	pulse: boolean;
	edited?: boolean;
	onOpenChange: (open: boolean) => void;
	onFlash: (row: Capture) => void;
	/** Set when an effect dragged from the Tuner can land here. */
	onEffect?: (effect: EffectPayload) => void;
}) {
	const [over, setOver] = useState(false);
	const accepts = (e: ReactDragEvent) =>
		!!onEffect && e.dataTransfer.types.includes(EFFECT_MIME);
	const drop = onEffect && {
		onDragOver: (e: ReactDragEvent) => {
			if (!accepts(e)) return;
			e.preventDefault();
			e.dataTransfer.dropEffect = 'copy';
			setOver(true);
		},
		onDragLeave: () => setOver(false),
		onDrop: (e: ReactDragEvent) => {
			setOver(false);
			if (!accepts(e)) return;
			e.preventDefault();
			try {
				onEffect(JSON.parse(e.dataTransfer.getData(EFFECT_MIME)));
			} catch (err) {
				console.warn('timeline: unreadable effect', err);
			}
		},
	};
	// The Row menu, on the element; the browser's stays everywhere else.
	const handleMenu = (e: ReactMouseEvent) => {
		const [el] = resolveTargets(row.targets, row.name);
		if (!el) return;
		e.preventDefault();
		openMenu(el, e.clientX, e.clientY, identity(row));
	};
	return (
		<Collapsible open={open} onOpenChange={onOpenChange} data-row={row.id}>
			<div
				{...drop}
				onContextMenu={handleMenu}
				className={cn(
					'hover:bg-muted/60 grid h-6 items-center gap-x-3 rounded-md transition-colors',
					selected && 'bg-muted/40',
					pulse && 'bg-red-500/15 ring-1 ring-red-400',
					over && 'bg-sky-500/20 ring-1 ring-sky-400'
				)}
				style={COLUMNS}
			>
				<div className='flex min-w-0 items-center gap-1'>
					<CollapsibleTrigger asChild>
						<Button
							variant='ghost'
							size='icon-xs'
							aria-label={`Details for ${label}`}
							className='text-muted-foreground [&_svg]:transition-transform [&[data-state=open]_svg]:rotate-90'
						>
							<ChevronRight />
						</Button>
					</CollapsibleTrigger>
					<Tip label='Show on page' side='top'>
						<button
							onClick={() => onFlash(row)}
							aria-current={selected || undefined}
							className={cn(
								'min-w-0 truncate rounded-full text-left leading-5',
								selected
									? 'bg-foreground text-background px-2 font-medium ring-1 ring-red-500'
									: 'text-foreground/90 hover:text-foreground hover:underline hover:decoration-red-500 hover:underline-offset-2'
							)}
						>
							{label}
							{row.count > 1 && (
								<span
									className={selected ? 'opacity-60' : 'text-muted-foreground'}
								>
									{' '}
									×{row.count}
								</span>
							)}
						</button>
					</Tip>
					{row.added && (
						<span
							title='New animation: added here, not in the source'
							className='shrink-0 rounded-sm bg-violet-500/20 px-1 text-[9px] leading-3.5 font-medium text-violet-300'
						>
							new
						</span>
					)}
					{edited && (
						<span
							aria-label='Edited'
							className='bg-foreground/80 size-1.5 shrink-0 rounded-full'
						/>
					)}
				</div>
				{track}
			</div>
			<CollapsibleContent>{details}</CollapsibleContent>
		</Collapsible>
	);
}

function Details({
	row,
	edit,
	editing,
}: {
	row: Capture;
	edit?: Edit;
	editing?: Editing;
}) {
	const bar = isBar(row) ? row : null;
	const live = bar && editing && editable(bar) ? editing : null;
	const repeat = bar
		? [reps(bar), row.yoyo ? 'yoyo' : ''].filter(Boolean).join(' ')
		: '';
	return (
		<div className='bg-muted/30 mb-1.5 ml-7 flex flex-col gap-2 rounded-md px-2 py-1.5 text-[11px]'>
			<div className='flex flex-wrap items-center gap-x-4 gap-y-1'>
				<span className='flex gap-1'>
					<Badge variant='outline'>{sourceOf(row).label}</Badge>
					{!bar && <Badge variant='secondary'>scroll</Badge>}
				</span>
				{bar && live ? (
					<TimingFields bar={bar} edit={edit} editing={live} />
				) : bar ? (
					<>
						<Field k='delay' v={s(bar.delay)} />
						<Field k='duration' v={s(bar.duration)} />
					</>
				) : (
					<Field k='range' v={'range' in row ? row.range : ''} />
				)}
				{repeat && <Field k='repeat' v={repeat} />}
				<Field k='target' v={row.selector} />
				{bar && edit && live && (
					<span className='flex gap-1'>
						<CopyButton
							label='Copy for code'
							text='Copy'
							onCopy={() =>
								navigator.clipboard.writeText(pasteLine(edit, bar.kind, bar))
							}
						/>
						<Button
							variant='outline'
							size='xs'
							onClick={() => live.onReset(bar)}
						>
							<Undo2 />
							Reset
						</Button>
					</span>
				)}
			</div>
			{!bar && (
				<>
					<Section k='ease'>
						<span className='font-mono'>{row.ease}</span>
					</Section>
					<Section k='props'>
						<span className='font-mono'>{row.props}</span>
					</Section>
				</>
			)}
		</div>
	);
}

function Section({ k, children }: { k: string; children: ReactNode }) {
	return (
		<div className='flex items-start gap-3'>
			<span className='text-muted-foreground w-12 shrink-0 leading-5'>{k}</span>
			<div className='min-w-0 flex-1'>{children}</div>
		</div>
	);
}

/** Delay and duration as drag-to-change values; a drag retimes like a bar drag. */
function TimingFields({
	bar,
	edit,
	editing,
}: {
	bar: Bar;
	edit?: Edit;
	editing: Editing;
}) {
	// The timing before the gesture: a live drag moves the bar under us.
	const start = useRef<Timing | null>(null);
	const timing = { delay: bar.delay, duration: bar.duration };
	const change = (to: Timing) => {
		if (!start.current) {
			start.current = timing;
			editing.onFreeze(true);
		}
		editing.onDrag(bar, to);
	};
	const commit = (to: Timing) => {
		const from = start.current ?? timing;
		start.current = null;
		editing.onFreeze(false);
		editing.onDrag(bar, to);
		editing.onDrop(bar, from, to);
	};
	const cancel = () => {
		if (start.current) editing.onDrag(bar, start.current);
		start.current = null;
		editing.onFreeze(false);
	};
	return (
		<>
			<ScrubField
				label='delay'
				value={bar.delay}
				from={edit?.fromDelay}
				onChange={ms => change({ ...timing, delay: ms })}
				onCommit={ms => commit({ ...timing, delay: ms })}
				onCancel={cancel}
			/>
			<ScrubField
				label='duration'
				value={bar.duration}
				min={MIN_DURATION_MS}
				from={edit?.fromDuration}
				onChange={ms => change({ ...timing, duration: ms })}
				onCommit={ms => commit({ ...timing, duration: ms })}
				onCancel={cancel}
			/>
		</>
	);
}

function Field({ k, v }: { k: string; v: string }) {
	return (
		<span className='flex min-w-0 gap-1.5'>
			<span className='text-muted-foreground'>{k}</span>
			<span className='truncate font-mono tabular-nums'>{v}</span>
		</span>
	);
}

/** Where a bar sits on the axis: from its start, for its active span (infinite → to the end). */
function span(b: Bar, axis: Axis) {
	const from = Math.max(b.begin - axis.origin, 0);
	const width = Number.isFinite(b.iterations) ? active(b) : axis.total - from;
	// Clamped: a drag on a frozen axis can run past its end.
	return {
		left: axis.pct(from),
		width: axis.len(Math.min(width, axis.total - from)),
	};
}

function BarTrack({
	bar,
	axis,
	editing,
}: {
	bar: Bar;
	axis: Axis;
	editing: Editing;
}) {
	const [live, setLive] = useState<Timing | null>(null);
	const canEdit = editable(bar);
	const waitFrom = bar.begin - bar.delay - axis.origin;
	const place = span(bar, axis);

	const startDrag = (mode: DragMode) => (e: ReactPointerEvent<HTMLElement>) => {
		if (e.button !== 0 || !canEdit) return;
		const handle = e.currentTarget;
		const width = handle.closest('[data-track]')?.getBoundingClientRect().width;
		if (!width) return;
		e.preventDefault();
		e.stopPropagation();
		const from = { delay: bar.delay, duration: bar.duration };
		const msPerPx = axis.span / width;
		const x0 = e.clientX;
		let to = from;
		editing.onFreeze(true);
		follow(
			e,
			ev => {
				to = dragTo(
					mode,
					from,
					(ev.clientX - x0) * msPerPx,
					bar.iterations,
					ev.shiftKey
				);
				setLive(to);
				editing.onDrag(bar, to);
			},
			() => {
				setLive(null);
				editing.onFreeze(false);
				if (to !== from) editing.onDrop(bar, from, to);
			}
		);
	};

	const label = canEdit
		? `${sourceOf(bar).label} · delay ${s(bar.delay)} · ${s(bar.duration)} ${reps(bar)} · drag to edit`
		: bar.kind === 'track'
			? 'Tracked — edit in code'
			: `${SOURCE[bar.kind].label} · delay ${s(bar.delay)} · ${s(bar.duration)} ${reps(bar)}`;

	return (
		<div data-track className='relative h-full'>
			{/* Clipped: a zoomed axis puts bars past either edge. */}
			<div className='absolute inset-0 overflow-hidden'>
				{axis.ticks.map(t => (
					<span
						key={t}
						className='absolute inset-y-0 w-px bg-white/[0.04]'
						style={{ left: axis.pct(t) }}
					/>
				))}
				{bar.delay > 0 && (
					<span
						className='bg-muted-foreground/40 absolute top-1/2 h-px'
						style={{
							left: axis.pct(waitFrom),
							width: axis.len(Math.min(bar.delay, bar.begin - axis.origin)),
						}}
					/>
				)}
				<Tip label={label}>
					<span
						onPointerDown={startDrag('delay')}
						className={cn(
							'absolute inset-y-0.5 min-w-1.5 touch-none rounded-[3px] select-none',
							sourceOf(bar).bar,
							canEdit && 'cursor-grab active:cursor-grabbing',
							live && 'ring-1 ring-white/70'
						)}
						style={place}
					>
						{canEdit && Number.isFinite(bar.iterations) && (
							<span
								onPointerDown={startDrag('duration')}
								className='absolute inset-y-0 -right-0.5 w-1.5 cursor-ew-resize'
							/>
						)}
					</span>
				</Tip>
			</div>
			{live && (
				<span
					className='bg-background text-foreground pointer-events-none absolute bottom-full z-20 mb-0.5 rounded-sm border px-1.5 py-0.5 font-mono text-[10px] whitespace-nowrap tabular-nums'
					style={{ left: place.left }}
				>
					{dragLabel(live)}
				</span>
			)}
		</div>
	);
}

function ScrollTrack({ row }: { row: ScrollRow }) {
	return (
		<div className='relative flex h-full items-center'>
			<span
				className={cn(
					'text-muted-foreground flex h-4 w-full items-center rounded-full border border-dashed px-2 font-mono text-[10px]',
					HATCH
				)}
			>
				<span className='truncate'>{row.range}</span>
			</span>
		</div>
	);
}

/* ── live readouts (written straight to the DOM every frame) ───────── */

/** Paints every frame with the playhead time: parked `at`, else the live clock. */
function useFrame(
	paint: (elapsed: number) => void,
	axis: Axis,
	at: number | null
) {
	const latest = useRef({ paint, at });
	useEffect(() => {
		latest.current = { paint, at };
	});
	useEffect(() => {
		let raf = 0;
		const tick = () => {
			const { paint, at } = latest.current;
			const t = at ?? now() - axis.origin;
			paint(Math.min(Math.max(t, 0), axis.total));
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	}, [axis.origin, axis.total]);
}

/** The red line; with `handle`, the grabbable cap drawn on the ruler. */
function Playhead({
	axis,
	at,
	handle = false,
}: {
	axis: Axis;
	at: number | null;
	handle?: boolean;
}) {
	const ref = useRef<HTMLSpanElement>(null);
	useFrame(
		t => {
			if (ref.current) ref.current.style.left = axis.pct(t);
		},
		axis,
		at
	);
	return (
		<span
			ref={ref}
			className='pointer-events-none absolute inset-y-0 w-px bg-red-400/80'
		>
			{handle && (
				<span
					className='absolute bottom-0 left-1/2 -translate-x-1/2'
					style={{
						width: 0,
						height: 0,
						borderLeft: '5px solid transparent',
						borderRight: '5px solid transparent',
						borderTop: '6px solid rgb(248 113 113)',
					}}
				/>
			)}
		</span>
	);
}

function Clock({ axis, at }: { axis: Axis; at: number | null }) {
	const ref = useRef<HTMLSpanElement>(null);
	useFrame(
		t => {
			if (ref.current) ref.current.textContent = s(t);
		},
		axis,
		at
	);
	return <span ref={ref}>0.00s</span>;
}

/* ── pointer ───────────────────────────────────────────────────────── */

/** Follows one pointer from its pointerdown until capture ends (release,
    cancel, or a release the page never heard: a move with no button down). */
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

/* ── small parts ───────────────────────────────────────────────────── */

function Tip({
	label,
	side = 'top',
	children,
}: {
	label: string;
	side?: 'top' | 'right' | 'bottom' | 'left';
	children: ReactNode;
}) {
	return (
		<Tooltip>
			<TooltipTrigger asChild>{children}</TooltipTrigger>
			<TooltipContent side={side}>{label}</TooltipContent>
		</Tooltip>
	);
}

function IconButton({
	label,
	onClick,
	pressed,
	children,
}: {
	label: string;
	onClick: () => void;
	/** A toggle: shown lit while on. */
	pressed?: boolean;
	children: ReactNode;
}) {
	return (
		<Tip label={label}>
			<Button
				variant='ghost'
				size='icon-xs'
				aria-label={label}
				aria-pressed={pressed}
				onClick={onClick}
				className={cn(
					'text-muted-foreground',
					pressed && 'bg-muted text-foreground'
				)}
			>
				{children}
			</Button>
		</Tip>
	);
}

/** Copy → Check for a moment once the clipboard took it. Icon-only unless `text`. */
function CopyButton({
	label,
	text,
	onCopy,
}: {
	label: string;
	text?: string;
	onCopy: () => Promise<void>;
}) {
	const [copied, setCopied] = useState(false);
	useEffect(() => {
		if (!copied) return;
		const id = setTimeout(() => setCopied(false), 1500);
		return () => clearTimeout(id);
	}, [copied]);
	const handleCopy = () =>
		onCopy().then(
			() => setCopied(true),
			err => console.warn('timeline: copy failed', err)
		);
	const icon = copied ? <Check /> : <Copy />;
	if (!text)
		return (
			<IconButton label={copied ? 'Copied' : label} onClick={handleCopy}>
				{icon}
			</IconButton>
		);
	return (
		<Tip label={label}>
			<Button variant='outline' size='xs' onClick={handleCopy}>
				{icon}
				{copied ? 'Copied' : text}
			</Button>
		</Tip>
	);
}
