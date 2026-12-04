/* The piece's taste values, exposed to the Tuner (scroll mode). One
   "turn" is one card leaving the front for the back of the stack;
   timings inside a turn are shares of it (0–1). Distances are percent
   of the card's own height, so they hold at any viewport. Comments say
   what the eye should feel. */

export const CONTROLS = {
	/** How much scroll one turn takes (vh). Longer = each testimonial
	    holds the front for longer and the dip reads slower under the
	    finger; under ~80 the stack shuffles like a deck. */
	turnLength: { value: 120, min: 40, max: 400, step: 5 },
	/** How far the front card sinks before it rises behind the others
	    (% of its height). Past ~100 it clears the stack, so the swap to
	    the back of the z order happens out of sight; below it the swap
	    shows as a cut across the overlap. */
	dipDepth: { value: 110, min: 0, max: 200, step: 1 },
	/** Share of the turn spent going down; the rest is the rise. Small =
	    a quick drop and a long, floaty climb into the back; large = a
	    slow sink and a snap up. */
	dipShare: { value: 0.45, min: 0.1, max: 0.9, step: 0.01 },
	/** On: the rise lands with a bounce, overshooting its place at the
	    back and settling. Off: it eases in clean. */
	bounce: true,
	/** How hard the bounce overshoots (back.out strength). 1.7 peeks the
	    card above the stack and drops it in; past ~3 it jumps. */
	overshoot: { value: 1.7, min: 0, max: 5, step: 0.1 },
	/** The ease power on every move (power1–4): 1 = even, mechanical;
	    4 = slow starts and ends, quick middles. */
	easePower: { value: 2, min: 1, max: 4, step: 1 },
	/** How much smaller each card sits per step back (scale lost per
	    depth). 0 = the artboard: every card the same size, only the tilt
	    tells them apart. */
	scaleStep: { value: 0, min: 0, max: 0.15, step: 0.005 },
	/** How far each card sits from the one in front, per step back (% of
	    its height). Negative peeks the back cards out above, positive
	    below; 0 = the artboard, centred on each other. */
	depthOffset: { value: 0, min: -15, max: 15, step: 0.5 },
	/** When, in a turn, the cards behind start moving up a place (share
	    of the turn). Early = they chase the leaving card down; late =
	    they wait until it is gone. */
	advanceDelay: { value: 0.3, min: 0, max: 0.8, step: 0.01 },
	/** How far behind each deeper card starts its move up (share of the
	    turn). 0 = the stack moves as one; larger = a ripple front to
	    back. */
	stagger: { value: 0.08, min: 0, max: 0.3, step: 0.01 },
	/** Scrub smoothing (s): 0 = locked to the finger; 0.5–1.5 = the
	    stack trails the scroll and catches up, which softens a flick. */
	scrub: { value: 0.6, min: 0, max: 2, step: 0.05 },
};
