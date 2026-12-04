'use client';

/* ─────────────────────────────────────────────────────────────────────
   Tree — the page's component tree down the left edge, so any element
   can get a Row, not only the ones that already animate. Mounted by the
   Timeline; E shows / hides it (kept per viewer). Read from React's
   fibers (fiber.ts): components (<CampsiteCard>) and HTML elements
   (div.card), starting at the page's own components. Everything starts
   folded; the fold state survives re-renders and remounts (Tuner
   replay) because nodes are keyed by their path of names.
   A node: click folds / unfolds and selects; ◎ outlines its element in
   red (a component: its host roots); a red dot marks an element that
   has a Row — click it to highlight the Row. A folded node with Rows
   inside shows a faint dot; clicking it unfolds down to them.
   Right-click → the Row menu (bridge.openMenu): add / remove, rename,
   flash, copy reference. A component acts through its first host root.
   P / Option+click on the page unfolds the Tree down to that element
   (revealInTree, wired through pick.tsx) and opens it when the element
   has no Row yet. It also plugs Copy reference's resolver into the
   bridge (component name + file:line, fiber.ts).
   Sits under the dock (stops at its top edge) and under the mini view.
   ──────────────────────────────────────────────────────────────────── */

import { useEffect, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { ChevronRight, ChevronsDownUp, ScanEye, X } from 'lucide-react';
import { Button } from '@/ui/button';
import { ScrollArea } from '@/ui/scroll-area';
import { cn } from '@/ui/utils';
import {
	flashElement,
	highlightRow,
	openMenu,
	rowsOf,
	setReferenceResolver,
	useMenu,
	useTimelineElements,
} from './bridge';
import { readTree, reference, warmReference, type Tree as Model, type TreeNode } from './fiber';
import { usePref } from './prefs';

/** How long page mutations settle before the tree is read again. */
const SETTLE_MS = 250;
const INDENT = 12;

/* ── reveal: pick → Tree ───────────────────────────────────────────── */

let revealing: Element | null = null;
const revealListeners = new Set<() => void>();

/** Unfolds the Tree down to el (the picked element) and selects it. */
export function revealInTree(el: Element) {
	revealing = el;
	revealListeners.forEach(l => l());
}

/* ── hooks ─────────────────────────────────────────────────────────── */

/** The page's tree while `active`, read again when the page's DOM changes
    (the dev tools' own `.dojo-ui` changes don't count). */
function useTree(active: boolean) {
	const [tree, setTree] = useState<Model | null>(null);
	useEffect(() => {
		if (!active) return;
		let timer: ReturnType<typeof setTimeout> | null = null;
		const read = () => {
			timer = null;
			setTree(readTree());
		};
		read();
		const observer = new MutationObserver(records => {
			if (timer) return;
			const own = records.every(
				r => r.target instanceof Element && r.target.closest('.dojo-ui')
			);
			if (!own) timer = setTimeout(read, SETTLE_MS);
		});
		observer.observe(document.body, { childList: true, subtree: true });
		return () => {
			observer.disconnect();
			if (timer) clearTimeout(timer);
		};
	}, [active]);
	/** Reads it now (a pick needs the latest); returns what it read. */
	const refresh = () => {
		const next = readTree();
		setTree(next);
		return next;
	};
	return [tree, refresh] as const;
}

/** px the dock covers at the bottom of the viewport (0 when there's none). */
function useDockInset(active: boolean) {
	const [inset, setInset] = useState(0);
	useEffect(() => {
		if (!active) return;
		const measure = () => {
			const dock = document.querySelector('[data-timeline-dock]');
			const top = dock?.getBoundingClientRect().top ?? innerHeight;
			setInset(Math.max(0, Math.round(innerHeight - top)));
		};
		measure();
		// The dock opens, compacts and resizes on its own; a cheap poll follows it.
		const id = setInterval(measure, SETTLE_MS);
		addEventListener('resize', measure);
		return () => {
			clearInterval(id);
			removeEventListener('resize', measure);
		};
	}, [active]);
	return inset;
}

/** Keys from the top down to `key`'s parent. */
function ancestors(tree: Model, key: string): string[] {
	const out: string[] = [];
	for (let k = tree.parentOf.get(key); k; k = tree.parentOf.get(k)) out.push(k);
	return out;
}

/** The key of el's node, or of its nearest ancestor that has one. */
function keyFor(tree: Model, el: Element): string | null {
	for (let n: Element | null = el; n; n = n.parentElement) {
		const key = tree.keyOf.get(n);
		if (key) return key;
	}
	return null;
}

/* ── panel ─────────────────────────────────────────────────────────── */

export function Tree() {
	const [visible, setVisible] = usePref('timeline:tree', false);
	const [tree, refresh] = useTree(visible);
	const inset = useDockInset(visible);
	const marked = useTimelineElements();
	const menu = useMenu();
	const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
	const [selected, setSelected] = useState<string | null>(null);

	useEffect(() => {
		setReferenceResolver(reference);
		return () => setReferenceResolver(null);
	}, []);

	// Any Row menu (the Timeline's too) starts looking up the source now,
	// so Copy reference has the file by the time it is clicked.
	useEffect(() => {
		if (menu) warmReference(menu.el);
	}, [menu]);

	useEffect(() => {
		const handleKey = (e: KeyboardEvent) => {
			const el = e.target;
			const typing =
				el instanceof HTMLElement &&
				(el.isContentEditable ||
					['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
			if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
			if (e.key.toLowerCase() === 'e') setVisible(v => !v);
		};
		addEventListener('keydown', handleKey);
		return () => removeEventListener('keydown', handleKey);
	}, [setVisible]);

	useEffect(() => {
		const handleReveal = () => {
			const el = revealing;
			revealing = null;
			if (!el) return;
			if (!rowsOf(el).length) setVisible(true);
			const now = refresh();
			const key = now && keyFor(now, el);
			if (!now || !key) return;
			setOpen(prev => new Set([...prev, ...ancestors(now, key)]));
			setSelected(key);
		};
		revealListeners.add(handleReveal);
		return () => {
			revealListeners.delete(handleReveal);
		};
		// refresh is re-made each render but only reads; the listener needs the latest.
	});

	// The selected node scrolled into view once it is rendered.
	useEffect(() => {
		if (!selected) return;
		document
			.querySelector(`.dojo-ui [data-tree-key="${CSS.escape(selected)}"]`)
			?.scrollIntoView({ block: 'nearest' });
	}, [selected, open]);

	if (!visible) return null;

	// Every node holding an on-Timeline element below it (for the faint dot).
	const holders = new Set<string>();
	if (tree)
		for (const el of marked) {
			const key = tree.keyOf.get(el);
			if (key) ancestors(tree, key).forEach(k => holders.add(k));
		}

	const toggle = (key: string) =>
		setOpen(prev => {
			const next = new Set(prev);
			if (next.has(key)) next.delete(key);
			else next.add(key);
			return next;
		});
	/** Unfolds `key` down to every on-Timeline element inside it. */
	const unfoldTo = (key: string) => {
		if (!tree) return;
		const keys = [...marked].flatMap(el => {
			const k = tree.keyOf.get(el);
			const chain = k ? ancestors(tree, k) : [];
			return chain.includes(key) ? chain.slice(0, chain.indexOf(key) + 1) : [];
		});
		setOpen(prev => new Set([...prev, key, ...keys]));
	};

	const view: View = {
		open,
		selected,
		marked,
		holders,
		onToggle: key => {
			toggle(key);
			setSelected(key);
		},
		onUnfold: unfoldTo,
		onMenu: (node, e) => {
			// A component acts through its first host root: the element its
			// JSX returns first is what a New animation would move as a whole.
			const el = node.els[0];
			if (!el) return;
			e.preventDefault();
			setSelected(node.key);
			warmReference(el);
			openMenu(el, e.clientX, e.clientY);
		},
	};

	return (
		<aside
			aria-label='Tree'
			className='dojo-ui bg-background/95 text-foreground fixed top-0 left-0 z-2147483645 flex w-72 flex-col border-r text-xs backdrop-blur'
			style={{ bottom: inset }}
		>
			<header className='flex h-9 shrink-0 items-center gap-2 border-b px-3'>
				<span className='font-medium'>Tree</span>
				<span className='text-muted-foreground font-mono text-[10px]'>E</span>
				<span className='flex-1' />
				<Button
					variant='ghost'
					size='icon-xs'
					aria-label='Fold all'
					title='Fold all'
					onClick={() => setOpen(new Set())}
				>
					<ChevronsDownUp />
				</Button>
				<Button
					variant='ghost'
					size='icon-xs'
					aria-label='Hide tree'
					title='Hide (E)'
					onClick={() => setVisible(false)}
				>
					<X />
				</Button>
			</header>
			<ScrollArea className='min-h-0 flex-1'>
				<div role='tree' aria-label='Components' className='py-1 font-mono'>
					{!tree?.nodes.length ? (
						<p className='text-muted-foreground px-3 py-2 font-sans'>
							No React tree found on the page (dev builds only).
						</p>
					) : (
						tree.nodes.map(node => (
							<Branch key={node.key} node={node} depth={0} view={view} />
						))
					)}
				</div>
			</ScrollArea>
		</aside>
	);
}

/* ── nodes ─────────────────────────────────────────────────────────── */

type View = {
	open: ReadonlySet<string>;
	selected: string | null;
	marked: ReadonlySet<Element>;
	holders: ReadonlySet<string>;
	onToggle: (key: string) => void;
	onUnfold: (key: string) => void;
	onMenu: (node: TreeNode, e: ReactMouseEvent) => void;
};

function Branch({ node, depth, view }: { node: TreeNode; depth: number; view: View }) {
	const isOpen = view.open.has(node.key);
	return (
		<div role='none'>
			<Row node={node} depth={depth} open={isOpen} view={view} />
			{isOpen &&
				node.children.map(child => (
					<Branch key={child.key} node={child} depth={depth + 1} view={view} />
				))}
		</div>
	);
}

function Row({
	node,
	depth,
	open,
	view,
}: {
	node: TreeNode;
	depth: number;
	open: boolean;
	view: View;
}) {
	const hasKids = node.children.length > 0;
	const on = node.els.find(el => view.marked.has(el));
	const faint = !on && !open && view.holders.has(node.key);
	const text =
		node.kind === 'host' && !hasKids
			? node.els[0]?.textContent?.trim().slice(0, 32)
			: '';

	return (
		<div
			role='treeitem'
			aria-expanded={hasKids ? open : undefined}
			aria-selected={view.selected === node.key}
			data-tree-key={node.key}
			onClick={() => view.onToggle(node.key)}
			onContextMenu={e => view.onMenu(node, e)}
			className={cn(
				'group hover:bg-accent/60 flex h-6 cursor-default items-center gap-1 pr-2 select-none',
				view.selected === node.key && 'bg-accent text-accent-foreground'
			)}
			style={{ paddingLeft: 4 + depth * INDENT }}
		>
			<ChevronRight
				aria-hidden
				className={cn(
					'text-muted-foreground size-3 shrink-0 transition-transform',
					open && 'rotate-90',
					!hasKids && 'invisible'
				)}
			/>
			<span className='min-w-0 flex-1 truncate'>
				{node.kind === 'component' ? (
					<span
						className='text-sky-600 dark:text-sky-300'
						title={node.server ? 'Server Component' : 'Component'}
					>
						&lt;{node.name}&gt;
					</span>
				) : (
					<>
						<span className='text-muted-foreground'>{node.name}</span>
						{node.hint && (
							<span className='text-muted-foreground/60'>.{node.hint}</span>
						)}
						{text && (
							<span className='text-muted-foreground/60 ml-1.5 font-sans italic'>
								{text}
							</span>
						)}
					</>
				)}
			</span>
			<button
				type='button'
				aria-label='Outline on the page'
				title={
					node.kind === 'component' && node.els.length > 1
						? `Outline its ${node.els.length} root elements`
						: 'Outline on the page'
				}
				onClick={e => {
					e.stopPropagation();
					flashElement(node.els);
				}}
				className='text-muted-foreground hover:text-foreground focus-visible:text-foreground flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-sm opacity-0 outline-none group-hover:opacity-100 focus-visible:opacity-100'
			>
				<ScanEye className='size-3' />
			</button>
			<span className='flex size-4 shrink-0 items-center justify-center'>
				{(on || faint) && (
					<button
						type='button'
						aria-label={on ? 'Show its Row' : 'Unfold to its Rows'}
						title={on ? 'On the Timeline: show its Row' : 'Rows inside: unfold to them'}
						onClick={e => {
							e.stopPropagation();
							if (on) highlightRow(on);
							else view.onUnfold(node.key);
						}}
						className={cn(
							'size-2.5 cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-red-400',
							on ? 'bg-red-500' : 'bg-red-500/25 ring-1 ring-red-500/50'
						)}
					/>
				)}
			</span>
		</div>
	);
}
