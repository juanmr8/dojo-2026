import { createElement as h, Fragment, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { isRichText, richWords } from './rich';
import { words } from './tokenize';

const plain = (node: ReactNode) =>
	richWords(node).map(({ text, spaceAfter }) => ({ text, spaceAfter }));
const texts = (node: ReactNode) => richWords(node).map(w => w.text);

describe('richWords', () => {
	it('reproduces words() for plain strings', () => {
		for (const s of [
			'Words arrive out of focus',
			'  a  b\tc\nd  ',
			'self-sovereignty — and more–less',
			'niño 👩‍🚀',
			'',
		]) {
			expect(plain(s)).toEqual(words(s));
		}
	});

	it('gives the words of a link the link as their wrap, shared by reference', () => {
		const a = h('a', { href: '/x' }, 'the whole', ' ', 'catalogue');
		const ws = richWords(['Read ', a, ' today.']);
		expect(ws.map(w => w.text)).toEqual([
			'Read',
			'the',
			'whole',
			'catalogue',
			'today.',
		]);
		expect(ws[0].wraps).toEqual([]);
		expect(ws[4].wraps).toEqual([]);
		const [, w1, w2, w3] = ws;
		expect(w1.wraps).toHaveLength(1);
		// Children.toArray re-keys elements: the wrap is the link, keyed.
		expect(w1.wraps![0].el.type).toBe('a');
		expect(w1.wraps![0].el.props).toBe(a.props);
		expect(w1.wraps![0].link).toBe(0);
		expect(w2.wraps).toBe(w1.wraps);
		expect(w3.wraps).toBe(w1.wraps);
	});

	it('nests wraps outer to inner and numbers links in source order', () => {
		const em = h('em', null, 'deep');
		const a1 = h('a', { href: '/1' }, 'one ', em);
		const a2 = h('a', { href: '/2' }, 'two');
		const ws = richWords(h(Fragment, null, a1, ' and ', a2));
		const deep = ws.find(w => w.text === 'deep')!;
		expect(deep.wraps!.map(x => x.el.props)).toEqual([a1.props, em.props]);
		expect(deep.wraps!.map(x => x.link)).toEqual([0, -1]);
		expect(ws.find(w => w.text === 'two')!.wraps![0].link).toBe(1);
	});

	it('sets spaceAfter from whitespace at run edges, across element boundaries', () => {
		const flags = (node: ReactNode) => richWords(node).map(w => w.spaceAfter);
		// Space inside the element, at its end.
		expect(flags(['a ', h('strong', null, 'b '), 'c'])).toEqual([
			true,
			true,
			false,
		]);
		// Space outside the element, at the start of the next run.
		expect(flags(['a', h('strong', null, 'b'), ' c'])).toEqual([
			false,
			true,
			false,
		]);
		// No space: "bold" and "," are two words glued together, no gap.
		expect(flags([h('strong', null, 'bold'), ', then'])).toEqual([
			false,
			true,
			false,
		]);
		// The last word never carries a space.
		expect(flags(['end ', h('em', null, 'here '), ' '])).toEqual([true, false]);
	});

	it('keeps dash breaks inside an element', () => {
		expect(texts(h('em', null, 'self-sovereignty'))).toEqual([
			'self-',
			'sovereignty',
		]);
	});
});

describe('isRichText', () => {
	const Icon = () => null;
	const Pill = ({ children }: { children?: ReactNode }) => children;

	it('accepts strings, numbers and inline text elements', () => {
		expect(isRichText('plain')).toBe(true);
		expect(isRichText(42)).toBe(true);
		expect(
			isRichText([
				'Read ',
				h('a', { href: '/x' }, h('strong', null, 'this')),
				' now',
			])
		).toBe(true);
		expect(isRichText(h(Fragment, null, h('em', null, 'a'), ' b'))).toBe(true);
	});

	it('accepts any element with an href (a Link component)', () => {
		const Link = ({ children }: { href: string; children?: ReactNode }) =>
			children;
		expect(isRichText(h(Link, { href: '/x' }, 'go'))).toBe(true);
	});

	it('rejects icons, childless elements and other components', () => {
		expect(isRichText(['Go ', h(Icon)])).toBe(false);
		expect(isRichText(['a', h('br'), 'b'])).toBe(false);
		expect(isRichText(h('span'))).toBe(false);
		expect(isRichText(h(Pill, null, 'text'))).toBe(false);
		expect(isRichText(h('div', null, 'block'))).toBe(false);
	});
});
