# Master QA

**Closed for accessible checks on 11 December 2026.** Owner acceptance and production launch remain separate decisions. The detailed rows below are the acceptance record. Historical run notes describe the state at their respective checkpoints.

| Phase | Passed | Failed | Blocked | Pending | Not applicable |
| --- | ---: | ---: | ---: | ---: | ---: |
| A · Storefront and checkout | 35 | 0 | 2 | 0 | 0 |
| B · WA Circle | 11 | 0 | 1 | 0 | 0 |
| C · Control Room | 43 | 0 | 1 | 0 | 2 |
| D · Fulfilment and integrity | 7 | 0 | 1 | 0 | 0 |
| E · Devices and accessibility | 6 | 0 | 2 | 0 | 0 |
| F · Final verification and handover | 7 | 0 | 0 | 0 | 0 |
| **Total** | **109** | **0** | **7** | **0** | **2** |

A–E count only detailed rows A06–A42, B04–B15, C03–C18 including lettered subrows, D01–D08 and E01–E08. F counts the seven closure checks below. The 72 viewport/theme/engine configurations are regression executions. Existing blocked checks retain their original IDs and are counted once.

[Owner handover](master-qa-handover.md) · [Fixed bug register](bug-register.md#master-qa-fixed-issues) · [Production gates](launch-readiness.md#production-checklist)

## Issue register

| Issue | Severity | Reproduction and expected result | Actual and cause | Correction and evidence |
| --- | --- | --- | --- | --- |
| WA-001 | High | On an iPhone in light mode open the top-left menu. All five links should be readable on cream, with 4.5:1 contrast and 44 px targets. | Owner reported near-white links. Header-scoped important foreground declarations and the separately themed dropdown surface compete in the cascade. | Removed mobile links from the white header override. Gave the dropdown explicit foreground/background pairs for both themes. Added an open-menu browser assertion for visibility, contrast, touch height and closing after selection. Hosted verification pending. |

| WA-002 | Medium | Dark storefront axe scan after opening and selecting a menu option. The keyboard skip link should remain readable. | Axe confirmed low contrast on the skip link. Theme-dependent colour tokens did not guarantee a contrasting pair. | Set a fixed cream surface and burgundy text and border. Recheck in CI. |

Use synthetic fixtures for destructive or financial checks and retain separate evidence for actual hosted behaviour.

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

[Run 47526834544](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47526834544) passed all four jobs on `f4b4185`. The new checks completed in all 18 browser configurations (Chromium, Firefox and Linux WebKit at 390, 768 and 1440 px in light and dark). The backend job reported nine passes. Cloudflare reported `f4b4185` and Render `475fb1e`. This checkpoint still has pending Phase A rows. Continue there before opening Phase B.

## Phase A follow-up results

| ID | Individual check | Result |
| --- | --- | --- |
| A06 | Desktop header Shop all | Pass · Hosted selected All |
| A07 | Desktop header Men | Pass · Hosted selected Men |
| A08 | Desktop header Women | Pass · Hosted selected Women |
| A09 | Desktop header Our story | Pass · Hosted navigated to story |
| A10 | Footer Shop all pieces resets stale category and search | Pass · Hosted after reload and browser fixture |
| A11 | Footer Menswear | Pass · Fixture selects Men and clears stale search |
| A12 | Footer Womenswear | Pass · Fixture selects Women and clears stale search |
| A13 | Homepage Menswear tile | Pass · Fixture |
| A14 | Homepage Womenswear tile | Pass · Fixture |
| A15 | Homepage Shop the collection | Pass · Fixture resets search and selects All |
| A16 | Sweatshirts lookbook | Pass · Fixture applies sweatshirt search |
| A17 | Tees lookbook | Pass · Fixture applies tee search |
| A18 | Trousers lookbook | Pass · Fixture applies trousers search |
| A19 | Footer Contact us | Pass · Hosted opens WA Client Services |
| A20 | Dedicated product URL and title | Pass · Fixture |
| A21 | Missing product URL | Pass · Fixture shows unavailable state |
| A22 | Unavailable Burgundy XL | Pass · Fixture disables the unavailable size |
| A23 | Available Burgundy M | Pass · Fixture adds the available combination |
| A24 | Complete the Look | Pass · Fixture verifies configured Alpha Set destination |
| A25 | Related product | Pass · Fixture opens the configured Beta Tee URL |
| A26 | Increase quantity | Pass · Fixture total rises from PKR 6,500 to 13,000 |
| A27 | Decrease quantity | Pass · Fixture total returns to PKR 6,500 |
| A28 | Bag on product-page reload | Pass · Fixture preserves Zeta Polo |
| A29 | Remove sole bag item and empty checkout | Pass · Fixture removes line and disables checkout |
| A30 | Existing signed-in synthetic orders | Pass · Hosted session showed two synthetic orders |
| A31 | Existing signed-in invoice | Pass · Hosted download event observed. Invoice contents were not inspected |
| A32 | Dark-mode skip link | Pass · Hosted computed foreground rgb(83,35,55) and background rgb(255,250,245). Keyboard-focus interaction remains covered by previous fixture evidence |
| A33 | Mobile hamburger on deployed page | Blocked · Hosted session used a desktop viewport. Physical-device and hosted mobile interaction remain for final acceptance |
| A34 | Switch between two hosted customer identities | Blocked · Only one authorised existing customer session available. Existing fixture switching evidence remains valid |
| A35 | Payment proof rejection | Pass · PostgreSQL test rejects proof and shows rejected status to owner customer |
| A36 | Payment proof re-upload | Pass · PostgreSQL test accepts the replacement, reviews it and confirms the synthetic order |
| A37 | Wishlist persistence and removal | Pass · PostgreSQL saves, duplicate prevention, independent reload, removal, empty state and second account isolation |
| A38 | Mobile navigation and support entry points | Pass · Browser fixtures exercise Home, Discover, Story, bag, account and visible footer support links. Search and other footer actions retain previous evidence |
| A39 | Member checkout confirmation | Pass · Isolated authenticated confirmation appears in order history and owner invoice succeeds. Existing hosted synthetic invoice download verified in A31. No new hosted order |
| A40 | Complete the Look and exact variant combinations | Pass · Browser fixtures follow both recommendation links, disable missing and sold-out combinations and verify variant price |

### Issue register addition

| Issue | Severity | Reproduction and expected result | Actual and cause | Correction and evidence |
| --- | --- | --- | --- | --- |
| WA-003 | Medium | Select Women, then select footer Shop all pieces. All pieces should be selected. | Stale category remained selected. Footer link omitted the filter action. | Use the existing All filter/reset handler. Fixture tests passed and hosted click verified the All control selected after reload. |

[Run 48616858927](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48616858927) passed all four jobs at `cea5f72`. New product, bag and navigation checks ran inside the existing 18 storefront fixture configurations. No hosted orders or records were modified.

| ID | Checkout follow-up | Result |
| --- | --- | --- |
| A41 | Cold start, failed connection, lost response and retry | Pass · Chromium at all nine widths. Retry preserved idempotency key and guest claim secret |
| A42 | Required and optional address fields, PK and simulated COD | Pass · Chromium at all nine widths. Validated full request values, including apartment and postcode |

[Run 48617164605](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48617164605) passed all four jobs at `2cd629c`, including the nine-width recovery suite. Earlier cases retain their evidence above.

[Run 48619253627](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48619253627) verifies the Phase A closure checkpoint `3e33fa2`. The consolidated A06–A42 acceptance rows record **35 passed, zero unresolved failures, two blocked and zero pending**. A01–A05 are overlapping overview rows and are excluded from that count. A33 and A34 carry forward as hosted exceptions. The prior integration run hit its shared test-client rate limit. The fixture uses its own client address on rerun. Production throttling was kept intact.

## Phase B · WA Circle

Existing Phase A and Prompt 17 evidence is reused where it covers the same control. Browser fixtures and PostgreSQL cases do not establish hosted verification.

| ID | Account scenario | Evidence and scope |
| --- | --- | --- |
| B04 | Open/close and sign in/out | Pass · Existing workspace fixtures open, sign out, sign back in as second synthetic member and check checkout fields clear. Post-logout API replay denied in PostgreSQL |
| B05 | Guest account claim | Pass · PostgreSQL covers wrong claim token, successful one-time registration and reuse rejection |
| B06 | Profile save and reopen | Pass · Profile save and reopening verified in browser fixtures |
| B07 | Orders, tracking and invoice | Pass · Hosted synthetic account listed orders and downloaded invoice. Browser fixture showed replacement tracking. PostgreSQL denies anonymous and unrelated customer invoice access |
| B08 | Address actions | Pass · Browser fixture validates required fields, creates, cancels an edit, saves an edit, selects default, reopens and deletes. PostgreSQL confirms creation and ownership isolation |
| B09 | Membership and wallet | Pass · Browser fixture shows tier and next tier, credit ledger and disabled spending. PostgreSQL reconciles issue, spend, reversal and refund allocation |
| B10 | Return and exchange states | Pass · Populated browser fixture displays refund and replacement references. PostgreSQL verifies scoped claims, photos, inspection, masked bank details and simulated settlement |
| B11 | Notifications | Pass · Browser fixture counts one unread marker, opens Orders via the update, then shows zero unread markers after reopen. Loading, temporary error and recovery exercised. No separate numeric badge exists |
| B12 | Client Services | Pass · Browser fixture submits a ticket, sends a reply, returns to the list, opens the conversation, checks read state and verifies closed threads offer no reply. PostgreSQL covers scoped reads and staff actions |
| B13 | Wishlist | Pass · Browser fixture saves from product options, reopens Circle, views product options from the saved item and removes it to restore the empty state. A37 covers duplicate prevention and account ownership |
| B14 | Empty account states | Pass · Orders, addresses, loyalty, returns, wishlist, updates and support rendered their empty or initial states |
| B15 | Actual email verification and recovery | Blocked · Verified email sender unavailable. No production sender changes |

[Run 48619783788](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48619783788) passed all four jobs on `41442ac`. Chromium exercised the profile and account tabs at 390 and 1440 px in both themes. Firefox and Linux WebKit exercised both widths in dark mode. That checkpoint covered the first account cases.


[Run 48631764259](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48631764259) is the Phase B closure run on `c9b7998`. The detailed B04–B15 rows record **11 passed, zero unresolved failures, one blocked and zero pending**. The overview rows B01–B03 overlap and are excluded from the count. Chromium exercised 390 and 1440 px in both themes. Firefox and Linux WebKit exercised both widths in dark mode. Fixtures preserved hosted records. Actual email verification and recovery remain blocked. No application defect was reproduced in this follow-up, so there is no new issue ID.

## Phase C · Entry evidence

The Control Room audit uses existing passing evidence and isolated fixtures. C01 and C02 are overview rows excluded from the detailed counts.

| Area | Reusable evidence | Next coverage |
| --- | --- | --- |
| Product media | Mobile browser fixture covers adding photos, preserving unsaved cost when deleting a secondary image and setting primary order | Full draft editor, bulk operation controls and tablet/desktop flow |
| Catalogue mutations | PostgreSQL covers draft creation, variants, overlapping saves, duplicate SKU rejection, publishing and active catalogue response | Map each editor action to its observable result |
| Staff permissions | PostgreSQL covers staff creation/login, role-based denials, deactivation revocation and owner-only refund reveal | Verify accessible staff UI states and audit log presentation |
| Hosted access | Anonymous protected endpoints were denied on tested Render revision | Authorised admin controls with the approved session and records |

### Phase C workspace and product checkpoint

| ID | Individual scenario | Scope and result |
| --- | --- | --- |
| C03 | Overview, Customers, Inventory, Orders, Returns, Client Services, Circle, Delivery & discounts, Storefront copy, Finance, Staff, Activity and Newsletter | Pass · each owner workspace selected and rendered at 390, 768 and 1440 px |
| C04 | Dashboard shortcuts and mobile Workspace selector | Pass · each shortcut opens its intended workspace. Selection stays in sync |
| C05 | Theme toggle and viewport overflow | Pass · Chromium, Firefox and Linux WebKit at all three widths in both themes |
| C06 | Customer, order and newsletter search | Pass · Enter sends the typed search to the corresponding endpoint |
| C07 | Staff role navigation | Pass · Manager, Support and Fulfilment see their allowed workspaces and no restricted shortcuts |
| C08 | Restricted inventory controls | Pass · Staff can open the inventory register. Support and Fulfilment cannot see product/variant forms. The backend manager gate remains in place |
| C09 | Sign-out | Pass · Request sent and reload shows login after fixture session revocation. PostgreSQL also covers real session revocation |
| C10 | Audit presentation | Pass · Activity shows fixture action and reason |
| C11 | Variant generation and validation | Pass · Empty colours rejected, two colours and four sizes generate eight distinct SKUs |
| C12 | Draft creation | Pass · Browser verifies unpublished payload, description, size guide, product price and exact variant price, cost and stock |
| C13 | Editor media and draft publication | Pass · Existing browser coverage verifies uploads, colour/variant scope, reordering, primary and preserving unsaved cost when removing another photo. PostgreSQL covers actual creation, duplicate SKU rejection, publishing and scoped photo durability |
| C14 | Staff lifecycle and role enforcement | Pass for creation, password replacement, deactivation, reactivation, session revocation and restricted-resource denials in PostgreSQL. Browser editor controls tracked in C18 |
| C15 | Hosted synthetic orders, inventory, customer and Finance reads | Blocked · Hosted browser landed on the administrator login screen with no authorised session |
| C16a | Edit, save and reopen existing product | Pass · Isolated Firefox browser fixture |
| C16b | Publish and unpublish an isolated draft | Pass · Isolated Firefox browser fixture. Existing PostgreSQL also verifies the publication boundary |
| C16c | Edit individual variant SKU, stock, retail price and manufacturing cost | Pass · Isolated Firefox browser fixture |
| C16d | Reject duplicate SKU | Pass · Existing isolated PostgreSQL regression |
| C16e | Bulk stock edit with recorded reason | Pass · Isolated Firefox browser fixture |
| C16f | Bulk variant edit and assignment persistence | Pass · Existing isolated PostgreSQL regression. Bulk variant editor UI remains in C16k |
| C16g | Retain editor values when declining a workspace switch and discard on confirmed cancel | Pass · Isolated Firefox browser fixture |
| C16h | Historical order lines preserve price, colour and size after catalogue edits | Pass · Existing isolated PostgreSQL regression |
| C16i | Upload, assign, reorder and choose primary photo | Pass · Existing product-media browser and PostgreSQL evidence in C13 |
| C16j | Replace primary photo and reopen product | Pass · Browser fixture retained the primary photo ID, position and variant assignment after replacement |
| C16k | Edit a variant inside the bulk product editor, save and reopen | Pass · Chromium verified the saved SKU and manufacturing cost in the isolated fixture |
| C17a | Inventory search, no-results state and inactive filter | Pass · Isolated Firefox browser fixture |
| C17b | Save and reopen a disabled delivery-zone draft | Pass · Isolated Firefox browser fixture |
| C17c | Save and reopen a disabled discount draft | Pass · Isolated Firefox browser fixture |
| C17d | Create expense and view entry in Finance | Pass · Isolated Firefox browser fixture |
| C17e | Download Finance CSV | Pass · Isolated Firefox browser fixture |
| C17f | Publish storefront content and view revision history | Pass · Existing isolated PostgreSQL regression. Browser content editor tracked separately |
| C17g | Staff support reply, read and thread status handling | Pass · Existing isolated PostgreSQL regression. Browser support controls tracked separately |
| C17h | Expense duplicate submission and void | Pass · Existing isolated PostgreSQL regression |
| C17i | Remaining workspace filters and pagination | Pass · Orders status filters and both pagination directions, customer pagination from C17j, and inventory low, out and reserved filters. Populated rows and no-match states verified. |
| C17j | Navigate customer pages and open and close a customer record | Pass · Browser fixture checks Next, Previous, customer details and the disabled credit state |
| C17k | Delivery and discount controls beyond draft round-trip | Pass · Disabled zone and discount drafts. Required province, negative fee, malformed code, reversed dates and error recovery verified. Reopened regional fee, free threshold, estimate, fixed discount, collection and product scope. |
| C17l | Marketing and newsletter actions beyond search | Pass · Newsletter subscriber search, refresh, both page directions and empty results verified. Provider functionality remains C17r. |
| C17r | Send marketing campaigns or manage unsubscribes | Not Applicable · The existing Newsletter copy explicitly defers provider-backed delivery and unsubscribe management |
| C17m | Publish and reopen storefront announcement and FAQ, then remove FAQ from editor | Pass · Isolated browser fixture. Existing PostgreSQL covers actual publication and private policy drafts |
| C17u | Other storefront editor fields and validation | Pass · Homepage image and collection, copy fields, required announcement, conflict message, reopen and publish verified. Populated editor fits at 390 px after WA-009. |
| C17n | Add and save a WA Circle tier | Pass · Firefox and WebKit fixtures verified the tier payload and disabled optional refund and exchange credit settings |
| C17s | Remove an extra tier, validate required fields and save draft rates | Pass · Chromium verified the remaining tier and exact minor-unit rate values |
| C17o | Open, reply, close, filter to closed, reopen and return to inbox | Pass · Isolated Firefox and WebKit fixtures |
| C17t | Client Services pagination and remaining filters | Pass · Open, Closed and All statuses, both page directions, empty inbox and selecting the second conversation verified. |
| C17p | Edit an existing expense in place | Not Applicable · Finance implements record and void. Corrections require voiding and recording a replacement |
| C17q | Finance date filters, pagination and void controls | Pass · Chromium verified the date request, both pagination controls and the void reason |
| C18 | Staff editor actions | Pass · Browser creates a synthetic staff entry, changes Support to Fulfilment, deactivates and reactivates it, and checks password submission and clearing. PostgreSQL separately covers actual password replacement and session revocation |
| C19 | Financial transaction reconciliation | Deferred to Phase D per scope |

| Issue | Severity | Reproduction | Correction |
| --- | --- | --- | --- |
| WA-004 | Medium | Sign in with a restricted staff role. Activity, Returns or Newsletter entries or dashboard shortcuts can lead to a denied workspace. | Sidebar, mobile selector and dashboard shortcuts now match the existing role gates. |
| WA-006 | Medium | Change a product or variant and attempt to switch workspace, close the editor or sign out. Unsaved work could be discarded with no warning. | Compare the editor against its initial state and confirm before discarding changes. |
| WA-008 | Medium | Edit a product and click Cancel, then decline the discard confirmation. The photo panel could hide independently of the editor. | Close both panels only when discarding was confirmed. |
| WA-009 | Medium | Open the populated storefront editor at 390 px in Firefox or WebKit. Form controls overflow horizontally. | Fit content fields to the editor width. |
| WA-007 | Medium | Request a Finance export when the server returns an error. The browser can download the JSON error as a file. | Fetch with the active session, confirm a successful CSV response and show a notice on failure. |
| WA-005 | Medium | Support or Fulfilment opens Inventory. Write controls appear although the API rejects their use. | Inventory reads remain available. Product and stock write controls are hidden for read-only roles. |

Protected hosted acceptance requires an existing authorised session. Detailed Finance reconciliation remains in Phase D.

[Run 48635905154](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48635905154) covers checkpoint `30f1366`. Cloudflare reported the same revision and the admin script matched byte for byte. Render reported `475fb1e`, database connected and live commerce disabled. WA-004 and WA-005 change frontend presentation only.

### Phase C inventory and workspace follow-up

The [first follow-up run](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48638696567) passed the backend and Firefox jobs. Chromium and WebKit reached the Finance download and returned different filenames, including a JSON download in Chromium. The new export flow checks the authenticated response before creating the download. The [export follow-up run](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48639147914) tests application checkpoint `088339b`. The next test checkpoint `68c1ce8` also exercises isolated support replies, ticket close and reopen, and saving a Circle tier with optional financial switches off. All four jobs passed on `088339b`. The [68c1ce8 run](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48639353488) passed backend, Firefox and WebKit. Chromium timed out waiting for the delivery draft confirmation after a race with form initialisation. The follow-up fixture waits for the enabled Save button before filling the form.

C15 remains blocked. No additional hosted sign-in attempts or hosted mutations were made.

Cloudflare’s public admin page referenced `admin.js?v=master-qa-c-finance` and the script matched the local WA-006 and WA-007 application code byte for byte. Authenticated hosted interactions remain blocked under C15.

[Run 48818144213](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48818144213) passed all four jobs on `492c6c5`. Chromium, Firefox and Linux WebKit covered the owner workspace fixtures at 390, 768 and 1440 px in both themes. The photo replacement case ran in the 390 px media fixture.

[Run 48818759238](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48818759238) passed all four jobs on `b982638`, including the WA-008 regression. The hosted admin page referenced `admin.js?v=master-qa-c-inventory` and the script matched the tested application code byte for byte. Hosted verification covers asset delivery. C15 still requires an authorised session.


[Run 48819533750](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48819533750) verifies `c3737de`. All four jobs passed, including Chromium, Firefox and Linux WebKit.

### Phase C closure

The detailed matrix records **43 passed, zero unresolved failures, one blocked, zero pending and two not applicable**. C01, C02 and C19 are excluded. C15 requires an authorised hosted admin session. Campaign delivery and unsubscribe management remain deferred to a newsletter provider.

[Run 48821495486](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48821495486) reproduced WA-009 in the populated Storefront copy editor at 390 px in Firefox and WebKit. [Run 48823158545](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48823158545) passed all four jobs and verifies the CSS correction and all five remaining rows in Chromium, Firefox and Linux WebKit at 390, 768 and 1440 px in both themes. Cloudflare served the versioned stylesheet with the verified bytes. Authenticated actions used isolated fixtures.

## Phase D · Fulfilment, reconciliation and backend security

| ID | Scenario | Evidence and status |
| --- | --- | --- |
| D01 | Simulated shipment, tracking and one-time delivery | Pass · Existing PostgreSQL exercises courier validation, account tracking and duplicate delivery rejection. |
| D02 | Refund eligibility, inspection, sensitive information and settlement | Pass · Prompt 17 covers owner-only bank reveal, role denial, failed inspection, split settlement, one-time restock and concurrent completion. |
| D03 | Exchange reservation, shipment, expiry and settlement | Pass · Existing PostgreSQL covers reservation, deduction, expiry, courier visibility in order APIs, one payment and the Finance deltas. |
| D04 | Inventory and cash/credit reconciliation | Pass · Existing PostgreSQL covers concurrent final-unit reservations, release and restock, cumulative limits, mixed tender and separation of reward and principal. |
| D05 | Preview commerce and backend security baseline | Pass · Prompt 17 covers disabled live commerce, session revocation, role boundaries, private media, banking data and isolated restore. See [run 47493798377](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47493798377). |
| D06 | Delivered packing slip shows saved tracking and uses private no-store cache policy | Pass · The focused PostgreSQL regression passed in run 48823158545. |
| D07 | Finance merchandise crosses the correct Pakistan-date boundary at local midnight | Pass · The focused PostgreSQL regression passed in run 48823158545. |
| D08 | Signed-in hosted fulfilment, Finance and inventory reconciliation | Blocked · An authorised administrator session and read-only ledger evidence are unavailable. Historical movements are not inferred from totals. |

Provider-level recovery, payment-provider sandbox checks and live-commerce approval remain launch gates. Phase D uses synthetic isolated data.

The [Phase D backend job](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48823158545/job/150117192926) passed nine tests with zero skipped on `9e635bc`. Direct Render and the Cloudflare proxy returned HTTP 200 readiness, connected database and `X-WA-Live-Commerce: false` on deployed revision `475fb1e`. The first proxied readiness request timed out and one retry succeeded. No hosted records were changed.

### Phase D closure

**Seven passed, zero failed, one blocked and zero pending.** Review of D01–D08 found no additional accessible backend workflow to rerun. D08 still requires an authorised hosted administrator and read-only stock, payment and settlement ledgers. The historical counts cannot be reconstructed from period totals.

From deployed Render revision `475fb1e` through `c6e1642`, the only backend path changed was `backend/tests/preview-checkout.test.mjs`. D06 and D07 add evidence for existing packing-slip and Finance behaviours. The [runtime comparison](https://github.com/myasimsk/waqaralanabi.com/compare/475fb1e...c6e1642) shows no application backend fix awaiting deployment. Render remains on `475fb1e`. Any future runtime deployment requires separate approval.

## Phase E · Devices, accessibility and performance

| ID | Scenario | Status |
| --- | --- | --- |
| E01 | Nine target widths, populated storefront, Circle and Control Room in both themes | Pass · All three engines and both themes in run 48831324157 |
| E02 | Phone and tablet landscape profiles | Pass · All three engines and both themes in run 48831324157 |
| E03 | Opened menus, dialogue layering, input validation and error announcements | Pass · prior Master QA and Prompt 16 fixtures cover menu contrast and touch heights, Escape and focus restoration, native validation and live alerts |
| E04 | Keyboard, reduced motion, galleries and scoped accessibility | Pass · existing Chromium, Firefox and Linux WebKit keyboard and gallery evidence, plus sampled Chromium axe checks. Gesture events are synthetic |
| E05 | Duplicate configuration requests and media delivery | Pass · overlapping fixture requests coalesced to one configuration read per theme. Isolated HTTP evidence covers original and WebP delivery and public/private caching boundaries |
| E06 | Current hosted timing sample | Pass · read-only measurement protocol completed. One proxied request timed out. No speed or cold-start claim |
| E07 | Physical iPhone, Android, iPad, Windows and Mac, native Safari and screen readers | Blocked · Linux browser engines and viewport/touch profiles represent layout only. Physical gestures, cutout insets, OS typography and announcements need actual devices |
| E08 | Provider cold starts, field Web Vitals and hosted product-media transfer/revalidation | Blocked · no provider telemetry. The public catalogue returned seven products and zero uploaded photo references |

Sampled 11 December 2026 from the workspace. Time to first byte was 6.689 / 0.046 / 0.092 s for storefront HTML, timeout / 8.277 / 0.105 s for proxied readiness, and 6.238 / 0.095 / 0.080 s for direct Render readiness. The timeout had a 20 s limit. Successful responses were HTTP 200. Reused connections and the workspace network are part of the result. The sample does not isolate provider sleep or establish improved performance.


The [Phase E run](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48831324157) passed all four jobs on `8336112`. Each of Chromium, Firefox and Linux WebKit logged 24 passing fixture configurations, for 72 total. The matrix covers 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 px plus 844 × 390, 915 × 412 and 1024 × 768. The four small widths use a 780 px height. The larger base widths use 900 px. The phone and tablet profiles exercise touch-enabled viewport geometry where supported. The laptop and desktop profiles use Linux browsers.

WA-010 fixed an unreachable Control Room sidebar in short landscape viewports. It reproduced across all three engines in [run 48830896966](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48830896966). The corrected sidebar scrolls within its available height. Cloudflare served the corrected stylesheet byte for byte. Tests used synthetic fixtures and the public asset verification was read-only.

**Phase E accessible result: six passed, zero failed, two blocked and zero pending.** The blocked rows cover physical and OS-specific acceptance and provider measurements. The passing scoped axe results do not establish WCAG conformance.

## Phase F · Final verification and handover

| ID | Check | Result |
| --- | --- | --- |
| F01 | Reconcile detailed acceptance counts | Pass · Phase totals above exclude overlapping overview rows and carry-forward exceptions. |
| F02 | Verify WA-001 through WA-010 | Pass · Fix and CI evidence mapped in the fixed issue register. Hosted interactive limitations remain against the original rows. |
| F03 | Cloudflare revision and application assets | Pass · Proxied readiness reported `2df5d0ebc7352f2806feec79c206c8c264e8a58c`. Store and admin HTML and 12 referenced asset URLs matched byte for byte. |
| F04 | Render readiness and preview checkout | Pass · HTTP 200, connected database, exact revision `475fb1efa79b57327f8d57ff539e8fcbd43d17aa`, live commerce false and preview orders enabled. Anonymous orders, inventory, customers, staff and Finance each returned HTTP 401. |
| F05 | Official branch and noindex | Pass · GitHub main remains at recorded baseline `ca669b69fd65fa1463122b2a320f314cc2ae7321`. Store and admin sent `X-Robots-Tag: noindex, nofollow`. |
| F06 | Applicable CI | Pass · [Run 48831324157](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48831324157) passed its four jobs on `8336112`. Later changes are documentation only. |
| F07 | Owner handover | Pass · [Handover](master-qa-handover.md) contains device acceptance, open evidence and launch gates. |

The final hosted probe was read-only. There was no authorised hosted admin session, second authorised customer session, mobile interaction environment or historical ledger evidence in this pass. A33, A34, C15 and D08 retain their existing statuses.
