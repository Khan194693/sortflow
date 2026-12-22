import { handle } from "../supabase/functions/pro/index.ts";
Deno.test("SortFlow test billing and backup access", async () => {
  const id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const original = fetch;
  let live=false, wrongMode=false, outage=false, stripeCalls=0;
  let requestedAt: string | null = null;
  let status = "active", amount = 999, persisted: unknown = null;
  const payload = JSON.stringify({
    format: "SortFlow-1",
    project: { name: "Sample" },
  });
  Deno.env.set("STRIPE_PRICE_ID", "price_test");
  Deno.env.set("STRIPE_SECRET_KEY", "disabled");
  const call = async (
    action: string,
    expected: number,
    slot = 1,
    token = "Bearer stub",
  ) => {
    const r = await handle(
      new Request("https://example.test", {
        method: "POST",
        headers: {
          origin: "https://sortflow.sortflow.workers.dev",
          authorization: token,
        },
        body: JSON.stringify({ mode:live?"live":"sandbox",action, slot, payload, owner_id: "wrong" }),
      }),
    );
    if (r.status !== expected) {
      throw Error(action + " " + r.status + " expected " + expected);
    }
    return r.json();
  };
  globalThis.fetch = async (input, opts) => {
    if(live && String(input).includes("/rest/v1/sf_") && !String(input).includes("/rest/v1/sf_live_"))throw Error("mixed billing records");
    const u = String(input).replace("sf_live_","sf_");
    if (u.startsWith("https://api.stripe.com/")) {
      stripeCalls++;
      if (outage) return new Response(null, {status:503});
    }
    if (u.includes("/auth/v1/user")) {
      return Response.json({
        id,
        email: "test@example.invalid",
        email_confirmed_at: "confirmed",
      });
    }
    if (u.includes("sf_customers?owner_id=eq." + id)) {
      if (opts?.method==="PATCH" && u.includes("refund_requested_at=is.null")){
        if(requestedAt)return Response.json([]);
        requestedAt=JSON.parse(String(opts.body)).refund_requested_at;
      }
      return Response.json([{ customer: "cus_test", refund_requested_at:requestedAt }]);
    }
    if (u.includes("subscriptions?customer=cus_test")) {
      return Response.json({
        data: [{ status, items: { data: [{ price: { id: "price_test" } }] } }],
      });
    }
    if (u.endsWith("sf_backups") && opts?.method === "POST") {
      persisted = JSON.parse(String(opts.body));
      return Response.json([persisted]);
    }
    if (u.includes("sf_backups?owner_id=eq." + id)) {
      if (opts?.method === "DELETE") {
        if (!u.endsWith("&slot=eq.1")) throw Error("Wrong slot");
        persisted = null;
      }
      return Response.json(persisted ? [persisted] : []);
    }
    if (u.endsWith("prices/price_test")) {
      return Response.json({
        active: true, livemode:wrongMode?!live:live,
        unit_amount: amount,
        currency: "usd",
        recurring: {
          interval: "month",
          interval_count: 1,
          usage_type: "licensed",
        },
      });
    }
    if (u.includes("checkout/sessions?")) return Response.json({ data: [] });
    if (u.endsWith("checkout/sessions")) {
      return Response.json({ url: "https://checkout.stripe.com/test" });
    }
    throw Error(u);
  };
  try {
    Deno.env.set("SF_TEST_EMAIL","test@example.invalid");
    await call("status", 503);
    for (const disabled of ["sk_live_fixture","rk_live_fixture","sk_test_fixture"]) {
      Deno.env.set("STRIPE_SECRET_KEY",disabled);
      await call("status",503);
    }
    Deno.env.set("STRIPE_SECRET_KEY", "rk_test_fixture");
    Deno.env.set("SF_TEST_EMAIL","other@example.invalid");
    await call("status",403);
    await call("read",403);
    await call("delete",403);
    await call("request_refund",403);
    Deno.env.set("SF_TEST_EMAIL","test@example.invalid");
    await call("status", 401, 1, "");
    await call("save", 400, 6);
    await call("save", 200);
    await call("release", 409);
    status = "past_due";
    await call("save", 403);
    status = "canceled";
    await call("save", 403);
    const r = await call("read", 200);
    if (r.owner_id !== id || r.payload !== payload) {
      throw Error("wrong owner or payload");
    }
    amount = 1000;
    await call("checkout", 502);
    amount = 999;
    if (!(await call("checkout", 200)).url) throw Error("missing checkout");
    live=true;
    Deno.env.set("SF_LIVE_PRICE","price_test");
    Deno.env.set("SF_LIVE_KEY","rk_test_fixture");
    await call("checkout",503);
    Deno.env.set("SF_LIVE_KEY","rk_live_fixture");
    Deno.env.set("SF_LIVE_SALES","off");
    await call("checkout",503);
    Deno.env.set("SF_TEST_EMAIL","");
    Deno.env.set("SF_LIVE_SALES","enabled");
    wrongMode=true;await call("checkout",502);
    wrongMode=false;await call("checkout",200);
    status="active";await call("save",200);
    Deno.env.set("SF_LIVE_SALES","off");
    if(!(await call("status",200)).active)throw Error("paused sales disabled existing subscribers");
    await call("read",200);
    outage=true;
    Deno.env.set("SF_LIVE_SALES","enabled");
    const degraded=await call("status",200);
    if(!degraded.billingUnavailable||degraded.sales!==false||degraded.active!==false||degraded.files.length!==1)
      throw Error("Expected read-only billing fallback");
    await call("save",502);
    await call("checkout",502);
    await call("release",502);
    const count=stripeCalls;
    await call("request_refund",401,1,"");
    const first=await call("request_refund",200);
    if(!first.requestedAt || (await call("request_refund",200)).requestedAt!==first.requestedAt)throw Error("Refund request timestamp lost");
    await call("read",401,1,"");
    await call("delete",400,0);
    if((await call("read",200)).payload!==payload)throw Error("Download unavailable");
    Deno.env.set("SF_LIVE_KEY","");
    if(!(await call("status",200)).billingUnavailable)throw Error("Missing configuration blocked backups");
    await call("checkout",503);
    await call("delete",200);
    if(persisted || stripeCalls!==count)throw Error("Backup recovery depends on billing");
  } finally {
    globalThis.fetch = original;
  }
});
