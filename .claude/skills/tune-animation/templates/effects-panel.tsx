'use client';

/* ─────────────────────────────────────────────────────────────────────
   EffectsPanel — the Tuner's ★ Effects tab: a searchable library of
   ready-made effects (effects.ts), each a card with a looping preview.
   Cards are HTML5 drag sources: drop one on a Timeline row to apply.
   / focuses the search while the tab is open. Each group folds from
   its header; the folded ones are remembered, and a search opens
   every group with a match.

   The previews are WAAPI animations inside the Tuner's `.dojo-ui`
   aside, so the Timeline's capture (DEV_UI in _timeline/capture.ts)
   never lists them as rows.
   ──────────────────────────────────────────────────────────────────── */

import {
	useEffect,
	useMemo,
	useRef,
	useState,
	type DragEvent as ReactDragEvent,
} from 'react';
import { ChevronRight, Search } from 'lucide-react';
import { Badge } from '@/ui/badge';
import { ToggleGroup, ToggleGroupItem } from '@/ui/toggle-group';
import { cn } from '@/ui/utils';
import {
	EFFECT_MIME,
	EFFECTS,
	GROUPS,
	TAG_LABEL,
	TAGS,
	haystack,
	toEasing,
	toWaapi,
	type Effect,
	type EffectGroup,
	type EffectTag,
} from './effects';

type TagFilter = EffectTag | 'all';

/** Folded groups, shared by every piece. */
const FOLDED_KEY = 'dojo:tuner:effects:folded';

function readFolded(): EffectGroup[] {
	try {
		const saved = JSON.parse(localStorage.getItem(FOLDED_KEY) ?? '[]');
		return Array.isArray(saved) ? saved : [];
	} catch {
		return [];
	}
}

function writeFolded(groups: EffectGroup[]) {
	try {
		localStorage.setItem(FOLDED_KEY, JSON.stringify(groups));
	} catch {
		// Private window or blocked storage: folding still works this session.
	}
}

const isTyping = (t: EventTarget | null) =>
	t instanceof HTMLElement &&
	(t.isContentEditable || t.closest('input, textarea, select') !== null);

export function EffectsPanel({ dense }: { dense: boolean }) {
	const [query, setQuery] = useState('');
	const [tag, setTag] = useState<TagFilter>('all');
	const [folded, setFolded] = useState<EffectGroup[]>(readFolded);
	const input = useRef<HTMLInputElement>(null);
	const searching = query.trim() !== '';

	const toggle = (group: EffectGroup) => {
		const next = folded.includes(group)
			? folded.filter(g => g !== group)
			: [...folded, group];
		setFolded(next);
		writeFolded(next);
	};

	// / focuses the search; the panel only mounts while its tab is open.
	useEffect(() => {
		const handleKey = (e: KeyboardEvent) => {
			if (e.key !== '/') return;
			if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
			e.preventDefault();
			input.current?.focus();
		};
		addEventListener('keydown', handleKey);
		return () => removeEventListener('keydown', handleKey);
	}, []);

	const groups = useMemo(() => {
		const words = query.toLowerCase().split(/\s+/).filter(Boolean);
		const shown = EFFECTS.filter(e => {
			if (tag !== 'all' && e.tag !== tag) return false;
			const hay = haystack(e);
			return words.every(w => hay.includes(w));
		});
		return GROUPS.map(group => ({
			group,
			effects: shown.filter(e => e.group === group),
		})).filter(g => g.effects.length > 0);
	}, [query, tag]);

	return (
		<div className={cn('grid', dense ? 'gap-2' : 'gap-3')}>
			<p className='text-muted-foreground text-[10px]'>
				Drag onto a timeline row to apply
			</p>
			<div className='relative'>
				<Search className='text-muted-foreground pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2' />
				<input
					ref={input}
					type='search'
					value={query}
					placeholder='Search effects  /'
					aria-label='Search effects'
					onChange={e => setQuery(e.target.value)}
					onKeyDown={e => {
						if (e.key !== 'Escape') return;
						if (query) setQuery('');
						else e.currentTarget.blur();
					}}
					className={cn(
						'h-7 w-full rounded-md border pr-2 pl-7',
						dense ? 'text-[11px]' : 'text-xs',
						'border-input bg-input/30 placeholder:text-muted-foreground',
						'focus-visible:border-ring focus-visible:ring-ring/50 outline-none focus-visible:ring-3'
					)}
				/>
			</div>
			<ToggleGroup
				type='single'
				size='sm'
				variant='outline'
				spacing={1}
				value={tag}
				onValueChange={v => v && setTag(v as TagFilter)}
				aria-label='Filter by library'
			>
				<ToggleGroupItem value='all' className='h-6 px-2 text-[11px]'>
					All
				</ToggleGroupItem>
				{TAGS.map(t => (
					<ToggleGroupItem key={t} value={t} className='h-6 px-2 text-[11px]'>
						{TAG_LABEL[t]}
					</ToggleGroupItem>
				))}
			</ToggleGroup>

			{groups.length === 0 && (
				<p className='text-muted-foreground py-4 text-center'>
					No effects match “{query}”
				</p>
			)}
			{groups.map(({ group, effects }) => {
				const open = searching || !folded.includes(group);
				return (
					<section key={group} className='grid gap-1.5'>
						<button
							type='button'
							aria-expanded={open}
							disabled={searching}
							onClick={() => toggle(group)}
							className='text-muted-foreground hover:text-foreground flex cursor-pointer items-center gap-1 text-[10px] font-medium tracking-wider uppercase disabled:cursor-default'
						>
							<ChevronRight
								className={cn(
									'size-3 transition-transform',
									open && 'rotate-90'
								)}
							/>
							{group}
							<span className='font-normal tabular-nums opacity-60'>
								{effects.length}
							</span>
						</button>
						{open && (
							<div className='grid grid-cols-2 gap-1.5'>
								{effects.map(e => (
									<EffectCard key={e.id} effect={e} dense={dense} />
								))}
							</div>
						)}
					</section>
				);
			})}
		</div>
	);
}

