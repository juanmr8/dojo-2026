/* ─────────────────────────────────────────────────────────────────────
   Fiber — the page's component tree as React keeps it in dev, read
   from the DOM's __reactFiber$ keys; what the Tree (tree.tsx) shows and
   how Copy reference names an element. No UI here.

   readTree(): Tree | null   components and HTML elements from <body>
            down. Server Components have no fiber: React 19 dev leaves
            their info on the fibers they rendered (_debugInfo), and they
            come back as component nodes. Left out, their children kept:
            Next.js internals (their JSX is written in node_modules),
            route entries (Page, layouts: server infos with no owner),
            the dev tools' wrappers (DEV_TOOLS) and React's plumbing
            (fragments, providers, Suspense). Left out with their subtree:
            `.dojo-ui` and <head>-ish tags. A component that renders no
            element is dropped. Keys are paths of names, so fold state
            survives a re-render or a remount (Tuner replay).
   reference(el)            the bridge's reference resolver: the nearest
            owning component written in the project, and the file:line
            where el's JSX sits — once warmReference(el) has looked it up
            (async: Next's dev stack-frame endpoint for Server Component
            frames, the chunk's source map for client ones). Until then,
            or when nothing maps, the component name alone.
   ──────────────────────────────────────────────────────────────────── */

import type { Reference } from './bridge';

export type TreeNode = {
	/** Path of names from the top; stable across re-renders. */
	key: string;
	kind: 'component' | 'host';
	/** Component name, or the tag. */
	name: string;
	/** A Server Component (no fiber; known from React's debug info). */
	server?: boolean;
	/** Host: its first class. */
	hint?: string;
	/** Host: its element. Component: its host roots, in order. */
	els: Element[];
	children: TreeNode[];
};

export type Tree = {
	nodes: TreeNode[];
	/** Host element → its node's key. */
	keyOf: Map<Element, string>;
	/** Key → parent key (null at the top). */
	parentOf: Map<string, string | null>;
};

/* The dev tools that wrap the page: hidden, their children kept. A new
   wrapper around the page goes here too. */
const DEV_TOOLS = new Set(['DevTools', 'Tuner', 'MiniView', 'Timeline']);
/* The dev tools' own chrome, subtree and all (not DEV_UI's [data-slot]:
   a page may use shadcn too). */
const DOJO_UI = '.dojo-ui, [data-radix-popper-content-wrapper]';
const SKIP_TAGS = new Set([
	'head',
	'script',
	'style',
	'link',
	'meta',
	'title',
	'template',
	'noscript',
	'next-route-announcer',
]);
const PASS_TAGS = new Set(['html', 'body']);
/** JSX written here is a library's or the framework's, not the page's;
    so is JSX from no file at all (Next's RSC glue: `<anonymous>`). */
const INTERNAL = /node_modules|next[_/]dist|react-server-dom|react-dom/;
const SOURCE_URL = /^(https?|about|file|rsc|webpack(-internal)?):/;
const internalFile = (file: string) => INTERNAL.test(file) || !SOURCE_URL.test(file);

const COMPONENT = new Set([0, 1, 11, 14, 15]); // function, class, forwardRef, memo
const HOST = new Set([5, 26, 27]); // element, hoistable, singleton
const TEXT = 6;

/** A Server Component, as React 19 dev describes it. */
type Info = {
	name?: unknown;
	owner?: Owner | null;
	debugStack?: { stack?: string };
};
type Fiber = {
	tag: number;
	type: unknown;
	stateNode: unknown;
	child: Fiber | null;
	sibling: Fiber | null;
	return: Fiber | null;
	_debugOwner?: Owner | null;
	_debugStack?: { stack?: string };
	_debugInfo?: unknown[] | null;
};
type Owner = Fiber | Info;
type Frame = { method: string; file: string; line: number; column: number };
/** A node while building: `info` merges siblings one Server Component rendered. */
type Draft = Omit<TreeNode, 'key' | 'children'> & { info?: Info; children: Draft[] };

const isFiber = (o: Owner): o is Fiber => 'tag' in o;

let fiberKey: string | null = null;
export function fiberOf(el: Element): Fiber | null {
	if (!fiberKey || !(fiberKey in el))
		fiberKey = Object.keys(el).find(k => k.startsWith('__reactFiber$')) ?? null;
	return fiberKey
		? ((el as unknown as Record<string, Fiber | undefined>)[fiberKey] ?? null)
		: null;
}

function nameOf(type: unknown): string {
	if (typeof type === 'string') return type;
	if (!type || (typeof type !== 'function' && typeof type !== 'object'))
		return 'Anonymous';
	const t = type as {
		displayName?: string;
		name?: string;
		render?: unknown;
		type?: unknown;
	};
	if (t.displayName) return t.displayName;
	if (typeof type === 'function' && t.name) return t.name;
	if (t.render) return nameOf(t.render); // forwardRef
	if (t.type) return nameOf(t.type); // memo
	return 'Anonymous';
}

