# Scroll Build V4 — Smoothness and stability refinements

- Replaced CSS-transition chasing with one time-based animation-frame loop and exponential easing, so cursor motion stays consistent across different refresh rates.
- Moved collaborator pointers and their labels to clear margins around selected elements. If no safe margin exists, the pointer is hidden rather than placed on top of text.
- Limited selection outlines to one per unique target to prevent duplicated frames from stacking when several collaborators work on the same element.
- Added visibility-aware target selection so cursors stay with the section nearest the centre of the viewport instead of jumping between sections during fast scrolling.
- Smoothed selection-frame resizing and snapped only when a large jump would leave a stale frame on another section.
- Changed build reveals to softer easing, shorter blur-free movement, and section-local stagger timing.
- Throttled the fallback visibility scan and made skipped-offscreen elements complete immediately. This prevents blank sections when someone scrolls quickly or jumps to an anchor.
- Preserved the Process section's existing four-stage scrollytelling and all original portfolio content and project interactions.
