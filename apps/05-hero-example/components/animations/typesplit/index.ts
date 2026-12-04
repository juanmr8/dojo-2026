/* One import for a text effect: the root, its contracts, the drivers
   and the effects catalogue. Pieces import from '@/components/animations/typesplit'. */

export { TypeSplit, type TypeSplitProps } from "@/components/animations/typesplit/typesplit";
export { isRichText, richWords, type Wrap } from "@/components/animations/typesplit/rich";
export { useTargets } from "@/components/animations/typesplit/use-targets";
export { TypeSplitContext, type Level } from "@/components/animations/typesplit/context";
export { DriverContext, useDriver, type Driver } from "@/components/animations/typesplit/driver";
export {
  TRANSITION_DEFAULTS,
  toTweenVars,
  useStable,
  type Transition,
  type TweenOverrides,
} from "@/components/animations/typesplit/transition";

export { InView, type InViewProps } from "@/components/animations/typesplit/drivers/in-view";
export { Scrub, type ScrubProps } from "@/components/animations/typesplit/drivers/scrub";

export {
  BlurIn,
  type BlurInProps,
  type BlurInVisuals,
} from "@/components/animations/typesplit/effects/blur-in";
export {
  MaskIn,
  type MaskInProps,
  type MaskInVisuals,
} from "@/components/animations/typesplit/effects/mask-in";
