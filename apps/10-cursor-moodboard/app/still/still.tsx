'use client';

/* Still (/still): a fixed, invisible lattice the pointer reveals. */

import { useTuner } from '@juan/tweakit';
import { useRef } from 'react';

import { Surface } from '../_shared/surface';
import { type CONTROLS } from './controls';
import { useStill } from './use-still';

export function Still() {
	const root = useRef<HTMLElement>(null);
	const { values, api } = useTuner<typeof CONTROLS>();
	useStill(root, values, api.register);
	return <Surface ref={root} current='still' />;
}
