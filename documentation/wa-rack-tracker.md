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
