/* Stand-in for @juan/tweakit when its folder isn't on this machine
   (no tweakit folder above the app, or a production build): renders
   the page only, and answers useTuner() with the controls' defaults.
   Keep its exports and props in step with tweakit/src/index.tsx;
   tsconfig reads the types from here. Written by tweakit/scripts/install.sh. */
import { createContext, useContext, type ReactNode } from 'react';

export type NumberControl = {
	value: number;
	min: number;
	max: number;
	step?: number;
};
export type Controls = Record<string, NumberControl | boolean>;
export type Values<C extends Controls> = {
	[K in keyof C]: C[K] extends boolean ? boolean : number;
};
export type Scrubbable = {
	duration: () => number;
	progress: () => number;
	seek: (p: number) => void;
	play: () => void;
	pause: () => void;
};
export type TunerApi = {
	register: (s: Scrubbable | null) => void;
	replay: () => void;
	replayKey: number;
};

const api: TunerApi = { register: () => {}, replay: () => {}, replayKey: 0 };
const Defaults = createContext<Record<string, number | boolean>>({});

export function track(
	_label: string,
	_timing: { delay?: number; duration: number; repeat?: number }
) {}

const idle: Scrubbable = {
	duration: () => 0,
	progress: () => 0,
	seek: () => {},
	play: () => {},
	pause: () => {},
};
export const fromGsap = (_tl: unknown): Scrubbable => idle;
export const fromMotion = (_controls: unknown): Scrubbable => idle;

export function useTuner<C extends Controls>(): {
	values: Values<C>;
	api: TunerApi;
} {
	return { values: useContext(Defaults) as Values<C>, api };
}

export function Tweakit({
	controls = {},
	children,
}: {
	mode?: 'load' | 'scroll';
	gsap?: unknown;
	controls?: Controls;
	spacer?: number;
	children?: ReactNode;
}) {
	const values = Object.fromEntries(
		Object.entries(controls).map(([k, c]) => [
			k,
			typeof c === 'boolean' ? c : c.value,
		])
	);
	return <Defaults.Provider value={values}>{children}</Defaults.Provider>;
}
