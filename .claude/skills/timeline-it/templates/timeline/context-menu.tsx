'use client';

/* ─────────────────────────────────────────────────────────────────────
   ContextMenu — a small right-click menu for the dev tools, and RowMenu,
   the one the Timeline's Rows (and the Tree, through bridge.openMenu)
   open on an element.
   ContextMenu — items at client x / y, kept inside the viewport. ↑↓
           move, Enter picks, Esc / a press outside / scroll / resize
           close. An item with `input` turns the menu into a text field
           (Enter commits, Esc backs out): Rename uses it.
   RowMenu — mounted once by the Timeline; shows bridge's menu: Add to /
           Remove from timeline (only New animations remove: captured
           Rows are the source's), Rename, Flash, Copy reference.
   Portaled to <body> inside its own `.dojo-ui`, above the dock and
   with the popovers (z 2147483647).
   ──────────────────────────────────────────────────────────────────── */

import {
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
	type KeyboardEvent,
	type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Copy, Minus, Pencil, Plus, ScanEye } from 'lucide-react';
import { cn } from '@/ui/utils';
import { labelOf, removeNew, setName, useAdded } from './added';
import {
	addRow,
	closeMenu,
	flashElement,
	referenceOf,
	removeRow,
	rowsOf,
	useMenu,
	type Menu,
} from './bridge';
import { identity } from './edit';

export type MenuItem = {
	label: string;
	icon?: ReactNode;
	onSelect?: () => void;
	disabled?: boolean;
	/** Tooltip: why it's disabled, or what it does. */
	hint?: string;
	/** Picking it swaps the menu for a text field. */
	input?: {
		value: string;
		placeholder?: string;
		onCommit: (value: string) => void;
	};
};

/** Gap kept between the menu and the viewport's edges. */
const EDGE = 8;

export function ContextMenu({
	x,
	y,
	title,
	items,
	onClose,
}: {
	x: number;
	y: number;
	title?: string;
	items: MenuItem[];
	onClose: () => void;
}) {
	const ref = useRef<HTMLDivElement>(null);
	const [pos, setPos] = useState({ left: x, top: y });
	const [editing, setEditing] = useState<MenuItem['input'] | null>(null);
	const latest = useRef(onClose);
	useEffect(() => {
		latest.current = onClose;
	});

	// Measured once shown: flipped / clamped so it never leaves the viewport.
	useLayoutEffect(() => {
		const r = ref.current?.getBoundingClientRect();
		if (!r) return;
		setPos({
			left: Math.max(EDGE, x + r.width > innerWidth - EDGE ? x - r.width : x),
			top: Math.max(
				EDGE,
				y + r.height > innerHeight - EDGE ? y - r.height : y
			),
		});
	}, [x, y, editing]);

	useEffect(() => {
		ref.current
			?.querySelector<HTMLElement>('input, [role=menuitem]:not(:disabled)')
			?.focus();
	}, [editing]);

	useEffect(() => {
		const outside = (e: Event) => {
			if (!ref.current?.contains(e.target as Node)) latest.current();
		};
		const close = () => latest.current();
		addEventListener('pointerdown', outside, true);
		addEventListener('scroll', outside, true);
		addEventListener('resize', close);
		addEventListener('blur', close);
		return () => {
			removeEventListener('pointerdown', outside, true);
			removeEventListener('scroll', outside, true);
			removeEventListener('resize', close);
			removeEventListener('blur', close);
		};
	}, []);

	const pick = (item: MenuItem) => {
		if (item.disabled) return;
		if (item.input) return setEditing(item.input);
		item.onSelect?.();
		onClose();
	};

	const handleKey = (e: KeyboardEvent<HTMLDivElement>) => {
		e.stopPropagation();
		if (e.key === 'Escape') {
			e.preventDefault();
			return editing ? setEditing(null) : onClose();
		}
		if (editing) return;
		const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
		if (!step) return;
		e.preventDefault();
		const list = [
			...(ref.current?.querySelectorAll<HTMLElement>(
				'[role=menuitem]:not(:disabled)'
			) ?? []),
		];
		const i = list.indexOf(document.activeElement as HTMLElement);
		list[(i + step + list.length) % list.length]?.focus();
	};

	return createPortal(
		<div className='dojo-ui'>
			<div
				ref={ref}
				role='menu'
				aria-label={title ?? 'Menu'}
				onKeyDown={handleKey}
				onContextMenu={e => e.preventDefault()}
				className='bg-popover text-popover-foreground fixed z-2147483647 flex min-w-48 max-w-72 flex-col rounded-md border p-1 text-xs shadow-2xl'
				style={pos}
			>
				{title && (
					<div className='text-muted-foreground truncate px-2 pt-1 pb-1.5 font-mono text-[10px]'>
						{title}
					</div>
				)}
				{editing ? (
					<input
						aria-label='Name'
						defaultValue={editing.value}
						placeholder={editing.placeholder}
						spellCheck={false}
						onFocus={e => e.currentTarget.select()}
						onKeyDown={e => {
							if (e.key !== 'Enter') return;
							editing.onCommit(e.currentTarget.value);
							onClose();
						}}
						className='bg-background focus-visible:ring-ring h-7 rounded-sm border px-2 font-mono outline-none focus-visible:ring-1'
					/>
				) : (
					items.map(item => (
						<button
							key={item.label}
							type='button'
							role='menuitem'
							disabled={item.disabled}
							title={item.hint}
							onClick={() => pick(item)}
							className={cn(
								'flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1 text-left outline-none',
								'hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground',
								'disabled:text-muted-foreground disabled:cursor-default disabled:bg-transparent',
								'[&_svg]:size-3.5 [&_svg]:shrink-0'
							)}
						>
							{item.icon}
							{item.label}
						</button>
					))
				)}
			</div>
		</div>,
		document.body
	);
}

