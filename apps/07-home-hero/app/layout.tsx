import type { Metadata } from 'next';
import { Inter_Tight } from 'next/font/google';
import './globals.css';
import { TweakitDev } from './_tweakit';

/* Stand-in for Neue Haas Grotesk Display Pro, which the frame uses and
   the stack tries first (globals.css). */
const interTight = Inter_Tight({
	variable: '--font-inter-tight',
	subsets: ['latin'],
	weight: ['400', '700'],
});

export const metadata: Metadata = {
	title: '07 · Home hero',
	description:
		'A portfolio home hero whose load animation draws its own layout: rules, nav, the work, the caption, the claim.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
	return (
		<html lang='en' className={`${interTight.variable} antialiased`}>
			<body className='font-sans'>
				<TweakitDev>{children}</TweakitDev>
			</body>
		</html>
	);
}
