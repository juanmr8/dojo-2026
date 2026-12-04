import Image from 'next/image';
import type { Run, Testimonial } from './testimonials';

/** One testimonial card, as the artboard's Quote component draws it:
    the quote, then the author beside the body. Desktop measures are the
    artboard's px times --u (1px at the 2219px artboard, smaller below
    it); under lg the card is the one-column version, author above
    body. */
export function QuoteCard({ testimonial }: { testimonial: Testimonial }) {
	const { quote, body, author } = testimonial;
	return (
		<figure className='flex w-[calc(100vw-32px)] flex-col gap-8 overflow-clip rounded-[20px] border border-signal bg-paper p-6 md:gap-12 md:p-12 lg:w-[calc(1375*var(--u))] lg:gap-[calc(82*var(--u))] lg:rounded-[calc(29*var(--u))] lg:p-[calc(80*var(--u))]'>
			<blockquote className='font-display text-[length:clamp(32px,7vw,56px)] leading-[0.99] font-bold tracking-[-0.02em] text-flame lg:text-[length:calc(96*var(--u))]'>
				<Runs runs={quote} />
			</blockquote>
			<figcaption className='flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-[calc(64*var(--u))]'>
				<div className='flex shrink-0 items-center gap-4 lg:w-[calc(240*var(--u))] lg:flex-col lg:justify-center lg:gap-[calc(25*var(--u))]'>
					<Image
						src={author.image}
						alt={author.name}
						width={168}
						height={168}
						sizes='(min-width: 1024px) 168px, 72px'
						className='size-18 shrink-0 rounded-full bg-white object-cover lg:size-[calc(168*var(--u))]'
					/>
					<div className='flex flex-col gap-2.5 font-display leading-[0.99] font-bold tracking-[-0.02em] whitespace-nowrap text-signal lg:items-center'>
						<cite className='text-2xl not-italic lg:text-[length:max(calc(32*var(--u)),18px)]'>
							{author.name}
						</cite>
						<span className='text-sm lg:text-[length:max(calc(14*var(--u)),11px)]'>
							{author.role}
						</span>
					</div>
				</div>
				<p className='font-display text-[length:clamp(16px,2.6vw,22px)] leading-normal font-medium text-signal lg:w-[calc(909*var(--u))] lg:text-[length:max(calc(34*var(--u)),15px)]'>
					<Runs runs={body} />
				</p>
			</figcaption>
		</figure>
	);
}

function Runs({ runs }: { runs: Run[] }) {
	return runs.map((run, i) =>
		run.mono ? (
			<span key={i} className='font-mono'>
				{run.text}
			</span>
		) : (
			run.text
		)
	);
}
