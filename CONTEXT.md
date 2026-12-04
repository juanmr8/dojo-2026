# Dojo dev tools

The in-page tools (Timeline, Tuner, Tree, mini view) used to tune a piece's
motion before the values go back to the source.

## Language

**Row**:
One line in the Timeline: an element and the animations that play on it.
An element's Row is its own; the elements inside it keep their own Rows.
_Avoid_: Track, layer

**Tree**:
The panel listing the piece's components and HTML elements as they nest,
from which any element can be added to the Timeline as a Row.
_Avoid_: Layers, elements panel, component panel

**New animation**:
An animation created in the dev tools on an element that has none in the
source; bringing it back means writing new code, not changing values.
_Avoid_: Added effect
