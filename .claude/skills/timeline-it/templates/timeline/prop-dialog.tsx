'use client';

/* ─────────────────────────────────────────────────────────────────────
   PropDialog — "+ prop" in the lanes: a searchable list of every prop
   the row can gain (prop-catalog.ts), most used first, then by group.
   Type to filter (prefix matches rank first); ↑↓ move, Enter adds,
   Esc or a click outside closes. Text that names no listed prop —
   `prop` or `prop: to` — is offered as a custom one.
   Portaled to <body> inside its own `.dojo-ui`: the dock's backdrop
   blur would otherwise pin a fixed dialog to the dock.
   ──────────────────────────────────────────────────────────────────── */

import {
	useEffect,
	useMemo,
	useRef,
	useState,
	type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { Search } from 'lucide-react';
import { cn } from '@/ui/utils';
import type { Kind } from './capture';
import { catalogFor, MOST_USED, type PropEntry } from './prop-catalog';
import { sameProp } from './props';

const CUSTOM_TO = '0';

/** `opacity`, `opacity: 0.5` or `opacity 0.5` → [prop, to]. */
function parseCustom(text: string): [string, string] | null {
	const match = /^\s*([-\w]+)\s*(?:[:=\s]\s*(.+?))?\s*$/.exec(text);
	if (!match) return null;
	return [match[1], match[2] || CUSTOM_TO];
}

const norm = (s: string) => s.toLowerCase().replace(/[-\s]/g, '');

/** Matching entries: most used first, then prefix matches, then the rest. */
function search(entries: PropEntry[], query: string) {
	const q = norm(query.split(/[:=\s]/)[0] ?? '');
	if (!q) return entries;
	const score = (e: PropEntry) => {
		const name = norm(e.prop);
		if (!name.includes(q) && !norm(e.group).includes(q)) return -1;
		return (e.group === MOST_USED ? 0 : 2) + (name.startsWith(q) ? 0 : 1);
	};
	return entries
		.map(e => ({ e, s: score(e) }))
		.filter(x => x.s >= 0)
		.sort((a, b) => a.s - b.s)
		.map(x => x.e);
}

type Option = { prop: string; to: string; group: string; custom?: boolean };

export function PropDialog({
	kind,
	present,
	onPick,
	onClose,
}: {
	kind: Kind;
	present: string[];
	onPick: (prop: string, to: string) => void;
	onClose: () => void;
}) {
	const [query, setQuery] = useState('');
	const [active, setActive] = useState(0);
	const list = useRef<HTMLDivElement>(null);

	const options = useMemo<Option[]>(() => {
		const free = catalogFor(kind).filter(
			e => !present.some(p => sameProp(p, e.prop))
		);
		const found: Option[] = search(free, query);
		const custom = parseCustom(query);
		const exact = custom && found.some(o => sameProp(o.prop, custom[0]));
		if (custom && !exact && !present.some(p => sameProp(p, custom[0])))
			found.push({
				prop: custom[0],
				to: custom[1],
				group: 'Custom',
				custom: true,
			});
		return found;
	}, [kind, present, query]);

	const pick = (o: Option | undefined) => {
		if (!o) return;
		// `prop: to` typed over a listed prop keeps the typed "to".
		const typed = parseCustom(query);
		const to =
			typed && sameProp(typed[0], o.prop) && /[:=\s]/.test(query.trim())
				? typed[1]
				: o.to;
		onPick(o.prop, to);
	};

	useEffect(() => {
		list.current
			?.querySelector(`[data-index="${active}"]`)
			?.scrollIntoView({ block: 'nearest' });
	}, [active]);

	const handleKey = (e: KeyboardEvent<HTMLInputElement>) => {
		if (e.key === 'Escape') {
			e.stopPropagation();
			return onClose();
		}
		if (e.key === 'Enter') return pick(options[active]);
		const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
		if (!step || !options.length) return;
		e.preventDefault();
		setActive(a => (a + step + options.length) % options.length);
	};

	return createPortal(
		<div className='dojo-ui'>
			<div
				className='fixed inset-0 z-2147483647 grid place-items-center bg-black/40 p-4'
				onPointerDown={e => e.target === e.currentTarget && onClose()}
			>
				<div
					role='dialog'
					aria-label='Add a prop'
					className='bg-popover text-popover-foreground flex max-h-[70vh] w-full max-w-md flex-col overflow-hidden rounded-lg border text-xs shadow-2xl'
				>
					<div className='flex items-center gap-2 border-b px-3'>
						<Search className='text-muted-foreground size-3.5 shrink-0' />
						<input
							autoFocus
							aria-label='Search props'
							placeholder={`Search ${kind === 'gsap' ? 'GSAP' : 'CSS'} props, or prop: to`}
							value={query}
							spellCheck={false}
							onChange={e => {
								setQuery(e.target.value);
								setActive(0);
							}}
							onKeyDown={handleKey}
							className='placeholder:text-muted-foreground h-10 w-full bg-transparent font-mono outline-none'
						/>
					</div>
					<div ref={list} role='listbox' className='overflow-y-auto p-1'>
						{options.map((o, i) => {
							const head = i === 0 || options[i - 1].group !== o.group;
							return (
								<div key={`${o.group}/${o.prop}`}>
									{head && (
										<div className='text-muted-foreground px-2 pt-2 pb-1 text-[10px] font-medium tracking-wider uppercase'>
											{o.group}
										</div>
									)}
									<button
										type='button'
										role='option'
										data-index={i}
										aria-selected={i === active}
										onPointerMove={() => setActive(i)}
										onClick={() => pick(o)}
										className={cn(
											'flex w-full cursor-pointer items-center justify-between gap-3 rounded-sm px-2 py-1 text-left font-mono',
											i === active && 'bg-accent text-accent-foreground'
										)}
									>
										<span>{o.custom ? `+ ${o.prop}` : o.prop}</span>
										<span className='text-muted-foreground truncate'>
											→ {o.to}
										</span>
									</button>
								</div>
							);
						})}
						{!options.length && (
							<p className='text-muted-foreground px-2 py-6 text-center'>
								No prop matches “{query}”
							</p>
						)}
					</div>
					<div className='text-muted-foreground flex gap-3 border-t px-3 py-1.5 text-[10px]'>
						<span>↑↓ move</span>
						<span>↵ add</span>
						<span>esc close</span>
					</div>
				</div>
			</div>
		</div>,
		document.body
	);
}
