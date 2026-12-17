'use client';

/* Burst (/burst): photos born at the pointer stream off on one heading,
   sized by how near the pointer they still are. */

import { useTuner } from '@juan/tweakit';
import { useRef } from 'react';

import { Surface } from '../_shared/surface';
import { type CONTROLS } from './controls';
import { useBurst } from './use-burst';

export function Burst() {
	const root = useRef<HTMLElement>(null);
	const { values, api } = useTuner<typeof CONTROLS>();
	useBurst(root, values, api.register);
	return <Surface ref={root} current='burst' />;
}
