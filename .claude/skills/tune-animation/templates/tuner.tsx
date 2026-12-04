'use client';

/* ─────────────────────────────────────────────────────────────────────
   Tuner — a dev-only panel for tuning a piece's animation by eye.
   Copied into a piece by the tune-animation skill; edit freely here,
   the template in .claude/skills/tune-animation/templates is the source
   for the NEXT piece. Shown in dev, and in production only with ?tune.
   Built on the dojo's shadcn/ui (foundations/ui, imported as @/ui/*),
   scoped under `.dojo-ui` so the piece keeps its own look.

   <Tuner mode="load" controls={CONTROLS}>
     {(v, api) => <Piece values={v} register={api.register} />}
   </Tuner>

   mode="load"   — Replay remounts the children so the on-load animation
                   runs again; Loop replays on completion; register() a
                   GSAP timeline or Motion controls to get a scrub bar.
   mode="scroll" — spacers above and below the children (in viewport
                   heights) so you can scroll in and out; To start;
                   Auto-scroll ping-pongs through the stage.
   controls      — { name: { value, min, max, step? } | boolean } → one
                   slider or switch per entry; values persist per piece
                   in localStorage across reloads; Copy puts them on the
                   clipboard as JSON to bake into the source when done.

   The panel: top-right by default, dragged anywhere by its header
   (double-click the header to send it home). Three views — expanded,
   compressed (dense rows, Playback folded) and hidden behind a round
   icon that stays where the panel was. H hides / shows. View and
   position persist across reloads and pieces.

   Two tabs: Tune (all of the above) and ★ Effects — a searchable
   library of ready-made effects to drag onto Timeline rows
   (effects-panel.tsx, effects.ts). The open tab persists too.
   ──────────────────────────────────────────────────────────────────── */

import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
	type PointerEvent as ReactPointerEvent,
	type ReactNode,
} from 'react';
import {
	ArrowUpToLine,
	Check,
	ChevronRight,
	Copy,
	EyeOff,
	GripVertical,
	Maximize2,
	Minimize2,
	Pause,
	Play,
	RotateCcw,
	SlidersHorizontal,
	Star,
} from 'lucide-react';
import { Badge } from '@/ui/badge';
import { Button } from '@/ui/button';
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from '@/ui/collapsible';
import { ScrollArea } from '@/ui/scroll-area';
import { Separator } from '@/ui/separator';
import { Slider } from '@/ui/slider';
import { Switch } from '@/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/ui/toggle-group';
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from '@/ui/tooltip';
import { cn } from '@/ui/utils';
import { EffectsPanel } from './effects-panel';

export type NumberControl = {
	value: number;
	min: number;
	max: number;
	step?: number;
};
export type Controls = Record<string, NumberControl | boolean>;
export type Values<C extends Controls> = {
	[K in keyof C]: C[K] extends boolean ? boolean : number;
};

/** Anything the scrub bar can drive. Use fromGsap / fromMotion. */
export type Scrubbable = {
	duration: () => number;
	progress: () => number;
	seek: (p: number) => void;
	play: () => void;
	pause: () => void;
};

export function fromGsap(tl: {
	totalDuration: () => number;
	totalProgress: (p?: number) => number;
	play: () => unknown;
	pause: () => unknown;
}): Scrubbable {
	return {
		duration: () => tl.totalDuration(),
		progress: () => tl.totalProgress(),
		seek: p => {
			tl.pause();
			tl.totalProgress(p);
		},
		play: () => void tl.play(),
		pause: () => void tl.pause(),
	};
}

export function fromMotion(controls: {
	duration: number;
	time: number;
	play: () => void;
	pause: () => void;
}): Scrubbable {
	return {
		duration: () => controls.duration,
		progress: () => (controls.duration ? controls.time / controls.duration : 0),
		seek: p => {
			controls.pause();
			controls.time = p * controls.duration;
		},
		play: () => controls.play(),
		pause: () => controls.pause(),
	};
}

export type TunerApi = {
	/** Hand the panel the piece's timeline (load mode) for scrubbing. */
	register: (s: Scrubbable | null) => void;
	/** Remount the children; the on-load animation runs again. */
	replay: () => void;
	/** Changes on every replay; use as a dependency to rebuild timelines. */
	replayKey: number;
};