/** Pause between preview loops, so each one reads as a single play. */
const END_DELAY = 600;

function EffectCard({ effect, dense }: { effect: Effect; dense: boolean }) {
	const preview = useRef<HTMLDivElement>(null);
	const { payload, stagger } = effect;
	const text = effect.group === 'text';

	// Loop the preview; text effects play per letter, offset by the stagger.
	useEffect(() => {
		const el = preview.current;
		if (!el) return;
		const parts = [...el.querySelectorAll<HTMLElement>('[data-part]')];
		const frames = toWaapi(payload);
		const timing = {
			duration: payload.duration ?? 600,
			easing: toEasing(payload.ease),
			iterations: Infinity,
			fill: 'both' as const,
		};
		const anims = parts.map((part, i) =>
			part.animate(frames, {
				...timing,
				delay: i * (stagger ?? 0),
				// Equal cycle lengths keep the letters in step loop after loop.
				endDelay: END_DELAY + (parts.length - 1 - i) * (stagger ?? 0),
			})
		);
		return () => anims.forEach(a => a.cancel());
	}, [payload, stagger]);

	const handleDragStart = (e: ReactDragEvent<HTMLDivElement>) => {
		e.dataTransfer.setData(EFFECT_MIME, JSON.stringify(payload));
		e.dataTransfer.setData('text/plain', payload.name);
		e.dataTransfer.effectAllowed = 'copy';
	};

	return (
		<div
			draggable
			onDragStart={handleDragStart}
			title={`${payload.name} · ${payload.duration ?? 600}ms${stagger ? ` · stagger ${stagger}ms` : ''} — drag onto a timeline row`}
			className={cn(
				'grid cursor-grab gap-1 rounded-lg border p-1.5 active:cursor-grabbing',
				'bg-card hover:border-ring/60 hover:bg-muted/40 transition-colors'
			)}
		>
			<div
				ref={preview}
				aria-hidden
				className={cn(
					'bg-muted/50 grid place-items-center overflow-hidden rounded-md',
					dense ? 'h-10' : 'h-14'
				)}
			>
				{text ? (
					<span className='flex text-base font-semibold tracking-tight'>
						<span data-part className='inline-block'>
							A
						</span>
						<span data-part className='inline-block'>
							a
						</span>
					</span>
				) : (
					<span
						data-part
						className='bg-foreground block size-5 rounded-[5px]'
					/>
				)}
			</div>
			<div className='flex min-w-0 items-center justify-between gap-1'>
				<span className='truncate text-[11px] leading-tight'>
					{payload.name}
				</span>
				<Badge variant='outline' className='h-4 px-1 text-[9px] font-normal'>
					{TAG_LABEL[effect.tag]}
				</Badge>
			</div>
		</div>
	);
}
