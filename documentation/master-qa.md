# Master QA checkpoint

Baseline b6488f0. Phase A started. Pass means an observed result on the stated build. Prior evidence remains in the QA report and does not count toward this run.

| ID | Phase | Scenario | Status |
| --- | --- | --- | --- |
| A01 | A | Hosted storefront and Render readiness and checkout configuration | Pass · HTTP 200, noindex, 475fb1e, database connected, live commerce false and simulated checkout true |
| A02 | A | Country selector, navigation, search, collections, sort, footer, policies, newsletter | Pending |
| A03 | A | Open hamburger, all five links, contrast, 44 px targets and close on selection | Pass in Chromium at 390 px in both themes · WebKit evidence pending |
| A04 | A | Product options, availability, photos, gallery, details, wishlist and bag | Pending |
| A05 | A | Guest and member checkout, payment proof, discounts, recovery, confirmation and invoice | Pending |
| B01 | B | Circle sessions, account isolation, profile, addresses, orders, tracking, invoices and wishlist | Pending |
| B02 | B | Membership, loyalty, wallet, returns, exchanges, notifications and Client Services | Pending |
| B03 | B | Official email verification and password recovery | Blocked · official sender unavailable |
| C01 | C | Control Room navigation, workspaces, product drafts, variants, media and publishing | Pending |
| C02 | C | Owner/admin/staff visibility and backend permissions, customers, settings and audits | Pending |
| D01 | D | Fulfilment, payment review, stock release, tracking, slips and delivery | Pending |
| D02 | D | Inspection, refunds, replacements, Finance, inventory, concurrency and recovery | Pending |
| D03 | D | Authentication, headers, privacy, rate limits, validation and error handling | Pending |
| D04 | D | Production payments and actual courier booking | Not Applicable · preview simulation scope |
| E01 | E | Nine viewport widths, two themes, portrait/landscape, Chromium, Firefox and WebKit | Pending |
| E02 | E | Physical iPhone, Android, macOS and Windows | Blocked · no physical devices verified |
| E03 | E | Keyboard, accessibility, touch, reduced motion, caching and response timing | Pending |
| F01 | F | Final CI, deployed revisions, authorised record access and owner handover | Pending |

## Issue register

| Issue | Severity | Reproduction and expected result | Actual and cause | Correction and evidence |
| --- | --- | --- | --- | --- |
| WA-001 | High | On an iPhone in light mode open the top-left menu. All five links should be readable on cream, with 4.5:1 contrast and 44 px targets. | Owner reported near-white links. Header-scoped important foreground declarations and the separately themed dropdown surface compete in the cascade. | Removed mobile links from the white header override. Gave the dropdown explicit foreground/background pairs for both themes. Added an open-menu browser assertion for visibility, contrast, touch height and closing after selection. Hosted verification pending. |

| WA-002 | Medium | Dark storefront axe scan after opening and selecting a menu option. The keyboard skip link should remain readable. | Axe confirmed low contrast on the skip link. Theme-dependent colour tokens did not guarantee a contrasting pair. | Set a fixed cream surface and burgundy text and border. Recheck in CI. |

Continue with Phase A. Expand grouped matrix entries into individual checks as they are exercised. Signed-in preview records were still pending at b6488f0. Use synthetic fixtures for destructive or financial checks and retain separate evidence for actual hosted behaviour.

## First verification checkpoint

All four jobs passed on `ea74bec` in [run 47526307176](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47526307176). Chromium, Firefox and Linux WebKit opened the hamburger at 390 px in each theme. Six menu cases passed. Each case checked all five links, minimum 4.5:1 contrast, minimum 44 px height and closure on selection. The Chromium accessibility gate passed after the WA-002 fix. The earlier [run 47526182499](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47526182499) reproduced WA-002 and passed Firefox, WebKit and the nine isolated backend tests with zero skips. The restore drill passed. These runners provide desktop and mobile browser emulation evidence.

Hosted GET checks returned 200 for storefront, readiness, catalogue and checkout configuration, and 401 for anonymous orders, staff and Finance CSV. The storefront sent noindex. Render reported `475fb1e`, connected database, disabled live commerce and enabled simulated checkout. Cloudflare last reported `7fc067e`, which includes WA-001. Hosted promotion of WA-002 and interactive hosted verification remain pending. There were seven public products and zero uploaded photographs, which blocks a real-media cache sample. No hosted orders were created.

