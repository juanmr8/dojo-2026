'use client';

/* ─────────────────────────────────────────────────────────────────────
   TypeSplit — the base of text manipulation. Owns the markup and the
   contracts every text effect needs, so an effect only animates:

   • Server HTML carries the text once, inside the real element (`as`),
     split into spans, plus a visually hidden copy for screen readers.
     The split spans are aria-hidden: assistive tech reads one sentence.
   • Units start hidden only under @media (scripting: enabled) and
     (prefers-reduced-motion: no-preference). No JS, or reduced motion,
     means static visible text and no flash. See typesplit.css.
   • Under reduced motion the effect children are not rendered at all.
   • `ready` flips after mount, after document.fonts.ready (capped),
     and after lines are measured when 'line' is requested. Effects set
     their from-state in useLayoutEffect, so the frame that drops
     data-pending is the frame they take over: nothing flashes.
   • Levels nest line > word > char. Lines cannot be known on the
     server: words render flat, get measured by offsetTop after fonts,
     and re-render wrapped in block spans. Width changes re-measure.
   • `text` may be rich: strings with inline elements (a link, strong,
     em; rich.ts says which, and how to pass a component's output). Each
     element is rebuilt around its words on every line it touches, so a
     link over two lines is two fragments of the same link, and the lines
     still split. The screen-reader copy keeps the real elements: it holds
     the one focusable link; the visible fragments are click targets only
     (tabIndex -1) and show its focus (data-focus, typesplit.css).

   <TypeSplit as="h1" text="…" split={['word']}>
     <BlurIn target="word" />
   </TypeSplit>
   ──────────────────────────────────────────────────────────────────── */

import {
	cloneElement,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
	type ElementType,
	type FocusEvent,
	type ReactNode,
} from 'react';
import { TypeSplitContext, type Level } from './context';
import { richWords } from './rich';
import { chars, type Word } from './tokenize';
import './typesplit.css';

type Tag =
	'p' | 'span' | 'div' | 'dd' | 'dt' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

export type TypeSplitProps = {
	/** A string, or rich text: strings and inline elements (rich.ts). */
	text: ReactNode;
	as?: Tag;
	split?: readonly Level[];
	className?: string;
	/** Effects. Headless components that call useTargets(level). */
	children?: ReactNode;
};

const FONT_WAIT_CAP_MS = 1000;

export function TypeSplit({
	text,
	as = 'p',
	split = ['word'],
	className,
	children,
}: TypeSplitProps) {
	const root = useRef<HTMLElement>(null);
	const tokens = useMemo(() => richWords(text), [text]);
	const wantsChars = split.includes('char');
	const wantsLines = split.includes('line');

	const fontsReady = useFontsReady();
	const reducedMotion = useReducedMotion();
	const { lines, generation } = useLines(root, fontsReady && wantsLines);

	const ready = fontsReady && (!wantsLines || lines !== null);

	const ctx = useMemo(
		() => ({ root, split, ready, generation }),
		[split, ready, generation]
	);

	// `joined`: inside an inline element (a link), the space after the word
	// rides in the word's own box as a no-break space, so the underline
	// under it moves with the word, behind the mask, never standing alone.
	const renderWord = (w: Word, key: number, joined = false) => (
		<span key={key} data-unit='word' className='inline-block'>
			{wantsChars
				? chars(w.text).map((c, i) => (
						<span key={i} data-unit='char' className='inline-block'>
							{c}
						</span>
					))
				: w.text}
			{joined ? '\u00A0' : null}
		</span>
	);

	// Words and the spaces between them. Spaces stay plain text nodes so
	// the browser wraps and selects them as text, not as boxes. Rich text:
	// consecutive words in the same element at `depth` are rebuilt inside a
	// copy of it; the space after its last word falls outside, so an
	// underline never runs on into the gap.
	const renderRun = (run: Word[], offset: number, depth = 0): ReactNode[] => {
		const out: ReactNode[] = [];
		for (let i = 0; i < run.length;) {
			const wrap = run[i].wraps?.[depth];
			if (!wrap) {
				const joined = depth > 0 && run[i].spaceAfter;
				out.push(renderWord(run[i], offset + i, joined));
				if (run[i].spaceAfter && !joined) out.push(' ');
				i++;
				continue;
			}
			let end = i + 1;
			while (end < run.length && run[end].wraps?.[depth] === wrap) end++;
			const inner = run
				.slice(i, end)
				.map((w, j, all) =>
					j === all.length - 1 ? { ...w, spaceAfter: false } : w
				);
			const link = wrap.link >= 0;
			out.push(
				cloneElement(
					wrap.el,
					{
						key: `w${offset + i}`,
						// A copy: never a second id, never a second tab stop.
						id: undefined,
						...(link && { tabIndex: -1, 'data-link-part': wrap.link }),
					} as Record<string, unknown>,
					renderRun(inner, offset + i, depth + 1)
				)
			);
			if (run[end - 1].spaceAfter) out.push(' ');
			i = end;
		}
		return out;
	};

	// Focus lives on the real link in the screen-reader copy; its visible
	// fragments show it. Links pair by source order (rich.ts, Wrap.link).
	const showFocus = (e: FocusEvent<HTMLElement>, on: boolean) => {
		const links = Array.from(e.currentTarget.querySelectorAll('a[href]'));
		const i = links.indexOf(e.target);
		if (i < 0) return;
		root.current
			?.querySelectorAll(`[data-link-part="${i}"]`)
			.forEach(el => el.toggleAttribute('data-focus', on));
	};

	const body =
		lines === null
			? renderRun(tokens, 0)
			: lines.map((count, li) => {
					const start = lines.slice(0, li).reduce((a, b) => a + b, 0);
					return (
						<span key={li} data-unit='line' className='block'>
							{renderRun(tokens.slice(start, start + count), start)}
						</span>
					);
				});

	// Widened so `ref` accepts the shared HTMLElement ref across all tags.
	const Tag = as as ElementType;

	return (
		<Tag ref={root} className={className} data-pending={ready ? undefined : ''}>
			{/* select-none: copying the page must yield the sentence once. */}
			<span
				className='sr-only select-none'
				onFocus={e => showFocus(e, true)}
				onBlur={e => showFocus(e, false)}
			>
				{text}
			</span>
			<span aria-hidden='true'>{body}</span>
			<TypeSplitContext.Provider value={ctx}>
				{reducedMotion ? null : children}
			</TypeSplitContext.Provider>
		</Tag>
	);
}

