/* The piece's Tuner controls: a slider or switch per entry. The
   layout hands them to the Tuner (app/_tweakit.tsx); the page reads
   the live values with useTuner(). Production gets these defaults. */

export const CONTROLS = {
	duration: { value: 0.75, min: 0.1, max: 3, step: 0.05 },
	stagger: { value: 0.08, min: 0, max: 0.3, step: 0.005 },
	delay: { value: 0.15, min: 0, max: 1, step: 0.05 },
	// Below 100 the words peek above the bottom edge before they move.
	rise: { value: 125, min: 80, max: 200, step: 1 },
	// Watch the g and y tails at leading-tight: too little shaves them.
	bleed: { value: 0.15, min: 0, max: 0.5, step: 0.01 },
	easePower: { value: 3, min: 1, max: 4, step: 1 },
	startAt: { value: 85, min: 50, max: 100, step: 1 },
	scrubLag: { value: 0.5, min: 0, max: 2, step: 0.1 },
	// Off while tuning: scrolling out and back is the replay. Bake as true.
	once: false,
	markers: true,
};