type Props<C extends Controls> = {
	mode: 'load' | 'scroll';
	controls?: C;
	/** Scroll mode: spacer height above and below, in viewport heights. */
	spacer?: number;
	children: (values: Values<C>, api: TunerApi) => ReactNode;
};

/* ── Storage: localStorage, or memory when it throws ───────────────── */

const memory = new Map<string, string>();
let warned = false;
function warnOnce(err: unknown) {
	if (warned) return;
	warned = true;
	console.warn(
		'[tuner] localStorage unavailable, keeping state in memory',
		err
	);
}
const store = {
	get(key: string): string | null {
		try {
			return localStorage.getItem(key) ?? memory.get(key) ?? null;
		} catch (err) {
			warnOnce(err);
			return memory.get(key) ?? null;
		}
	},
	set(key: string, value: string) {
		memory.set(key, value);
		try {
			localStorage.setItem(key, value);
		} catch (err) {
			warnOnce(err);
		}
	},
	remove(key: string) {
		memory.delete(key);
		try {
			localStorage.removeItem(key);
		} catch (err) {
			warnOnce(err);
		}
	},
};

/** Tuned values, per piece (same key as the first Tuner). */
function valuesKey() {
	return `tuner:${typeof location === 'undefined' ? '' : location.pathname}`;
}
/** Panel view and position, shared by every piece. */
const LAYOUT_KEY = 'dojo:tuner:layout';
/** Open tab (Tune / Effects), shared by every piece. */
const TAB_KEY = 'dojo:tuner:tab';

function defaults<C extends Controls>(controls: C): Values<C> {
	const out: Record<string, number | boolean> = {};
	for (const [k, c] of Object.entries(controls))
		out[k] = typeof c === 'boolean' ? c : c.value;
	return out as Values<C>;
}

