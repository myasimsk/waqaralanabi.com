# Catalogue storage and recovery

The preview uses Cloudflare Pages, the separate Render preview API and Neon PostgreSQL. The API can keep new originals in a private Cloudflare R2 Standard bucket. Existing images in PostgreSQL still work and stay in database dumps. The database keeps image metadata, colour and variant links, ordering and cached WebP sizes. Original URLs still pass through the catalogue publication check. Keep payment and return documents in their existing private paths.

## Activate in preview

1. In Cloudflare, open **R2 Object Storage** and review the subscription and usage allowances. Once approved, create a private Standard bucket for synthetic preview media. Leave the public development URL and custom domains disabled.
2. Open **Manage API Tokens** in R2. Create an Object Read & Write token restricted to that bucket. In the Render service **waqar-al-anabi-preview-api**, add `CATALOG_S3_ENDPOINT` (the account's S3 HTTPS endpoint), `CATALOG_S3_BUCKET`, `CATALOG_S3_ACCESS_KEY_ID` and `CATALOG_S3_SECRET_ACCESS_KEY`. Set all four together.
3. Deploy the preview branch and check `/api/ready`. Create a synthetic draft with multiple colour galleries and one size-specific photo. Verify that the public URL is unavailable before publishing. Publish, reorder, replace and delete images, confirm WebP and original responses, then verify the selected variant through test checkout. Check that the browser receives no bucket credentials.
4. Keep this bucket separate from a future production bucket. Once any rows reference objects, keep the same bucket available across rollbacks. Roll back to an object-aware release. Replaced and deleted originals remain available for historical restores. Preserve them through your longest backup retention window and log any approved cleanup.

R2 Standard offers 10 GB-month, 1 million Class A operations and 10 million Class B operations per month at no charge. Beyond those allowances the published rates are US$0.015 per GB-month, US$4.50 per million Class A requests and US$0.36 per million Class B requests. R2 requires a billing subscription. Leaving the preview on its existing PostgreSQL storage incurs no new R2 cost and suits the synthetic collection. See [R2 pricing](https://developers.cloudflare.com/r2/pricing/) and [R2 API tokens](https://developers.cloudflare.com/r2/api/tokens/).

## Verify recovery on Neon

1. Open the preview project in Neon. Confirm its actual plan, restore-window setting and oldest recoverable timestamp. Neon documents a Free restore window up to six hours, subject to a 1 GB change-history cap.
2. Create a synthetic product and order. Record the timestamp, variant ID, stock and reserved counts, order and payment state, and the SHA-256 of the original photo.
3. Create an isolated branch from the preview branch at the recorded point in time using the Neon console. Use the isolated branch's direct connection details in a local client or a separate temporary API service. Keep synthetic checkout and real payments disabled on the restored service during validation.
4. Compare the restored product, photo references, order, payment and reservations with the recorded fixture. Copy the referenced R2 originals into a separate restore bucket and confirm their checksums match the PostgreSQL references. Verify zoom uses a restored original. Record the recovery time, plan limits and output in the QA report. The active branch and application connection remain in service during this exercise.

See [Neon restore history](https://neon.com/docs/postgres/backup-restore/history-window). The GitHub recovery rehearsal validates PostgreSQL dumps with synthetic data. Provider retention and isolated hosted restoration need separate sign-off.

## Monitor usage and verify restored originals

In Cloudflare Billing, open **Spending limits and alerts** and create an account-wide budget alert for the first US$1 of usage-based spend. Verify the billing email can receive it. Review the R2 bucket's Metrics page for storage, writes and reads, alongside account billing. Budget alerts are email notifications and usage can continue after the threshold. See [Cloudflare budget alerts](https://developers.cloudflare.com/billing/manage/budget-alerts/).

On an isolated restore, set the direct connection in `DATABASE_URL`, keep `DATABASE_SSL=true`, and supply the restore bucket settings and its restricted read token. From `backend`, run `npm run catalogue:verify-recovery`. It reads every distinct original referenced by the restored catalogue and verifies the SHA-256 key against the retrieved bytes. It exits unsuccessfully on missing or corrupt originals, database errors or an empty object-backed catalogue. It makes no writes and does not query customer documents. Record the number of verified objects and compare it with the restored gallery counts before checking the order and inventory fixture.
