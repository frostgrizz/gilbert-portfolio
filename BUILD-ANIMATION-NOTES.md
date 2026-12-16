# Scroll Build V5 notes

- Restores the V3 scroll-triggered build choreography and section timing.
- Keeps the existing process-section four-stage scroll sequence.
- Uses direct geometry updates for selection frames so they do not lag behind elements while scrolling.
- Uses a short, critically damped spring for cursor pointers; no repeatedly restarted long CSS transform transition.
- Places pointer and name labels outside the selected element. If no safe outside edge exists in the viewport, the pointer is hidden instead of covering text.
- Maintains the decorative layer as `pointer-events: none` so it cannot interfere with links, buttons, or the draggable lanyard.
