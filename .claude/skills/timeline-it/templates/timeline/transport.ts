/* ─────────────────────────────────────────────────────────────────────
   Transport — pause, seek and resume what the panel captured, like a
   video editor's playhead. No UI, no state: useCapture owns both.

   Times are absolute (performance.now() ms), the same clock as a bar's
   `begin`, so a seek uses the current timing, edits included.
   gsap  — seeks each tween's root (the ancestor on the global timeline):
           children of an ordinary timeline only render through it, and
           the root resumes in place. Kept handles still work after a
           finished tween has left the global timeline.
   waapi — pause() and currentTime; currentTime 0 is the start of the
           delay phase, hence begin - delay.
   track() rows are not seekable and keep running.
   ──────────────────────────────────────────────────────────────────── */

import type { Bar, GsapAnim, GsapLike } from './capture';

/** The ancestor sitting on the global timeline (or detached from it once done). */
export function rootOf(tween: GsapAnim, gsap: GsapLike): GsapAnim {
	let r = tween;
	while (r.parent && r.parent !== (gsap.globalTimeline as unknown))
		r = r.parent;
	return r;
}

/** Where a tween starts moving (after its delay), in its root's time. */
function offsetInRoot(tween: GsapAnim, root: GsapAnim) {
	if (tween === root) return 0;
	let pos = tween.startTime();
	for (let p = tween.parent; p && p !== root; p = p.parent)
		pos = p.startTime() + pos / p.timeScale();
	return pos;
}

const clamp = (v: number, lo: number, hi: number) =>
	Math.min(hi, Math.max(lo, v));

type Entries = Iterable<[object, Bar]>;

function gsapRoots(entries: Entries, gsap: GsapLike | undefined) {
	const roots = new Map<GsapAnim, Bar & { key: GsapAnim }>();
	if (!gsap) return roots;
	for (const [key, bar] of entries) {
		if (bar.kind !== 'gsap') continue;
		const root = rootOf(key as GsapAnim, gsap);
		if (!roots.has(root)) roots.set(root, { ...bar, key: key as GsapAnim });
	}
	return roots;
}

/** Pause everything at absolute time `at` (before a bar → its start, after → its end). */
export function seekAll(
	entries: Entries,
	gsap: GsapLike | undefined,
	at: number
) {
	const list = [...entries];
	for (const [key, bar] of list) {
		if (!(key instanceof Animation)) continue;
		key.pause();
		key.currentTime = Math.max(
			0,
			(at - bar.begin + bar.delay) * (key.playbackRate || 1)
		);
	}
	gsapRoots(list, gsap).forEach((bar, root) => {
		const time =
			offsetInRoot(bar.key, root) +
			((at - bar.begin) / 1000) * root.timeScale();
		root.pause();
		root.totalTime(clamp(time, 0, root.totalDuration()));
	});
}

/** Resume everything from where seekAll left it, in sync. */
export function playAll(entries: Entries, gsap: GsapLike | undefined) {
	const list = [...entries];
	for (const [key] of list) {
		if (!(key instanceof Animation)) continue;
		// play() on a finished animation rewinds it; leave those at their end.
		const end = key.effect?.getComputedTiming().endTime;
		const t = key.currentTime;
		if (typeof end === 'number' && typeof t === 'number' && t >= end) continue;
		key.play();
	}
	gsapRoots(list, gsap).forEach((_, root) => {
		if (root.totalTime() < root.totalDuration()) root.play();
	});
}

/** Restart every root from its delay, and every Animation from 0. */
export function restartAll(entries: Entries, gsap: GsapLike | undefined) {
	const list = [...entries];
	for (const [key] of list) {
		if (!(key instanceof Animation)) continue;
		key.currentTime = 0;
		key.play();
	}
	gsapRoots(list, gsap).forEach((_, root) => root.restart(true));
}
