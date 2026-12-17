'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/* The mode switch: one segmented pill, bottom centre on every page,
   the open mode filled. The keys 1 to 5 switch too. Only the pill takes
   the pointer, so the surface under it keeps driving the field. */

export const ROUTES = [
	{ name: 'drift', href: '/' },
	{ name: 'still', href: '/still' },
	{ name: 'type', href: '/type' },
	{ name: 'burst', href: '/burst' },
	{ name: 'glass', href: '/glass' },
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
			className='pointer-events-auto fixed bottom-8 left-1/2 z-30 flex -translate-x-1/2 gap-1 rounded-full border border-white/25 bg-black/70 p-1 font-mono text-sm leading-none tracking-wide lowercase shadow-[0_8px_32px_rgba(0,0,0,0.6)] backdrop-blur-md'
		>
			{ROUTES.map(({ name, href }, index) => (
				<Link
					key={name}
					href={href}
					aria-current={name === current ? 'page' : undefined}
					className='rounded-full px-5 py-2.5 text-white/70 transition-colors hover:bg-white/10 hover:text-white aria-[current=page]:bg-white aria-[current=page]:text-black'
				>
					<span className='opacity-40'>{index + 1} </span>
					{name}
				</Link>
			))}
		</nav>
	);
}
