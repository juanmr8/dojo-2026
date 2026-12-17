import Link from 'next/link';

/* The index: one small mono line per page, bottom-left on every page,
   the open one marked. Only the links take the pointer, so the surface
   under them keeps driving the field. */

export const ROUTES = [
	{ name: 'drift', href: '/' },
	{ name: 'still', href: '/still' },
	{ name: 'type', href: '/type' },
	{ name: 'burst', href: '/burst' },
] as const;

export type RouteName = (typeof ROUTES)[number]['name'];

export function RouteList({ current }: { current: RouteName }) {
	return (
		<nav
			aria-label='Effects'
			className='text-muted pointer-events-none fixed bottom-4 left-4 z-30 flex flex-col gap-1 font-mono text-[11px] leading-none lowercase'
		>
			{ROUTES.map(({ name, href }) => (
				<Link
					key={name}
					href={href}
					aria-current={name === current ? 'page' : undefined}
					className='pointer-events-auto hover:text-white aria-[current=page]:text-white'
				>
					{name === current ? `• ${name}` : name}
				</Link>
			))}
		</nav>
	);
}
