# SortFlow

SortFlow is an event and project operations planning app with an interactive showcase, budget and currency tools, team records, equipment, schedules and document exports.

This repository contains the static prototype for evaluation. The hosted evaluation build uses Supabase accounts and per-user cloud workspace storage, with an offline browser cache. Demo data remains temporary and images remain device-local. Use a trusted browser. Public email registration and recovery depend on configuring a production SMTP provider.

## Preview
Serve this folder over HTTPS or run `python3 -m http.server 8000` for local testing.
For GitHub Pages staging, select the main branch and root directory. For commercial SaaS hosting, deploy this same repository through a suitable hosting service and configure a dedicated cloud backend before inviting customers.

## Pro sandbox
Use a dedicated Stripe sandbox. Sandbox requests accept only restricted test keys.
1. Apply supabase/pro.sql in the existing Supabase SQL editor. Keep RLS on. No browser role gets access to the billing tables.
2. Create a monthly US$9.99 recurring licensed price in Stripe test mode. Enable cancellation in the test customer portal. Set STRIPE_PRICE_ID and STRIPE_SECRET_KEY in Supabase Edge Function secrets only.
3. Run deno test --allow-env scripts/pro_test.ts and deploy with supabase functions deploy pro --project-ref oaqhczztshpmxdglrndz --no-verify-jwt. The function checks the bearer token against Supabase Auth on every request.
4. Set SF_TEST_EMAIL in Supabase secrets to the verified tester email and use the restricted rk_test_ credential. Open https://sortflow.sortflow.workers.dev/?billing=sandbox after backend setup. The panel only appears on the production origin for signed-in cloud users. Test with disposable accounts and synthetic data. Never put secrets in config.js.
5. Check signup and recovery using an independent mailbox after configuring SMTP. Test checkout, return to Account → Pro cloud backups, save, restore, cancel in the portal and verify downloads still work. Stripe status is fetched on demand. No payment is inferred from redirects. Customer rows block deletion until cancellation is effective and pending Checkout expires. Use the same origin for deletion.

## Production rollout
1. Activate the merchant account in Stripe. Confirm the support details, published terms, privacy, tax treatment, refunds, and portal cancellation settings with the owner.
2. Apply the current supabase/pro.sql and deploy the current pro function as above. Production uses sf_live_customers and sf_live_backups. Never copy test customer IDs into those tables.
3. Create a live USD 9.99 monthly licensed price. Configure SF_LIVE_PRICE and SF_LIVE_KEY in Supabase secrets only. Use a restricted live key for customers, subscriptions, prices, Checkout and portal sessions. Keep SF_LIVE_SALES disabled.
4. Verify the signed-in status response for live mode and check billing settings. Only with launch approval, set proLive to true in config.js and increment the service worker cache version. Confirm the deployed panel shows sales paused. Set SF_LIVE_SALES to enabled only when ready for real purchases.
5. To pause new checkouts, set SF_LIVE_SALES to disabled. Expire already open sessions in Stripe separately. Keep the keys and account panel available for existing subscribers. Monitor function errors, subscription failures, and database usage. Keep the original live price ID for entitlement checks.

## Release 4.4 verification and restart plan

Resume from the current main branch and compare against the release commit before uploading any changes. Keep live sales off during testing. The web build and the Supabase function have separate deployments.

1. Run `node scripts/build.mjs && node scripts/smoke.mjs && node scripts/csv_test.mjs && node scripts/sync_test.mjs` with Node 22 or later. Run `deno test --allow-env scripts/pro_test.ts` in an isolated test process. These tests use synthetic accounts and billing responses.
2. Publish the release files to GitHub and compare the Cloudflare deployment with dist. Deploy supabase/functions/pro/index.ts to the existing pro function in the same project. Do not copy production secrets into a client file.
3. On the sandbox URL, verify that cancellation status and existing backups appear. Confirm the account export includes the backup list and flags unavailable images. Test a new backup in an empty slot, restore a copy, and check that the original remains intact. Confirm billing opens in a separate tab and checkout waits for sync.
4. On an iPhone, open the site in Safari, add it to the Home Screen, reopen offline after one successful online load, then reconnect. Check the call sheet and sign-out PDF in portrait and landscape. Use a disposable project for conflict tests.
5. Before accepting payments, confirm Google Search Console indexing, production email delivery and password recovery, backup retention and recovery procedures, a support contact, and owner-approved billing and refund terms. Follow the production rollout above only after merchant verification and explicit approval.

## Production operations · 4.5

The GitHub Actions production health workflow runs hourly and on manual dispatch. It retries failed checks once and uses only public HTTPS GETs. No user data or production credentials are needed. Check the failed URL and HTTP response in Actions. Compare it with a second network before declaring an outage. Use repository notification preferences to receive failure alerts.

For a broken release, restore the last known working Cloudflare deployment or revert the affected GitHub commits. Publish the rollback with a fresh service-worker cache version. Run the health workflow again and check the demo online and offline. If one browser is stuck, open [Repair SortFlow](https://sortflow.sortflow.workers.dev/recover) online. It replaces only the app shell. Preserve unsynced work before reloading. The repair page cannot restore deleted database records. For individual projects, restore a JSON export or a Pro backup as a copy. Do not overwrite the original until the copy has been checked.

Apply supabase/refunds.sql before deploying the 4.5 pro function. In Supabase Table Editor, review sf_live_customers where refund_requested_at is set. The test queue is sf_customers. Compare the UTC request time with the first successful Stripe payment for that customer. Honor full refunds requested within seven days of that payment, plus any applicable statutory rights. Review manual refunds in Stripe and check for a previous refund before processing. Request intake never sends funds or cancels a renewal. Keep the original timestamp for audit. Verify support contact and seller details before enabling live checkout.