const ownerName = (o: Owner) =>
	isFiber(o) ? nameOf(o.type) : typeof o.name === 'string' ? o.name : '';

/* ── stacks ────────────────────────────────────────────────────────── */

const LINE = /^\s*at (?:(.*?) \()?(.*?):(\d+):(\d+)\)?$|^(.*?)@(.*?):(\d+):(\d+)$/;

function parseStack(stack: string): Frame[] {
	return stack.split('\n').flatMap(line => {
		const m = LINE.exec(line);
		if (!m) return [];
		const [method, file, l, c] = m[2] ? m.slice(1, 5) : m.slice(5, 9);
		return [{ method: method ?? '', file, line: +l, column: +c }];
	});
}

/** Where the JSX that made this fiber (or Server Component) is written:
    the frame under React's jsx call, inside its owner's render. */
function creationFrame(o: Owner): Frame | null {
	const stack = isFiber(o) ? o._debugStack?.stack : o.debugStack?.stack;
	return stack ? (parseStack(stack)[1] ?? null) : null;
}

/** A component the page didn't write: no debug stack, or JSX from node_modules. */
function internal(f: Fiber) {
	const frame = creationFrame(f);
	return !frame || internalFile(frame.file);
}

/* ── the tree ──────────────────────────────────────────────────────── */

/** The current fiber of <body> (the root's current tree, not a stale
    alternate), else the root itself for an app mounted elsewhere. */
function topFiber(): Fiber | null {
	const start = fiberOf(document.body) ?? findAnyFiber();
	if (!start) return null;
	let root: Fiber = start;
	while (root.return) root = root.return;
	const current = (root.stateNode as { current?: Fiber } | null)?.current ?? root;
	const stack: Fiber[] = [current];
	while (stack.length) {
		const f = stack.pop()!;
		if (f.stateNode === document.body) return f;
		if (f.sibling) stack.push(f.sibling);
		if (f.child) stack.push(f.child);
	}
	return current;
}

function findAnyFiber(): Fiber | null {
	for (const el of document.body.querySelectorAll('*')) {
		const f = fiberOf(el);
		if (f) return f;
	}
	return null;
}

function nodesOf(f: Fiber, open: ReadonlySet<Info>): Draft[] {
	if (f.tag === TEXT) return [];
	if (HOST.has(f.tag)) {
		const el = f.stateNode as Element;
		const tag = el.tagName.toLowerCase();
		if (SKIP_TAGS.has(tag) || el.matches(DOJO_UI)) return [];
		const owner = f._debugOwner;
		const wrapper = owner && DEV_TOOLS.has(ownerName(owner));
		if (PASS_TAGS.has(tag) || wrapper) return childrenOf(f, open);
		const hint = el.classList[0];
		return [{ kind: 'host', name: tag, hint, els: [el], children: childrenOf(f, open) }];
	}
	if (COMPONENT.has(f.tag)) {
		const name = nameOf(f.type);
		if (DEV_TOOLS.has(name) || internal(f)) return childrenOf(f, open);
		return [{ kind: 'component', name, els: [], children: childrenOf(f, open) }];
	}
	return childrenOf(f, open);
}

/** The Server Components that rendered fiber f, outermost first: its
    _debugInfo, plus the owners above them that left no info of their
    own (a Server Component returning another one — ActionButton →
    Control — only lists the inner one), up to one already open above. */
function serverChain(f: Fiber, open: ReadonlySet<Info>): Info[] {
	const infos = (f._debugInfo ?? []).filter(
		(i): i is Info => !!i && typeof (i as Info).name === 'string'
	);
	if (!infos.length) return infos;
	const above: Info[] = [];
	let o = infos[0].owner;
	for (let i = 0; o && !isFiber(o) && i < 64; i++, o = o.owner) {
		if (open.has(o) || infos.includes(o)) break;
		above.unshift(o);
	}
	return [...above, ...infos];
}

/** Wraps nodes in their Server Components; route entries (no owner) and
    the dev tools' wrappers stay out. */
function wrap(chain: Info[], nodes: Draft[]): Draft[] {
	return chain.reduceRight<Draft[]>((inner, info) => {
		const name = info.name as string;
		if (!info.owner || DEV_TOOLS.has(name)) return inner;
		return [{ kind: 'component', server: true, name, info, els: [], children: inner }];
	}, nodes);
}

function childrenOf(f: Fiber, open: ReadonlySet<Info>): Draft[] {
	const out: Draft[] = [];
	for (let c = f.child; c; c = c.sibling) {
		const chain = serverChain(c, open);
		const inner = chain.length ? new Set([...open, ...chain]) : open;
		out.push(...wrap(chain, nodesOf(c, inner)));
	}
	return merge(out);
}

