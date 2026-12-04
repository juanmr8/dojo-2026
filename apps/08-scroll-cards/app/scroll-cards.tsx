'use client';

import { useTuner } from '@juan/tweakit';
import { useRef } from 'react';
import type { CONTROLS } from './controls';
import { QuoteCard } from './quote-card';
import { stageHeight, tiltAt } from './stack';
import { TESTIMONIALS } from './testimonials';
import { useCardCycle } from './use-card-cycle';

/** The artboard's testimonial stack (Figma 967:887), pinned while the
    scroll turns it: each turn the front card dips, drops behind and
    rises with a bounce into the back. The section is the trigger and
    the scroll length; the sticky screen inside it is the stage. The
    server render is the artboard: every card in one grid cell, centred,
    tilted by depth. Reduced motion collapses the section to one screen.

    Deviations from the artboard: the stack is centred in the viewport
    (the artboard sits it 33.5px above its frame's centre); below lg the
    card is one column, author above body. */
export function ScrollCards() {
	const { values } = useTuner<typeof CONTROLS>();
	const root = useRef<HTMLElement>(null);
	useCardCycle(root, values);

	return (
		<section
			ref={root}
			aria-label='Testimonials'
			className='relative w-full bg-flame motion-reduce:h-svh!'
			style={{ height: stageHeight(TESTIMONIALS.length, values.turnLength) }}
		>
			<div className='sticky top-0 grid h-svh w-full place-items-center overflow-clip'>
				{TESTIMONIALS.map((t, i) => (
					<div
						key={t.id}
						data-card
						className='[grid-area:1/1] will-change-transform'
						style={{
							transform: `rotate(${tiltAt(i)}deg)`,
							zIndex: TESTIMONIALS.length - i,
						}}
					>
						<QuoteCard testimonial={t} />
					</div>
				))}
			</div>
		</section>
	);
}
