# Official-domain migration checklist

This is a future cutover procedure. The current public landing page remains active.

- [ ] Owner signs off the acceptance checklist, approved product assets, policies, customer-service contacts and final prices.
- [ ] Record the current DNS, Pages project, landing-page deployment ID, certificate status and rollback owner.
- [ ] Isolate production database, storage, credentials and backups. Rotate any previously shared credentials through the provider. Restore a backup to a separate environment and verify it.
- [ ] Configure approved production origins, redirects, cookies, file access, email sender and gateway. Verify sandbox retries and refund reconciliation before requesting payment activation.
- [ ] Confirm production catalogue and opening stock. Exclude all synthetic customers, orders, receipts and wallets.
- [ ] Confirm monitoring, staff access, dispatch procedures and support coverage. Verify the intended production indexing policy and canonical domain separately from preview.
- [ ] Obtain explicit owner approval for the exact domain change, schedule and rollback window.
- [ ] At the approved cutover, verify HTTPS, country selection, product deep links, sign-in, order confirmation and customer support from independent networks.
- [ ] If checkout, customer privacy or stock integrity fails, suspend sales, restore the previous domain mapping and reconcile orders placed during the window.