/** Neighbours one Server Component rendered become one node. */
function merge(nodes: Draft[]): Draft[] {
	const out: Draft[] = [];
	for (const n of nodes) {
		const prev = out[out.length - 1];
		if (prev?.info && prev.info === n.info)
			prev.children = merge([...prev.children, ...n.children]);
		else out.push(n);
	}
	return out;
}

/** Drops components with no element under them; fills component roots;
    stamps keys and the lookup maps. */
function finish(drafts: Draft[], parent: string | null, tree: Tree): TreeNode[] {
	const seen = new Map<string, number>();
	return drafts.flatMap(d => {
		const nth = seen.get(d.name) ?? 0;
		const key = `${parent ?? ''}/${d.name}:${nth}`;
		const children = finish(d.children, key, tree);
		if (d.kind === 'component' && !children.length) return [];
		seen.set(d.name, nth + 1);
		tree.parentOf.set(key, parent);
		if (d.kind === 'host') tree.keyOf.set(d.els[0], key);
		const els = d.kind === 'host' ? d.els : children.flatMap(rootsOf);
		return [{ key, kind: d.kind, name: d.name, server: d.server, hint: d.hint, els, children }];
	});
}

const rootsOf = (n: TreeNode): Element[] =>
	n.kind === 'host' ? n.els : n.children.flatMap(rootsOf);

/** The page's tree now, or null when React's fibers aren't on the DOM. */
export function readTree(): Tree | null {
	const top = topFiber();
	if (!top) return null;
	const tree: Tree = { nodes: [], keyOf: new Map(), parentOf: new Map() };
	try {
		tree.nodes = finish(childrenOf(top, new Set()), null, tree);
	} catch (e) {
		console.warn('timeline: could not read the React tree', e);
		return null;
	}
	return tree;
}

/* ── Copy reference ────────────────────────────────────────────────── */

/** The nearest owner the project wrote, and the frame of the JSX in it.
    An element a library made (owner internal) climbs to the place the
    page used that library. */
function siteOf(el: Element): { component?: string; frame: Frame | null } | null {
	let at: Owner | null | undefined = fiberOf(el);
	if (!at) return null;
	let fallback: string | undefined;
	for (let i = 0; at && i < 32; i++) {
		const owner: Owner | null | undefined = isFiber(at) ? at._debugOwner : at.owner;
		const name = owner ? ownerName(owner) : '';
		fallback ??= name || undefined;
		const frame = creationFrame(at);
		if (frame && !internalFile(frame.file))
			return { component: name || enclosing(el), frame };
		at = owner;
	}
	return { component: fallback, frame: null };
}

/** The nearest component around el in the tree, for JSX with no owner
    (an element made at module scope). */
function enclosing(el: Element): string | undefined {
	for (let f = fiberOf(el); f; f = f.return) {
		const info = (f._debugInfo ?? []).findLast(
			(i): i is Info => !!i && typeof (i as Info).name === 'string' && !!(i as Info).owner
		);
		if (info) return info.name as string;
		if (COMPONENT.has(f.tag) && !internal(f) && !DEV_TOOLS.has(nameOf(f.type)))
			return nameOf(f.type);
	}
	return undefined;
}

const frameId = (f: Frame) => `${f.file}:${f.line}:${f.column}`;
/** Frame → "path:line", null when it doesn't map, absent while looking. */
const sources = new Map<string, string | null>();
const looking = new Set<string>();

/** Copy reference's resolver (bridge.setReferenceResolver). */
export function reference(el: Element): Reference | null {
	const site = siteOf(el);
	if (!site) return null;
	if (!site.frame) return { component: site.component };
	const source = sources.get(frameId(site.frame));
	if (source === undefined) warmReference(el);
	return { component: site.component, source: source ?? undefined };
}

/** Starts looking up el's source location, so reference(el) has it by the time it's copied. */
export function warmReference(el: Element) {
	const frame = siteOf(el)?.frame;
	if (!frame) return;
	const id = frameId(frame);
	if (sources.has(id) || looking.has(id)) return;
	looking.add(id);
	locate(frame)
		.catch(() => null)
		.then(found => {
			sources.set(id, found ?? null);
			looking.delete(id);
		});
}

const SERVER_FRAME = /^(about:\/\/React\/Server|rsc:|file:)/;
const WEBPACK_FRAME = /^webpack-internal:\/\/\/(?:\([^)]*\)\/)?\.\/(.*)$/;

