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

## Phase 2.1 · Integrated homepage hero

The [isolated homepage preview](https://waqar-al-anabi-preview.pages.dev/rack/) awaits owner visual approval. The regular homepage, country selector and commerce code remain at their existing entry points. The Rack uses the existing announcement, logo, menu, bottom navigation, theme preference, typefaces, storefront styles, PEOPLE NOT TRENDS ticker, collection tiles, lookbook, story, shopping help, newsletter heading and footer. Shop, search, bag and newsletter activity lead to the existing storefront. The preview renders the collection as a storefront link and uses fictional Rack data without loading the storefront commerce scripts or API.

The first reference informed the relatively shallow rail, full-size foreground garment, restrained overlap, and product details that share the scene. The second informed the sequence from interactive hero to WA's existing editorial sections through native scrolling. The existing six garment pairs and showroom image were reused. A new local data module supplies demo prices in PKR, descriptions and options. Tapping or choosing Explore piece keeps inspection inside the scene, and selected options are retained during the visit. Screen-reader status updates after a snap. Horizontal trackpad input moves the Rack and vertical wheel input scrolls the page.

### Owner review

- On iPhone, swipe slowly and quickly from a garment. Check the price, colours and sizes as the active piece changes. Select Sand and XL on the Studio Shirt, browse away and return. Start the next gesture before the Rack settles.
- Scroll vertically and diagonally from a garment and from the controls. The page should naturally reveal the existing collection tiles, lookbook and story. Try short landscape, the Safari toolbar expanded and collapsed, and both themes.
- On a computer try a horizontal trackpad swipe, a vertical wheel movement, mouse drag, Tab and arrow keys, and front/back inspection. Check that the garments look anchored to the rail.
- The mobile run uses browser touch profiles. Native iPhone and Android feel, VoiceOver, Safari toolbar changes and real-device frame pacing remain owner checks. The garment photographs are paired faces with sample tinting. Actual catalogue data, colour-accurate launch photography and commercial integration remain a separate approval.

### Performance

Rack-specific HTML, CSS, JavaScript and all 13 WebPs are 314,858 bytes before transfer compression, including 275,434 bytes of unchanged imagery. The route also uses 263,521 raw bytes of shared storefront CSS and the existing logo and fonts. Existing campaign backgrounds are requested as the lookbook approaches the viewport. The initial garment front is prioritised and the remaining small garment images are decoded asynchronously. Geometry is tracked through ResizeObserver, visual updates are batched in requestAnimationFrame, and product content updates when the nearest hanger changes. One remote cache-busted sample returned the Rack HTML at 4.94 s TTFB. This is one network observation, and neither animation frame rate nor physical device performance was measured.

### Verified release · 12 December 2026

- Tested application [b51ee3c](https://github.com/myasimsk/waqaralanabi.com/commit/b51ee3c8ca60985499e2316533b66f3d19445f0a). [Run 48934371161](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48934371161) passed in Chromium, Firefox and Linux WebKit. Each job ran 20 configurations across 320, 375, 390, 430, 667, 768, 844, 1024, 1440 and 1920 CSS pixels with both themes, for 60 configurations total.
- The fixture covers continuous drag, product information updates before release, multi-garment browsing, saved Sand and XL, momentum and held release, cancellation and interruption, keyboard, inspection, reduced motion, control geometry, and no horizontal overflow. It exercised Chromium browser-dispatched touch and native page scroll, WebKit phone-style pointer events, and mouse and wheel on desktop. The main hosted customer-acceptance workflow was skipped by its existing path scope.
- [Before images](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48925186779/artifacts/16594972062) and [after images](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48934371161/artifacts/16598643721) capture desktop, phone portrait, landscape, both themes, inspection and scroll into collection sections.
- Cloudflare Pages returned HTTP 200 with `X-Robots-Tag: noindex, nofollow`. The hosted Rack HTML, four CSS and JS assets and the 13 WebPs matched the tested bytes. A hosted Chrome drag changed Studio Shirt at PKR 6,200 to After Hours Crew at PKR 5,900 and a vertical scroll from the rail revealed the collection tiles. The live storefront HTML and JavaScript matched the corresponding existing files. The GitHub comparison from 33ce8f9 limits application changes to /rack/. Main remains ca669b6.

## Phase 2.2 · Visual refinement

### Visual improvement register

| Surface | Previous presentation | Phase 2.2 design |
| --- | --- | --- |
| Announcement, header and logo | The country, bag and theme cluster competed with the announcement's wide letter spacing. | Tighter announcement tracking, a restrained divider and visible keyboard focus. Original logo, country switch and navigation structure. |
| Hamburger and bottom navigation | Compact dropdown links and a translucent bar competed with the garment scene. | Minimum 44px menu rows and a solid storefront surface behind the bottom navigation. |
| Rack composition | A photographic room competed with the garment; the steep rail pushed neighbours away from the active piece. | Flat bone and charcoal studio grounds, shallower steel rail, higher attachment line and larger pieces, with restrained edges and shadows. |
| Rack selection | The deck became faint in inspection. | Neighbours retain stronger tonal presence. The garment name, sample price, choices and front/back controls sit in the integrated hero. |
| Ticker | Tight transition after a busy hero. | A narrow burgundy transition with lime marks and more vertical breathing room. |
| Menswear and Womenswear | Overview tiles read like short launch banners with constrained image framing. | Taller editorial crops, asymmetric vertical focal points and bottom-aligned titles that work independently of the image's highlights. |
| Product discovery and cards | Collection jump link with a mostly empty section. | Three sample cards using the existing cutouts, a consistent 4:5 photo frame and visible names, colours and prices. The cards are exhibits. The collection CTA opens the storefront shop. |
| Lookbook and campaign | Tall headlines could dominate smaller crops. | Scale headline typography to the frame, leave more photo visible and place calls to action on a consistently legible cream ground. |
| Brand story | Small centred heading and paragraph. | A burgundy editorial spread with the original PEOPLE NOT TRENDS statement paired with the existing brand copy. |
| Shopping help | Broad whitespace made the transition feel abrupt. | Tighter sectional rhythm and taller FAQ summaries. |
| Newsletter | Centred heading and an isolated action. | Responsive editorial row with useful supporting copy. Sign-up opens the storefront. |
| Footer | Dense link groups. | More room between columns and links, with existing policy text and support destinations. |

The owner's iPhone recording shows the earlier standalone presentation with duplicated product naming and details under the Rack. Its header, opening garment and hero structure differ from the verified Phase 2.1 deployment. Video 1 informed the neutral stage and shallow rack with a front-facing hero garment. Video 2 informed the progression from hero through existing editorial content using native scrolling.

### Wider storefront recommendations for a later phase

| Surface | Observed or reviewed | Recommendation |
| --- | --- | --- |
| Product detail and gallery | Long names, varied campaign crops and layers of choice and fit information. The hosted Signature Polo options and existing product-page source were reviewed. | Establish a consistent product crop and reserve a single visual emphasis for colour, size and primary action. Keep delivery and fit information subordinate but reachable. |
| Search and filters | Header search, collection search, audience filters and three additional selectors share the discovery journey. | Give search a single entry emphasis and keep active filters, results count and clear/reset controls visually grouped on mobile. |
| Shopping bag | Drawer shows product metadata, subtotal, complimentary delivery and checkout guidance. | Place delivery guidance once near the subtotal and prioritise editable quantity, variant, price and primary checkout. |
| Checkout | Test-mode guidance and transaction details occupy the same modal. Existing markup and the opened preview state were reviewed. | Distinguish the preview notice, address fields, payment choice and summary through spacing and heading hierarchy. Preserve all existing policy, validation and security semantics. |
| WA Circle | Account panel exposes profile, orders and other account modules using its own denser styling. | Carry over type, focus and spacing tokens while preserving state, role boundaries and access to actions. A visual review of every authenticated state is still open. |

Native phone gesture feel, VoiceOver, browser toolbar behaviour, final campaign imagery and product photography remain part of owner review. Catalogue and commercial integration are separate approvals.

### Performance and deployment evidence

- Rack-specific initial HTML, CSS, JavaScript and 12 garment images total 288,285 bytes before transfer compression, 26,573 bytes below Phase 2.1. The route omits the 31,926-byte showroom background request and reuses the same garment URLs for the lazy sample card images. The shared storefront CSS and offsite fonts are additional. Campaign imagery remains third-party.
- Hosted HTML returned HTTP 200 with `X-Robots-Tag: noindex, nofollow`. The hosted HTML, Rack CSS and interaction script matched the tested bytes and the regular homepage HTML matched its baseline. A single cache-busted HTML request measured 5.63 s to first byte. That observation is network-specific and gives no evidence about interaction frame rate on a physical phone.
- Hosted Chrome drag changed the Studio Shirt at PKR 6,200 to the After Hours Crew at PKR 5,900. The collection link scrolled to the editorial continuation. The fixture separately exercises actual vertical wheel and Chromium touch scrolling.
- [Side-by-side source captures](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48940909029/artifacts/16602417298) contain the complete Phase 2.1 and 2.2 pages at 1440, 768 and 390 CSS pixels in light and dark. Additional screenshots cover the hero, inspection, scroll transition and landscape.
- Tested application [7f27e41](https://github.com/myasimsk/waqaralanabi.com/commit/7f27e41cb8269879b6d9928153f2af49f6371b37). [Run 48940909029](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48940909029) passed all 60 combinations across Chromium, Firefox and Linux WebKit. The regular hosted customer acceptance workflow was skipped by its existing scope. The comparison against 698918e limits application edits to the isolated Rack route.
- Desktop hosted review included the regular storefront catalogue, the Signature Polo options, bag, test checkout entry and WA Circle account panel. The full mobile/tablet comparisons show the isolated Rack homepage preview. A separate multidevice visual audit of every regular-storefront theme and signed-in workflow remains open.

## Phase 2.3 · Premium Gen-Z design system

### Recording and reference review

The 40-second iPhone recording starts on the isolated Rack, where it shows front/back inspection, the trouser hem, the blue arrow glyph and the green ticker symbols. It switches to the regular storefront when category tabs, filters, missing-photo cards and Wide-Leg Trousers appear. The pre-edit hosted Rack HTML matched the Phase 2.2 source. Video 1 informed the front-facing active piece, compressed side silhouettes and integrated product typography. Video 2 guided the natural vertical progression into editorial sections.

### Issue and improvement register

| Surface | Observed issue | Phase 2.3 response |
| --- | --- | --- |
| Rail and hangers | Tall pieces clipped in inspection and hook placement used one offset for every cutout. | Measured hook centres, hook tops and hems for both views of all six pieces. The projection now aligns the hook to the rail and calculates scale from clearance below it, including in inspection. Steel profile, supports and shadows were restrained. |
| Motion | The earlier swing stopped immediately at release and nearby cutouts competed with the hero. | Neighbours turn and recede more gradually with distance, while swing decays during the existing snap. Direct drag, velocity projection, stationary release and vertical scrolling retain their previous behaviour. |
| Hero type and options | Demo controls read as an independent block and selected sizes were easy to miss. | A compact editorial name and price, lower-weight sample marking, a stronger selected-size treatment and the existing natural order. The campaign line NOT MADE TO FOLLOW returns in the hero. |
| Navigation and ticker | Small icon weights, unintentional arrow emoji and green ticker symbols. | One inline SVG interface set, matching bag, theme, search and account icons, and CSS-cut lime diamonds on the burgundy ticker. Prototype bag and WA Circle controls lead to the existing storefront to use those features. |
| Category editorial | Two tight phone-width photos competed with each other and cropped important parts of the imagery. | Full-width stacked phone compositions and paired editorial crops at wider widths. Real collection destinations are carried over. |
| Discovery | Several full-width filter rows dominated the recording and missing-photo cards reduced scanability. | A compact category strip, collapsible filter and sort controls, active-filter indicator, count and reset. Three synthetic cards preview the hierarchy and a recoverable no-results state. |
| Sample product detail | Real-product recording showed competing details, options and actions. | Gallery-led, keyboard-dismissible sample dialog, 16px controls, natural size ordering, visible price and an explicit transition to the storefront. It uses the same cutout assets and synthetic choices. |
| Campaign and story | Small lookbook frames and heavy decorative elements made the handoff feel crowded. | Deliberate card peek on mobile, consistently legible actions, and campaign type and lime accents bridged into PEOPLE NOT TRENDS. |
| Help, newsletter and footer | Lower-site typography and controls felt less considered than the hero, and the footer logo needed contrast. | More legible FAQ rows, an editorial newsletter action, restrained policy link accents and the existing white WA logo on the dark footer. |

### Later storefront integration recommendations

- Carry the SVG set and control tokens into existing navigation while binding the real bag count and direct WA Circle entry to the current customer UI. Verify country, search, bag and account at the smallest widths.
- Use the existing search, colour, size, category and sorting state as the single source of truth when adding the collapsible filters. Keep active filters visible when the panel is closed and preserve empty-state reset and unavailable-combination behaviour.
- Extend the sample gallery hierarchy to dedicated pages and the product modal. Keep product photography and textual fallback dimensions consistent. Sort sizes using an explicit apparel order with a stable fallback for other size labels. Preserve variant validation, wishlist and cart wiring.
- For bag and checkout, adopt the preview typography and control sizing while keeping quantity and price visible beside their item and reserving separate visual emphasis for payment choices and test status. Keep native scroll inside short drawers.
- For WA Circle, align signed-out and signed-in heading, focus and button tokens. Review tab wrap and density using existing fixture data with no change to access, sessions or customer APIs.
- The iPhone recording shows an apparent scale change and content moving out of view. A recording alone cannot distinguish manual pinch, input-focus magnification and layout overflow. The fixture records layout width, document scroll width and viewport scale. The proposed inputs use 16px text and preserve browser zoom. Confirm the original gesture with mobile Safari's toolbar in both states and a physical pinch/keyboard test before integration.
- The cutouts retain the lighting, original folds and hanger optics of their source images. True depth and consistent shadows across the range need matched front/back and side photographs of actual garments on a consistent hanger. Official product photos and catalogue integration are still pending approval.

### Asset and responsive evidence

- Reused the six existing front/back image pairs. The page adds a small vector icon set in its markup and a dependency-free collection module. The combined Rack HTML, scripts, stylesheet and twelve garment WebPs total 309,195 raw bytes. Phase 2.2 used 288,285 bytes by the same measure. The 20,910-byte increase is markup, CSS and JS. Shared storefront styles total 263,521 raw bytes. Font delivery and editorial photography are separate from these totals.
- Three requests per route from the review environment measured Rack TTFB at 4.58–6.03 seconds (median 5.73 seconds) and regular storefront TTFB at 4.77–5.68 seconds (median 4.95 seconds). These figures include the review network and hosting path. They do not measure application paint time or native gesture performance. Visible garment fronts reuse existing URLs and campaign imagery loads near its section.
- The isolated samples keep browser zoom enabled, use 16px form inputs and exercise full-length trouser framing while the garment is inspected. Regular-storefront evidence uses the real page files with local synthetic product data in Chromium phone and tablet profiles. The fixture never makes customer or checkout writes. Real customer states, native Safari input magnification and physical-device performance remain outside this evidence.
- The regular-storefront captures at 390px and 768px covered header search, filters, dedicated product, bag drawer, checkout and WA Circle sign-in in both themes. All 24 reported a viewport scale of 1 and document width equal to the viewport. The deliberately shuffled fixture exposed M, XL, S, L on the existing product page. The proposed detail preview presents S, M, L, XL. The dark regular collection showed a light missing-photo block against a dark grid. A theme-aware, fixed-aspect fallback remains a later integration change.
- Hosted Chrome verified the sample trouser dialog, its back view and that both dark-mode category image URLs are set as backgrounds. The deployed HTML, Rack styles, Rack and collection modules and preview shell matched the checked files. The regular hosted homepage and storefront script matched their original bytes. The Rack returned HTTP 200 with `X-Robots-Tag: noindex, nofollow`.
- Tested application [fc61110](https://github.com/myasimsk/waqaralanabi.com/commit/fc61110f0d94e313e8b60cce8cccefe5043a9661). [Application regression run](https://github.com/myasimsk/waqaralanabi.com/actions/runs/49001402458) passed Chromium, Firefox and Linux WebKit over 60 profile/theme combinations. It covers existing gestures and keyboard operation, the inspected trouser hem, compact filters, sample detail focus return and size order. The QA-only successor [c1e7d7c](https://github.com/myasimsk/waqaralanabi.com/commit/c1e7d7caf1546575d1012956b4c7484a971259a5) waits for the rendered sign-in form before capturing WA Circle.
- [Phase 2.2 and 2.3 visual comparisons](https://github.com/myasimsk/waqaralanabi.com/actions/runs/49001402458/artifacts/16627873771) contain full pages at 390, 768 and 1440 CSS pixels in light and dark, plus separate portrait and landscape hero, scroll and sample product captures. [Regular storefront visual audit](https://github.com/myasimsk/waqaralanabi.com/actions/runs/49001477929/artifacts/16628550764) contains the 24 signed-out synthetic fixture images for phone and tablet. The audit reviewed presentation and geometry and did not place an order.
- The UI remains an isolated Phase 2.3 design awaiting owner approval. Matched brand photography, native iPhone review and commercial integration remain separate follow-up decisions.

## Phase 2.4 · Signature creative experience

### Creative review

The owner’s 23-second iPhone recording shows the isolated Phase 2.3 Rack with the six-sample rail, swatches, sample collection and preview footer. The first screen makes the rail and product information read as separate pieces. The edge silhouettes compress hard, the selection band is small, and the movement into identically weighted category tiles reads like a succession of panels. Three sample cards leave a single half-width block on mobile. The original Video 1 reference informed the rail’s continuous travel and garment selection as the main interaction. Video 2 informed the uninterrupted vertical scroll from the hero.

| Direction | Strength | Trade-off |
| --- | --- | --- |
| A · Luxury editorial | Photography and large publication-style type build a coherent journey with native scrolling and few requests. | An editorial alone could make the signature Rack feel secondary. |
| B · Immersive showroom | A tangible rail, convincing overlaps and an inspection gesture give the shop its own interaction. | A full 3D scene adds weight and needs matched photography or real garment models. |
| C · Experimental Gen-Z | Dramatic display type, a moving statement and intentional asymmetric sections express WA’s attitude. | Excess motion or dense graphics would make it harder to shop on a phone. |

Phase 2.4 combines A’s image-led sequence, B’s tangible garment interaction and C’s editorial type. Reference study used COS and Fear of God for campaign-to-shop direction, Zara and Acne Studios for short navigation, and Jacquemus and ADERERROR for a campaign voice with its own presentation. The inspiration is in visual hierarchy and pacing. The imagery, layout and implementation are specific to WA. [COS](https://www.cos.com/en-us/campaign/spring-summer-2026-womenswear) · [Fear of God](https://fearofgod.com/) · [Zara](https://www.zara.com/) · [Acne Studios](https://www.acnestudios.com/) · [Jacquemus](https://www.jacquemus.com/) · [ADERERROR](https://adererror.com/)

### Changes in the preview

- The masthead and rail share a single first screen. The shallow rail, broader side silhouettes and more gradual depth changes keep the neighbouring garments legible. Inspected hems are still calculated from the actual sample image bounds.
- The caption area puts name and price on one line when space permits and provides an underline selected-size state and smaller inspection controls. Horizontal gesture handling, normal page scroll, reduced motion, focus and touch target checks remain part of the browser suite.
- The burgundy statement leads from the Rack into a new campaign spread and then menswear, womenswear, discovery and lookbook. The campaign is an original generated concept image, labelled on the page. It depicts fictional styling. Existing product sample WebPs were retained.
- The mobile collection lets an unpaired final sample span the row. The existing filter, no-results, sort, detail, colour, size and front/back behaviours remain available. The product view prioritises the gallery and uses the brand’s typography and simpler field boundaries.
- The existing logo, system icons, navigation destinations, newsletter destination and disclosure links remain on the preview. The wider storefront and commerce files are outside the patch.

### Approval and roadmap

1. Owner reviews Phase 2.4 on physical Safari with the toolbar expanded and collapsed, portrait and landscape, both themes, fast and slow swipes, vertical scrolling while touching the rail, focus/keyboard and front/back inspection.
2. Replace concept imagery and fictional garments with approved campaign and matched garment photography when available. The current front/back cutouts simulate perspective and colour and do not provide true side views, drape or colour accuracy.
3. Once the owner explicitly approves the creative direction, scope catalogue mapping, real product destinations and operational integration for the next phase.

### Performance and release verification

- The page still uses CSS, the browser’s native controls and the existing requestAnimationFrame gesture renderer. The new 63,856-byte WebP is below the fold and marked lazy. Raw Rack HTML, CSS, JS and existing garment imagery total 316,112 bytes before compression, up 6,917 bytes from Phase 2.3. Including the new campaign asset, the local total is 379,968 bytes. This excludes shared styles, fonts and third-party editorial images.
- Three review-environment requests per route measured 5.59–8.13 seconds to first byte for /rack/ and 5.62–8.03 seconds for the regular homepage. Most of the elapsed time on Rack requests was already present before libcurl’s pretransfer milestone (5.46–7.74 seconds), while transfer of the HTML after the first byte took under 0.05 seconds. This points to delay in the measurement path before browser rendering. The sample cannot apportion that delay between gateway, proxy and hosting, and does not measure physical-device rendering or gesture performance.
- Cloudflare served the revised Rack HTML, CSS, interaction script and campaign image byte for byte, and the regular homepage matched its existing file. The Rack returned HTTP 200 with noindex. In the hosted browser, the campaign anchor reached the new spread and its image decoded at 1,100 pixels wide.
- [Run 49143867956](https://github.com/myasimsk/waqaralanabi.com/actions/runs/49143867956) passed Chromium, Firefox, Linux WebKit and the separate regular-storefront visual fixture. The Rack ran 60 browser, viewport and theme combinations. The test waits for native dialog Escape closure and restored focus. Tested application [1d1f6f6](https://github.com/myasimsk/waqaralanabi.com/commit/1d1f6f6df85ce4bcc3e045626768749b8d40c2c1) and test-only successor [e08717d](https://github.com/myasimsk/waqaralanabi.com/commit/e08717de9a9507dd110a5342729cecac2ecd1049).
- [Full-page and interaction evidence](https://github.com/myasimsk/waqaralanabi.com/actions/runs/49143867956/artifacts/16687994952) compares Phase 2.3 and Phase 2.4 at phone, tablet and desktop sizes in both themes, with portrait, landscape, inspection, and the before/held/snapped drag frames. The verified deployment is the isolated preview on storefront-preview. Main remains ca669b6.

## Phase 2.6 · WA Signature

The owner approved the combined direction only. This replaces the earlier creative roadmap. The working [isolated Rack](https://waqar-al-anabi-preview.pages.dev/rack/) awaits physical iPhone review. No Phase 3 or commercial integration is authorised.

### From pilot to six pieces

- Tested only the Club Polo and Pleat Trouser first by substituting the two entries in the local fixture. Checked drag, Slate selection, inspection and reverse in Chromium at 375, 390, 768 and 1440 px with both themes at 390 and 1440. The reverse trouser cleared the lower edge by at least 13 CSS pixels. Compared with the approval boards, the shallow projected arc retains the front section of the Immersive suspension and leaves open access to each piece. Atelier supplies the sunlit plaster room. Typography, campaign framing and the portrait series carry the expressive direction without the red wall.
- Six independent buttons now track a suspended SVG tube. The same quadratic curve locates the hooks, suspension collars and curved metal. Existing hanger and trouser clip cutouts remain part of each garment. Inspection opens space on both sides. Two photographs crossfade without a fabricated 360-degree spin. A direct detail view retains the hero choices. Editorial and product images are synthetic samples. Filtered colours approximate a change and do not predict dye accuracy.
- The preview uses new empty studio plates and coordinated category and lookbook portraits, the original WA logo files, native scrolling and the existing interaction scheduler. No framework, backend, catalogue, payment, hosting or account changes.
- Regular store exception [7e15199](https://github.com/myasimsk/waqaralanabi.com/commit/7e151994a00a656db540ec9787882cf90e8ef66a) handles a failed card image once with the existing pending-photo SVG. The failed external reference still needs approved photography. Simulated 404 and unavailable-placeholder cases passed in the [visual fixture](https://github.com/myasimsk/waqaralanabi.com/actions/runs/49169893905). [All four backend workflow jobs](https://github.com/myasimsk/waqaralanabi.com/actions/runs/49169893889) passed. Regular homepage HTML stayed byte-identical.
- Initial [02d52a6 run](https://github.com/myasimsk/waqaralanabi.com/actions/runs/49170489782) exposed a WebKit frame between calculating the tube and placing the first hook. [c51b8a6](https://github.com/myasimsk/waqaralanabi.com/commit/c51b8a64e8edcd3e02f69e88fea4cc1baf7cb2fe) lays out both during ResizeObserver delivery. The two-pixel regression bound remains in force.

### Measurements and limitations

Three parallel fresh connections to the hosted Rack returned HTTP 200. Time to first byte was 4.508–4.528 s. Connection preparation through the measurement gateway took 4.303–4.306 s. Six subsequent requests on those connections took 36–92 ms to first byte. These are connection reuse samples, not Render wake measurements. No provider attribution or field speed improvement is established.

Four local headless Chromium 141 contexts at 390 × 844 with external fonts blocked recorded load at 82–152 ms and first Studio Shirt Element Timing render at 116–200 ms. Eight in-memory WebP blob decode requests for that front image took 6.7–9.2 ms each. Three separate synthetic touch drags measured 16.6–16.7 ms median per run from pointermove to a second animation callback, a scheduling proxy only. No device frame-rate claim. The Rack-specific HTML, styles, modules, 12 garment faces and active campaign and room assets total 559,290 bytes raw, excluding shared files and fonts. Room plates add 55,542 bytes. The 110,980-byte portrait sheet is requested when the editorial observer approaches the section.

### Verification and next decision

[Run 49170722293](https://github.com/myasimsk/waqaralanabi.com/actions/runs/49170722293) passed Chromium, Firefox, Linux WebKit and the separate regular-storefront visual fixture. Each Rack engine exercised 10 viewports in both themes, including the two landscape profiles. The separate hosted customer acceptance workflow was skipped. [Screenshot archive](https://github.com/myasimsk/waqaralanabi.com/actions/runs/49170722293/artifacts/16699559366) includes c2a7fb4 comparisons. Hosted Chrome on the first Signature deployment changed the shirt to the polo, showed PKR 4,900, switched to the back and Charcoal and returned to the shirt. After the resize fix the public route, HTML, Rack CSS, interaction and collection modules, studio and portrait WebPs and regular storefront script matched the local files. Cloudflare retained noindex.

1. On a physical iPhone in Safari, compare light and dark, portrait and landscape, toolbar open and collapsed. Check header, navigation, the longest hem and hand reach.
2. Try a slow swipe, hold before release, flick through several pieces, interrupt movement and scroll vertically starting on the garment. Check price, size and colour on return.
3. Inspect the reverse, open View details, change options, close and scroll through the campaign, filters, service and footer. Test zoom and reduced motion.
4. Await explicit visual and functional acceptance. Confirm colour-accurate production photography separately. Catalogue integration and Phase 3 still require a new instruction.

### Shoot handoff

Use the supplied WA Photography brief. Approve the polo and full-length trouser pilots first. Per colour, provide front, back, left and right three-quarter, texture and on-body fit. Lock camera, neutral lighting and scale. Include clean background, colour target, physical drop, hanger reference and transparent square masters. Record face-specific hook x, top y and hem y with canvas dimensions. Normalise to 512 units for garmentGeometry. Supply 512, 768 and 1024 px WebP derivatives. Use actual per-colour imagery in place of filters once approved. Check both backgrounds before accepting any replacement.

## Phase 2.7 — WA Signature · owner review pending

[Live preview](https://waqar-al-anabi-preview.pages.dev/rack/) · [Application 0e95997](https://github.com/myasimsk/waqaralanabi.com/commit/0e959971173194c2abbbf1e37ebfcfcfa5bb689c) · baseline 364db1c (c51b8a6 application). Only the isolated Rack, its browser fixture and its comparison workflow changed. No product, branding or infrastructure changes.

### From the 46-second iPhone recording to the working preview

| Recording | Observation | Phase 2.7 response |
| --- | --- | --- |
| 0–8 s | The shirt and neighbours stayed close through inspection. Six shortcuts and condensed labels competed with garment choices. | Immersive direction. A deeper rail and return arc, cable fittings and common curve coordinates keep the hooked images attached. Garments angle and cast shadows according to distance. Inspection increases the active drop within hem clearance, draws neighbours away and reverses smoothly. Swing damps on release. Face labels distinguish browsing, front and back. |
| First screen | Price and choices needed a clearer reading order. | Atelier direction. Retain warm stone and burgundy lighting, original logo and shared theme. Pair title and price, show the selected colour beside its label and use circular selected sizing. Reserve room for five navigation destinations, with story still reachable from the site. Short screens scroll naturally. |
| 8–18 s | Repetitive blocks after the rail. | Unconventional direction. Full-width NOT MADE TO FOLLOW poster, offset menswear and womenswear portraits and a staggered lookbook. Preserve natural vertical browsing. |
| 19–25 s | The regular shop has a different visual language when a category opens. | Expected route change. Keep the regular site intact pending approval. |
| 26–37 s | Third sample wasted space. The small centred dialog offered little room for inspection. | Paired front and reverse in an odd final mobile row when multiple results exist. Single results keep one image. Refined type, colour dots and compact filter summary. Full-height mobile study and split desktop gallery, scrollable zoom, view number, accessible options and close with focus restoration. |
| 38–46 s | Repeated cards and repeated policy destinations. | Burgundy PEOPLE NOT TRENDS spread leads to concise shopping assistance, newsletter link and grouped policy disclosures. |

### Verification and costs

[Run 49353497968](https://github.com/myasimsk/waqaralanabi.com/actions/runs/49353497968) passed all four jobs. Logs show 20 passes each in Chromium, Firefox and Linux WebKit plus the regular storefront visual fixture. Widths 320, 375, 390, 430, 667, 768, 844, 1024, 1440 and 1920 px in light and dark, including two short landscapes. Covers gesture direction, momentum, interruptions, options, keyboard, reduced motion, rail alignment, hem clearance, collection filtering and detail controls. Added assertions for five mobile destinations, odd-row reverse visibility, back-view status and zoom in/out. [CI screenshots](https://github.com/myasimsk/waqaralanabi.com/actions/runs/49353497968/artifacts/16789678310) compare both themes against 364db1c. The separate hosted customer acceptance workflow skipped. No commerce tests or hosted mutations.

Hosted HTML, Rack CSS, preview shell, Rack and collection modules matched the tested files. Regular homepage matched baseline. HTTP 200 with noindex, nofollow. Live desktop Chrome changed Studio Shirt to Club Polo (1 of 6), entered inspection, showed Back view, returned to rack, opened details, pressed Zoom + and restored focus to View details on close. The touch walkthrough is a local Chromium recording.

| Measurement | Phase 2.6 | Phase 2.7 |
| --- | ---: | ---: |
| Raw Rack HTML, styles, JS and active image set, excluding shared assets | 559,290 B | 571,226 B |
| Local load event | 151 ms | 139 ms |
| Active front image decoded from navigation start | 148 ms | 142 ms |
| First garment render via Element Timing | 192 ms | 180 ms |
| Pointer event to second animation callback | 16.7 ms | 16.6 ms |

Three alternating fresh 390 × 844 Chromium contexts per build, medians, local server, external fonts blocked, software rendering. Small differences are within timing noise. The callback interval does not measure physical touch latency. No new media or dependencies. Hosted HTML TTFB from this environment was 18.325 s fresh, 0.148 s reused and 4.486 s on a separate versioned request. Connection preparation consumed 17.974 s and 4.371 s on the fresh samples. These measurements cannot isolate provider delay or establish field performance.

### Acceptance and later rollout

1. Check on physical Safari in both themes with toolbars open and collapsed, including rotation, thumb reach, hem clearance on the trousers, pinch zoom and text enlargement.
2. Drag slowly, flick, interrupt, hold and scroll vertically from a garment. Inspect the back, change colour and size, return and check persistence. Zoom and pan a study and dismiss it. Check the campaign transition and final collection row.
3. The 512 px sample images include photographed hanger shapes. Zoom enlarges existing pixels. Physical drape, side views, accurate per-colour appearance and close fabric detail require the shoot handoff above. No continuous 360-degree view is implied.
4. After explicit acceptance and separate authorisation, extract shared type, colour, focus, icon and navigation rules. Apply to search and collection first, then product options and dedicated pages, then visual parity checks for bag, checkout and WA Circle. Preserve routes, stock validation and session boundaries. Recheck accessibility, customer journeys and both themes before switching any homepage. Phase 3 and catalogue integration remain unstarted.

## Phase 2.8 — a single suspended rail

[Open the isolated experience](https://waqar-al-anabi-preview.pages.dev/rack/). Owner visual approval remains open. The baseline is 97fc790, application 0e95997. Only the Rack HTML, CSS, gesture code, test and comparison workflow changed. No catalogue, shared shell, customer, admin, backend, commercial or brand files changed.

### Review and design decisions

The 23-01-43 physical recording runs 27.77 seconds. In the first 18 seconds the polo has a large empty side, the curved tubes compete with the hooks, the crew and field shirt pass as a single group, and the trousers scarcely move forward. The later campaign through footer already carries the Signature identity. Leave it in place.

The 00-34-24 reference suggests a close run of sleeves and a distinct pull into inspection. The 00-53-32 reference informs uninterrupted vertical scrolling only. Relative to 2.6 and 2.7, the Immersive board informed the darker pool of light and the space around an inspected piece. Atelier informed the single metal bar, warm recessed bay and italic title. The asymmetrical arrangement and high-contrast controls retain the Unconventional influence without changing the logo.

- A shallow diagonal replaces both arcs. One equation drives the cable fittings and six pivots. Two-tone SVG hooks replace the fine wire down to a measured join on each photographic hanger. A wider wooden clamp remains on the trousers.
- The six pieces now use fixed-size planes. A local gap opens near the hand as the selected index changes. Each garment responds to hook acceleration with its own damped swing. The long trouser has slower settling. A velocity-based cubic curve completes a release. The terminal geometry is committed before announcing rest.
- Mobile navigation and count sit on the rail axis above the clothes. Choosing a neighbour brings it along the bar before inspection. The active hanger remains attached as the piece comes forward, neighbours part and light falls on the centre. The name, price, colour, ordered size and actions remain available. Front/back uses two images. Vertical scrolling, keyboard access, reduced motion and pinch zoom remain available.
- CSS alone could style the room but would not compute independent inertia. SVG gives the rail and hooks scalable edges. DOM buttons preserve focus, keyboard handling and semantics. Canvas would require parallel hit testing and accessibility. Textured WebGL planes would still lack side and fabric information, with a larger graphics and maintenance cost. No extra framework or raster payload.
- For replacement shoots, retain the Phase 2.6 camera and colour brief. Supply hook centre, top, wire-to-wood join and hem per silhouette and face in normalised coordinates. Replace demo filters with true colour images. The current 512 px samples cannot provide real folds under motion, side angles, high-resolution fibres or a faithful continuous rotation.

### Validation

The new tests require the inspected shirt to grow by more than 10%, neighbouring hooks to separate, six hook paths to exist, the original browsing scale to return within one pixel and the fully drawn trouser hem to remain inside the stage. The geometry test includes the scroll link. Earlier runs [49357601952](https://github.com/myasimsk/waqaralanabi.com/actions/runs/49357601952) and [49357739074](https://github.com/myasimsk/waqaralanabi.com/actions/runs/49357739074) exposed early rest reporting, a 66 px short-landscape layout change between Cream and Sand and a missed inspection after cancellation in Firefox. Colour and size now occupy stable columns. Drag suppression is scoped to the rail. The landscape scroll shortcut moved away from View details.

[Application 79630aa](https://github.com/myasimsk/waqaralanabi.com/commit/79630aac29cdd91c1dcc3d927499d2bbbfe7df84) passed [all four jobs in 49358361299](https://github.com/myasimsk/waqaralanabi.com/actions/runs/49358361299). Job logs record 20 configurations per engine for Chromium, Firefox and Linux WebKit across 10 viewports and both themes. The regular storefront fixture passed separately. [Browser screenshots](https://github.com/myasimsk/waqaralanabi.com/actions/runs/49358361299/artifacts/16793736463). The separate hosted customer workflow skipped. No orders or customer sessions were needed.

The public route returned HTTP 200 and noindex, nofollow. Rack HTML, CSS, interaction, shell, collection, 12 garment faces and studio backdrop matched local files byte for byte. The regular homepage also matched baseline. A fresh HTML request took 3.797 s to first byte including 3.612 s of connection preparation. A reused connection took 0.103 s. These are two network samples only.

In separate local Chromium touch emulation a tap on the neighbouring Club Polo opened front inspection. The reverse remained selected across 390 × 744, 844 × 390, 667 × 375, 320 × 670, 375 × 667, 430 × 932, 768 × 1024 and 1024 × 768 with page scale one, no horizontal overflow and no heading, arrow or action collisions. Short landscape can require vertical scrolling. Browser fixtures do not establish physical Safari behaviour.

### Measurement notes

| Metric | 2.7 | 2.8 |
| --- | ---: | ---: |
| Raw HTML, Rack CSS, JS and used local media | 571,226 B | 580,886 B |
| Local load event | 184 ms | 131 ms |
| Active front decode since navigation | 193 ms | 133 ms |
| First shirt render | 224 ms | 188 ms |
| Pointer move to second animation callback | 16.6 ms | 16.8 ms |

Three alternating fresh local Chromium contexts per build at 390 × 844. External fonts were blocked and software rendering was used. Load times varied considerably, including a 156–348 ms baseline render range. Callback timing is a scheduling proxy. No real-device speedup, frame-rate guarantee or field metric is inferred. The visual comparison and 22-second walkthrough use Chromium emulation. The recorded slow drag reaches the polo, the fast drag crosses several samples to the field overshirt, and an arrow advances to the trousers.

### Owner acceptance

On Safari, compare both themes with the toolbar expanded and collapsed. Drag slowly, stop and reverse, flick across several pieces, interrupt settling and scroll vertically starting on a garment. Tap a neighbour, change size and colour, inspect both faces, return and check the saved options. In portrait and landscape inspect the trouser hem and the scroll shortcut. Test text enlargement, pinch zoom and Reduce Motion. Confirm visual acceptance separately before any future work. Phase 3 has not started.

## Phase 2.9 — three working installations

Decision pending on a physical iPhone. Phase 3 is on hold. The [Phase 2.8 route](https://waqar-al-anabi-preview.pages.dev/rack/) remains at application 79630aa, checkpoint 9afbdd7. The lab application is [8d3e5c3](https://github.com/myasimsk/waqaralanabi.com/commit/8d3e5c33d34587ecfa820c34b46ad8f656df3993). All six pieces, prices and colour studies are fictional. No account, bag, inventory, catalogue or payment calls.

### What changed

In the 28-second recording, the selected item grew around its hook while adjacent items slid out towards the edges. Front views on one plane, the fixed lighting baked into each picture and the same expansion for each garment made selection read as scaling. The first reference kept a group in view as a piece came forward. The second guided native scrolling only. The 2.5 Atelier, Immersive and Unconventional boards informed warm surfaces, pool lighting and the contrast between a serif title and a bold Gallery heading. The experiment changes where the garments travel.

| Live study | Browse and inspect | Trade-off |
| --- | --- | --- |
| [Orbit](https://waqar-al-anabi-preview.pages.dev/lab/orbit/) | Drag around a suspended ellipse, with the far row drawn behind the near rim. Inspect flattens the projected ring and opens space along the arc. | Recommended first for recognition and uninterrupted reversal. Depth ordering can hide rear garments. |
| [Gallery](https://waqar-al-anabi-preview.pages.dev/lab/gallery/) | A sloping freestanding rail has ends. Sliding moves a gap through the row. Inspection parts the hangers around the chosen sample. | Closest to separating clothes by hand. Outer pieces extend offstage. More large images overlap. |
| [Private Showroom](https://waqar-al-anabi-preview.pages.dev/lab/private/) | Tap the upper wardrobe or drag. A carrier lowers the piece into a lit arch. Inspection raises the carrier and fills the available height. | Strongest single-piece focus. The upper samples are smaller and transfers take more attention. |

One canvas per page handles occlusion, lighting, hit testing and hook positions in the same coordinate space. The three spatial functions share image decoding, an inertial target, damped swing and accessible HTML controls. CSS or SVG layers could support the straight rail, but the rotating front rim and changing draw order are simpler to coordinate here. WebGL would still have flat textures without more views or meshes. No external runtime. Back photographs load on demand, backgrounds and shadows are cached and the frame loop stops when settled. The working surface is capped at 2× and 1500 physical pixels on its longer axis.

### Measurements and acceptance

| Room | Initial raw response bytes | First active draw, ms | Median callback gap during horizontal input, ms |
| --- | ---: | ---: | ---: |
| Orbit | 223,167 | 105 | 16.7 |
| Gallery | 223,168 | 109 | 33.3 |
| Private | 223,212 | 138 | 16.7 |

Median of three alternating local Chromium runs at 390 × 844, 2×, GPU disabled. First draw is the canvas command with a loaded active photo, measured from navigation. Each run measured 42 animation callback intervals with synthetic horizontal wheel events. Gallery warrants device profiling. These are neither screen presentation times nor iPhone frame rates. Back samples add 13,692–23,514 bytes each. The alternate logo adds 19,808 bytes on the first theme change.

Initial hosted lab HTML requests took 5.37–5.78 s to first byte here. Gallery initially returned the storefront fallback during rollout. Both clean and versioned URLs subsequently matched. Verified all three HTML files, lab JS and CSS, the shared sample module and baseline Rack HTML against local files. Chromium loaded the hosted responses via a Node fetch relay for this environment's network proxy. Next garment and back-view requests worked in all three rooms. Screenshots and recordings are local browser emulation.

Front and back photos crossfade. No side view, simulated turntable or fabric physics. Recolouring is approximate and can tint hanger edges. Production needs calibrated views per colour, consistent hooks and clamps, physical garment measurements and real three-quarter shots for any future depth views. Canvas pieces have equivalent named navigation and inspection controls, with settled announcements and pressed colour and size states. The painted pieces themselves are not individual screen-reader elements.

[First run](https://github.com/myasimsk/waqaralanabi.com/actions/runs/49367907851) passed Chromium and Linux WebKit. Firefox reported the original name during a mouse drag in a touch-enabled context. Test revision b8f036b separates mouse and touch sessions and waits for each exact held selection before release. [Final focused run](https://github.com/myasimsk/waqaralanabi.com/actions/runs/49368491283) passed Chromium, Firefox and Linux WebKit. Tested two held positions, release, keyboard bounds and wrap, inspection, back image requests, option persistence, upper wardrobe selection, reduced motion and control layout in both themes at 320, 375, 430, 844 landscape, 768 and 1440 px. Chromium additionally exercised horizontal and vertical touch input. The unrelated hosted customer workflow was skipped.

On iPhone, try the same slow drag, quick flick, reversal and tap in each room. Inspect the trousers, switch faces and colours, choose a size and return. Scroll vertically from the garment, enlarge the page and rotate with Safari controls visible. Test both lighting modes, Reduce Motion and VoiceOver. Native gesture quality, assistive technology and visual approval remain open. Choose one direction before any further implementation.

## Phase 2.10 — Signature Gallery and 3D study

Owner visual decision pending. Scope is the Club Polo and Pleat Trouser samples only. The regular store, Phase 2.8 and the three Phase 2.9 installations are unchanged. No commerce calls or hosted data changes.

| Study | Interaction | Visual and engineering trade-off |
| --- | --- | --- |
| [A · Signature Gallery](https://waqar-al-anabi-preview.pages.dev/signature/gallery/) | Slide the repeating rail, tap a piece or use arrows. Inspect separates the group and Show back changes the photograph. | Real fabric and hanger detail from the sample images. The projected spacing borrows Orbit's depth change. Repeated silhouettes and baked lighting remain visible. CSS transforms, photo alpha hit testing and no WebGL dependency. |
| [B · 3D Study](https://waqar-al-anabi-preview.pages.dev/signature/volume/) | Swipe between two positions. Inspect locks the rail. Drag to turn freely or use keyboard arrows in 22.5° steps. Return or Escape restores browsing. | Actual depth-tested WebGL garment surfaces, clamps, hanger, fixed hook and swivel. The straight bar and room are layered behind the geometry. Directional shader lighting and a painted shadow pool. Two meshes with 21,176 and 21,072 triangles. The proportions, sleeve joins, pleats and surface grain are illustrative. No cloth simulation or measured fit. |

The 3D study loads its procedural geometry module on demand for this route. WebGL failure or context loss switches to labelled photographic views. A native WebGL implementation kept this two-model experiment small. Three.js becomes useful with GLB loading, physically based materials, lighting environments and more complex asset management. Additional real photo angles would give more convincing intermediate views than warping an existing front. They increase decoding and transfer cost, and discrete views cannot provide arbitrary rotation.

### Verification and observations

- First build [5840079](https://github.com/myasimsk/waqaralanabi.com/commit/5840079f159fa1b55f7312485a428e9636e6db86) passed [initial checks](https://github.com/myasimsk/waqaralanabi.com/actions/runs/49975259725). Recording revealed a fast release could skip one item and land back on the starting piece. Capped the momentum contribution after direct travel, retained long drags, verified the reverse flick and required actual mesh rendering in every engine.
- Tested application [86defc5](https://github.com/myasimsk/waqaralanabi.com/commit/86defc5277dae1caf6b3d0d611c6b13e576e81a9) passed [all three focused jobs](https://github.com/myasimsk/waqaralanabi.com/actions/runs/49975541799). Chromium, Firefox and Linux WebKit each ran Gallery, mesh rotation and forced WebGL fallback. The unrelated customer workflow skipped. Coverage included held reversal, direct selection, option persistence, inspection, keyboard, reduced motion, both themes, 44 px button boxes and page width checks at 320, 375, 390, 430, 768, 844 landscape, 1024 and 1440. Chromium also exercised horizontal touch, quick reversal and vertical page scrolling.
- Confirmed deployed HTML, shared CSS, JS and mesh module matched the application files. Chromium using a local network relay for hosted responses selected the trousers and opened the back photograph in A and reached 180° in B. Earlier deployment sample for the two HTML requests was 4.05 and 4.04 seconds to first byte from this environment. Neither value measures garment draw time or isolates provider latency.

### Controlled comparison

Three alternating fresh local Chromium sessions per route, 390 × 844 at 2×, SwiftShader software rendering. Entries are medians. First piece is an application mark at draw submission or loaded front placement. Load is the browser load event and can precede a dynamically loaded piece. Gaps are between animation callbacks over 42 horizontal wheel updates per run, reversing halfway. The slow interval column uses the 40th sorted interval in each run.

| Study | Initial bytes uncompressed | Load ms | First piece ms | Typical / slow callback ms | JS heap KiB after GC |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2.9 Gallery | 223,168 | 102 | 104 | 16.7 / 16.8 | 1,331 |
| Signature Gallery | 132,722 | 51 | 72 | 16.7 / 16.7 | 1,349 |
| 3D Study | 105,776 | 29 | 92 | 16.7 / 50.1 | 1,405 |

The previous lab starts with six garments. The new experiment uses two, so payload reductions cannot be attributed solely to rendering architecture. First piece ranges were 85–254, 59–180 and 83–122 ms respectively. Geometry buffers in B total 898,160 bytes before framebuffer allocations. Heap excludes GPU allocations, decoded image caches and compositor memory. No end-to-end input latency, physical Safari or field performance claim. Video capture adds overhead.

### Recommended direction and asset brief

Use A for initial browsing with optional B inspection once a real product model is available. Preserve the photographic fallback and test on device before accepting that cost. This combination is a recommendation only.

- Photograph each approved colour from front, back and both three-quarter positions. Lock lens, tripod, light and white balance. Include a colour target, physical scale, measured hook centre, hanger width and hem coordinate. Use the same shoulder form or trouser clips throughout. Supply transparent, colour-managed masters with clean edges, fabric macros and mobile and desktop WebP or AVIF derivatives. Keep the hanger separate where possible for accurate recolouring.
- Supply a measured polo and pleated trouser pattern, reference size, real drape and side profiles. Produce clean retopologised GLB models with UVs, two-sided cloth, actual collar and waistband construction, separate hanger and swivel nodes, metric units, pivot at the hook, and colour, normal and roughness textures. Prepare lighter mobile versions. Compare every view with a physical sample and verify memory before scaling.
- On an iPhone compare both themes, the shortest and tallest Safari toolbar positions, vertical scrolling from a garment, pinch zoom, fast reversal, hem clearance, portrait and landscape, Reduce Motion and VoiceOver. Check rotation, heat and responsiveness during repeated 3D inspection. Owner choice and Phase 3 approval remain separate.

## Phase 2.11 · Signature homepage integration

Owner visual acceptance pending. Phase 3 has not started. [Pakistan preview](https://waqar-al-anabi-preview.pages.dev/?store=pk) · [Classic campaign home](https://waqar-al-anabi-preview.pages.dev/?store=pk&classic=1) · [Phase 2.10 photographic reference](https://waqar-al-anabi-preview.pages.dev/signature/gallery/) · [3D study](https://waqar-al-anabi-preview.pages.dev/signature/volume/).

The homepage enhancement starts after Pakistan selection. The existing header, menu, country gate, monogram, collection, editorial content, footer, WA Circle and bottom navigation remain in the storefront. The existing campaign moves to the editorial sequence before the lookbook. The Rack inherits the storefront theme inside a shadow root with the Gallery stylesheet. The original storefront theme stylesheets, #7A1E3A navigation, champagne borders, brand assets and previous prototypes remain unchanged. On phones the stage is shorter than the standalone study to fit the real header, bottom navigation and shopping actions. Short heights deliberately allow vertical scroll.

### Shopping and assets

- The rail repeats two preview products matched by slug. It reads the existing gated catalogue, variant prices and availability. Size must be selected for a direct addition. The Rack and existing option sheet share one bag action and one wishlist event. The existing full-page link carries validated colour and size. No new cart, customer storage, order submission or financial settings.
- Both matching records currently lack uploaded product photos. The Rack labels its example imagery, recolours and model studies. The ordinary details and bag retain their pending-image treatment. Missing catalogue data disables shopping and exposes a retry. The regular storefront remains available.
- Photographs are the default. A dynamic import builds both small procedural meshes only on an explicit 3D request. It draws only the focused garment. Failure or context loss restores photos. This proof uses actual mesh geometry with illustrative materials. No claim of accurate fit, drape, dye or true rotation from a front/back pair.
- For final imagery, supply matching transparent square masters per colour with identical lens, scale, light, neutral reference and measured hook-to-hem lengths. Use clamp hangers for trousers. Provide front/back, side, left/right three-quarter, macro fabric and separate on-body shots. Export optimised transparent WebP sizes, keeping full-quality masters offline.
- The media adapter in signature/assets.js accepts future specifications.rack.variants[variantId] or specifications.rack.colours[colour]. Each face maps photoId to an existing public upload and anchor [hookX,hookY,hookToHem] normalised to a 512-unit square. Both faces must match the colour and variant. Additional side, leftThreeQuarter, rightThreeQuarter and fabric slots are reserved. The Control Room does not yet author these mappings. New product enrolment, responsive derivatives and a validated GLB loader for measured, UV-mapped professional models remain future work. Uploaded pairs default to photography without the procedural model.

### Verification and limits

- [Integration](https://github.com/myasimsk/waqaralanabi.com/commit/f9ce5525eb388efd3e075cf846101bdbdc3d0c6b) · [four passing backend and compatibility jobs](https://github.com/myasimsk/waqaralanabi.com/actions/runs/49990600442). [Application 36de1d8](https://github.com/myasimsk/waqaralanabi.com/commit/36de1d8495a76fe1ce9e6ac474b958190203dc7f) separates colour transitions from changing stage lighting.
- Read-only hosted check returned the exact homepage, storefront script, Gallery integration JS/CSS, media adapter and mesh bytes. Pages reported 36de1d8. Readiness HTTP 200, database connected, API 475fb1e, live commerce false. The preview configuration enabled simulated orders. Chromium using forwarded preview GET responses displayed PKR 6,500 and PKR 8,900, switched to the trousers, selected L, opened the reverse and loaded WebGL. No hosted order or account mutation. The opt-in hosted customer workflow was skipped.
- Isolated Chromium touch input scrolled 189 px starting on the garment without inspecting, then recovered from pointer cancellation. Simulated catalogue failure disabled add and save, retry restored sizes and an unauthenticated wishlist request opened sign-in. Across 375×667, 390×722, 390×844, 430×932, 844×390, 768×1024 and 1440×900 the inspected trouser image had at least 34 CSS px of clearance inside the stage. No horizontal page overflow in these checks.
- Keyboard arrows, Enter and Escape, named controls, pressed states, settled announcements, focus outlines, pinch zoom and reduced motion are retained. On narrow screens some targets narrow to 35 CSS px with 44 px height. Native Safari, VoiceOver, safe areas, browser toolbar changes, fit and touch comfort still need owner review. No WCAG or physical frame-rate claim.

### Controlled performance

Three alternating fresh Chromium contexts per route, 390×844, two silhouettes, local static files with intercepted data and external media excluded. Stage mark measures first scheduled draw with a loaded image, not paint or LCP. Frame samples use 50 horizontal wheel events paced by requestAnimationFrame. These timings include the storefront on the new route. Network byte counts below cover uncompressed Rack-specific JS, CSS and initial WebP only, excluding the host page and common storefront.

| Measure | Phase 2.10 Gallery | Integrated homepage |
| --- | ---: | ---: |
| Initial Rack assets including the old 1,885-byte demo manifest where applicable | 110,093 B | 118,264 B |
| Median first-piece mark | 56.1 ms | 209.7 ms |
| Median frame interval | 16.7 ms | 16.7 ms |
| Per-run p95 interval range | 16.7–16.8 ms | 16.7–50.0 ms |

The storefront script also grew by 1,328 bytes. The model adds 8,632 JS bytes on demand. The reverse assets are deferred. Offscreen stage frames pause. The integrated page takes longer to initialise in these samples. No performance uplift inferred. Two hosted HTML probes took 6.92 and 3.82 seconds to first byte, of which 6.61 and 3.74 seconds elapsed before transfer was ready. Similar setup delays affected static assets and readiness. These measurements include the test network and cannot isolate provider cold starts. No infrastructure changes.

### Final browser evidence

[Passing run 49991336536](https://github.com/myasimsk/waqaralanabi.com/actions/runs/49991336536) at [ab050df](https://github.com/myasimsk/waqaralanabi.com/commit/ab050dfc4f5e14946ed8fa6ae098683bcf30d9de) changed the harness only after application 36de1d8. Earlier Firefox runs failed when mouse drag was injected into a touch profile. Waiting for the heading alone did not resolve the failure. Separate mouse and touch profiles retained the two mid-gesture assertions and added touch selection. Chromium also ran a touch swipe and native scrolling through the DevTools input interface.

Chromium, Firefox and Linux WebKit each passed the original gallery, mesh study and fallback plus the integrated homepage checks. Each rendered the requested mesh, exercised forced photographic fallback, verified reversal before release, option retention, variant pricing, unavailable size, details and deep link, wishlist request, bag contents, keyboard inspection and reduced-motion layouts. Fourteen width/theme configurations per engine cover 320, 375, 390, 430, 768, 844 landscape and 1440 CSS px. These checks use isolated data. They do not establish physical iPhone acceptance.

For owner review, start on the Pakistan homepage. Reverse a slow swipe, flick to the trousers and check the hem. Inspect the reverse, select a colour and size, rotate the sample in 3D and return to photos. Open details, check the same variant, return to the rail and try the preview bag. Scroll from the centre of a garment into the collection. Repeat with the other theme and turn the phone sideways. Stop before checkout.
