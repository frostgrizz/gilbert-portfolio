# Scroll Build V3 — What changed

- Added the missing `#process` section to the scroll-build targets. The process section shown in the supplied screen recording is now part of the build sequence.
- Connected four collaborative cursors to the existing four-stage Process scrollytelling animation. They follow the title, process nodes, stage readout, and live/code preview as the visitor scrolls through the pinned section.
- Kept the existing page content, visual design, project pages, lanyard interaction, opening sequence, SEO metadata, sitemap, and robots file.
- Added a fail-safe: content stays visible by default. The pending/hidden state is only applied after the build observer and scroll fallback are installed.
- Removed browser pointer/reduced-motion checks that caused the collaborator layer to exit before it could mount on some desktop setups.
- Mobile still avoids the large cursor overlay; the content and standard responsive layout remain available.

The new interaction is additive. `script.js` and the original Process scrollytelling logic are preserved.
