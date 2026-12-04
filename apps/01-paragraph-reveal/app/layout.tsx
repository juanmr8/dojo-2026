import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { TweakitDev } from './_tweakit';

const geistSans = Geist({
	variable: '--font-geist-sans',
	subsets: ['latin'],
});

const geistMono = Geist_Mono({
	variable: '--font-geist-mono',
	subsets: ['latin'],
});

const TITLE = 'Masked text — Dojo 2026';
const DESCRIPTION =
	'A paragraph reveal where each line rises out of its own mask, descenders intact even at tight leading. Built on TypeSplit, an accessible text-splitting primitive: real paragraph, one text for screen readers, static text without JavaScript or with reduced motion.';

export const metadata: Metadata = {
	title: TITLE,
	description: DESCRIPTION,
	openGraph: {
		title: TITLE,
		description: DESCRIPTION,
		type: 'website',
		locale: 'en_US',
	},
	twitter: {
		card: 'summary_large_image',
		title: TITLE,
		description: DESCRIPTION,
	},
	robots: { index: true, follow: true },
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
	return (
		<html
			lang='en'
			className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
		>
			<body className='flex min-h-full flex-col'>
				<TweakitDev>{children}</TweakitDev>
			</body>
		</html>
	);
}
