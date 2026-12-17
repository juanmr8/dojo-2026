'use client';

/* Glass (/glass): long planes of grainy red glass, tilted and stacked
   like steps, revealed by the pointer through a rough, crawling mask. */

import { useTuner } from '@juan/tweakit';
import { useRef } from 'react';

import { Surface } from '../_shared/surface';
import { type CONTROLS } from './controls';
import { useGlass } from './use-glass';

export function Glass() {
	const root = useRef<HTMLElement>(null);
	const { values, api } = useTuner<typeof CONTROLS>();
	useGlass(root, values, api.register);
	return <Surface ref={root} current='glass' />;
}
