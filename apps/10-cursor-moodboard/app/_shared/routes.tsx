'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/* The mode switch: one segmented pill, bottom centre on every page,
   the open mode filled. The keys 1 to 4 switch too. Only the pill takes
   the pointer, so the surface under it keeps driving the field. */

export const ROUTES = [
	{ name: 'drift', href: '/' },
	{ name: 'still', href: '/still' },
	{ name: 'type', href: '/type' },
	{ name: 'burst', href: '/burst' },
] as const;

export type RouteName = (typeof ROUTES)[number]['name'];

export function RouteList({ current }: { current: RouteName }) {
	const router = useRouter();

	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			if (event.metaKey || event.ctrlKey || event.altKey) return;
			const route = ROUTES[Number(event.key) - 1];
			if (!route || route.name === current) return;
			router.push(route.href);
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [current, router]);

	return (
		<nav
			aria-label='Modes'
			className='pointer-events-auto fixed bottom-5 left-1/2 z-30 flex -translate-x-1/2 gap-0.5 rounded-full border border-white/10 bg-black/40 p-0.5 font-mono text-[11px] leading-none lowercase backdrop-blur-sm'
		>
			{ROUTES.map(({ name, href }, index) => (
				<Link
					key={name}
					href={href}
					aria-current={name === current ? 'page' : undefined}
					className='text-muted rounded-full px-3 py-1.5 transition-colors hover:text-white aria-[current=page]:bg-white aria-[current=page]:text-black'
				>
					<span className='opacity-50'>{index + 1} </span>
					{name}
				</Link>
			))}
		</nav>
	);
}
