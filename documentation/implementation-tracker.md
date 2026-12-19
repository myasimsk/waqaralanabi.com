# Storefront preview implementation tracker

[Permanent development handover](development-handover.md) · [Phase 4 QA](#phase-4-verified-preview-runtime) · [Phase 3.7 evidence](#phase-37--operational-intelligence-and-business-essentials) · [Phase 3.6 evidence](#phase-36--marketing-crm-and-retention) · [Phase 3.5 evidence](#phase-35--finance-accounting-and-business-reports) · [Phase 3.4 evidence](#phase-34--inventory-warehouse-and-fulfilment) · [Phase 3.3 evidence](#phase-33--wa-control-room) · [Phase 3.2 evidence](#phase-32--wa-circle) · [Preview](https://waqar-al-anabi-preview.pages.dev/?store=pk)

The original baseline and milestone notes are historical. For the current preview, use the latest dated evidence and the handover.

Baseline reviewed 28 November 2026 against commit `092831f`, the Cloudflare preview, prior synthetic transaction results, and the Fastify and PostgreSQL source.

| Status | Meaning |
| --- | --- |
| V | Implemented and verified |
| I | Implemented in part or needs more verification |
| N | No complete implementation or delivery found |
| E | Requires external configuration or assets |
| D | Requires an owner decision |
| R | Binding requirement for implementation and review |

## Baseline evidence

- Cloudflare displayed the country selector with Pakistan active and six upcoming markets.
- Live API health and database readiness passed. Catalogue returned seven products. Checkout advertised preview order mode.
- Prior synthetic scenarios covered admin and customer access, checkout, fulfilment, bank proof review, one-item returns, both private photographs and a higher-priced replacement. Refunds remain simulated.
- Source includes account addresses, order statuses, preview loyalty points, inventory, product editing, newsletter opt-in and audit logs. Product image fields accept URLs.
- Phase 1 adds transactional migration recording for persistent preview databases and an indexing exclusion for Pages. The HTTP integration test now applies the full migration sequence.
- Prioritise physical return inspection and refund authorization, website support, customer notifications, and admin media upload. Isolated tests passed for fresh, concurrent and existing preview initialization. The live Pages indexing header and API readiness were rechecked.

## Core operations increment

- Preview returns now record parcel receipt and physical inspection separately. Passing inspection can restore the selected quantities to sellable stock once. Failed inspection blocks settlement.
- The owner authorizes and records simulated refunds in separate actions. Exchange completion requires delivered replacement and recorded payment. Existing completed returns retain their historical state.
- PostgreSQL-backed integration checks passed for checkout idempotency, stock reservation, bank proof approval, partial return credit, one-time restocking, out-of-order refund rejection, and replacement fulfilment. Eight tests passed in total.
- Database tests now verify separate claims against a two-unit order line, rejection of over-claims, and failed-inspection cancellation and stock release. Replacement reservation expiry is implemented with an owner-controlled preview policy. The process for returning failed-inspection parcels to customers remains open.

## Customer self-service increment

- WA Client Services lets signed-in preview customers open tickets, review replies, send follow-ups, and see unread staff replies. The inbox supports filtering open and closed tickets, paging, replying, closing and reopening.
- Customer and staff workflows passed PostgreSQL-backed HTTP checks covering sign-in boundaries, persisted messages, unread state and closed-ticket behavior. Hosted smoke verified checkout retry, preview account registration and sign-in, order history, ticket persistence, and a staff reply from the live admin inbox.
- Order-linked ticket metadata, attachments, assignments, and customer resolution confirmation are still open. The support inbox currently provides the most recent 100 messages per thread.

## Manual dispatch tracking increment

- Admin can enter a courier and tracking reference together when marking an order shipped. Customer order history shows the recorded courier, reference, shipment date, and delivery date. Existing dates can be recovered from actual shipment audit records.
- PostgreSQL-backed checks verified valid and invalid dispatch updates and customer-visible tracking and delivery. The preview order help link opens Client Services.
- Live courier events and tracking integrations remain open.

## WA Circle wishlist increment

- The preview wishlist persists per customer. Saved pieces retain current price and stock availability, can be removed, and reopen the existing product options. Duplicate saves are safe.
- PostgreSQL-backed checks verified authenticated writes, concurrent duplicate saves, availability, listing, and removal. The wishlist browser flow also passed at 320, 768, and 1440 pixels.
- Membership tiers and descriptive benefits are configurable. Draft earning and redemption rates can be stored, with financial benefits disabled. Store-credit wallets, redemption and return settlement are implemented for simulation. Applying points-based benefits remains open.

## Storefront copy editor increment

- Owners and managers can publish revised announcement and homepage headline text from the admin panel. The storefront applies published text within the existing layout and keeps its fallback wording and preview checkout notice.
- HTTP integration tests verified default copy, permissions, length checks, publication, public readback and stale-edit protection.
- Editing other storefront sections remains open.

## Account updates increment

- WA Circle includes an in-app updates list for new order, fulfilment, return, inspection, refund authorization and staff-reply events. Updates are recorded with their source transaction and marked read per customer.
- PostgreSQL-backed tests verified all three notification categories, read-state changes and unauthenticated request rejection.
- Older events are not backfilled. Outbound messages, rejected-payment alerts and advanced notification preferences remain open.

## Direct product photo upload increment

- Owners and managers can upload or remove preview product photos through Inventory → Edit. The edit entry point is shown on the first visible variant row for each product. The preview stores up to six JPEG, PNG or WebP files per product, each up to 1 MB. Uploaded images appear first in the existing gallery and use the supplied alternative text.
- PostgreSQL-backed checks covered upload permissions, file signature mismatch, catalogue metadata, exact image readback and deletion.
- Production object storage, image derivatives, reordering and bulk uploads remain open. Preview uploads use PostgreSQL and should use synthetic images only.

## Preview finance increment

- Owner and manager roles can review simulated payments and completed refunds, filter by Pakistan dates, and record categorized PKR expenses. Owners can void an expense with an audit reason.
- PostgreSQL-backed checks verified read authorization, totals based on recorded transactions, duplicate submission handling, and expense voids. Hosted admin smoke verified the summary and recording a synthetic expense.
- This is an operational summary. Cost of goods, invoices, exports, supplier balances and full accounting remain open.

## Colour gallery and zoom increment

- Product photo uploads can be assigned to existing colours. Inventory flags colours without assigned uploads. Scoped photos replace the entire quick-view gallery when colour changes, and the bag uses the matching photo. Missing colours display a notice when scoped photos are in use.
- Quick view includes a full-screen photo viewer with zoom controls and keyboard navigation. PostgreSQL tests verified colour validation and readback. Browser checks with synthetic catalogue responses verified colour switching, missing images, zoom and bag images at 320, 768 and 1440 pixels.
- Unified media creation, bulk editing of existing variants, variant-level overrides, advanced touch gestures, high-resolution derivatives, and the complete hosted publication-to-checkout scenario remain open.

## Product and variant creation increment

- Add Product can generate editable SKU and stock rows from selected colours and sizes. A product and its generated variants save atomically, then the same inventory screen opens photo upload for the new product.
- Isolated PostgreSQL tests verified 12 generated variants, starting stocks, and rollback of product creation on duplicate SKUs. Shared pricing uses the product price. Per-variant pricing, cost, and fully unified media drafting remain open.

## Product draft media and shareable pages

- Add Product accepts up to six local image files before saving. The queue shows previews, allows colour and alt text assignment, and supports drag ordering and accessible move buttons. Each colour displays its first ordered photo as its main photo. Product, variants, and queued media save atomically in the preview database.
- Published products have shareable storefront pages linked from collection titles and Quick View. The page uses the existing colour selector, zoom viewer, bag, wishlist, and links to relevant catalogue items.
- PostgreSQL checks verified a private 12-variant draft with three distinct colour images, publish and image readback, and invalid colour rejection. Chromium checks covered page rendering, colour changes, zoom, and bag images at 320, 768, and 1440 pixels using synthetic catalogue responses.
- Hosted verification created a 12-variant draft with distinct Black, Burgundy, and Cream photos, reordered the photo queue, published it, switched colours and used zoom. Synthetic order `WAT-20261128-966CC07E24` recorded Burgundy, L, PKR 1,250. Admin showed one reservation against five units on hand. A subsequent price edit appeared without deployment. The synthetic listing was then unpublished.
- Still open: production object storage and image derivatives, unified editing of saved media, variant pricing and costs, variant-specific images, product specifications and size guides, advanced zoom gestures, Complete the Look, and repeating the complete hosted scenario across desktop, tablet, and mobile.

## Product editing, specifications and variant media

- Add and Edit Product save fabric composition, GSM, fit, model sizing, care and a text size guide. Product pages display those fields when supplied.
- Variant editing is linked from Edit Product. Owners can change SKU, price, cost and stock; checkout and exchange quotes apply the variant price with product-price fallback. Costs stay out of public catalogue responses.
- Variant stock changes compare the previously loaded stock and protect reserved units. A variant with active reservations cannot change colour or size. Checkout continues to snapshot the sold SKU, colour, size and price.
- Saved photos can be reordered with drag and drop or a move button, replaced in place, and associated with an existing variant. Exact variant photos take precedence over colour galleries.
- PostgreSQL tests verified reservation guards, historical price snapshots, media replacement and ordering, and catalogue visibility. Chromium checked price and image selection at 320, 768 and 1440 pixels using synthetic fixtures.
- Hosted preview verified a saved variant edit, a Burgundy L-specific photo, a PKR 1,450 synthetic checkout (WAT-20261128-6EFAA33710), the admin order SKU and the increment from one to two reservations. The synthetic listing was then unpublished.
- Full-screen gallery supports touch pinch, double tap, swipe and panning. Fine-pointer hover offers a magnified view in the gallery. Synthetic Chromium touch-event checks passed at 320, 768 and 1440 pixels. Physical-device touch verification remains open.
- Remaining: fully unified saved-variant bulk editing, variant image assignment during initial creation, production object storage and image derivatives, Complete the Look, and comprehensive checkout verification on every hosted viewport.

## Responsive quality check

- Fixed page-wide overflow caused by admin navigation on smaller phones. Module buttons keep readable labels and the navigation scrolls within its own row.
- Search submitted from a product page now opens the collection with the query applied. The footer FAQ link also routes back to the collection page.
- Chromium checks with fixture data passed for the variant editor, product navigation, gallery and bag at 320, 768 and 1440 pixels. All eight PostgreSQL integration tests passed.

## Hosted checkout reliability QA

- Prevented browser-only order creation on the hosted preview during catalogue startup or outages. Added request timeouts, same-details retry guidance and an in-flight submit guard.
- All eight database tests and the nine-width checkout browser regression passed. Hosted checkout, admin order details and reservations were verified at 390, 768 and 1440 pixels. Added cross-customer privacy assertions and fixed low contrast reported by axe on sampled views. See [QA report](qa-report.md) for coverage and outstanding verification.

## Recovered checkout registration

- Preview checkout can recover the account-claim action after a lost response using the original browser-held secret and idempotency key. The server stores only a hash and never echoes the secret on this flow. Legacy checkout clients retain their existing behaviour.
- Database and nine-width browser regression passed, including reused order identity, denying a replay with the wrong secret, preview signup and sign-in, and keeping the account creation button on the recovered confirmation.
- Sampled dark-mode contrast fixed and checked with axe. Physical-device, alternate-engine, broad modal accessibility and hosted password-resets remain open.

## Requirement register

- **R** Act as the dedicated senior software engineering team, UI/UX design team, e-commerce specialist, cybersecurity specialist and quality assurance team for Waqar Al Anabi.
- **R** Your responsibility is to transform my existing website into a premium, modern, highly professional, user-friendly and fully integrated e-commerce platform that can compete with established international fashion brands.

### 1. Project information

- **R** Brand: Waqar Al Anabi
- **R** Tagline: People not trends
- **R** GitHub repository: myasimsk/waqaralanabi.com
- **R** Development branch: storefront-preview
- **R** Preview website: https://waqar-al-anabi-preview.pages.dev/
- **R** Official domain: www.waqaralanabi.com
- **R** Official burgundy colour: RGB (100, 10, 35) / HEX #640A23
- **R** Brand positioning: Premium, contemporary, Gen-Z-inspired fashion.
- **R** Target markets: Pakistan, Australia and the United States, with future international expansion.
- **R** Review the latest repository, deployed preview, backend, database, previous development conversations and all existing functionality before making changes.
- **R** Do not rebuild working functionality unnecessarily. Improve and extend what has already been developed.

### 2. Strict design instructions

- **R** I already like the existing Gen-Z-inspired storefront design, personality and creative direction.
- **R** DO NOT completely redesign the storefront or change its original vibe.

Preserve:

- **R** Existing Gen-Z-inspired visual identity.
- **R** Creative typography and editorial presentation.
- **R** Existing brand personality.
- **R** Official logo and monogram without modification.
- **R** Burgundy, cream and existing brand colour combinations.
- **R** Existing creative content and design language.
- **R** Existing light and dark modes.
- **R** The “People not trends” philosophy.

Refine the existing design by improving:

- **R** Spacing and alignment.
- **R** Visual consistency.
- **R** Typography hierarchy.
- **R** Navigation.
- **R** Readability.
- **R** Product presentation.
- **R** Mobile responsiveness.
- **R** Loading speed.
- **R** Buttons and interactive elements.
- **R** Subtle, premium animations.
- **R** Accessibility.
- **R** Overall polish and professionalism.
- **R** The website should feel youthful, confident, exclusive, fashionable and premium without becoming visually complicated.
- **R** Do not turn it into a generic Shopify template, traditional luxury website or corporate-looking website.
- **R** Use established international fashion websites as references for functionality and usability, not for copying their visual identities.
- **R** Avoid excessive pop-ups, unnecessary animations, aggressive sales banners, fake scarcity, fake reviews and cheap-looking discount campaigns.

### 3. Storefront and homepage

- **N** Improve the existing homepage while retaining its creative direction.

Implement or refine:

- **I** Responsive desktop and mobile navigation.
- **N** Clean mobile hamburger menu.
- **I** Mobile bottom navigation.
- **N** Intelligent product search.
- **N** Search suggestions and relevant product results.
- **N** Recently searched products.
- **N** Featured collections.
- **N** New arrivals.
- **N** Best sellers based on actual sales data.
- **N** Editorial lookbook.
- **N** Shop the Look functionality.
- **N** Featured product sections.
- **N** Collection launch announcements.
- **I** Newsletter subscription.
- **I** Brand story.
- **N** Customer service information.
- **I** Shipping and delivery information.
- **I** Returns and exchange information.
- **V** Country and currency selection.
- **I** Light and dark modes.
- **I** Accessible and professional footer.
- **N** Social media links.
- **N** Custom branded loading states.
- **I** Helpful empty states.
- **N** Professional error pages.
- **N** All major homepage content should be manageable from the admin panel without editing code.

### 4. Product catalogue and collection pages

- **N** Create a professional catalogue browsing experience.

Include:

- **V** Men, Women and Unisex categories.
- **N** Product subcategories.
- **N** Dedicated collection pages.
- **I** Search and filtering. Tokenized search across name, category, description and colour and combined variant filters passed Chromium checks at 320, 768 and 1440 pixels.
- **I** Filters by size, colour, category, availability and price. Category and combined in-stock size/colour filters are implemented. Standalone availability and price filters remain open.
- **N** Sorting by newest, price and popularity.
- **I** Clear active filter indicators.
- **I** Quick product previews.
- **I** Quick add-to-bag functionality with required variant selection.
- **I** Colour swatches.
- **I** Wishlist functionality. Signed-in creation and removal covered in the database-backed browser walkthrough.
- **N** Recently viewed products.
- **N** Back-in-stock notifications.
- **I** Accurate stock availability.
- **I** Out-of-stock indicators.
- **I** Responsive product grids.
- **N** Shareable collection links.
- **N** Search engine-friendly URLs.
- **N** Keep product cards clean and premium.

### 5. Dedicated product pages

- **N** Every product should have its own shareable and search engine-friendly page.

Include:

- **I** High-quality image gallery.
- **N** Multiple photographs per product and colour.
- **I** Full-screen zoom is verified in quick view. Dedicated product pages and advanced gestures remain open.
- **N** Mobile swipe gestures.
- **I** Product name and price.
- **I** Colour and size selection.
- **I** Accurate variant-level availability.
- **I** Product description.
- **N** Fabric composition.
- **N** Fabric weight where applicable.
- **I** Fit information.
- **I** Care instructions.
- **I** Size guide in centimetres and inches.
- **N** Model height and size worn.
- **N** Saved customer size preferences.
- **I** Estimated delivery information.
- **I** Returns and exchange information.
- **I** Wishlist button. Verified on a published synthetic option.
- **N** Product sharing.
- **N** Back-in-stock alerts.
- **I** Sticky mobile Add to Bag button.
- **N** Related products.
- **I** Curated Complete the Look recommendations implemented. Hosted visual acceptance pending.
- **N** Verified customer reviews.
- **N** Customer review photographs.
- **I** Only display genuine product reviews and actual availability.
- **N** Product photographs are not yet finalised. Do not invent official product photography. Prepare a complete image management system so I can upload final photographs later.

### 6. Shopping bag and checkout

- **N** Make checkout exceptionally simple, reliable and convenient.

Include:

- **I** Persistent shopping bag.
- **N** Synchronisation with customer accounts where appropriate.
- **I** Editable quantities.
- **N** Variant editing.
- **I** Remove items.
- **N** Save for later.
- **I** Product photographs in the bag.
- **I** Accurate pricing.
- **I** Shipping estimates.
- **N** Promotional codes.
- **N** Gift vouchers.
- **N** Eligible loyalty point redemption.
- **N** Eligible store credit redemption.
- **I** Clear order summary.
- **I** Guest checkout.
- **I** Registered customer checkout.
- **I** Saved address selection.
- **I** Address autofill where supported.
- **I** Billing and delivery information.
- **N** Order notes.
- **N** Gift order options.
- **N** Transparent delivery charges.
- **I** Final order confirmation.
- **I** Unique order numbers.
- **N** Downloadable order receipts.
- **I** Clear payment and order statuses.
- **I** Prevent duplicate orders, duplicate payments, incorrect pricing and overselling.
- **I** All authoritative pricing, discounts, credits, shipping charges and stock calculations must be validated by the backend.
- **R** Do not activate real card payments until I explicitly approve the payment provider integration.
- **N** Maintain a safe, database-backed preview checkout for testing.

### 7. Customer panel — WA Circle

Reconciled sections 7–10 against the 18 December 2026 Phase 3.2 checks. V covers synthetic preview functionality. Open launch features and owner decisions remain separate. Section links open individual views in the same Circle panel.

- **V** Develop the customer account into a premium membership and self-service experience called WA Circle.
- **I** Mobile, tablet and desktop browser checks passed. Physical iPhone review is pending.
- **I** WA branding and themed navigation are preserved. Owner visual review remains open.

Include the following sections:


#### Customer dashboard

- **I** Personalised welcome.
- **I** Configured membership appears in Membership. Unconfigured tiers are labelled card previews.
- **V** Loyalty points balance.
- **V** Store credit balance, history and disabled status.
- **V** Recent orders.
- **I** Order and return views show applicable next steps. There is no unified task list.
- **V** Active return or exchange requests.
- **V** Recent notifications.
- **V** Quick-access navigation.

#### My profile

- **V** Personal information.
- **V** Contact details.
- **V** Saved addresses.
- **V** Default delivery address.
- **N** Saved clothing sizes.
- **N** Communication preferences.
- **I** Recovery with single-use codes works on the local simulator. Hosted email delivery is unavailable.
- **I** Ownership and session controls passed isolated regressions. Launch security review remains separate.
- **I** Sign-out and reset revocation work. A customer device list is outside this milestone.
- **N** Account deletion and privacy requests.

#### My orders

- **V** Orders support newer and older pages. The page change was verified with browser fixtures.
- **V** Individual order details.
- **I** Order line variants and quantities are shown. Product thumbnails remain open.
- **V** Payment status.
- **V** Delivery status.
- **V** Downloadable printable HTML invoices for signed-in customers (hosted synthetic orders).
- **N** Buy Again functionality.
- **N** Cancellation requests before eligible dispatch stages.
- **V** Order tracking.
- **I** Payment screenshot submission and resubmission where required.
- **V** Returns and exchange requests.

#### Order tracking


Create a professional visual order timeline covering relevant stages:

- **I** Order placed.
- **I** Payment pending.
- **I** Payment verified.
- **V** Order confirmed.
- **V** Processing.
- **N** Packed.
- **N** Handed to courier.
- **V** Shipped.
- **N** Out for delivery.
- **V** Delivered.
- **V** Display tracking numbers and courier information.
- **I** Staff-supplied courier and tracking data appear after shipping. Live courier integration remains open.
- **R** Never display fabricated live tracking information.

#### Wishlist

- **V** Save and remove products.
- **I** Wishlist opens product options to choose an available variant before adding it to the bag.
- **V** Display current prices.
- **V** Display stock availability.
- **I** Account-scoped wishlist persists server-side. Physical cross-device verification remains open.

#### Notifications


Create an in-website notification centre for:

- **I** Order confirmations.
- **I** Payment approvals or rejections.
- **I** Shipping updates.
- **I** Delivery updates.
- **I** Return and exchange updates.
- **I** Refund updates.
- **I** Support ticket replies.
- **N** Loyalty rewards.
- **N** Back-in-stock notifications.
- **N** Membership announcements.
- **V** Include read and unread states.

### 8. WA Circle loyalty and membership programme

- **I** Owners can configure membership tier names, lifetime-point thresholds and benefit descriptions in WA Control Room. Members can see their current and next tier and progress in WA Circle. Covered by PostgreSQL integration tests. The hosted owner form was verified by saving, reopening and removing a synthetic tier.
- **D** The owner approves active tiers, thresholds and benefits. The hosted test account had no configured tier. Sample cards are viewable while real rewards and wallet transactions stay disabled.

- **I** Card, history and progression views are implemented. Commercial rewards remain disabled.

Membership cards available for preview

- **V** WA Classic card preview. No financial entitlement.
- **V** WA Signature card preview. No financial entitlement.
- **V** WA Privé card preview. No financial entitlement.
- **V** Create premium digital membership cards consistent with the brand identity.

Support:

- **I** Loyalty points.
- **V** Points history and its empty state. Redemption remains disabled.
- **D** Points redemption remains disabled.
- **V** Membership progress.
- **N** Lifetime spending.
- **N** Membership upgrades.
- **N** Exclusive collection access.
- **N** Early access to new releases.
- **N** Complimentary shipping eligibility.
- **N** Birthday rewards where appropriate and consented to.
- **N** Exclusive invitations.
- **N** Special membership benefits.
- **D** All points earning rates, redemption rates, membership thresholds, expiry rules and benefits must be configurable from the admin panel.
- **R** Do not invent permanent financial commitments or activate unapproved reward rates.
- **N** Prevent points abuse, duplicate redemption and incorrect rewards on cancelled or refunded orders.

### 9. Complete returns, refunds and exchanges system

- **V** Review and improve the existing returns and exchanges functionality.
- **R** This is a critical requirement.
- **V** Customers must be able to manage returns and exchanges without contacting us on WhatsApp.

#### Request creation


Customers should be able to:

- **V** Select an eligible delivered order.
- **V** Select individual products and quantities from that order.
- **V** Choose refund or exchange.
- **I** Select a reason.
- **N** Provide additional information.
- **V** Upload a front photograph and back photograph of each returned product, with the tags clearly visible.
- **V** Review and submit the request.
- **V** The return request must remain pending until reviewed by an authorised administrator.
- **I** The return eligibility period should initially be seven days after delivery and configurable from the admin panel.

#### Refund process

- **V** Customer submits the request.
- **I** Admin reviews photographs and details.
- **I** Admin approves, rejects or requests additional information.
- **I** Approved requests show handover guidance and applicable deadlines. There is no live rider booking.
- **I** Returned item is physically received and inspected.
- **V** Only the owner can authorise simulated monetary refunds after inspection.
- **I** Refund is processed within 7–10 days after receipt and successful inspection.
- **V** Customer receives confirmation and can track refund progress.
- **V** Support partial refunds and individual product returns.
- **V** Refund calculations must use the actual amount paid for the returned items, accounting for applicable discounts and credits.
- **R** Never mark a real refund as completed without an actual refund transaction or authorised manual confirmation.

#### Exchange process

- **V** Customers must be able to select replacement products from the available catalogue.

Automatically calculate:

- **V** Original eligible item credit.
- **V** Replacement product total.
- **I** Applicable shipping charges.
- **V** Exchange difference before staff-confirmed shipping.
- **I** Remaining credit or refund if the replacement costs less.

Example:

- **R** Original returned product of PKR 5,000.
- **R** New replacement product of PKR 7,000.
- **R** Additional amount payable of PKR 2,000, excluding applicable delivery charges.
- **V** The customer must see the adjusted amount before submitting the request.
- **V** The replacement order must remain pending until approved by an authorised administrator.
- **V** Allow customers to exchange one item from a multi-item order without affecting unrelated products.
- **I** Support appropriate stock reservation, reservation expiry, physical inspection, payment difference verification and final replacement order confirmation.
- **V** Prevent duplicate refunds, duplicate exchange credits and unauthorised stock changes.

#### Admin returns management


Include:

- **I** Pending requests.
- **I** Request details.
- **I** Original order details.
- **I** Individual returned products.
- **I** Front and back product photographs.
- **I** Replacement products.
- **I** Financial calculations.
- **V** Approval and rejection controls.
- **N** Requests for additional information.
- **I** Return shipping instructions.
- **I** Physical inspection status.
- **I** Refund processing status.
- **I** Exchange order status.
- **I** Internal notes.
- **V** Customer-visible notes.
- **I** Complete activity history.
- **I** Keep customer-uploaded photographs private and accessible only to authorised parties.

### 10. Customer support — WA Client Services

- **I** In-site tickets, thread history, replies and unread status work. Additional help features below remain open.
- **V** Members can open a ticket and reply in WA Client Services without leaving the site.

Include:

- **N** Dedicated Help Centre.
- **N** Searchable frequently asked questions.
- **V** Support ticket creation.
- **I** Order help pre-fills the ticket subject with the order reference. It is editable.
- **N** Support categories.
- **N** Image and document attachments.
- **V** Conversation history.
- **V** Customer replies.
- **V** Ticket status tracking.
- **I** Notifications for new replies. The customer portal and staff inbox support replies and unread status.
- **N** Resolution confirmation.

Support categories should include:

- **N** Order enquiries.
- **N** Payment issues.
- **N** Delivery issues.
- **N** Product enquiries.
- **N** Returns.
- **N** Exchanges.
- **N** Refunds.
- **N** Account issues.
- **N** General assistance.

The admin panel should contain a central customer support inbox with:

- **N** New tickets.
- **N** Open tickets.
- **N** Pending tickets.
- **N** Resolved tickets.
- **N** Staff assignment.
- **N** Priority levels.
- **N** Internal notes.
- **N** Reply templates.
- **N** Search and filters.
- **N** Response time tracking.
- **N** WhatsApp can remain an optional contact channel, but the website must be capable of independently handling normal customer service operations.

### 11. Admin panel — WA Control Room

- **I** Transform the existing admin panel into a complete, professional and easy-to-use business management platform.
- **N** The admin panel must prioritise simplicity, efficiency and usability.
- **N** I am a business owner, not a software developer. I should be able to manage the entire business without touching code.
- **R** Do not make the admin panel unnecessarily creative or complicated.

Use:

- **I** Clean sidebar navigation.
- **N** Clearly labelled icons.
- **N** Logical module grouping.
- **I** Search functionality.
- **I** Simple forms.
- **I** Clear action buttons.
- **I** Consistent tables.
- **N** Helpful descriptions.
- **I** Confirmation dialogs for sensitive actions.
- **I** Clear success and error messages.
- **I** Responsive desktop, tablet and mobile layouts.
- **I** Appropriate pagination.
- **N** Date filters.
- **N** Export options.
- **I** Useful keyboard navigation.
- **I** Clear permission restrictions.
- **N** Use burgundy as a restrained brand accent while prioritising readability.

#### Recommended admin navigation

- **N** Overview

Commerce:

- **I** Orders.
- **I** Payments.
- **I** Returns and exchanges.
- **N** Shipping.

Products:

- **I** Product catalogue.
- **N** Collections.
- **I** Inventory.
- **N** Media library.
- **N** Suppliers.

Customers:

- **I** Customer records.
- **N** WA Circle.
- **N** Store credits.
- **N** Customer support.

Business:

- **N** Finance.
- **N** Expenses.
- **N** Reports.
- **N** Analytics.

Marketing:

- **N** Campaigns.
- **N** Discount codes.
- **N** Gift vouchers.
- **I** Newsletter.
- **N** Customer segments.

Website:

- **N** Homepage editor.
- **N** Content and pages.
- **I** Navigation.
- **N** Policies.
- **N** SEO settings.

Administration:

- **I** Staff and permissions.
- **N** Store settings.
- **N** Notifications.
- **I** Activity logs.
- **N** Security.
- **I** Group related modules into collapsible navigation sections to prevent clutter.

### 12. Admin overview dashboard

- **N** Create an actionable business dashboard.

Display accurate information from the database, including:

- **N** Today's sales.
- **N** Weekly sales.
- **N** Monthly sales.
- **I** Gross revenue.
- **N** Net sales.
- **N** Gross profit.
- **N** Net profit where sufficient expense data exists.
- **I** Total orders.
- **N** Average order value.
- **N** New customers.
- **N** Returning customers.
- **N** Refund totals.
- **I** Pending payments.
- **N** Pending return requests.
- **N** Pending exchange requests.
- **I** Orders awaiting dispatch.
- **I** Low-stock products.
- **N** Open support tickets.
- **N** Best-selling products.
- **I** Recent activity.
- **N** Sales performance charts.
- **N** Allow date range selection and period comparison.
- **N** Create a “Requires Your Attention” section that directly links to pending tasks.
- **R** Never present invented financial figures as actual business data.

### 13. Product and inventory management

- **N** Create a complete product management system.

Allow authorised administrators to:

- **I** Create, edit, archive and publish products.
- **N** Create product categories and collections.
- **N** Manage product names and descriptions.
- **I** Set product prices.
- **N** Set product costs.
- **I** Manage sizes and colours.
- **I** Generate or enter SKUs.
- **I** Upload product photographs.
- **I** Assign photographs to specific colours.
- **N** Manage fabric information.
- **N** Manage care instructions.
- **N** Manage size guides.
- **N** Schedule product launches.
- **N** Feature products on the homepage.
- **N** Configure related products.
- **I** Product settings persist curated recommendations. Hosted editor acceptance pending.
- **N** Bulk edit products.
- **N** Import and export product data.
- **N** Duplicate product records safely.

Inventory functionality should include:

- **I** Variant-level stock quantities.
- **I** Available stock.
- **I** Reserved stock.
- **N** Sold stock.
- **N** Returned stock.
- **N** Damaged stock.
- **I** Stock adjustments.
- **I** Low-stock alerts.
- **N** Inventory movement history.
- **I** Restocking.
- **N** Inventory valuation.
- **N** Warehouse locations.
- **N** Stock transfers where applicable.
- **N** Prepare the system for multiple warehouses and international expansion without unnecessarily complicating current Pakistan operations.
- **I** Maintain accurate stock records and prevent negative inventory.

### 14. Media library

- **N** Create a professional media management system.
- **N** I should be able to upload photographs directly from the admin panel without using GitHub or external image URLs.

Include:

- **N** Drag-and-drop uploads.
- **N** Multiple image uploads.
- **N** Image previews.
- **N** Image organisation.
- **N** Product assignment.
- **N** Colour variant assignment.
- **N** Image reordering.
- **N** Alt text.
- **N** Image optimisation.
- **N** Appropriate image compression.
- **N** Responsive image formats.
- **N** Safe deletion.
- **N** Duplicate detection where practical.
- **N** Use secure, persistent object storage suitable for production.
- **R** Do not store customer return photographs or payment screenshots in publicly accessible product media storage.

### 15. Website content management system

- **N** Create a simple visual website editor inside the admin panel.

I should be able to manage:

- **N** Homepage banners.
- **N** Hero images.
- **N** Hero text.
- **N** Announcement bars.
- **N** Featured products.
- **N** Featured collections.
- **N** Lookbook images.
- **N** Promotional content.
- **N** Brand story.
- **N** Frequently asked questions.
- **N** Footer content.
- **N** Social media links.
- **N** Contact information.
- **N** Shipping policies.
- **N** Return policies.
- **N** Privacy policy.
- **N** Terms and conditions.
- **N** Navigation menus.
- **N** SEO metadata.
- **N** Include preview, draft and publish functionality where appropriate.
- **N** Provide safe, predefined editable sections instead of an unnecessarily complicated page builder.
- **N** Allow me to update content without accidentally breaking the website layout.

### 16. Order and payment management

- **N** Create an efficient order management workflow.

Include:

- **I** All orders.
- **I** Order search.
- **I** Order filters.
- **I** Order details.
- **I** Payment status.
- **I** Customer details.
- **I** Delivery details.
- **I** Product variants.
- **N** Internal notes.
- **N** Customer-visible updates.
- **I** Payment proof review.
- **I** Payment approval and rejection.
- **I** Order confirmation.
- **I** Packing status.
- **I** Dispatch status.
- **I** Tracking number assignment. Staff-entered references only.
- **I** Cancellation management.
- **N** Invoice generation.
- **N** Packing slips.
- **N** Shipping labels where supported.
- **N** Bulk order processing.
- **N** Order export.
- **I** Order activity history.
- **I** Ensure all order and payment transitions are validated and authorised.
- **I** Keep payment screenshot uploads private and protected.
- **I** Prevent duplicate approvals and invalid status changes.

### 17. Finance and accounting manager

- **N** Create an integrated finance management module suitable for operating a growing clothing brand.

Include:

- **N** Sales revenue.
- **N** Discounts.
- **N** Refunds.
- **N** Shipping income.
- **N** Cost of goods sold.
- **N** Product manufacturing costs.
- **N** Packaging costs.
- **N** Courier expenses.
- **N** Marketing expenses.
- **N** Salaries.
- **N** Operational expenses.
- **N** Other income and expenses.
- **N** Outstanding payments.
- **N** Supplier payments.
- **N** Payment reconciliation.
- **N** Gross profit.
- **N** Net profit.
- **N** Profit margins.
- **N** Monthly financial summaries.
- **N** Cash flow reporting where sufficient data exists.
- **N** Allow expense categories, expense entry, receipt attachments, date filters and financial exports.
- **N** Support downloadable PDF and CSV reports.
- **N** Use actual transaction records and historical product costs for financial calculations.
- **N** Avoid double-counting exchanges, refunds, credits or cancelled orders.
- **N** Keep finance permissions separate from ordinary order management permissions.
- **R** Do not represent this module as certified accounting or tax software unless the relevant requirements have actually been met.

### 18. Shipping and courier management


Include:

- **I** Shipping zones. Implemented and tested with isolated rules. Hosted rule activation awaits owner approval.
- **N** City-based delivery charges.
- **N** Country-based shipping charges.
- **I** Estimated delivery times. Implemented and tested with isolated rules. Hosted rule activation awaits owner approval.
- **I** Free shipping rules. Implemented and tested with isolated rules. Hosted rule activation awaits owner approval.
- **N** Courier company records.
- **I** Tracking numbers. Staff-entered references appear in customer order history.
- **I** Dispatch records. Manual fulfilment and dated shipment records are implemented.
- **I** Delivery status. Manual status updates are supported. Live carrier events remain external.
- **N** Failed delivery management.
- **N** Return-to-origin management.
- **N** Cash-on-delivery reconciliation if enabled.
- **N** Return shipping management.
- **N** Prepare a modular courier integration system.
- **R** Do not invent courier API credentials or claim live integrations are working when they are not.

### 19. Marketing and promotional management


Include:

- **I** Discount code creation. Implemented and tested with isolated rules. Hosted rule activation awaits owner approval.
- **I** Percentage and fixed-value discounts. Implemented and tested with isolated rules. Hosted rule activation awaits owner approval.
- **I** Minimum spending requirements. Implemented and tested with isolated rules. Hosted rule activation awaits owner approval.
- **I** Product-specific discounts. Implemented and tested with isolated rules. Hosted rule activation awaits owner approval.
- **I** Collection-specific discounts. Implemented and tested with isolated rules. Hosted rule activation awaits owner approval.
- **N** Membership-specific offers.
- **I** Usage limits. Implemented and tested with isolated rules. Hosted rule activation awaits owner approval.
- **I** Expiry dates. Implemented and tested with isolated rules. Hosted rule activation awaits owner approval.
- **N** Gift vouchers.
- **N** Store credit.
- **N** Scheduled campaigns.
- **I** Newsletter subscriber management.
- **N** Customer segmentation.
- **N** Back-in-stock notifications.
- **N** Abandoned shopping bag recovery with appropriate consent.
- **N** Campaign performance tracking.
- **N** Make every promotional rule configurable.
- **N** Protect the premium brand positioning by avoiding aggressive or misleading sales techniques.
- **R** Do not send real marketing emails until the official email service is configured and approved.

### 20. Analytics and reporting

- **N** Create meaningful analytics that help me make business decisions.

Include:

- **N** Sales by day, week, month and year.
- **N** Sales by product.
- **N** Sales by category.
- **N** Sales by colour.
- **N** Sales by size.
- **N** Best-selling products.
- **N** Slow-moving products.
- **N** Product profitability.
- **N** Inventory turnover.
- **N** Customer lifetime value.
- **N** New versus returning customers.
- **N** Average order value.
- **N** Conversion rate where reliable tracking is available.
- **N** Shopping bag abandonment.
- **N** Return rates.
- **N** Refund reasons.
- **N** Exchange reasons.
- **N** Discount performance.
- **N** Loyalty programme performance.
- **N** Customer support performance.
- **N** Sales by city and country.
- **N** Allow filtering, period comparisons and appropriate report exports.
- **N** Respect customer privacy and consent requirements.

### 21. Supplier management


Include:

- **N** Supplier records.
- **N** Manufacturer information.
- **N** Contact information.
- **N** Product sourcing information.
- **N** Purchase orders.
- **N** Ordered quantities.
- **N** Received quantities.
- **N** Manufacturing costs.
- **N** Outstanding supplier payments.
- **N** Supplier invoices.
- **N** Restocking history.
- **N** Internal notes.
- **N** Integrate received inventory with the stock management system.

### 22. Staff management and permissions

- **N** Create secure role-based access control.

Support roles such as:

- **I** Owner.
- **I** Administrator.
- **N** Store manager.
- **N** Finance manager.
- **N** Inventory manager.
- **N** Order fulfilment staff.
- **N** Customer support staff.
- **N** Marketing manager.
- **I** Allow configurable permissions where practical.
- **N** Employees should only see and manage information relevant to their responsibilities.
- **N** Protect sensitive financial information, customer information and administrative settings.
- **I** Record important administrative actions in an audit log.
- **N** Require appropriate confirmation for destructive or financially sensitive actions.
- **N** Support secure staff account creation, password management, account deactivation and session revocation.

### 23. Store settings


Create a central settings module for managing:

- **N** Store information.
- **N** Business contact information.
- **N** Country availability.
- **N** Currencies.
- **N** Shipping rules.
- **N** Tax configuration.
- **N** Payment methods.
- **N** Bank transfer information.
- **N** Return eligibility periods.
- **N** Refund processing rules.
- **N** Loyalty programme rules.
- **N** Membership benefits.
- **N** Inventory alert thresholds.
- **N** Order numbering.
- **N** Invoice information.
- **N** Notification preferences.
- **N** Customer account settings.
- **N** Maintenance and launch controls.
- **N** Sensitive credentials must remain securely managed through appropriate deployment secrets and must never be exposed through ordinary admin settings.

### 24. International expansion readiness

- **N** Prepare the architecture for future operations in Pakistan, Australia, the United States and additional countries.

Support configurable:

- **N** Countries and markets.
- **N** Local currencies.
- **N** Country-specific pricing.
- **N** Regional product availability.
- **N** Shipping zones.
- **N** Regional inventory.
- **N** Warehouse locations.
- **N** Country-specific tax settings.
- **N** Local payment methods.
- **N** Local address formats.
- **N** Country-specific policies.
- **R** Keep Pakistan as the active initial market unless I approve additional markets.
- **R** Do not activate international selling until the relevant payment, tax, shipping and legal requirements are verified.

### 25. Mobile-first experience

- **I** Treat mobile usability as a critical requirement.

Test and improve:

- **I** Homepage.
- **I** Navigation.
- **I** Product grids.
- **I** Product image galleries.
- **I** Search.
- **I** Filters.
- **I** Size and colour selection.
- **I** Shopping bag.
- **I** Checkout.
- **I** Customer dashboard.
- **I** Returns and exchanges.
- **I** Support tickets.
- **I** Admin dashboard.
- **I** Product management.
- **I** Order management.

Ensure:

- **I** No horizontal overflow.
- **I** No overlapping text.
- **I** No inaccessible buttons.
- **I** No broken layouts.
- **I** No hidden important information.
- **I** No unnecessary scrolling.
- **I** Appropriate touch target sizes.
- **I** Responsive typography.
- **I** Smooth interactions.
- **I** Fast loading.
- **I** Accessible forms.
- **I** Correct keyboard behaviour.
- **I** Test common mobile, tablet and desktop viewport sizes.

### 26. Performance, accessibility and SEO


Improve:

- **N** Core Web Vitals.
- **N** Image optimisation.
- **N** Lazy loading.
- **N** JavaScript efficiency.
- **N** CSS efficiency.
- **N** Caching.
- **N** Database query performance.
- **N** API response performance.
- **N** Font loading.
- **N** Search engine-friendly URLs.
- **N** Page titles.
- **N** Meta descriptions.
- **N** Product structured data.
- **N** Open Graph sharing previews.
- **N** Sitemap.
- **N** Canonical URLs.
- **I** Accessible navigation.
- **N** Keyboard accessibility.
- **N** Screen reader compatibility.
- **I** Colour contrast.
- **I** Reduced-motion preferences.
- **I** Helpful form validation.
- **N** Target WCAG 2.2 AA accessibility where practical and verify it through testing.
- **I** Keep the development preview excluded from search engine indexing.
- **N** Prepare production SEO settings without activating the public launch.

### 27. Security and data protection

- **N** Conduct a comprehensive security review.

Implement or verify:

- **I** Secure authentication.
- **I** Secure password hashing.
- **I** Administrative role enforcement.
- **I** Server-side authorisation.
- **I** Session security.
- **I** Rate limiting.
- **I** Input validation.
- **I** SQL injection protection.
- **I** Cross-site scripting protection.
- **I** CSRF protection.
- **I** Secure cookies.
- **I** Appropriate CORS settings.
- **I** Secure file uploads.
- **I** File type and size validation.
- **I** Private customer documents.
- **I** Payment proof security.
- **I** Protection against duplicate transactions.
- **I** Protection against price manipulation.
- **I** Protection against stock manipulation.
- **N** Protection against loyalty points abuse.
- **I** Protection against duplicate refunds.
- **I** Secure environment variables.
- **I** Dependency security.
- **I** Safe error messages.
- **I** Audit logs.
- **N** Database backup and recovery procedures.
- **N** Customer privacy controls.
- **R** Never expose passwords, database credentials, API keys or other secrets in GitHub, browser code, logs or public responses.
- **R** Do not weaken security simply to make preview testing easier.

### 28. Backend and database architecture

- **N** All major functionality must operate through a properly integrated backend and database.
- **R** Do not create disconnected frontend-only demonstrations for important business functionality.

Ensure:

- **N** Storefront, customer panel and admin panel share consistent database records.
- **I** Orders created through checkout appear in the admin panel.
- **I** Customer order history reflects actual database records.
- **I** Inventory changes synchronise correctly.
- **I** Return and exchange requests appear in the admin panel.
- **I** Admin decisions appear in the customer panel.
- **I** Loyalty balances remain consistent.
- **I** Finance records reflect valid transactions.
- **N** Support messages synchronise correctly.
- **I** Data persists across browsers and devices where appropriate.
- **I** Database migrations are safe and reproducible.
- **N** API contracts are documented.
- **I** Concurrent operations are handled safely.
- **I** Database transactions protect critical financial and inventory operations.
- **N** Review existing backend functionality before adding duplicate services.
- **N** Use maintainable architecture and avoid unnecessary infrastructure costs.

### 29. Development and deployment restrictions


These instructions are mandatory:

- **R** Work exclusively on the storefront-preview branch.
- **R** Do not merge into main.
- **R** Do not modify the current public landing page.
- **R** Do not activate the official domain.
- **R** Do not enable real payments.
- **R** Do not send real customer emails or marketing messages.
- **R** Do not use real customer information for testing.
- **R** Do not expose credentials.
- **R** Do not change the official logo.
- **R** Do not replace the existing Gen-Z-inspired design.
- **R** Do not remove working functionality without a justified replacement.
- **R** Do not introduce paid subscriptions or infrastructure costs without my approval.
- **R** Do not perform destructive database operations without appropriate backups and approval.
- **R** Use GitHub, Cloudflare, Render and the cloud browser where available and authorised.
- **R** Request my assistance only for essential authentication, permissions, external service configuration or business decisions.
- **R** I do not want to manually edit code or execute terminal commands unless absolutely unavoidable.

### 30. Execution methodology

- **R** Do not attempt to add every feature in a single uncontrolled change.
- **R** First, perform a complete audit of the current implementation and establish a baseline.
- **R** Create a persistent implementation tracker containing every requirement in this document.

Classify each requirement as:

- **R** Already implemented and verified.
- **R** Implemented but requires improvement.
- **R** Not implemented.
- **R** Blocked by external configuration.
- **R** Requires a business decision.
- **R** Then execute the project in controlled phases.

#### Phase 1 — Foundation

- **R** Audit the existing code and deployment.
- **R** Fix existing bugs.
- **R** Verify database connectivity.
- **R** Verify API connectivity.
- **R** Establish reliable preview checkout.
- **R** Resolve authentication and synchronisation issues.
- **R** Establish safe database migrations and automated testing.

#### Phase 2 — Storefront

- **R** Refine the existing Gen-Z design.
- **R** Improve mobile responsiveness.
- **R** Implement product pages.
- **R** Improve collections, search and filtering.
- **R** Add wishlist, size guides and product recommendations.
- **R** Improve shopping bag and checkout.

#### Phase 3 — Customer experience

- **R** Improve WA Circle.
- **R** Implement complete order tracking.
- **R** Improve returns, refunds and exchanges.
- **R** Implement notifications.
- **R** Implement support tickets.
- **R** Implement loyalty and store credit management.

#### Phase 4 — Admin and business operations

- **R** Simplify and improve the admin interface.
- **R** Implement product and media management.
- **R** Implement website content management.
- **R** Improve inventory and order management.
- **R** Implement finance, supplier and shipping management.
- **R** Implement marketing, analytics and reporting.
- **R** Implement staff permissions.

#### Phase 5 — Security and quality assurance

- **R** Conduct security testing.
- **R** Conduct accessibility testing.
- **R** Conduct performance testing.
- **R** Conduct mobile and desktop testing.
- **R** Conduct database integrity testing.
- **R** Conduct end-to-end testing.
- **R** Fix all discovered critical and high-priority issues.

#### Phase 6 — Preview deployment and final review

- **R** Deploy the verified preview.
- **R** Prepare synthetic demo data.
- **R** Verify customer and admin login.
- **R** Verify all completed workflows.
- **R** Provide a final feature checklist.
- **R** Provide a simple owner operating guide.
- **R** Identify remaining external dependencies.
- **R** Prepare the website for my final approval.
- **R** Commit changes in logical, reviewable increments.
- **R** Run relevant automated tests and builds after each major phase.
- **R** Do not repeatedly ask me whether to continue to the next phase. Continue independently within the approved scope unless blocked by a genuine decision, permission or security requirement.

### 31. Mandatory end-to-end testing

- **N** Test complete scenarios rather than only checking individual pages.

At minimum, verify:

- **V** Guest checkout.
- **V** Customer registration.
- **V** Customer login.
- **E** Password recovery in the supported test environment.
- **I** Product creation.
- **I** Product editing.
- **I** Single-file preview photo upload with colour assignment has PostgreSQL coverage. Unified media management and hosted end-to-end coverage remain open.
- **I** Stock management.
- **V** Customer order placement.
- **V** Admin order visibility.
- **V** Payment proof submission.
- **I** Payment approval and rejection.
- **I** Order fulfilment.
- **N** Customer order tracking.
- **N** Invoice generation.
- **V** Single-item return from a multi-item order.
- **N** Multiple-item return.
- **N** Partial refund.
- **V** Exchange for a more expensive product.
- **N** Exchange for a less expensive product.
- **N** Exchange for an equally priced product.
- **V** Front and back photograph submission.
- **I** Admin return approval and rejection.
- **N** Stock restoration following eligible returns.
- **N** Duplicate refund prevention.
- **I** Loyalty points earning and redemption.
- **N** Store credit transactions.
- **N** Support ticket creation and replies.
- **N** Staff permission restrictions.
- **N** Finance calculations.
- **N** Website content editing.
- **I** Mobile responsiveness.
- **I** Data persistence across devices.
- **R** Use synthetic test accounts, products, orders, payments and financial records.
- **N** Clearly distinguish automated tests, manually verified workflows and features that remain untested.
- **R** Do not claim that a feature works simply because its interface exists.

### 32. Final delivery requirements


At the end of the project, provide:

- **I** Working storefront preview URL.
- **I** Working customer panel access instructions.
- **I** Working admin panel URL.
- **I** Secure instructions for establishing my owner account.
- **I** Complete implemented feature checklist.
- **I** Automated and manual testing results.
- **I** Known limitations and remaining blockers.
- **N** External integrations still required.
- **N** Simple business owner operating guide.
- **I** Final launch-readiness checklist.

My ideal outcome is that the website is fully prepared and only the following external launch requirements remain:

- **E** Uploading final product photographs and approved product information.
- **E** Configuring official email delivery.
- **E** Integrating and approving real card payments.
- **E** Connecting courier services where required.
- **D** Completing necessary business and legal settings.
- **D** My final approval to connect the official domain.
- **R** Do not mark the project as launch-ready if critical functionality is incomplete or unverified.

## Final instruction

- **N** I want Waqar Al Anabi to deliver an exceptional online fashion shopping experience while giving me a complete, simple and powerful business management platform.
- **N** Preserve the original Gen-Z-inspired storefront personality. Make it cleaner, faster, more polished and easier to use.
- **N** Make WA Circle feel premium and exclusive.
- **N** Make WA Control Room professional, intuitive and practical enough for a non-technical business owner and employees to operate confidently.
- **R** Do not merely explain how these features could be developed. Perform the development, implementation, integration, testing and deployment using the available authorised tools.
- **N** Take ownership of the project, work systematically and prioritise quality, reliability, security and user experience over rushing to completion.
- **N** Begin with the current implementation audit and proceed with execution.

## Launch Blockers

- **Approval** WA Circle financial rules remain disabled. The owner must approve earning and redemption rates, credit rules and fraud controls before they can be activated. Wallet issuance and redemption are implemented and verified in isolated simulation. Hosted credit activation still requires explicit owner approval. No expiry policy is configured.
- **External configuration** Set up official email and verify account verification and password recovery end to end. Card payments require the approved gateway and sandbox-to-production verification.
- **External configuration** Deploy and validate durable production media storage and backups. Confirm the free-tier limits before moving any product media.
- **External configuration** Confirm courier and supplier data sources before integrating their services. Manual courier and tracking entry is already implemented.
- **QA** Validate WebKit and Firefox where tooling is available, test real touch devices, and complete keyboard, modal, accessibility and Core Web Vitals coverage.
- **Implementation** Approve the replacement expiry policy for rollout. Finish product editor and bulk inventory workflows, remaining Control Room modules and storefront enhancements before launch sign-off.

## WA Circle store credit

- Migration 025 adds a PKR wallet and transaction ledger. Wallet locks and idempotency constraints protect issuance, redemption, settlement and reversal. Owners manage credits from the customer record.
- Customers can view their balance and history, apply credit at preview checkout and see the remaining amount payable. Unpaid cancellation restores the wallet in the same transaction as stock release. Completed returns restore the allocated wallet amount to the original wallet.
- Owners can separately allow refund or exchange balances to settle as credit. The owner must select that outcome for the individual settlement. Cash refunds and return credit remain distinct in Finance.
- Issuance and redemption require the preview-only environment switch, which defaults to false. Credits have no expiry under the current policy.

## Exchange replacement reservation expiry

- Owners can set a 1–720 hour reservation window under Returns & exchanges. The draft default is 168 hours, with enforcement disabled. Only approvals while enabled receive a deadline. Pausing enforcement preserves deadlines already assigned. Changing the duration affects future approvals.
- The required customer action is delivery of the original parcel, evidenced by staff recording receipt. Unreceived requests expire after their deadline. A restart sweep and a once-per-minute worker process due requests while the preview API runs. Late receipt also checks expiry transactionally.
- An expired replacement is cancelled, its pending simulated payment is closed and its reserved stock is released atomically. The exchange and customer notice show the expiry, and a system audit entry links the replacement. Received, dispatched, completed and paid replacements are protected.

## Checkout and order-document release after 7b418f2

- Database checkout is required on all hostnames. Reviewed merchandise subtotals are validated server-side. Local PostgreSQL and browser regression results are in qa-report.md.
- Customer invoices and staff invoices and packing slips use original order item snapshots. Downloads are printable HTML. Customer ownership and sign-in boundaries have database test coverage.
- Product editors can curate related and Complete the Look product IDs. Storefront links resolve against the published catalogue. Hosted editing and multi-variant photo walkthroughs remain outstanding.
- See bug-register.md, launch-readiness.md, owner-operating-guide.md, domain-migration-checklist.md, post-launch-roadmap.md and owner-acceptance-checklist.md for release evidence and outstanding work. Earlier baseline entries are historical.

## Failed-inspection parcel dispatch

Owners and managers can record a courier and tracking reference when sending a failed-inspection parcel back to its customer. Both portals show the dispatch. A single database statement saves the tracking, posts the customer notification and writes the staff audit entry. This records an actual dispatch without creating a shipping charge, refund or inventory movement. Migration 027 is additive.

## Hosted invoices and private draft thumbnails

Hosted order creation, registration, history and invoice download passed at three widths for 787be58. The 390 px test recovered the original order after a dropped response. See qa-report.md for the order identifiers. The saved-photo editor now shows private thumbnails and labels the first image as the main photo. Database tests verified unpublished photos are unavailable through the public route and require an editor session through the staff route.

## Recovery and checkout display

The recovery rehearsal in backend/tests/recovery creates two temporary local databases, applies migrations and exercises pg_dump and pg_restore. It reconciles historical order data, payment, inventory reservations and media. Provider backup retention and restoration in the future production environment remain open. Checkout displays fractional PKR prices and enforces the API limits on new bag entries. See qa-report.md for hosted private thumbnail and packing-slip verification.

## Product image delivery

Published product photos can serve optimised WebP thumbnails and card images. The full original is available in the zoom viewer. Migration 028 stores reusable renditions and invalidates them when a photo is replaced. Each public read checks current publication before honouring a conditional request. Admin photo and customer evidence routes retain private access. The Add Product photo queue can assign a photo to one generated colour and size before saving. Production object storage and provider backup configuration remain outstanding.

Saved bag reconciliation now preserves published product identity across inventory refreshes. The preview Render blueprint explicitly selects storefront-preview. Regression checks run with node --test qa/bag-identity.test.mjs.

Catalogue originals can now use a private R2 bucket when the four Render settings are supplied. Content-addressed keys let replacements preserve prior originals for historical recovery. Existing database images remain readable. Inventory can save up to 80 visible stock edits as one audited operation. Preview bucket activation and Neon recovery verification are tracked in catalogue-storage-recovery.md.

The isolated restore can now verify every referenced catalogue original by checksum with `npm run catalogue:verify-recovery` from the backend. See the storage runbook for provider access, monitoring and validation.

## Control Room launch milestone

- Finance now preserves unit costs on new order lines and exchange replacements. The report shows missing cost coverage, known item costs and cash after recorded refunds, expenses and known costs. The date-range CSV is available to owners and managers. Historical orders with no snapshot remain unknown.
- Owners can create, change roles, disable, reactivate and reset passwords for non-owner staff. Updates revoke staff sessions and are audited. Catalogue costs remain restricted to owners and managers.
- Phones use a workspace selector and labelled record cards in Inventory, Orders, Customers and Finance. Larger screens retain the sidebar and tables.
- Delivery, returns, privacy and terms drafts are in business-policy-drafts.md. The preview retains free standard delivery across Pakistan. Configurable delivery pricing, discount redemption, additional profitability reporting and final policy publication remain open.

### Product editing and editorial management · 29 November
The product editor saves changed SKU, colour, size, price, cost, stock and photo assignments in one database transaction. Conflicts roll back the entire edit. The content editor supports campaign photos from published products, collection links, banners, additional shopping questions, story, footer, social and contact details. Privacy and terms drafts are restricted to editors.

### Commercial settings, finance and WA Circle
Owner-only Delivery & discounts saves versioned regional charges, thresholds and delivery estimates. Percentage and fixed discounts support dates, minimum spend, usage caps and product/collection eligibility. Rules start disabled. Preview checkout checks totals and records eligible line allocations, shipping, delivery estimate and discount in the database. A redemption counts once at order placement, including orders later cancelled. WA Circle supports address editing and paged points history. Finance separates delivered sales and shipping, discounts, settled returns, recorded payments, expenses, historical costs and gross profit.

### Checkout and WA Circle acceptance · 30 November

Chromium with reduced motion completed real database-backed checkout, registration, order history, profile and address editing and a support ticket at 390, 768 and 1440 px. The checkout province selector shares the supported regions with Control Room. See qa-report.md for environments and coverage limits.

### Owner acceptance candidate, 30 November

Firefox and WebKit coverage now includes local full-stack customer sessions and the responsive Control Room fixture. Closed drawers are inert, account entry avoids a duplicate session request, and the bag requests an uploaded thumbnail instead of its original. See qa-report.md and the separate owner-acceptance-checklist.md.

### Hosted customer and staff reconciliation, 3 December

Order `WAT-20261203-ADA4D99613` passed mobile Chromium customer acceptance and hosted staff fulfilment through simulated COD delivery. The staff reply persisted in the matching support ticket. After delivery, the Control Room inventory row for `WA-PREVIEW-POLO-2-M` showed 9 units on hand, 3 reserved and 6 available. These totals agree arithmetically. A before-and-after observation or ledger entry is still needed to attribute the stock movement to this order. Customer-side receipt of the reply, post-delivery return/exchange submission and physical-device testing remain open. See [launch readiness](launch-readiness.md) for run evidence.

## Phase 3.1 · Customer shopping experience

[Pakistan preview](https://waqar-al-anabi-preview.pages.dev/?store=pk) · [Application 7c5f01b](https://github.com/myasimsk/waqaralanabi.com/commit/7c5f01b0aedfb5c40a788a49636af7bfbc24f803) · [Storefront and PostgreSQL checks](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50020885737) · [Signature browser checks](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50020885746)

Scope ends at Phase 3.1. Verified previous checkpoint 1df92de on the branch and Cloudflare. Rechecked all three Phase 2.11 Signature jobs and four applicable compatibility/build jobs. No new checkout system, backend change, visual redesign or Rack experiment.

### Corrections

| Area | Observation and change | Evidence |
| --- | --- | --- |
| Collection to product | White XL opened as Black M in the prior storefront. Cards now use the matching variant for the photograph, displayed price, link and quick options. An explicit sold-out size stays unavailable. | Reproduced on the prior deployed files. White XL retained in six viewport/theme checks and a fresh hosted guest session. Synthetic Burgundy XL could not be added. |
| Discovery | Searching men also matched women. Added category terms, native product-name suggestions, price and stock selectors. Filtering checks one variant at a time. Sorting uses the displayed price. | Synthetic low, middle and high price bands, stock intersection, empty reset, search, navigation and sorting tests in qa/storefront-controls.mjs. Native suggestion popup presentation depends on browser. |
| Sizing and details | Database order produced L, M, S, XL. Sizes now follow garment order. The default guide lists actual sizes and the full product link carries the selected options. | Colour, size, price and unavailable combination assertions, plus a fixture with a specific photo, fabric, GSM, fit, care and chart. |
| Saved bag | A returning shopper could see an empty list and zero subtotal while waiting for an existing saved product ID to resolve. Pending lines and subtotal now identify this state until catalogue reconciliation. | A delayed catalogue in both themes showed Pending, then Rs 13,000 for two White XL units. Existing identity and refresh regressions retained. No change to checkout price authority, limits or saved bag format. |

### Evidence boundaries

- Cloudflare returned exact 7c5f01b homepage and script bytes and the unchanged Rack assets. During deployment one parallel probe deliberately requesting the new script alongside independently fetched HTML received old markup. The mixed pair failed. The final matching release and a fresh normal navigation passed. The latter used Chromium with GET requests forwarded to the preview. The White XL polo remained Rs 6,500 through details, a local bag and free Pakistan checkout. No hosted submission or signed-in mutation. Readiness returned HTTP 200 with connected database, Render 475fb1e, live commerce false and simulated checkout enabled.
- Local Chromium replay of fetched preview resources at 390, 768 and 1440 in both themes showed #7A1E3A navigation, zero measured page overflow and matching options. A separate four-case synthetic bank-transfer journey at 390 and 1440 in both themes confirmed two units at Rs 6,312.49 each, total Rs 12,624.98 with free shipping, a single intercepted submission, receipt upload and confirmation. The guest COD suite tested required fields, cold-start errors, retry and identical submission keys across nine widths. No real transaction.
- Nine isolated database/backend tests passed, zero skipped. Coverage includes authenticated history and invoice ownership, guest addresses, shipment tracking, private proof upload, rejection and resubmission, admin approval, idempotency, cancellation and concurrent reservation of the final unit. The opt-in authenticated hosted customer workflow was skipped. No claim of a fresh hosted member order or real-device acceptance.

All seven applicable CI jobs passed. The new discovery assertions ran at 390, 768 and 1440 px in light and dark themes in Chromium, Firefox and Linux WebKit (18 combinations). The suite also exercised categories, lookbook, search, product pages, zoom, recommendations, bag, Circle access, client services, policies and newsletter recovery. All three Signature jobs passed. The 390 px targeted axe checks reported no violations for their enabled rules. Some storefront and Circle contrast checks require manual inspection. No full WCAG or physical-device claim.

### Performance and upload readiness

Three alternating runs per version in Chromium at 390×844 replayed seven products. Median first Rack draw was 157 ms before and 171 ms after. Median of per-run median search update times including forced layout was 5.4 and 5.2 ms. Each initial visit requested one catalogue and one checkout configuration. HTML plus JS grew 3,613 raw bytes. These small local samples establish no speed improvement. The final hosted HTML probe spent 4.60 s preparing the connection and reached first byte at 4.75 s. A separate initial API probe exceeded 22 s. Delay varies and cannot be attributed solely to Render. No hosting changes.

The current seven test records lack photos, descriptions and specification fields. Complete the following in the existing Control Room before publishing actual products.

1. Create a draft with category, description, approved fabric composition, GSM, fit, model information, care, size chart and chosen recommendations. Verify the SKU, retail price, manufacturing cost, stock and low-stock setting of each colour and size after bulk edits.
2. Upload ordered general, colour or exact variant photos. Use JPEG, PNG or WebP up to 1 MiB and 24 megapixels per upload. Retain high-resolution masters separately. Check primary selection, gallery zoom, missing-photo fallback and bag thumbnail before publication. See [Master QA C16](master-qa.md) for editor evidence.
3. Retain transparent matched front/back masters with measured hook or clamp positions. A synthetic adapter check accepted an exact pair and rejected wrong colour, size and invalid hook geometry. The current API and editor store ordinary photo assignments, not the specialised Rack anchor manifest or professional GLB assets. These require a later approved integration before official Rack publication. Never substitute the sample meshes for actual merchandise.
4. Complete physical Safari, Android and assistive-technology acceptance. Production still requires approved final stock and content, separate production services, backups and recovery, verified email, policies, payment and reconciliation approval, and a controlled cutover. See [launch readiness](launch-readiness.md).

### Phase 3.1 follow-up · 17 December 2026

[Pakistan preview](https://waqar-al-anabi-preview.pages.dev/?store=pk) · [Navigation and price recovery](https://github.com/myasimsk/waqaralanabi.com/commit/54fbfa4de87d13c7d7a7c2ba4bda69e9b71b8209) · [Checkout presentation](https://github.com/myasimsk/waqaralanabi.com/commit/bec15910fd499c89bc27a79751e6c6c20b7e3190)

The incoming branch tip was 389ee4e. Cloudflare HTML, script and storefront styles matched that commit. Its [Firefox check](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50060311171/job/154329085079) failed after a category refresh. In a focused reproduction with Playwright 1.56.1 and Firefox 142, the driver's reload added a third history entry. A native reload retained two. The regression now waits for a native reload and the refreshed catalogue, then verifies that one Back action returns to the product.

| Shopping step | Verification and corrections |
| --- | --- |
| Discovery | In a hosted Firefox session, “coord” initially returned nothing. Hyphenated names now match both spellings. Verified the Co-ord Set suggestion, “wideleg”, men's and women's results, price sorting, stock filters, empty reset and combined filters. Shortened long price and sort labels for phones. Replaced a failing external polo fallback with the existing pending-photo asset. |
| Details and return | Changing White XL to Burgundy S used to leave White XL in the product URL. The selected variant now survives refresh and sharing. The share action excludes search and filters. The collection link and browser Back restore the original selection and sort. Synthetic cases cover unavailable sizes, selected price, the share payload and both return paths. |
| Bag and checkout | Changing the White XL polo quantity from one to two and back updated the subtotal from Rs 6,500 to Rs 13,000 and back. Empty submission focused the name field. Exactly one synthetic guest COD order was saved on 54fbfa4. The API returned HTTP 201 and the confirmation showed Rs 6,500, free shipping, no payment collected and an empty bag. No real customer information, fulfilment or live payments. |
| Recovery | Checked a failed delivery quote and a simulated price conflict on a dedicated product page. Updated prices now reach the product, bag and reopened checkout without resubmission. Nine Chromium widths from 320 to 1920 px passed required fields, a connection failure, saved bag and same-key retry. Two bag identity tests passed. |
| Confirmation | The hosted order revealed a visible negative zero discount, a wrapped reference, low contrast and adjacent actions. The revised UI hides zero discounts, keeps amounts together, separates actions and focuses the confirmation heading. Rechecked at 320 px in Chromium on the deployed page with a real quote for the Cream L Co-ord Set at Rs 14,500 and an intercepted order response. No second database order. Also tested synthetic dark Firefox confirmations at 320, 390 and 768 px. |
| Collection links on phones | The sticky header could cover part of the heading in Chromium. Firefox could land below the grid when the unstyled Rack and campaign briefly occupied two slots. Added space above the scroll target and reserved just one hero slot on collection links. A delayed-styles fixture at 390 px reproduced the old Firefox heading at −756 px and placed it at 95 px after the fix, below the 64 px header. The visual Rack controls, garment movement and experiments remain unchanged. |

[Backend and browser checks](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50069725280) and [Signature checks](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50069725313) passed on bec1591. The seven applicable jobs include nine PostgreSQL tests with zero skips and the collection suite at 390, 768 and 1440 px in light and dark themes across Chromium, Firefox and Linux WebKit. The opt-in signed-in hosted customer job remained skipped. The new order above was a guest test.

The mobile anchor adjustment in [75dcaf3](https://github.com/myasimsk/waqaralanabi.com/commit/75dcaf33c504cf837594b5cded6ae36d80f90d30) was followed by the [load sequence fix](https://github.com/myasimsk/waqaralanabi.com/commit/5006f3c3cb83ccfb431f15342e3742256456c093). The [final Signature run](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50071047857) passed the new delayed stylesheet test and existing Rack checks in all three engines. Cloudflare reported 5006f3c, Render 475fb1e, connected PostgreSQL, live commerce false and preview orders enabled. During rollouts, some asset requests briefly returned previous files. A fresh check matched the repository byte for byte for the storefront HTML, JS, CSS, Signature homepage module and logo. Fresh hosted Chromium sessions at 320, 390 and 430 px showed the expected filtered products, heading clear of the header and no horizontal overflow. Hosted Firefox at 390 px reproduced the correct heading position, native refresh and single Back to the original product in dark mode.

The seven hosted products are test records. All 104 variants were available at inspection, so sold-out behaviour used synthetic variants. Final photography, native share sheets, physical iPhone Safari and assistive technology remain unverified. No changes to WA Circle, Control Room, the database schema, payment configuration, domain, infrastructure or commercial release gates. Phase 3.2 remains on hold.

## Phase 3.2 · WA Circle

18 December 2026 · [Permanent handover](development-handover.md) · [WA preview](https://waqar-al-anabi-preview.pages.dev/?store=pk)

The owner accepted Phase 3.1 at [5c23b7e](https://github.com/myasimsk/waqaralanabi.com/commit/5c23b7e) and authorised Phase 3.2. The [first increment](https://github.com/myasimsk/waqaralanabi.com/commit/7f0a681) changed the account panel and added isolated checks. Broader CI found light-mode contrast issues and a notification link blocked while saving its read status. [e287730](https://github.com/myasimsk/waqaralanabi.com/commit/e287730) corrected both and [passed all four backend and browser jobs](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50239115046). The hosted WebKit run hit the sign-in limit after a slow load. [c0bb73e](https://github.com/myasimsk/waqaralanabi.com/commit/c0bb73e) separates sign-in from account loading, explains rate limits, allows a data reload without submitting credentials again and exposes older orders.

### What changed

- The account panel uses the official monogram, a personalised header, keyboard-accessible navigation, clearer empty states and responsive typography. The order timeline marks only the actual current step. Client Services opens with the relevant order reference in the editable subject.
- Membership shows real progress and descriptions for configured tiers. Without configuration, Classic, Signature and Privé are clearly labelled sample cards. Points and wallet histories have separate, legible records. No privileges, rates or thresholds were invented.
- Exchanges now filter available variants by product, colour and size. Changing a colour clears the prior size. Totals use the variant price with a product-price fallback. The difference is shown before staff confirm shipping. An approved request shows handover guidance and replacement status. Delivery dates appear below the order selector to keep narrow WebKit screens usable.
- Closing the panel clears customer data. A stale response cannot reopen it. Expired sessions return to sign-in. Registration and recovery preserve their original security requirements.

### Independent checks

| Scope | Result |
| --- | --- |
| Isolated PostgreSQL | Verified one-time registration and recovery codes, session revocation, logout, protected invoices, account isolation for orders, addresses, requests, support, wishlist and wallet, staff permissions and launch guards. |
| Returns and exchanges | Full and partial claims, one minute inside and outside seven days, front/back evidence per unit, stock checks, rejection and restored eligibility, simultaneous retries, approved handover, failed and passed inspection, replacement delivery, refund authorisation and single simulated settlement. Verified proportional discount and wallet adjustments. |
| Local browser with PostgreSQL | Chromium, Firefox and WebKit each exercised registration, account edits, addresses, wishlist, support and sign-out at 390, 768 and 1440 px. A separate two-unit order per engine went through the actual customer form, staff API decisions, inspection, replacement delivery and a simulated monetary refund for the second unit. Chromium tested 1440 px, Firefox 768 px and WebKit 320 px for this flow. |
| Local browser fixtures | All 24 combinations of three engines, two themes and 320, 390, 768 and 1440 px passed. Coverage includes configured and sample tiers, pagination, unavailable variants, price differences, duplicate submissions, expiry, throttling and reload. |
| Hosted Firefox registration | Recorded synthetic COD order `WAT-20261218-6FBE1C871A` for a Burgundy M Signature Polo Shirt at PKR 6,500 with free delivery. Verified secure order claim, invoice, profile and saved address changes, logout and sign-in. No payment or dispatch. |

### Release checks

[Backend and browser CI](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50239816694) passed all four jobs at `c0bb73e`, including 10 passing test cases with no skips, the recovery rehearsal, both themes of the refund bank forms at 390 and 1440 px, typecheck and production build. [Signature CI](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50239816693) passed in all three engines. The focused Circle matrix and local signed-in PostgreSQL browser journeys above were run separately. Automated checks leave manual contrast and assistive technology review outstanding.

Cloudflare returned matching HTML, account script, account styles, Signature module and white monogram at `c0bb73e`. Render remained on `475fb1e` with PostgreSQL connected, preview orders enabled and live commerce disabled.

After the normal cooldown, signed-in hosted checks at `c0bb73e` passed in Chromium at 1440 px dark, Firefox at 390 px light and Linux WebKit at 768 px light. Each showed the correct confirmed order, pre-filled help subject, three preview cards, disabled wallet status, empty points history and no eligible returns for this undelivered order. Each loaded addresses, updates and wishlist and returned HTTP 401 for the protected invoice after sign-out. A final visual review prompted a CSS-only interface adjustment to give the selected tier and related dark-mode controls champagne contrast. The account script remains at version `circle-32c` and the stylesheet is `circle-32d`. Use the commit introducing this entry as the release reference.

### Remaining boundaries

Hosted email verification and password recovery still require a mail provider. Tier terms need owner approval. This was browser testing with synthetic data, including simulated staff actions and inspection. There was no physical iPhone, actual rider, real shipment, payment, credit issue, points redemption or refund. The domain, launch gates, infrastructure, Rack and Control Room code were unchanged. Phase 3.3 awaits explicit approval.

## Phase 3.3 — WA Control Room

18 December 2026 · `storefront-preview` · [Open Control Room](https://waqar-al-anabi-preview.pages.dev/admin) · [Pakistan preview](https://waqar-al-anabi-preview.pages.dev/?store=pk)

Confirmed the Phase 3.2 checkpoint [e3c710b](https://github.com/myasimsk/waqaralanabi.com/commit/e3c710b), permanent handover and all seven applicable [backend and browser](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50241316778) and [Signature](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50241316658) jobs before continuing.

### Delivered changes

| Area | Behaviour |
| --- | --- |
| Owner overview | Simulated receipts, orders, payment and fulfilment queues, published stock after reservations, low and sold-out variants, open returns and inspections, customer growth, recent activity and orders. The 30-day view shows expenses, net revenue, gross profit, an after-expense estimate and net delivered best sellers. Unknown costs suppress the profit estimate. |
| Catalogue | Duplicate into a zero-stock draft with fresh SKUs. Apply prices and costs across colours or to a single colour. Review before saving, recover tab drafts, protect unsaved changes and confirm archival. Existing gallery tools, sizing, specifications, recommendations and stock adjustments remain in place. |
| Storefront | Review copy, imagery, FAQs, promotional content and contact settings. Choose the first fitted Rack sample, edit three lookbook captions and link each to a published piece and its gallery. Set homepage metadata. Reject stale revisions and invalid product or photo associations. Legal drafts remain private. |
| Staff and orders | Server-side management access for aggregate revenue, rankings and internal order notes. Narrower order fields, duplicate note protection, staff change confirmation, stale-response guards and session cleanup. Responsive overview, official monogram, burgundy navigation and subtle champagne borders in dark mode. |

### Evidence

- Render reported [1f5c9a3](https://github.com/myasimsk/waqaralanabi.com/commit/1f5c9a3) live on the existing free service. Pages served [e4bfef5](https://github.com/myasimsk/waqaralanabi.com/commit/e4bfef5). Admin and storefront documents, versioned scripts, styles, Rack module and white logo matched the branch byte for byte. The intervening backend changes were tests only. Later QA and documentation commits leave both application trees unchanged.
- The hosted API reported a connected database, preview ordering enabled and live commerce false. Anonymous requests to admin identity, overview, staff, finance, editorial content and customer orders returned 401. Hosted Chromium at 390 px, WebKit at 768 px and Firefox at 1440 px verified the locked workspace, missing-password validation, storefront link, Rack navigation and WA Circle entry.
- Isolated PostgreSQL and browser checks covered management login and sign-out, dashboard totals, order notes, payment and stock filters, bulk prices, product duplication and campaign publication through to the customer-facing lookbook and Rack. The same synthetic journey completed exchange approval, inspection, replacement delivery and a simulated refund. All three engines passed. A separate reload restored eight draft combinations and excluded costs. Sign-out removed the draft.
- A separate isolated PostgreSQL check verified 13 protected reads for each of owner, manager, support and fulfilment. All 52 results matched the role matrix. Non-management responses withheld unit cost and aggregate revenue. Each staff cookie failed after sign-out.
- Owner and staff browser fixtures covered both themes at 390, 768 and 1440 px, including product media, order and customer management, support, staff access, finance controls and FAQ discard protection. A 320 px WebKit check caught and verified the fix for recent-order overflow.
- The initial [workspace run](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50295143912) revealed that the responsive fixture still returned an owner after logout. [e56918c](https://github.com/myasimsk/waqaralanabi.com/commit/e56918c) models session revocation and explicitly requires 401 on reload and an inert workspace. The 430 px case passed locally in all three engines.
- [Backend and workspace checks](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50295683046) at `e56918c` and [Signature checks](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50295144540) at `e4bfef5` passed all seven applicable jobs across these checkpoints. Ten backend tests passed with no skips, including session revocation, role restrictions, cross-customer isolation, duplicate adjustments, stock conflicts, private bank details and launch guards. The separate opt-in hosted order workflow was skipped.

### Boundaries

Signed-in staff actions ran against isolated synthetic data. No hosted staff session was available. No physical iPhone, real rider or payment verification was performed. The official domain remains disconnected. Live commerce, real payments, loyalty issuance, redemption and wallet settlement remain off. Phase 3.4 awaits owner approval.

## Phase 3.4 — Inventory, warehouse and fulfilment

18 December 2026 · [676ad67](https://github.com/myasimsk/waqaralanabi.com/commit/676ad67) · storefront-preview only

- Added supplier and manufacturer records, multi-line POs, partial receipts, discrepancy closure, damage holds, bin references, stock alerts, movement history and cost coverage. Preserved catalogue bulk edits, transactional reservations, simulated payment review, packing slips and tracking.
- Added line checks for picking and packing, dispatch enforcement, failed attempts, retries, return to origin and customer tracking. Inspection separates sellable and damaged units. Only sellable returns recover historical costs. Protected actions lock rows and log the actor. Fulfilment has no supplier cost or damage write-off permission.
- All seven GitHub jobs passed. Isolated PostgreSQL passed 11/11 tests. Concurrent duplicate receipts and return inspections applied once. Reserved stock stayed protected. Returned COD closed without payment. Chromium, Firefox and WebKit exercised purchasing, receiving, bin assignment, movements, packing, delivery, exchange and simulated refunds. [Backend jobs](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50309197431) · [Signature jobs](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50309197461)
- Pages and Render matched 676ad67. PostgreSQL was connected, anonymous warehouse, movement and finance reads returned 401 and live commerce was disabled. All three hosted browsers exercised the admin gate, Rack selection and Circle entry. Authenticated hosted acceptance, physical devices and final photography remain for final review.

## Phase 3.5 — Finance, accounting and business reports

18 December 2026 · [b8d8d63](https://github.com/myasimsk/waqaralanabi.com/commit/b8d8d63) · [GitHub checks](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50310854664)

- Added a shared PostgreSQL event view for delivered sales, cost snapshots, discounts, returns, recoveries, payments, expenses and procurement. Repeatable reads keep statements and registers consistent. Monthly and summary exports use PKR minor units. Current commitments, credit, COD, pending transfers and supplier balances are separate from period totals.
- Added expense categories, expense creation audits, gross and operating margins, simulated cash movement, monthly CSV and print styling. Missing historical costs suppress profit. The operating result excludes tax and unrecorded costs. This is a preview management report.
- Supplier register entries are owner-only simulations. Purchase locks, receipt-value limits, per-supplier reference uniqueness, correction reasons and audit logs guard against duplicate and excessive entries. No external payment integration. Financial actions stay off for ordinary staff.
- All four GitHub jobs, the local build and 11/11 backend tests with isolated PostgreSQL passed. Concurrent payment attempts could not overdraw invoices. Expense retries logged once. Monthly figures agreed with period totals. Additional isolated checks verified the Pakistan midnight boundary, unchanged historical costs after a catalogue edit and a prepaid return held for review with no automatic refund or duplicate restock.
- Chromium at 1440, Firefox at 768 and WebKit at 320 pixels completed the isolated owner journey including supplier invoice, payment record, expense and CSV. Chromium also passed controls in both themes at 390, 768 and 1440 pixels. A print check caught stacked mobile rows. The corrected one-month sample fit one A4 page.
- Pages assets matched the source and both revisions reported b8d8d63 with PostgreSQL connected. The hosted login gate stayed locked in all three browsers. Anonymous finance, CSV and warehouse reads returned 401 with no-store. No hosted private records were used. Final authenticated hosted acceptance, physical devices, photography and owner review remain pending. Live commerce, real payments, shipments and loyalty settlement remain disabled.

## Phase 3.6 — Marketing, CRM and retention

18 December 2026 · [e0b32c7](https://github.com/myasimsk/waqaralanabi.com/commit/e0b32c7) · [Backend and workspace](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50364071112) · [Signature](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50364071219)

- Migration 040 adds non-overlapping campaign schedules, code audiences and per-account caps, checkout attribution and category snapshots. The owner can preview the banner, select a published product and collection, save drafts or schedule by Pakistan date. The public route falls back to the existing editorial content when the slot expires or its code is unavailable. Discount use remains locked and atomic. A zero-balance test order skips bank proof.
- Customer search now supports purchase groups, service history, wishlist counts and management-only notes. Lifetime value now uses delivered purchases less settled refunds. No unused address list is sent to the profile panel. Fulfilment no longer has directory access. Support cannot read subscriber lists, management notes or marketing reports.
- WA Circle keeps its three card designs. No thresholds or benefits were assigned. Settings changes are audited. The existing subscriber record controls reminder topics. Withdrawal clears optional consent and checkout interest, while transactional updates remain available. Public retries cannot restore consent. No outbound service was connected.
- Reports cover code and campaign results, average delivered order value, first and returning buyers, equal-period retention, category demand, monthly trends and saved styles. Unknown history stays unassigned. Usage totals count placements, campaign sales count delivered orders. No advertising attribution is inferred. Reminder previews cover available saved pieces, restocks within seven days, unfinished checkouts aged one hour to seven days and purchases delivered within 30 days without a return request.
- All seven GitHub jobs, the production build and 12/12 backend tests with isolated PostgreSQL passed. Concurrent first-purchase submissions produced one order. Checks covered opt-out, cross-account rejection, audit records, duplicate submissions, expiry cleanup, campaign overlap, limits, credit safeguards and pricing. A separate synthetic cohort verified one of two prior buyers retained, one new buyer, guest exclusion, exact average value, 90-day inactivity and future and expired campaign fallback.
- Authenticated browser checks used isolated accounts in Chromium at 1440 px, Firefox at 768 px and WebKit at 320 px. All scheduled a campaign, displayed its banner, filtered customers, saved a private note and changed Circle consent. Chromium also passed both themes for owner and staff controls and checkout recovery across 320–1920 px.
- Render initially returned 502 while the accepted service showed live. Redeploying the accepted branch restored readiness before Phase 3.6. Pages and Render then matched e0b32c7, with PostgreSQL connected and live commerce disabled. Hosted Chromium, Firefox and WebKit checked the locked Control Room, newsletter validation and Circle entry without submission. Authenticated hosted acceptance, physical devices, photography and personal review remain deferred.
- Operational follow-up adds [read-only deployment verification](../qa/verify-preview.mjs). It checked both HTML entry points, six assets and six protected endpoints. No hosted marketing, financial or customer records were created.

## Phase 3.7 — Operational intelligence and business essentials

Development base: `491c51c` (accepted Phase 3.6). Preview only.

- Added the Operations workspace and daily Pakistan-time action centre, using database counts and direct workspace navigation. Existing monthly trading results, low stock, fulfilment, returns, and campaign reports remain available.
- Migration 041 stores configurable reminder rules, hourly scan history, and assigned tasks. The transaction-scoped advisory lock prevents concurrent scans; failed runs can retry in the same UTC hour. Rule edits use optimistic revisions. History retains 30 days. Owner-only configuration and finance writes, scoped staff task visibility, and atomic audit records preserve administrative boundaries. Refund and supplier reminders default off. These rules do not mutate order, payment, inventory or loyalty state. Existing replacement expiry policy remains separate and opt-in.
- Private single PDF/JPEG/PNG evidence attachments (2 MB) for simulated expenses and supplier invoices, owner upload and management download. No public URL or inline document rendering. Manual matching accepts only positive paid simulated bank transfers, exact minor-unit amounts, unique reference and payment, and non-future statement dates. Reporting records matches without moving cash or changing payment status. Latest 100 records per list; immutable evidence and matches require a later audited correction/retention design.
- Date-range recorded tax export in minor PKR units, not a tax calculation or formal filing. Product insight shows last 30 days of delivered original units, shortage to existing thresholds, historical contribution before discounts/returns/overhead when costs exist, last stock movement (not exact age), observed return counts and daily purchase trend. Reliable opening-stock and batch-age data are absent: turnover forecasts and exact ageing remain unreported. Existing campaign and CRM reports supply measured retention.
- Provider readiness: in-app order/account notifications and consent-aware aggregate reminder previews are preserved. No email, SMS, WhatsApp, courier or payment transport configured. Future integration must use verified provider callbacks, idempotent event references, topic consent, retry/backoff and secure secret storage. No paid background worker; a sleeping free API does not guarantee timely executions. On-demand check is available.
- Local isolated PostgreSQL: 13 tests passed (customer/order isolation, marketing consent, concurrency, returns, warehouse, finance and operations). Included operations concurrency, failed scan retry, role enforcement, duplicate task completion/receipt/match, exact amount verification and private document read. Chromium desktop 1440, Firefox tablet 768 and WebKit mobile 320 exercised real local sessions, rule, scan, task, upload, and both themes. Physical and hosted authenticated acceptance still pending.
- Phase 4: continue cross-system regression, accessibility/performance review, hosted revision/safeguard verification and launch checklist. Do not deem public launch ready based on preview tests.

### Rollout and initial Phase 4 integration

- Code checkpoint `38b80ae71b18ae2dda871269ffece9b331f42b4c`. Render deployment `dep-dcipoimtlv9c738kuv40` reported live. Independent `/api/ready` returned HTTP 200, database connected, matching API and Pages revision and `X-WA-Live-Commerce: false`.
- Direct hosted browser: storefront catalogue populated, dark mode switched, synthetic WA Circle session opened. Privé card preview, zero disabled wallet, two delivered synthetic order records, completed exchange, seven-day ineligibility, notifications and communication preferences entry were visible. No hosted order, account change or notification was submitted. Control Room sign-in gate accessible; no authenticated staff session available.
- Phase 4 findings corrected: dark-mode form label contrast, focusable/name-labelled scroll containers for data tables, scoped overview response without task/staff history, business-time deadline formatting, prioritised alerts and overdue-task indicator. Added explicit cross-origin and private file header checks. CI exposed a test-fixture fallback to the public baseline view when simulating scan failure. Fixed the isolated fixture by shadowing that view with a deliberately failing view, then restoring it. Local Chromium/Firefox/WebKit operations journey and automated WCAG checks passed in both themes after fixes.
- Chromium representative guest and Circle/Control Room regression passed in light/dark at 390px and 1440px; prior Control Room interaction checks passed at 390/768/1440 in both themes. Lab baseline (simulated network/mocked API, not production-device performance): storefront LCP 292ms, CLS 0; Control Room order LCP 120ms, CLS 0.054; storefront long tasks 1340ms cumulatively in that run. Automated accessibility did not clear manual contrast review of imagery. No physical-device performance claim.
- The new database-backed Operations browser/axe runner is part of the backend CI workflow. Next: final code deployment and read-only hosted integrity check; record the resulting revision and Actions evidence.

### Phase 4 verified preview runtime

- Runtime/asset commit `9e4477c4747e0f2f7eceb4c7c1fb453ce7366fdb` deployed via Render `dep-dcipr2btqb8s73877p20`. Hosted read-only verifier passed: matching Pages/API revision, PostgreSQL connected, commercial launch false, simulated checkout on, both HTML entry points and six referenced assets byte-identical; nine protected paths returned 401 with no-store. Independently reloaded both hosted pages in Chrome and restored the storefront light theme. No real messages, payments, shipments, financial changes or external services were activated.
- All 13 PostgreSQL/backend tests passed against a fresh local database with the public baseline migrations applied, replicating CI. CI run 50385431678 had three passing browser jobs and the deliberately unavailable view fixture failure recorded above. Run 50386346406 passed its PostgreSQL test step but the new browser runner selected an old hidden finance file field during a parallel refresh. Corrected the runner to await the final render and the upload HTTP response; its Chromium journey and axe checks passed against the same public-baseline local database. This is a test synchronization correction, not a runtime change.
- Remaining final-review items: authenticated hosted Control Room journeys (no authorised hosted staff session), physical iPhone/Android/Windows and assistive technology, final imagery and approved product data, real-provider sandbox and production scheduling/security/backup rehearsal, accounting and tax policy, exact batch age and turnover with enough reliable history, audited evidence/match corrections, provider-based recovery and messaging. Do not activate commerce or connect the official domain. Treat these preview milestones as development evidence, not production launch permission.

**Additional isolated measured-data scenario:** `qa/operations-measured.test.mjs` passed using a fresh local public-baseline database and a separate disposable schema. A synthetic low-stock SKU increased the stock reminder by one, an aged invoice increased supplier reminders by one, and an opted-in unfinished checkout increased retention candidates by one; unsubscribing removed the candidate. Only supplier invoices (not supplier payment records) accepted private invoice evidence; warehouse staff were denied retrieval. A delivered synthetic item produced exactly 1 unit, 2-unit reorder gap and PKR 6 contribution before adjustments. Recorded tax export included exactly PKR 1 of fixture tax, not a configured rate. No provider connection or cash movement occurred. Reproduce with `TEST_DATABASE_URL` pointing at an isolated loopback database: `node --import ./backend/node_modules/tsx/dist/loader.mjs --test qa/operations-measured.test.mjs`.

**Final Phase 4 CI and integrity evidence:** [0eb7eef](https://github.com/myasimsk/waqaralanabi.com/commit/0eb7eef305f675d236bf80a5a3ff8c2675cb3ec3) is the passing QA checkpoint. [GitHub Actions run 50386971996](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50386971996) finished with all four jobs successful: backend TypeScript/build, PostgreSQL concurrency and recovery rehearsal plus database-backed Operations accessibility, Chromium guest/workspace checks, and Firefox/WebKit compatibility. The hosted read-only verifier subsequently passed at Pages 0eb7eef and Render 9e4477c; the only backend difference was an isolated browser test, with no runtime changes. The dedicated hosted mutating acceptance workflow was intentionally skipped; the direct hosted customer and sign-in-gate browser checks above were read-only. Final documentation and the supplemental isolated measured-data QA scenario may advance Pages but do not change application runtime. Phase 3.7 and Phase 4 preview development/verification are closed at this boundary; proceed only with deferred final owner/device acceptance and explicitly authorised launch preparations.

## Phase 4.1 — independent master audit · 19 December 2026

See the [complete coverage inventory, fix register and regression results](phase-4.1-master-audit.md). Recovered interrupted working tree from `a4c03af`, retained successful verification, resumed unfinished tests and corrected the synthetic quote fixture. Runtime: Rack photo loading/failure, correct rapid navigation, persistent keyboard help and hit-testing, unsaved campaign logout protection, stock-aware bounded quote, 16 staged product photos. New database-backed role/customer cross-account tests and onboarding regression. The permanent record includes current deployment evidence after verification and residual owner/asset/provider gates. Do not expand development after this audit.

**Phase 4.1 verified preview runtime:** [aef27d7](https://github.com/myasimsk/waqaralanabi.com/commit/aef27d787ce29d87b12b7c0c949ef49dac59d975), Render deploy `dep-dcj38fuq1p3s73f4ov70`; [Backend CI 4/4](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50460742489) and [Signature CI 3/3](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50460742462). Local PostgreSQL 14/14, 114 workspace layouts, 108 Signature layouts, 192 real role/API permission decisions and independent two-customer isolation in three engines. Read-only hosted verifier: Pages/API runtime match, connected database, 8 pages/23 assets byte-identical, 23 anonymous 401/no-store checks, commerce disabled. Cloud Chrome verified both themes, Rack front/back, full-length trousers and fallback, and the Control Room gate. Hosted mutating workflow skipped; authenticated hosted staff, native physical devices and final authentic assets remain explicit acceptance items. See the [master audit](phase-4.1-master-audit.md#final-deployment-record). This documentation-only follow-up closes independent preview development at that boundary, not commercial launch readiness.