export function Tuner<C extends Controls>({
	mode,
	controls = {} as C,
	spacer: spacerDefault = 2,
	children,
}: Props<C>) {
	const enabled = useSyncExternalStore(
		() => () => {},
		() =>
			process.env.NODE_ENV !== 'production' ||
			new URLSearchParams(location.search).has('tune'),
		() => false
	);
	const [values, setValues] = useState<Values<C>>(() => defaults(controls));
	const [replayKey, setReplayKey] = useState(0);
	const [loop, setLoop] = useState(false);
	const [progress, setProgress] = useState(0);
	const [playing, setPlaying] = useState(true);
	const [spacer, setSpacer] = useState(spacerDefault);
	const [auto, setAuto] = useState(false);
	const [speed, setSpeed] = useState(600); // px per second
	const [scrub, setScrub] = useState<Scrubbable | null>(null);
	const stage = useRef<HTMLDivElement>(null);

	// Restore the values saved for this piece, after first paint; save
	// only once restored, or the defaults would overwrite them first.
	const restored = useRef(false);
	useEffect(() => {
		if (!enabled) return;
		const id = requestAnimationFrame(() => {
			restored.current = true;
			const saved = store.get(valuesKey());
			if (!saved) return;
			try {
				setValues(v => ({ ...v, ...JSON.parse(saved) }));
			} catch (err) {
				console.warn('[tuner] saved values unreadable, using defaults', err);
			}
		});
		return () => cancelAnimationFrame(id);
	}, [enabled]);

	useEffect(() => {
		if (!enabled || !restored.current) return;
		store.set(valuesKey(), JSON.stringify(values));
	}, [enabled, values]);

	const replay = useCallback(() => {
		setScrub(null);
		setProgress(0);
		setPlaying(true);
		setReplayKey(k => k + 1);
	}, []);

	const register = useCallback((s: Scrubbable | null) => setScrub(s), []);

	// Load mode: follow the registered timeline; loop by replaying at the end.
	useEffect(() => {
		if (!enabled || mode !== 'load') return;
		let raf = 0;
		const tick = () => {
			if (scrub) {
				const p = scrub.progress();
				setProgress(p);
				if (p >= 1 && loop && playing) replay();
			}
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	}, [enabled, mode, loop, playing, replay, scrub]);

	// Loop without a registered timeline: replay on a fixed cadence.
	const [loopEvery, setLoopEvery] = useState(2000);
	useEffect(() => {
		if (!enabled || mode !== 'load' || !loop || scrub) return;
		const id = setInterval(replay, loopEvery);
		return () => clearInterval(id);
	}, [enabled, mode, loop, loopEvery, replay, replayKey, scrub]);

	// Scroll mode: progress of the stage through the viewport, auto ping-pong.
	useEffect(() => {
		if (!enabled || mode !== 'scroll') return;
		let raf = 0;
		let dir = 1;
		let last = performance.now();
		const tick = (now: number) => {
			const el = stage.current;
			if (el) {
				const r = el.getBoundingClientRect();
				const total = r.height + innerHeight;
				setProgress(Math.min(1, Math.max(0, (innerHeight - r.top) / total)));
				if (auto) {
					const dt = (now - last) / 1000;
					scrollBy(0, dir * speed * dt);
					const top = scrollY;
					const max = document.documentElement.scrollHeight - innerHeight;
					if (top <= 0) dir = 1;
					if (top >= max - 1) dir = -1;
				}
			}
			last = now;
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	}, [enabled, mode, auto, speed]);

	const api = useMemo<TunerApi>(
		() => ({ register, replay, replayKey }),
		[register, replay, replayKey]
	);

	const set = (k: keyof C, v: number | boolean) =>
		setValues(prev => ({ ...prev, [k]: v }));

	const handleTogglePlay = () => {
		if (!scrub) return;
		if (playing) scrub.pause();
		else scrub.play();
		setPlaying(!playing);
	};

	const handleSeek = (p: number) => {
		scrub?.seek(p);
		setPlaying(false);
		setProgress(p);
	};

	const handleToStart = () =>
		stage.current?.scrollIntoView({ block: 'start', behavior: 'instant' });

	const handleCopy = () =>
		navigator.clipboard.writeText(JSON.stringify(values, null, 2));

	const handleReset = () => {
		setValues(defaults(controls));
		store.remove(valuesKey());
	};

	const content =
		mode === 'scroll' ? (
			<>
				<div style={{ height: `${spacer * 100}vh` }} aria-hidden />
				<div ref={stage}>{children(values, api)}</div>
				<div style={{ height: `${spacer * 100}vh` }} aria-hidden />
			</>
		) : (
			<div key={replayKey} style={{ display: 'contents' }}>
				{children(values, api)}
			</div>
		);

	if (!enabled) return <>{content}</>;

	const flat: Record<string, number | boolean> = values;
	const entries = Object.entries(controls);

	return (
		<>
			{content}
			<Dock
				mode={mode}
				progress={progress}
				onCopy={handleCopy}
				onReset={handleReset}
			>
				<Section
					title='Playback'
					action={
						mode === 'load' ? (
							<IconAction label='Replay' onClick={replay}>
								<RotateCcw />
							</IconAction>
						) : (
							<IconAction label='To start' onClick={handleToStart}>
								<ArrowUpToLine />
							</IconAction>
						)
					}
				>
					{mode === 'load' ? (
						<>
							<div className='flex items-center gap-3'>
								<Button
									variant='outline'
									size='xs'
									onClick={handleTogglePlay}
									disabled={!scrub}
								>
									{playing ? <Pause /> : <Play />}
									{playing ? 'Pause' : 'Play'}
								</Button>
								<SwitchRow label='Loop' checked={loop} onChange={setLoop} />
							</div>
							<NumberRow
								label={scrub ? 'scrub' : 'scrub · register()'}
								value={progress}
								min={0}
								max={1}
								step={0.001}
								disabled={!scrub}
								onChange={handleSeek}
							/>
							{loop && !scrub && (
								<NumberRow
									label='loop every (ms)'
									value={loopEvery}
									min={300}
									max={6000}
									step={100}
									onChange={setLoopEvery}
								/>
							)}
						</>
					) : (
						<>
							<SwitchRow
								label='Auto-scroll'
								checked={auto}
								onChange={setAuto}
							/>
							<NumberRow
								label='spacer (vh ×)'
								value={spacer}
								min={0}
								max={4}
								step={0.5}
								onChange={setSpacer}
							/>
							{auto && (
								<NumberRow
									label='speed (px/s)'
									value={speed}
									min={100}
									max={3000}
									step={50}
									onChange={setSpeed}
								/>
							)}
						</>
					)}
				</Section>

				{entries.length > 0 && <Separator />}

				<div className='grid gap-3 group-data-[dense=true]/tuner:gap-1.5'>
					{entries.map(([k, c]) => {
						const v = flat[k];
						if (typeof c === 'boolean')
							return (
								<SwitchRow
									key={k}
									label={k}
									checked={v === true}
									onChange={next => set(k as keyof C, next)}
								/>
							);
						return (
							<NumberRow
								key={k}
								label={k}
								value={typeof v === 'number' ? v : c.value}
								min={c.min}
								max={c.max}
								step={c.step ?? (c.max - c.min) / 100}
								onChange={next => set(k as keyof C, next)}
							/>
						);
					})}
				</div>
			</Dock>
		</>
	);
}

/* ── Dock: the panel's chrome — position, drag, the three views ────── */

type Pos = { right: number; top: number };
type Size = { width: number; height: number };
type Layout = { hidden: boolean; dense: boolean; pos: Pos };

const EDGE = 8;
const HOME: Pos = { right: 12, top: 12 };
const DEFAULT_LAYOUT: Layout = { hidden: false, dense: false, pos: HOME };
/** Above the Timeline dock, so effects can be dragged from it into a tall dock; its tooltips portal later and still open on top. */
const Z = 2147483647;
/** The panel never grows past this share of the viewport, so from its
    home corner it never reaches the Timeline dock at the bottom. */
const MAX_HEIGHT = 0.7;
const HEADER = 44;

const DenseContext = createContext(false);
const useDense = () => useContext(DenseContext);

function readLayout(): Layout {
	const raw = store.get(LAYOUT_KEY);
	if (!raw) return DEFAULT_LAYOUT;
	try {
		const p: Partial<Layout> = JSON.parse(raw);
		const pos =
			p.pos && Number.isFinite(p.pos.right) && Number.isFinite(p.pos.top)
				? p.pos
				: HOME;
		return { hidden: p.hidden === true, dense: p.dense === true, pos };
	} catch (err) {
		console.warn('[tuner] saved layout unreadable, using defaults', err);
		return DEFAULT_LAYOUT;
	}
}

function useLayout() {
	const [layout, setLayout] = useState(readLayout);
	const update = useCallback((patch: Partial<Layout>) => {
		setLayout(prev => {
			const next = { ...prev, ...patch };
			store.set(LAYOUT_KEY, JSON.stringify(next));
			return next;
		});
	}, []);
	return [layout, update] as const;
}

type Tab = 'tune' | 'effects';

function useTab() {
	const [tab, setTab] = useState<Tab>(() =>
		store.get(TAB_KEY) === 'effects' ? 'effects' : 'tune'
	);
	const update = useCallback((next: Tab) => {
		store.set(TAB_KEY, next);
		setTab(next);
	}, []);
	return [tab, update] as const;
}

function useViewport(): Size {
	const [size, setSize] = useState<Size>(() => ({
		width: innerWidth,
		height: innerHeight,
	}));
	useEffect(() => {
		const handleResize = () =>
			setSize({ width: innerWidth, height: innerHeight });
		addEventListener('resize', handleResize);
		return () => removeEventListener('resize', handleResize);
	}, []);
	return size;
}

function useElementSize(el: HTMLElement | null): Size {
	const [size, setSize] = useState<Size>({ width: 0, height: 0 });
	useEffect(() => {
		if (!el) return;
		const ro = new ResizeObserver(() =>
			setSize({ width: el.offsetWidth, height: el.offsetHeight })
		);
		ro.observe(el);
		return () => ro.disconnect();
	}, [el]);
	return size;
}

/** Keep the whole box on screen; re-run on every render, so a resize
    or a change of view re-clamps without touching the saved spot. */
function clamp(pos: Pos, size: Size, viewport: Size): Pos {
	const fit = (v: number, room: number) =>
		Math.max(EDGE, Math.min(v, room - EDGE));
	return {
		right: fit(pos.right, viewport.width - size.width),
		top: fit(pos.top, viewport.height - size.height),
	};
}

const isInteractive = (t: EventTarget) =>
	t instanceof Element &&
	t.closest('button, input, [role=slider], [role=switch]') !== null;

const isTyping = (t: EventTarget | null) =>
	t instanceof HTMLElement &&
	(t.isContentEditable || t.closest('input, textarea, select') !== null);

/** Drag by pointer, clamped to the viewport; commits on release. */
function useDrag({
	pos,
	size,
	viewport,
	onCommit,
	skipInteractive,
}: {
	pos: Pos;
	size: Size;
	viewport: Size;
	onCommit: (p: Pos) => void;
	skipInteractive: boolean;
}) {
	const [drag, setDrag] = useState<Pos | null>(null);
	const from = useRef<{ x: number; y: number; pos: Pos } | null>(null);
	const latest = useRef<Pos | null>(null);
	const moved = useRef(false);
	const shown = clamp(drag ?? pos, size, viewport);

	const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
		if (e.button !== 0) return;
		if (skipInteractive && isInteractive(e.target)) return;
		e.currentTarget.setPointerCapture(e.pointerId);
		from.current = { x: e.clientX, y: e.clientY, pos: shown };
		latest.current = null;
		moved.current = false;
	};
	const onPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
		const f = from.current;
		if (!f) return;
		const dx = e.clientX - f.x;
		const dy = e.clientY - f.y;
		if (!moved.current && Math.hypot(dx, dy) < 4) return;
		moved.current = true;
		const next = clamp(
			{ right: f.pos.right - dx, top: f.pos.top + dy },
			size,
			viewport
		);
		latest.current = next;
		setDrag(next);
	};
	const onPointerUp = () => {
		if (!from.current) return;
		from.current = null;
		if (latest.current) onCommit(latest.current);
		setDrag(null);
	};

	return {
		shown,
		dragging: drag !== null,
		/** True right after a drag: the click that ends it is not a click. */
		wasDragged: () => moved.current,
		handlers: {
			onPointerDown,
			onPointerMove,
			onPointerUp,
			onPointerCancel: onPointerUp,
		},
	};
}