async function locate(frame: Frame): Promise<string | null> {
	if (SERVER_FRAME.test(frame.file)) return locateServer(frame);
	const webpack = WEBPACK_FRAME.exec(frame.file);
	// Webpack's eval modules carry the path; the line is the transformed one.
	if (webpack) return `${webpack[1]}:${frame.line}`;
	if (frame.file.startsWith(location.origin)) {
		const found = await mapFrame(frame);
		return found && `${await relative(found.source)}:${found.line}`;
	}
	return null;
}

/** Next's dev endpoint maps Server Component frames to project-relative paths. */
async function locateServer(frame: Frame): Promise<string | null> {
	const res = await fetch('/__nextjs_original-stack-frames', {
		method: 'POST',
		body: JSON.stringify({
			frames: [{ file: frame.file, methodName: frame.method, line1: frame.line, column1: frame.column }],
			isServer: true,
			isEdgeServer: false,
			isAppDirectory: true,
		}),
	});
	if (!res.ok) return null;
	const [result] = (await res.json()) as {
		status: string;
		value?: { originalStackFrame?: { file?: string; line1?: number; ignored?: boolean } };
	}[];
	const original = result?.value?.originalStackFrame;
	if (!original?.file || original.ignored) return null;
	return `${original.file}${original.line1 ? `:${original.line1}` : ''}`;
}

/* ── source maps (client chunks) ───────────────────────────────────── */

type RawMap = {
	sources?: string[];
	mappings?: string;
	sections?: { offset: { line: number; column: number }; map: RawMap }[];
};
/** Per generated line: [column, source index, source line, source column]. */
type Decoded = { sources: string[]; lines: number[][][] };

const maps = new Map<string, Promise<RawMap | null>>();
const decoded = new WeakMap<RawMap, Decoded>();

function loadMap(url: string) {
	const at = url.split(/[?#]/)[0] + '.map';
	let map = maps.get(at);
	if (!map) {
		map = fetch(at)
			.then(r => (r.ok ? (r.json() as Promise<RawMap>) : null))
			.catch(() => null);
		maps.set(at, map);
	}
	return map;
}

/** The original file (as the map names it) and 1-based line of a frame. */
async function mapFrame(frame: Frame): Promise<{ source: string; line: number } | null> {
	let map = await loadMap(frame.file);
	let line = frame.line - 1;
	let column = frame.column - 1;
	if (map?.sections) {
		const section = map.sections.findLast(
			s => s.offset.line < line || (s.offset.line === line && s.offset.column <= column)
		);
		if (!section) return null;
		if (section.offset.line === line) column -= section.offset.column;
		line -= section.offset.line;
		map = section.map;
	}
	if (!map?.mappings || !map.sources) return null;
	let d = decoded.get(map);
	if (!d) {
		d = { sources: map.sources, lines: decode(map.mappings) };
		decoded.set(map, d);
	}
	const segments = d.lines[line] ?? [];
	const seg = segments.findLast(s => s[0] <= column) ?? segments[0];
	return seg ? { source: d.sources[seg[1]], line: seg[2] + 1 } : null;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function decode(mappings: string): number[][][] {
	let src = 0;
	let srcLine = 0;
	let srcCol = 0;
	return mappings.split(';').map(text => {
		let col = 0;
		return text.split(',').flatMap(seg => {
			if (!seg) return [];
			const v = vlq(seg);
			col += v[0];
			if (v.length < 4) return [];
			src += v[1];
			srcLine += v[2];
			srcCol += v[3];
			return [[col, src, srcLine, srcCol]];
		});
	});
}

function vlq(seg: string): number[] {
	const out: number[] = [];
	let value = 0;
	let shift = 0;
	for (const ch of seg) {
		const digit = B64.indexOf(ch);
		value += (digit & 31) << shift;
		if (digit & 32) shift += 5;
		else {
			out.push(value & 1 ? -(value >>> 1) : value >>> 1);
			value = 0;
			shift = 0;
		}
	}
	return out;
}

/* Maps name files by absolute URL; the project root is found once by
   mapping a frame of this very file (…/app/_timeline/fiber.ts). */
let root: Promise<string | null> | null = null;
const here = () => new Error().stack ?? '';

function projectRoot() {
	root ??= (async () => {
		const frame = parseStack(here()).find(f => f.file.startsWith(location.origin));
		const found = frame && (await mapFrame(frame));
		const path = found && toPath(found.source);
		const m = path && /^(.*\/)(?:src\/)?app\/_timeline\/fiber\.ts$/.exec(path);
		return m ? m[1] : null;
	})().catch(() => null);
	return root;
}

const toPath = (source: string) =>
	decodeURIComponent(source.replace(/^file:\/\//, '').replace(/^\[project\]\//, ''));

async function relative(source: string) {
	const path = toPath(source);
	const base = await projectRoot();
	return base && path.startsWith(base) ? path.slice(base.length) : path;
}
