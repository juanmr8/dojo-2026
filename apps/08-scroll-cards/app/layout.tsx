import type { Metadata } from 'next';
import { Geist, Roboto_Mono } from 'next/font/google';
import './globals.css';
import { TweakitDev } from './_tweakit';

const geistSans = Geist({
	variable: '--font-geist-sans',
	subsets: ['latin'],
});

/** The node's mono runs (Roboto Mono Bold in the quote, Medium in the
    body). */
const robotoMono = Roboto_Mono({
	variable: '--font-roboto-mono',
	subsets: ['latin'],
	weight: ['500', '700'],
});

const TITLE = 'Scroll cards — Dojo 2026';
const DESCRIPTION =
	'A stack of testimonial cards turned by the scroll: the front card dips down, drops behind the others and bounces back up at the back of the stack.';

export const metadata: Metadata = {
	title: TITLE,
	description: DESCRIPTION,
	openGraph: { title: TITLE, description: DESCRIPTION, type: 'website' },
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
	return (
		<html
			lang='en'
			className={`${geistSans.variable} ${robotoMono.variable} h-full antialiased`}
		>
			<body className='flex min-h-full flex-col'>
				<TweakitDev>{children}</TweakitDev>
			</body>
		</html>
	);
}