function Dock({
	mode,
	progress,
	onCopy,
	onReset,
	children,
}: {
	mode: 'load' | 'scroll';
	progress: number;
	onCopy: () => Promise<void>;
	onReset: () => void;
	children: ReactNode;
}) {
	const [layout, update] = useLayout();
	const [tab, setTab] = useTab();
	const [el, setEl] = useState<HTMLElement | null>(null);
	const size = useElementSize(el);
	const viewport = useViewport();
	const { hidden, dense } = layout;
	const commit = (pos: Pos) => update({ pos });
	const drag = useDrag({
		pos: layout.pos,
		size,
		viewport,
		onCommit: commit,
		skipInteractive: !hidden,
	});

	// H hides and shows; never while typing. T belongs to the Timeline.
	useEffect(() => {
		const handleKey = (e: KeyboardEvent) => {
			if (e.key !== 'h' && e.key !== 'H') return;
			if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
			update({ hidden: !hidden });
		};
		addEventListener('keydown', handleKey);
		return () => removeEventListener('keydown', handleKey);
	}, [hidden, update]);

	const style = { right: drag.shown.right, top: drag.shown.top, zIndex: Z };

	if (hidden)
		return (
			<div ref={setEl} className='dojo-ui fixed' style={style}>
				<TooltipProvider>
					<Tooltip>
						<TooltipTrigger asChild>
							<button
								type='button'
								aria-label='Show tuner'
								className={cn(
									'grid size-9 touch-none place-items-center',
									'bg-background/90 text-foreground',
									'rounded-full border shadow-lg backdrop-blur',
									'hover:bg-muted focus-visible:ring-ring/50 outline-none focus-visible:ring-3',
									drag.dragging ? 'cursor-grabbing' : 'cursor-pointer'
								)}
								{...drag.handlers}
								onClick={() => {
									if (drag.wasDragged()) return;
									update({ hidden: false });
								}}
							>
								<SlidersHorizontal className='size-4' />
							</button>
						</TooltipTrigger>
						<TooltipContent side='left'>Show tuner · H</TooltipContent>
					</Tooltip>
				</TooltipProvider>
			</div>
		);

	const bodyMax = Math.max(
		120,
		Math.min(
			viewport.height * MAX_HEIGHT,
			viewport.height - drag.shown.top - EDGE
		) - HEADER
	);

	return (
		<aside
			ref={setEl}
			aria-label='Tuner'
			data-dense={dense}
			className={cn(
				'dojo-ui group/tuner fixed flex flex-col',
				dense ? 'w-64 text-[11px]' : 'w-72 text-xs',
				'bg-background/95 text-foreground',
				'rounded-xl border shadow-2xl backdrop-blur'
			)}
			style={style}
		>
			<TooltipProvider>
				<DenseContext.Provider value={dense}>
					<header
						className={cn(
							'flex touch-none items-center gap-1.5 select-none',
							dense ? 'h-9 px-2' : 'h-11 px-3',
							drag.dragging ? 'cursor-grabbing' : 'cursor-grab'
						)}
						title='Drag to move · double-click to reset'
						onDoubleClick={e => {
							if (isInteractive(e.target)) return;
							commit(HOME);
						}}
						{...drag.handlers}
					>
						<GripVertical className='text-muted-foreground size-3.5 shrink-0' />
						<span className='font-medium tracking-tight'>Tuner</span>
						{!dense && (
							<Badge variant='secondary' className='h-4 px-1.5 text-[10px]'>
								{mode}
							</Badge>
						)}
						<span className='text-muted-foreground font-mono text-[10px] tabular-nums'>
							{progress.toFixed(2)}
						</span>
						<span className='flex-1' />
						<CopyAction onCopy={onCopy} />
						<IconAction label='Reset values' onClick={onReset}>
							<RotateCcw />
						</IconAction>
						<IconAction
							label={dense ? 'Expand' : 'Compress'}
							onClick={() => update({ dense: !dense })}
						>
							{dense ? <Maximize2 /> : <Minimize2 />}
						</IconAction>
						<IconAction
							label='Hide · H'
							onClick={() => update({ hidden: true })}
						>
							<EyeOff />
						</IconAction>
					</header>
					<ToggleGroup
						type='single'
						size='sm'
						spacing={1}
						value={tab}
						onValueChange={v => v && setTab(v as Tab)}
						aria-label='Tuner tab'
						className={cn('w-full', dense ? 'px-2 pb-1.5' : 'px-3 pb-2')}
					>
						<ToggleGroupItem
							value='tune'
							className='h-6 flex-1 px-2 text-[11px]'
						>
							<SlidersHorizontal className='size-3' />
							Tune
						</ToggleGroupItem>
						<ToggleGroupItem
							value='effects'
							className='h-6 flex-1 px-2 text-[11px]'
						>
							<Star className='size-3' />
							Effects
						</ToggleGroupItem>
					</ToggleGroup>
					<Separator />
					<ScrollArea
						className='[&>[data-slot=scroll-area-viewport]]:max-h-[inherit]'
						style={{ maxHeight: bodyMax }}
					>
						<div className={cn('grid', dense ? 'gap-2 p-2' : 'gap-4 p-3')}>
							{tab === 'tune' ? children : <EffectsPanel dense={dense} />}
						</div>
					</ScrollArea>
				</DenseContext.Provider>
			</TooltipProvider>
		</aside>
	);
}

