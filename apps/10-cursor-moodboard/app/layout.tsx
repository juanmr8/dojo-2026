import './globals.css';

import { TweakitDev } from './_tweakit';

import type { Metadata } from 'next';

export const metadata: Metadata = {
	title: '10 · Cursor moodboard',
	description:
		'Cursor-driven fields in five variations: a drifting lattice, a still one the pointer reveals, a typographic reveal, a radial burst and grainy glass steps the pointer uncovers.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
	return (
		<html lang='en' className='h-full'>
			<body className='flex min-h-full flex-col'>
				<TweakitDev>{children}</TweakitDev>
			</body>
		</html>
	);
}
