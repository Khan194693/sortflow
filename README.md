# SortFlow

SortFlow is an event and project operations planning app with an interactive showcase, budget and currency tools, team records, equipment, schedules and document exports.

This repository contains the static prototype for evaluation. The hosted evaluation build uses Supabase accounts and per-user cloud workspace storage, with an offline browser cache. Demo data remains temporary and images remain device-local. Use a trusted browser. Public email registration and recovery depend on configuring a production SMTP provider.

## Preview
Serve this folder over HTTPS or run `python3 -m http.server 8000` for local testing.
For GitHub Pages staging, select the main branch and root directory. For commercial SaaS hosting, deploy this same repository through a suitable hosting service and configure a dedicated cloud backend before inviting customers.

## Pro sandbox only
Use a dedicated Stripe sandbox. The Edge Function refuses production keys.
1. Apply supabase/pro.sql in the existing Supabase SQL editor. Keep RLS on. No browser role gets access to the billing tables.
2. Create a monthly US$9.99 recurring licensed price in Stripe test mode. Enable cancellation in the test customer portal. Set STRIPE_PRICE_ID and STRIPE_SECRET_KEY in Supabase Edge Function secrets only.
3. Run deno test --allow-env scripts/pro_test.ts and deploy with supabase functions deploy pro --project-ref oaqhczztshpmxdglrndz --no-verify-jwt. The function checks the bearer token against Supabase Auth on every request.
4. Set SF_TEST_EMAIL in Supabase secrets to the verified tester email and use the restricted rk_test_ credential. Open https://sortflow.sortflow.workers.dev/?billing=sandbox after backend setup. The panel only appears on the production origin for signed-in cloud users. Test with disposable accounts and synthetic data. Never put secrets in config.js.
5. Check signup and recovery using an independent mailbox after configuring SMTP. Test checkout, return to Account → Pro cloud backups, save, restore, cancel in the portal and verify downloads still work. Stripe status is fetched on demand. No payment is inferred from redirects. Customer rows block deletion until cancellation is effective and pending Checkout expires. Use the same origin for deletion.
6. Before accepting money, isolate sandbox customers from live records, restrict sandbox access, load test, validate simultaneous checkout and deletion, review billing terms, retention, cancellation and tax settings, and run independent live readiness checks. This build cannot charge customers.