/* ── Building blocks ───────────────────────────────────────────────── */

function IconAction({
	label,
	onClick,
	children,
}: {
	label: string;
	onClick: () => void;
	children: ReactNode;
}) {
	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<Button
					variant='ghost'
					size='icon-xs'
					aria-label={label}
					className='text-muted-foreground hover:text-foreground'
					onClick={onClick}
				>
					{children}
				</Button>
			</TooltipTrigger>
			<TooltipContent side='bottom'>{label}</TooltipContent>
		</Tooltip>
	);
}

function CopyAction({ onCopy }: { onCopy: () => Promise<void> }) {
	const [copied, setCopied] = useState(false);
	useEffect(() => {
		if (!copied) return;
		const id = setTimeout(() => setCopied(false), 1200);
		return () => clearTimeout(id);
	}, [copied]);
	const handleCopy = () =>
		onCopy().then(
			() => setCopied(true),
			err => console.warn('[tuner] copy failed', err)
		);
	return (
		<IconAction label={copied ? 'Copied' : 'Copy values'} onClick={handleCopy}>
			{copied ? <Check /> : <Copy />}
		</IconAction>
	);
}

/** Collapsible; open when expanded, folded when compressed. */
function Section({
	title,
	action,
	children,
}: {
	title: string;
	action?: ReactNode;
	children: ReactNode;
}) {
	const dense = useDense();
	return (
		<Collapsible
			key={String(dense)}
			defaultOpen={!dense}
			className='group/section'
		>
			<div className='flex items-center gap-1'>
				<CollapsibleTrigger
					className={cn(
						'flex flex-1 items-center gap-1 py-0.5',
						'text-muted-foreground text-[10px] font-medium tracking-wider uppercase',
						'hover:text-foreground rounded-md outline-none',
						'focus-visible:ring-ring/50 focus-visible:ring-3'
					)}
				>
					<ChevronRight className='size-3.5 transition-transform group-data-[state=open]/section:rotate-90' />
					{title}
				</CollapsibleTrigger>
				{action}
			</div>
			<CollapsibleContent
				className={cn('grid', dense ? 'gap-1.5 pt-1.5' : 'gap-3 pt-2')}
			>
				{children}
			</CollapsibleContent>
		</Collapsible>
	);
}

