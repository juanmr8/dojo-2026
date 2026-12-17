'use client';

/* Type (/type): a fine grid set in type, revealed by the pointer
   through a noisy mask, under film grain. */

import { useTuner } from '@juan/tweakit';
import { useRef } from 'react';

import { Surface } from '../_shared/surface';
import { type CONTROLS } from './controls';
import { useTypeReveal } from './use-type-reveal';

export function TypeReveal() {
	const root = useRef<HTMLElement>(null);
	const { values, api } = useTuner<typeof CONTROLS>();
	useTypeReveal(root, values, api.register);
	return <Surface ref={root} current='type' />;
}