/* ── the Row menu ──────────────────────────────────────────────────── */

/** The Timeline's menu on an element; mounted once, opened through bridge.openMenu. */
export function RowMenu() {
	const menu = useMenu();
	if (!menu) return null;
	return <ElementMenu key={`${menu.x},${menu.y}`} menu={menu} />;
}

function ElementMenu({ menu }: { menu: Menu }) {
	const { names } = useAdded();
	const { el } = menu;
	const all = rowsOf(el);
	const rows = menu.row ? all.filter(r => identity(r) === menu.row) : all;
	const added = rows.flatMap(r => (r.added ? [r.added] : []));
	const name = rows[0] ? labelOf(rows[0], names) : el.tagName.toLowerCase();

	const placement: MenuItem = !rows.length
		? {
				label: 'Add to timeline',
				icon: <Plus />,
				hint: 'A New animation: empty, 600 ms, at the playhead',
				onSelect: () => addRow(el),
			}
		: added.length
			? {
					label: 'Remove from timeline',
					icon: <Minus />,
					onSelect: () =>
						menu.row ? added.forEach(removeNew) : removeRow(el),
				}
			: {
					label: 'Remove from timeline',
					icon: <Minus />,
					disabled: true,
					hint: 'Captured from the source: change the code to remove it',
				};
	const items: MenuItem[] = [
		placement,
		{
			label: 'Rename…',
			icon: <Pencil />,
			disabled: !rows.length,
			hint: rows.length
				? 'The Row’s name; the copy reads it as a data-timeline name'
				: 'Add it to the timeline first',
			input: {
				value: name,
				placeholder: 'empty puts the captured name back',
				onCommit: value => rows.forEach(r => setName(identity(r), value)),
			},
		},
		{
			label: 'Flash',
			icon: <ScanEye />,
			onSelect: () => flashElement(el),
		},
		{
			label: 'Copy reference',
			icon: <Copy />,
			hint: 'Component, data-timeline, selector and source when known',
			onSelect: () =>
				void navigator.clipboard
					.writeText(referenceOf(el))
					.catch(err => console.warn('timeline: copy failed', err)),
		},
	];
	return (
		<ContextMenu
			x={menu.x}
			y={menu.y}
			title={name}
			items={items}
			onClose={closeMenu}
		/>
	);
}
