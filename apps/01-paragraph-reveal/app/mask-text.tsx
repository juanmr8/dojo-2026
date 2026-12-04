'use client';

/* The demo page: MaskParagraph in every flavour, reading the dev-only
   Tuner (scroll mode, mounted by the layout). Each section is tall
   enough to enter on its own; scroll through with markers on to see where each one fires. Every
   flavour shows the paragraph twice, relaxed and tight leading, so the
   bleed is judged where descenders have the least room. The preset
   never learns the Tuner exists: it only receives options. */

import { useRef, type RefObject } from 'react';
import { MaskParagraph, type Trigger } from './presets/mask-paragraph';
import { useTuner } from '@juan/tweakit';
import { CONTROLS } from './controls';

// Descenders (g, j, p, q, y) in every line, so a mask that shaves them shows.
const TEXT =
	'Typography gives a paragraph its quiet rhythm: each line slips up from its own hiding place, gently, the way a page settles when you begin to read. Long descenders in jumpy, playful glyphs are the first thing a tight mask gives away, so judge the bleed by their tails. Keep scrolling, then go back up and play it again.';

const LEADINGS = [
	{ label: 'leading-relaxed', className: 'leading-relaxed' },
	{ label: 'leading-tight', className: 'leading-tight' },
];

type Flavour = {
	caption: string;
	trigger: Trigger;
	/** The section is the trigger instead of the paragraph. */
	ref?: RefObject<HTMLElement | null>;
};

function Demo() {
	const { values } = useTuner<typeof CONTROLS>();
	const section = useRef<HTMLElement>(null);
	const start = `top ${values.startAt}%`;
	const { once, markers } = values;

	const flavours: Flavour[] = [
		{
			caption: 'load · plays on mount, wherever it is',
			trigger: { type: 'load' },
		},
		{
			caption: `in-view · start "${start}"`,
			trigger: { type: 'in-view', start, once, markers },
		},
		{
			caption: 'in-view · the section is the trigger',
			trigger: { type: 'in-view', start, once, markers, ref: section },
			ref: section,
		},
		{
			caption: 'scrub · "top 80%" to "top 30%"',
			trigger: {
				type: 'scrub',
				start: 'top 80%',
				end: 'top 30%',
				scrub: values.scrubLag || true,
				markers,
			},
		},
	];

	return (
		<div className='flex w-full flex-col'>
			{flavours.map(f => (
				<section
					key={f.caption}
					ref={f.ref}
					className='flex min-h-[80vh] flex-col justify-center gap-6 p-8'
				>
					<p className='font-mono text-xs tracking-widest text-neutral-500 uppercase'>
						{f.caption}
					</p>
					{LEADINGS.map(l => (
						<div key={l.label} className='flex flex-col gap-2'>
							<p className='font-mono text-xs text-neutral-500'>{l.label}</p>
							<MaskParagraph
								text={TEXT}
								className={`max-w-prose text-lg md:text-xl ${l.className}`}
								options={{
									transition: {
										duration: values.duration,
										stagger: values.stagger,
										delay: values.delay,
										ease: `power${values.easePower}.out`,
									},
									rise: values.rise,
									bleed: values.bleed,
									trigger: f.trigger,
								}}
							/>
						</div>
					))}
				</section>
			))}
		</div>
	);
}

export function MaskText() {
	return <Demo />;
}
