/* The piece's Tuner controls: a slider or switch per entry. The
   layout hands them to the Tuner (app/_tweakit.tsx); the page reads
   the live values with useTuner(). Production gets these defaults. */

export const CONTROLS = {
	duration: { value: 1.1, min: 0.1, max: 3, step: 0.05 },
	stagger: { value: 0.035, min: 0, max: 0.3, step: 0.005 },
	delay: { value: 0, min: 0, max: 1, step: 0.05 },
	blur: { value: 5, min: 0, max: 40, step: 1 },
	easePower: { value: 1, min: 1, max: 4, step: 1 },
	startAt: { value: 85, min: 50, max: 100, step: 1 },
	scrubLag: { value: 0.5, min: 0, max: 2, step: 0.1 },
	// Off while tuning: scrolling out and back is the replay. Bake as true.
	once: false,
	markers: true,
};
