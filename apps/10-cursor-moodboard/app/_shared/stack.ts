/* The eased stack — per-tile state for a stateless lattice. Each tile
   the page is showing keeps an eased scale by cell id; the drawn scale
   approaches the tile's target (`up` while growing, `down` while
   shrinking) and alpha follows the drawn scale. The Map's insertion
   order is the birth order and the draw order: a newer tile sits above
   an older one and never moves in the stack while it lives; one that
   leaves and comes back is re-inserted, on top. The eased value is a
   scale for the photo pages; type eases its cells' opacity through the
   same rules. */

import type { Tile } from './lattice';

export type StackRules<T extends Tile = Tile> = {
	/** Per-frame blend toward a larger and a smaller target. */
	up: number;
	down: number;
	/** Starting scale of a tile not yet in the stack, or null to skip it. */
	enter: (tile: T) => number | null;
	/** Whether a tile leaves after this frame's step. */
	leave: (tile: T, scale: number) => boolean;
	alpha: (scale: number) => number;
};

/** Generic over the tile type, so a page that hangs its own fields on
    a tile gets them back from `each`. */
export function createStack<T extends Tile = Tile>() {
	const alive = new Map<string, { scale: number; tile: T | null }>();

	/** Ease the first `count` tiles of `pool`; drop the ones gone this frame. */
	const step = (pool: readonly T[], count: number, rules: StackRules<T>) => {
		for (const entry of alive.values()) entry.tile = null;
		for (let n = 0; n < count; n++) {
			const tile = pool[n];
			if (!tile) continue;
			const entry = alive.get(tile.id);
			const from = entry?.scale ?? rules.enter(tile);
			if (from === null) continue;
			const rate = tile.target > from ? rules.up : rules.down;
			const scale = from + (tile.target - from) * rate;
			if (rules.leave(tile, scale)) continue;
			tile.scale = scale;
			tile.alpha = rules.alpha(scale);
			if (entry) {
				entry.scale = scale;
				entry.tile = tile;
			} else alive.set(tile.id, { scale, tile });
		}
		for (const [id, entry] of alive) if (!entry.tile) alive.delete(id);
	};

	/** The live tiles, oldest first. */
	const each = (draw: (tile: T) => void) => {
		for (const { tile } of alive.values()) if (tile) draw(tile);
	};

	return { step, each };
}
