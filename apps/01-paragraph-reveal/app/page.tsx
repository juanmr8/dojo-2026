import { MaskText } from './mask-text';
import { MaskParagraph } from './presets/mask-paragraph';

export default function Page() {
	return (
		<main className='flex flex-1 flex-col'>
			<section id='rich-check' className='p-8'>
				<MaskParagraph
					className='max-w-[22rem] text-xl leading-relaxed'
					options={{ trigger: { type: 'load' } }}
					text={
						<>
							Before the reveal, read{' '}
							<a href='#rich-check' className='underline underline-offset-4'>
								the whole catalogue of quiet <em>typographic</em> rhythms
							</a>{' '}
							and then <strong>come back</strong> here.
						</>
					}
				/>
			</section>
			<MaskText />
		</main>
	);
}
