Import everything from '@/typesplit':

  import { TypeSplit, InView, Scrub, BlurIn, MaskIn } from '@/typesplit';

  <TypeSplit as='h1' text='…' split={['word']}>
    <InView start='top 85%'><BlurIn duration={1.1} stagger={0.035} /></InView>
  </TypeSplit>

MaskIn rises each line out of its own mask and needs the root split
into lines: <TypeSplit text='…' split={['line', 'word']}><MaskIn /></TypeSplit>

`text` takes rich text too: strings with inline elements (a, strong,
em, span…, or any element with href, like <Link>). Each element is
rebuilt around its words per line, so a link keeps splitting.
Check first with isRichText(node); false (icon, <br>, a component)
means reveal that node whole. A component's output goes in as a call,
text={InlineText({…})}, never as <InlineText/> (rich.ts).

A new effect: a headless component next to effects/blur-in.tsx that
calls useTargets(level), builds a paused GSAP timeline and hands it
to useDriver().attach(). Tests need vitest + jsdom + Testing Library
(piece 02's package.json and vitest.config.mts are the setup).