/* ── hooks ─────────────────────────────────────────────────────────── */

function useFontsReady() {
	const [ready, setReady] = useState(false);
	useLayoutEffect(() => {
		let alive = true;
		const done = () => alive && setReady(true);
		const fonts = typeof document !== 'undefined' ? document.fonts : null;
		if (!fonts) {
			done();
			return;
		}
		const cap = setTimeout(done, FONT_WAIT_CAP_MS);
		fonts.ready.then(done);
		return () => {
			alive = false;
			clearTimeout(cap);
		};
	}, []);
	return ready;
}

const REDUCED = '(prefers-reduced-motion: reduce)';
function subscribeReduced(cb: () => void) {
	if (typeof window.matchMedia !== 'function') return () => {};
	const mq = window.matchMedia(REDUCED);
	mq.addEventListener('change', cb);
	return () => mq.removeEventListener('change', cb);
}
function useReducedMotion() {
	return useSyncExternalStore(
		subscribeReduced,
		() =>
			typeof window.matchMedia === 'function' &&
			window.matchMedia(REDUCED).matches,
		() => false
	);
}

/**
 * Lines as word counts per line, measured from the word spans' offsetTop.
 * null while unknown (server, before fonts, or during a re-measure).
 * A width change resets to null so words render flat again, then the
 * layout effect measures the browser's own wrapping before paint.
 */
function useLines(root: React.RefObject<HTMLElement | null>, enabled: boolean) {
	const [lines, setLines] = useState<number[] | null>(null);
	const [generation, setGeneration] = useState(0);
	const width = useRef<number | null>(null);

	useLayoutEffect(() => {
		if (!enabled || lines !== null || !root.current) return;
		const units =
			root.current.querySelectorAll<HTMLElement>('[data-unit="word"]');
		const counts: number[] = [];
		let lastTop: number | null = null;
		units.forEach(el => {
			if (el.offsetTop !== lastTop) {
				counts.push(0);
				lastTop = el.offsetTop;
			}
			counts[counts.length - 1]++;
		});
		// Measure-then-render: lines exist only after layout, and must be
		// committed before paint so effects start on the final DOM.
		// eslint-disable-next-line react-hooks/set-state-in-effect
		setLines(counts);
		setGeneration(g => g + 1);
	}, [enabled, lines, root]);

	useLayoutEffect(() => {
		if (!enabled || !root.current || typeof ResizeObserver === 'undefined') {
			return;
		}
		const ro = new ResizeObserver(([entry]) => {
			const w = entry.contentRect.width;
			if (width.current !== null && width.current !== w) setLines(null);
			width.current = w;
		});
		ro.observe(root.current);
		return () => ro.disconnect();
	}, [enabled, root]);

	return { lines, generation };
}
