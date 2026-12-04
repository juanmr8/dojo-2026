/* The artboard's three cards (Figma 967:887), front to back. Copy is
   verbatim from the node, the two back cards included: they repeat the
   same placeholder text and author in the design. A `mono` run is set
   in Roboto Mono, as the node sets it. */

export type Run = { text: string; mono?: boolean };

export type Testimonial = {
	id: string;
	quote: Run[];
	body: Run[];
	author: { name: string; role: string; image: string };
};

const VLAD = {
	name: 'Vlad the bald',
	role: 'CMO, Vlad Digital',
	image: '/images/vlad.jpg',
};

const ANJA = {
	name: 'Anja Marevucha',
	role: 'CCO, Vlad Digital',
	image: '/images/anja.jpg',
};

const PLACEHOLDER_QUOTE: Run[] = [
	{ text: 'The picks go to root ' },
	{ text: 'day', mono: true },
	{ text: ' books them on the Time Block calendar.' },
];

const PLACEHOLDER_BODY: Run[] = [
	{ text: 'Work sessions run; the day rearranging goes back to ' },
	{ text: 'time-block-day', mono: true },
	{ text: '.4. ' },
	{ text: 'wrap-up', mono: true },
	{ text: ' closes the day and, when it plans tomorrow, runs the' },
];

export const TESTIMONIALS: Testimonial[] = [
	{
		id: '971:1018',
		quote: [{ text: 'Working with Juan is the best of the best man!' }],
		body: [
			{
				text: 'Branding is our main thing, from strategy and identity to packaging, illustration, motion and web design. We like projects where there’s room to think, question things and build something with a bit of character.',
			},
		],
		author: VLAD,
	},
	{ id: '967:1008', quote: PLACEHOLDER_QUOTE, body: PLACEHOLDER_BODY, author: ANJA },
	{ id: '967:995', quote: PLACEHOLDER_QUOTE, body: PLACEHOLDER_BODY, author: ANJA },
];