const decimals = (step: number) =>
	Math.min(4, (String(step).split('.')[1] ?? '').length);
const snap = (v: number, step: number) => Number(v.toFixed(decimals(step)));

function NumberRow({
	label,
	value,
	min,
	max,
	step,
	disabled,
	onChange,
}: {
	label: string;
	value: number;
	min: number;
	max: number;
	step: number;
	disabled?: boolean;
	onChange: (v: number) => void;
}) {
	const dense = useDense();
	const id = useId();
	const name = (
		<label
			htmlFor={id}
			className={cn('text-muted-foreground truncate', disabled && 'opacity-50')}
		>
			{label}
		</label>
	);
	const input = (
		<input
			id={id}
			type='number'
			value={snap(value, step)}
			step={step}
			disabled={disabled}
			onChange={e => onChange(Number(e.target.value))}
			className={cn(
				'h-6 rounded-md border px-1.5 text-right font-mono tabular-nums',
				dense ? 'w-14 text-[10px]' : 'w-16 text-[11px]',
				'border-input bg-input/30',
				'focus-visible:border-ring focus-visible:ring-ring/50 outline-none focus-visible:ring-3',
				'disabled:opacity-50',
				'[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none'
			)}
		/>
	);
	const slider = (
		<Slider
			aria-label={label}
			value={[value]}
			min={min}
			max={max}
			step={step}
			disabled={disabled}
			onValueChange={([v]) => onChange(snap(v, step))}
		/>
	);

	if (dense)
		return (
			<div className='grid grid-cols-[5rem_1fr_auto] items-center gap-2'>
				{name}
				{slider}
				{input}
			</div>
		);
	return (
		<div className='grid gap-2'>
			<div className='flex items-center justify-between gap-2'>
				{name}
				{input}
			</div>
			{slider}
		</div>
	);
}

function SwitchRow({
	label,
	checked,
	onChange,
}: {
	label: string;
	checked: boolean;
	onChange: (v: boolean) => void;
}) {
	const dense = useDense();
	const id = useId();
	return (
		<div className='flex flex-1 items-center justify-between gap-2'>
			<label
				htmlFor={id}
				className='text-muted-foreground cursor-pointer truncate'
			>
				{label}
			</label>
			<Switch
				id={id}
				size={dense ? 'sm' : 'default'}
				checked={checked}
				onCheckedChange={onChange}
			/>
		</div>
	);
}
