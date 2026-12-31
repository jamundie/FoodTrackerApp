## TDR-042: Lock Navigation During Photo Analysis

**Date**: 2026-12-31
**Status**: Accepted

**Context**: AI photo analysis fills the meal form when it returns. Saving, clearing or changing the photo meanwhile let the results land in an empty or unrelated form.

**Decision**: While analysis runs, the Food tab disables Add, Replace and Remove, and `useLockNavigation` dims the tab bar, refuses tab presses (`lockableTabListeners` on the tab navigator) and swallows Android back. The request times out after 60 s so the screen cannot stay locked. Alternatives: discard stale results and leave the UI free (the user never learns why nothing appeared); a blocking modal (hides the form being filled); a shared context read by the tab layout (more wiring for the same effect).

**Consequences**: The user waits for analysis to finish or fail. The lock is a module-level flag, so only one screen should use it at a time. `pointerEvents: 'none'` on `tabBarStyle` was tried first and does not work: the tab bar sets that prop itself.
