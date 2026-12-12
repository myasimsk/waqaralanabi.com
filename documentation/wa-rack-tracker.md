# THE WA RACK · Development tracker

## Phase 1 interactive prototype

[Open the prototype](https://waqar-al-anabi-preview.pages.dev/rack/). The prototype uses its own markup, styles, JavaScript and synthetic media. Preview is noindex. The storefront and Control Room retain their existing entry points.

| Scope | Implementation |
| --- | --- |
| Browse | Drag, swipe or scroll the diagonal rail. Previous and Next are also available. Arrow keys browse, Home and End jump to the first and last pieces, and Escape returns from inspection. |
| Inspect | Select a garment to bring it forward. Show back and Show front turn between matching image faces. Colour and size choices stay local to the current visit. |
| Device layout | Desktop showroom with a side panel, mobile stacked composition and a shorter landscape rail. Theme preference is separate from the storefront. Reduced motion stops transitions. |
| Media | Three fictional garment designs with generated front/back cutouts as transparent WebP. Colour alternates use filters. The header uses the existing WA artwork. |
| Commercial state | The page uses local demonstration options. There are no catalogue, checkout, wishlist, Admin or database requests. |

### Technical decision

CSS transforms project static photographic cutouts onto a diagonal rail. JavaScript computes position, scale, tilt and layering for three pieces, with pointer movement batched to an animation frame. CSS 3D transforms turn two mapped faces. This uses photographic texture and lighting with a small dependency-free runtime. Three.js and WebGL would allow volumetric turning, dynamic light and consistent parallax, with additional geometry, material, GPU and context-recovery work. Re-evaluate if continuous angles are approved. The current turn visually flips two cutouts and cannot show side seams.

### Approved photography needed for integration

Capture consistent front and back frames on the same hanger, with matched garment scale, centre and hook position. Use a locked camera and identical soft lighting across colourways. Deliver colour-accurate originals plus clean alpha masks and responsive WebP exports. Capture side profiles or a calibrated turntable sequence if continuous viewing is approved. Verify real colour, fit, descriptions and approved crop before publication.

### Integration boundary

Current records use local IDs and explicit demo options. After owner approval, a catalogue adapter can supply real product and variant IDs, authoritative availability and media. Wishlist and bag can be connected through the existing storefront entry points. Control Room curation needs separately approved rail position and media metadata.

### Verification scope

CI covers desktop, small phone, phone and landscape in Chromium, Firefox and Linux WebKit, both themes, reduced motion, selection, face switching, colour/size, mouse drag, synthetic touch pointer swipes, wheel and keyboard. The garment payload has a 750 KB budget. Desktop and phone screenshots are captured as CI artifacts. Native iPhone and Android gesture feel, touch latency and photography approval remain owner checks.

### Phase 1 verification · 11 December 2026

- Tested application checkpoint fddb122. All three jobs passed in [run 48838808735](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48838808735). The 24 fixture configurations cover four viewport profiles and two themes in each engine. Native mouse drag and wheel ran on desktop. Touch profiles use synthetic pointer sequences.
- [Screenshot archive](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48838808735/artifacts/16553346145) contains desktop and phone in both themes, in browse and selected states.
- The six garment images total 114,870 bytes. The Rack HTML, CSS, JavaScript and imagery total 134,091 bytes before compression, excluding shared brand assets. The fixture verified local requests and zero commerce requests. These are payload and functional checks. Field animation performance remains unmeasured.
- The hosted Rack route returned HTTP 200 with noindex. The delivered HTML, CSS, JavaScript and six images matched the prototype, including the updated rail alignment script. The existing storefront and Control Room HTML matched their Master QA bytes on the hosted preview. The only application changes are under rack/. GitHub main remains at ca669b6.
- The phase awaits owner prototype approval. Native device gestures and final photography are still open. Full catalogue and commerce integration require separate approval.

## Phase 2 · Continuous browsing and showroom review

**Status on 12 December 2026** — available for owner visual and physical-device approval. [Hosted Rack](https://waqar-al-anabi-preview.pages.dev/rack/) · [tested application af6ebba](https://github.com/myasimsk/waqaralanabi.com/commit/af6ebbae027a88d014f0fd5cbd84abba8370e7fd).

The rail tracks a continuous position across six fictional pieces. The nearest hanger sets the title, description, counter, colours and available sizes during the drag. Release velocity projects the snap destination. Holding still, cancelling a pointer or enabling reduced motion prevents a fling. Each garment remembers its colour and size during the visit. Horizontal browsing uses pointer capture on the original touch target and permits vertical scrolling. Arrows, wheel, keyboard and inspection controls remain available.

The opening view places the Studio Shirt between neighbours. All hooks follow one rail slope. The cream architectural room and charcoal gallery use the same WebP background. Portrait puts swatches, sizes and inspection directly below the rail. Short landscape moves the controls beside it. The desktop composition keeps details below the garments. The original brand assets are shared with the storefront.

### Evidence

- The earlier [WebKit failure](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48870025509/job/150283681552) occurred at the fast-release assertion. The After Hours Crew remained selected after a 0.45-pitch flick. The test sent down, move and release in separate driver round trips, leaving the gesture speed and release timing uncontrolled. The replacement dispatches the same sub-midpoint flick in one browser task, asserts actual drag state, then checks that momentum crosses the midpoint. Reduced motion must stay on the original piece. The application's stationary-release protection remains in effect.
- [Browser regression run](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48925186779) covers 24 configurations: Chromium, Firefox and Linux WebKit, four viewport profiles, two themes. The suite exercises mid-drag geometry and product updates, multiple pieces per gesture, saved Sand colour, a held release, a quick flick, snap, cancellation and recovery, mouse drag, horizontal wheel, inspection, face switching, keyboard and reduced motion. Chromium also exercises browser-dispatched touch swiping and actual document scrolling on a scrollable fixture.
- [Phase 1 screenshots](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48838808735/artifacts/16553346145) and [Phase 2 screenshots](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48925186779/artifacts/16594972062) include desktop and mobile, both themes, browsing and inspection.
- Hosted Rack HTML, CSS, JavaScript and all 13 WebP files matched the tested files byte for byte. The existing hosted storefront HTML also matched its repository copy. Rack-specific HTML, CSS, JavaScript and media total 297,136 bytes before transfer compression. The fixture checks for unintended API requests. Browser tests use a local HTTP fixture.
- Native iPhone and Android touch feel, Safari toolbar changes, device frame pacing and visual approval remain open. Colour filters are illustrative and rotation uses two image faces. Approved product photography and separate integration approval are prerequisites for commercial use.
