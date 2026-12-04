'use client';

/* ─────────────────────────────────────────────────────────────────────
   MaskParagraph — a paragraph whose lines rise out of their own masks,
   in its flavours: load, in-view, scrub. The tuned values live in
   MASK_PARAGRAPH at the top. A project installs the typesplit
   foundation and copies this file, then edits that one constant.
   `options` overrides it per instance: top-level keys are replaced,
   `transition` keys merge.

   <MaskParagraph text='…' />
   <MaskParagraph text='…' options={{ trigger: { type: 'in-view', start: 'top 85%' } }} />
   <MaskParagraph text='…' options={{ trigger: { type: 'scrub', start: 'top 80%', end: 'top 30%', scrub: 0.5 } }} />
   ──────────────────────────────────────────────────────────────────── */

import type { ReactNode, RefObject } from 'react';
import {
	InView,
	MaskIn,
	Scrub,
	TypeSplit,
	type Transition,
	type TypeSplitProps,
} from '@/typesplit';

type Watch = {
	start?: string;
	end?: string;
	markers?: boolean;
	/** Element to watch; defaults to the paragraph itself. */
	ref?: RefObject<HTMLElement | null>;
};

export type Trigger =
	| { type: 'load' }
	| ({ type: 'in-view'; once?: boolean } & Watch)
	| ({ type: 'scrub'; scrub?: number | boolean } & Watch);

export type MaskParagraphOptions = {
	/** Stagger is per line. */
	transition: Transition;
	/** Where the words start, in percent of the line height below. */
	rise: number;
	/** How far the mask reaches past the line box, in em. */
	bleed: number;
	trigger: Trigger;
};

/* The tuned values. Edit here, never in JSX. Starting point, not yet
   tuned: lines lift in a quick cascade and land softly; the rise keeps
   the words clear of the bleed until they move. */
export const MASK_PARAGRAPH: MaskParagraphOptions = {
	transition: {
		delay: 0.15,
		duration: 0.75,
		stagger: 0.08,
		ease: 'power3.out',
	},
	rise: 125,
	bleed: 0.15,
	trigger: { type: 'in-view', start: 'top 85%', once: true },
};

/* Saved for the stenrosets project.
   <MaskParagraph text='…' options={STENROSETS.inView} /> */
export const STENROSETS = {
	inView: MASK_PARAGRAPH,
} satisfies Record<string, MaskParagraphOptions>;

export type MaskParagraphProps = Pick<
	TypeSplitProps,
	'text' | 'as' | 'className'
> & {
	options?: Partial<MaskParagraphOptions>;
};

export function MaskParagraph({
	text,
	as = 'p',
	className,
	options,
}: MaskParagraphProps) {
	const o: MaskParagraphOptions = {
		...MASK_PARAGRAPH,
		...options,
		transition: { ...MASK_PARAGRAPH.transition, ...options?.transition },
	};

	return (
		<TypeSplit
			as={as}
			text={text}
			split={['line', 'word']}
			className={className}
		>
			{drive(
				o.trigger,
				<MaskIn {...o.transition} rise={o.rise} bleed={o.bleed} />
			)}
		</TypeSplit>
	);
}

function drive(trigger: Trigger, effect: ReactNode) {
	switch (trigger.type) {
		case 'load':
			return effect;
		case 'in-view': {
			const { start, end, once, markers, ref } = trigger;
			return (
				<InView
					start={start}
					end={end}
					once={once}
					markers={markers}
					trigger={ref}
				>
					{effect}
				</InView>
			);
		}
		case 'scrub': {
			const { start, end, scrub, markers, ref } = trigger;
			return (
				<Scrub
					start={start}
					end={end}
					scrub={scrub}
					markers={markers}
					trigger={ref}
				>
					{effect}
				</Scrub>
			);
		}
	}
}
