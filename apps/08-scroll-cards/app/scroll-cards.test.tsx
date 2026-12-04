import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Tweakit } from './_tweakit-stub';
import { CONTROLS } from './controls';
import { ScrollCards } from './scroll-cards';
import { TESTIMONIALS } from './testimonials';

describe('ScrollCards', () => {
	const html = renderToString(
		<Tweakit controls={CONTROLS}>
			<ScrollCards />
		</Tweakit>
	);

	it('renders one card per testimonial, front on top', () => {
		expect(html.match(/data-card/g)).toHaveLength(TESTIMONIALS.length);
		expect(html).toMatch(/rotate\(0deg\);z-index:3/);
	});

	it('draws the artboard tilts on the server', () => {
		expect(html).toContain('rotate(1.29deg)');
		expect(html).toContain('rotate(-5.37deg)');
	});

	it('puts the copy in the server HTML', () => {
		expect(html).toContain('Working with Juan is the best of the best man!');
		expect(html).toContain('Vlad the bald');
		expect(html).toContain('time-block-day');
	});
});
