'use client';

/* ─────────────────────────────────────────────────────────────────────
   Home hero — Figma "Home" (Creative Practice, node 249:1402), 1728 wide.
   Nav over an inset rule, a strip of images with one featured in full
   and its neighbours as ghosts, the caption column, a full-bleed rule,
   and a headline that bleeds past both edges.

   One axis holds it together: the featured image, the nav links and the
   caption values share a left edge (--axis, globals.css). The load
   animation draws that frame in order: rules, nav, the work, the
   caption, the claim (use-entrance.ts, values in controls.ts).

   Deviations from the frame, decided here:
   • Typeface: Neue Haas Grotesk Display Pro first in the stack; Inter
     Tight (next/font) stands in where it is not installed.
   • The headline is not cut at the frame's bottom edge: the page
     scrolls and it reads in full. The first screen shows the same
     ~2.2 lines the frame does (min-height in globals.css).
   • A second "Scroll" label at 10% opacity (top right, under the rule)
     is dropped as a leftover layer.
   • Phone: the axis moves to the gutter, the caption stacks, the nav
     links sit with Contact, the headline bleeds a quarter em, not 0.84.
   ──────────────────────────────────────────────────────────────────── */

import { useTuner } from '@juan/tweakit';
import Image from 'next/image';
import { useRef, type CSSProperties } from 'react';
import { DriverContext, MaskIn, TypeSplit } from '@/typesplit';
import type { CONTROLS } from './controls';
import { STRIP, STRIP_HEIGHT, type StripImage } from './strip';
import { useEntrance } from './use-entrance';

const HEADLINE =
	'Juan Mora Romero is a creative technologist working at the intersection of design, systems, and product execution.';
const NAV = ['Home', 'About', 'Lab'] as const;

type StripVars = CSSProperties & Record<`--${string}`, number>;

export function HomeHero() {
	const root = useRef<HTMLElement>(null);
	const { values, api } = useTuner<typeof CONTROLS>();
	const driver = useEntrance(root, values, api.register);

	return (
		<section ref={root} className='home-hero flex flex-col text-ink'>
			<div className='home-hero__screen flex flex-col'>
				<Nav />
				<div
					data-entrance='rule'
					className='mx-(--gutter) h-px origin-left bg-black'
				/>
				<Strip />
				<div className='min-h-10 flex-1' />
				<Caption />
			</div>

			<div
				data-entrance='bleed-rule'
				className='mt-5 h-px w-full origin-left bg-black/20'
			/>

			<div className='overflow-x-clip pt-[19px] pb-(--gutter)'>
				<DriverContext.Provider value={driver}>
					<TypeSplit as='h1' text={HEADLINE} split={['line', 'word']} className='home-hero__headline'>
						<MaskIn
							rise={values.headlineRise}
							duration={values.headlineDuration}
							stagger={values.headlineStagger}
							ease={`power${values.headlineEasePower}.out`}
						/>
					</TypeSplit>
				</DriverContext.Provider>
			</div>
		</section>
	);
}

function Nav() {
	return (
		<nav className='relative flex h-[53px] items-start px-(--gutter) pt-[17px] text-base'>
			<a
				href='#'
				data-entrance='nav'
				className='font-bold leading-[0.914] tracking-[-0.02em] text-ink'
			>
				j.mr
			</a>
			<ul className='ml-auto mr-[15px] flex gap-[15px] leading-[0.873] text-nav mix-blend-difference md:absolute md:left-(--axis) md:m-0'>
				{NAV.map(label => (
					<li key={label} data-entrance='nav'>
						<a href='#'>{label}</a>
					</li>
				))}
			</ul>
			<a
				href='#'
				data-entrance='nav'
				className='leading-[0.873] text-nav mix-blend-difference md:ml-auto'
			>
				Contact
			</a>
		</nav>
	);
}

function Strip() {
	const height: StripVars = { '--h': STRIP_HEIGHT };
	return (
		<div className='home-hero__strip relative mt-[19px] overflow-clip' style={height}>
			{STRIP.map((img, i) => (
				<StripItem key={i} img={img} />
			))}
		</div>
	);
}

function StripItem({ img }: { img: StripImage }) {
	const place: StripVars = { '--x': img.x, '--y': img.y, '--w': img.w, '--h': img.h };
	const picture = (
		<Image
			src={img.src}
			alt={img.alt}
			fill
			sizes={img.featured ? '(min-width: 1024px) 22vw, 60vw' : '(min-width: 1024px) 20vw, 40vw'}
			loading='eager'
			preload={img.featured}
			fetchPriority={img.featured ? 'high' : 'auto'}
			className='object-cover'
		/>
	);

	if (img.featured) {
		return (
			<figure data-entrance='feature' className='home-hero__img overflow-hidden' style={place}>
				<div data-entrance='feature-img' className='absolute inset-0'>
					{picture}
				</div>
			</figure>
		);
	}
	return (
		<div aria-hidden='true' className='home-hero__img opacity-10' style={place}>
			<div data-entrance='ghost' className='absolute inset-0'>
				{picture}
			</div>
		</div>
	);
}

function Caption() {
	return (
		<div className='home-hero__caption grid gap-y-6 px-(--gutter) text-base'>
			<p data-entrance='caption' className='home-hero__lede text-[19px] leading-[1.1] text-lede [grid-area:lede]'>
				I design and ship systems that reduce friction and turn raw input into usable knowledge.
			</p>
			<dl className='home-hero__meta grid grid-cols-[5rem_auto] items-end gap-x-[17px] gap-y-3.5 [grid-area:meta]'>
				<dt data-entrance='caption' className='leading-[0.873] text-muted'>Project</dt>
				<dd data-entrance='caption' className='leading-[0.873]'>Villiers</dd>
				<dt data-entrance='caption' className='leading-[0.873] text-muted'>Areas</dt>
				<dd data-entrance='caption' className='w-[110px] leading-[1.1]'>
					Design, Development
				</dd>
			</dl>
			<p data-entrance='caption' className='self-end leading-[0.873] text-muted [grid-area:scroll]'>
				Scroll
			</p>
		</div>
	);
}
