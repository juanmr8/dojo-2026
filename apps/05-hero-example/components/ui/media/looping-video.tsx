"use client";

import { useEffect, useRef } from "react";

/**
 * LoopingVideo: a silent self-playing clip in a photograph's slot, with the reduced-motion guard CSS cannot give (WCAG 2.2.2).
 * `loading="eager"` (the first screen) keeps autoPlay in the server markup so it plays without JS and before hydration.
 * `loading="lazy"` (the default) drops autoPlay, which would override `preload` and fetch the whole file at load,
 * and starts playback from an IntersectionObserver one viewport ahead, so the clip is running before it scrolls in.
 * matchMedia, not Motion's useReducedMotion (null on first render); the listener stays so a mid-session change applies.
 * Stops at currentTime 0, the poster's frame. Sources are <source> children since a src attribute would win over them.
 */

export type LoopingVideoProps = {
  /** The clip, H.264 in MP4: the fallback everything can play (docs/media.md §videos). */
  src: string;
  /** Encodes to try before `src`, in order; `type` must be exact, e.g. `video/webm; codecs=av01.0.05M.08`. */
  alternates?: readonly { src: string; type: string }[];
  /** The first frame, as a still. Shown while the clip loads and when it is stopped. */
  poster: string;
  /** What is in the frame, in Swedish. The photograph's `alt`, for a video. */
  label: string;
  /** `metadata` for a clip below the fold; `auto` for one on the first screen. */
  preload?: "metadata" | "auto";
  /** `eager` autoplays from the markup (first screen); `lazy` waits until the clip is within a viewport of the screen. */
  loading?: "eager" | "lazy";
  className?: string;
};

/** How far ahead of the viewport a lazy clip starts: one viewport height, so playback is running when it arrives. */
const LAZY_ROOT_MARGIN = "100% 0px";

export function LoopingVideo({
  src,
  alternates,
  poster,
  label,
  preload = "metadata",
  loading = "lazy",
  className,
}: LoopingVideoProps) {
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const element = video.current;
    if (!element) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let near = loading === "eager";

    const sync = () => {
      if (reduced.matches) {
        element.pause();
        element.currentTime = 0;
        return;
      }
      if (!near) return;
      // iOS Safari only allows unprompted play() on a muted element; set the property, not just the attribute.
      element.muted = true;
      // Muted inline autoplay can still be declined; swallow the rejection rather than log an unhandled one.
      void element.play().catch(() => {});
    };

    sync();
    reduced.addEventListener("change", sync);

    if (near) return () => reduced.removeEventListener("change", sync);

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        near = true;
        observer.disconnect();
        sync();
      },
      { rootMargin: LAZY_ROOT_MARGIN },
    );
    observer.observe(element);

    return () => {
      observer.disconnect();
      reduced.removeEventListener("change", sync);
    };
  }, [loading]);

  return (
    <video
      ref={video}
      poster={poster}
      aria-label={label}
      autoPlay={loading === "eager"}
      loop
      muted
      playsInline
      // `metadata` holds off off-screen clips; the hero passes `auto` as it is the first screen.
      preload={preload}
      className={className}
    >
      {alternates?.map((alternate) => (
        <source key={alternate.src} src={alternate.src} type={alternate.type} />
      ))}
      <source src={src} type="video/mp4" />
    </video>
  );
}
