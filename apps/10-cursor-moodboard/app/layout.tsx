import './globals.css';

import { TweakitDev } from './_tweakit';

import type { Metadata } from 'next';

export const metadata: Metadata = {
	title: '10 · Cursor moodboard',
	description:
		'Cursor-driven image fields in four variations: a drifting lattice, a still one the pointer reveals, a typographic reveal and a radial burst.',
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
