# Reference: cursor moodboard (Telescope landing)

`reference.mp4` is a 3.8 s screen capture (1280×664, 60 fps) of the
effect to recreate. `frames.jpg` is a contact sheet; `g00N.jpg` are
single frames at 10 fps from 0.3 s on.

What happens:

- Static page: warm off-white background (#f4f3ef-ish), centred
  headline "Be among the first to try Telescope" in a geometric sans
  (two lines, ~40px), a small black pill button "SIGN UP" below it, a
  floating white nav bar at the bottom ("Telescope" wordmark, LOGIN,
  lime "SIGN UP" pill), "CURRENTLY IN BETA" in tiny mono at both sides.
- On mouse move, a **cluster of ~10 photos** appears around the
  cursor: one or two large (~170–200px), three or four medium
  (~80–120px), the rest tiny (~20–40px) scattered further out.
  Mixed orientations, slightly overlapping, no rotation.
- The cluster **follows the cursor with lag** (the big ones close, the
  small ones trailing a bit more), reading as a loose moodboard
  dragged behind the pointer.
- As the pointer travels, the cluster **swaps for a fresh set** of
  photos (new images, new layout) rather than persisting; the old set
  scales/fades out quickly, the new one pops in. When the pointer
  stops, the cluster settles and fades away.
- The cluster sits above the page content (z-index above headline).

Assets: 20 free stock photos in `public/images/01.jpg` … `20.jpg`.