The full control-by-control audit and Phases B–F remain open. Prior and rerun fixture evidence does not establish physical-device or signed-in hosted acceptance.

## Phase A individual results

The existing checkout and gallery suites and new storefront controls suite ran on this frontend. Fixture passes exercise the application in browsers with controlled API responses. API passes exercise PostgreSQL in CI. Hosted passes identify live HTTP checks only.

| Check | Result and scope |
| --- | --- |
| Root landing page and Pakistan URL | Pass · Hosted both HTTP 200, tracked HTML matches and noindex present |
| Qatar, Dubai, France, USA, Australia, United Kingdom | Pass · Each shows Coming soon and offers no shopping link in browser fixture |
| Pakistan selection | Pass · Browser fixture opens shop and renders fixture catalogue |
| Country switch | Pass · Visible header control returns to gate on wider layouts. Mobile gate revisit uses root navigation |
| Refresh and browser Back | Pass · Pakistan context survives refresh and Back after gate revisit |
| Theme control | Pass · Light-to-dark and dark-to-light |
| Men, Women and Unisex | Pass · Each selects its own product category |
| All pieces and sorting | Pass · Featured, price ascending, price descending and name order verified |
| Size and colour | Pass · M + Burgundy leaves the matching fixture |
| Collection search | Pass · Empty result exposes reset, which restores three products |
| Header or bottom search | Pass · Search narrows catalogue and Close dismisses it |
| Shipping, returns, privacy and terms | Pass · Each footer policy opens its own disclosure. Final legal copy remains pending |
| Shopping Help | Pass · Every FAQ disclosure opens |
| Instagram | Pass · Configured account URL matches. External profile visit pending |
| Newsletter | Pass · Requires consent, displays service error, allows retry and confirms signup in fixture. Hosted submission pending |
| Back to top | Pass · Returns scroll position to zero |
| Mobile menu and skip link | Pass · Prior Chromium, Firefox and Linux WebKit fixture evidence. Hosted HTML and three CSS files match corrected source. Hosted interactive pass pending |
| Colour, gallery and fallback | Pass · Existing color-photo selection, full-screen focus/alt, swipe, pinch, double-tap, close and bag image assertions executed in fixture |
| Checkout input validation | Pass · Existing browser fixture checks required field focus and native alert |
| Processing, retry and confirmation | Pass · Existing browser fixture checks disabled submit during processing, rejection alert and successful retry with confirmation and account option |
| Checkout identity | Pass · Fixture switches account and checks clearance of draft fields and receipt |
| Simulated methods and proof | Pass · Existing PostgreSQL suite checks synthetic order creation, proof validation/access, submission and payment review |
| Free default shipping and configured quote | Pass · Existing PostgreSQL tests exercise both using isolated settings |
| Lost confirmation and guest claim | Pass · Existing PostgreSQL fixture checks repeated key, claim secret and guest registration safeguards |
| Invoice | Pass · PostgreSQL tests exercise authorised download and anonymous and unrelated account denial |
| Live checkout configuration | Pass · Hosted HTTP 200 and previewOrdersEnabled true. No new hosted order during this checkpoint |
| Signed-in hosted checkout and receipt | Blocked · Authorised customer access remains open |
| Remaining navigation and buttons | Pending · All header, mobile, footer, Contact and lookbook destinations still require individual action evidence |
| Remaining shopping controls | Pending · Dedicated product URL, missing product, exact size/stock combinations, related products, wishlist, bag quantity/price/refresh and empty-state interactions |
| Remaining checkout and recovery | Pending · Browser coverage of every field, member order confirmation, proof rejection/re-upload, interrupted network and hosted identity isolation |

[Run 47526834544](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47526834544) passed all four jobs on `f4b4185`. The new checks completed in all 18 browser configurations (Chromium, Firefox and Linux WebKit at 390, 768 and 1440 px in light and dark). The backend job reported nine passes. Cloudflare reported `f4b4185` and Render `475fb1e`. This checkpoint still has pending Phase A rows. Continue there before opening Phase B.
