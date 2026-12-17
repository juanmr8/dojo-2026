'use client';

/* Drift (/): the lattice drifts on its own and the pointer is a lens. */

import { useTuner } from '@juan/tweakit';
import { useRef } from 'react';

import { Surface } from './_shared/surface';
import { type CONTROLS } from './controls';
import { useMoodboardTrail } from './use-moodboard-trail';

export function MoodboardTrail() {
	const root = useRef<HTMLElement>(null);
	const { values, api } = useTuner<typeof CONTROLS>();
	useMoodboardTrail(root, values, api.register);
	return <Surface ref={root} current='drift' />;
}
