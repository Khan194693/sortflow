const site = "https://sortflow.sortflow.workers.dev";
const env = (k: string) => Deno.env.get(k) || "";
const headers = {
  "Access-Control-Allow-Origin": site,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers });
export async function handle(req: Request) {
  if (req.headers.get("origin") !== site) return reply({}, 403);
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return reply({}, 405);
  if (Number(req.headers.get("content-length")) > 3500000) return reply({}, 413);
  const input = await req.json().catch(() => null);
  if (!input || !["live","sandbox",undefined].includes(input.mode)) return reply({},400);
  const live = input.mode === "live";
  const { action, slot, payload } = input;
  const key = env(live ? "SF_LIVE_KEY" : "STRIPE_SECRET_KEY"),
    price = env(live ? "SF_LIVE_PRICE" : "STRIPE_PRICE_ID"),
    base = env("SUPABASE_URL"),
    admin = env("SUPABASE_SERVICE_ROLE_KEY");
  try {
    const auth = req.headers.get("authorization");
    if (!auth?.startsWith("Bearer ")) return reply({}, 401);
    const user = await fetch(base + "/auth/v1/user", {
      headers: { authorization: auth, apikey: admin },
    });
    if (!user.ok) return reply({}, 401);
    const { id, email, email_confirmed_at } = await user.json();
    if (!email_confirmed_at || !email || !/^[a-f0-9-]{36}$/.test(id)) {
      return reply({}, 403);
    }
    const testers = env("SF_TEST_EMAIL").toLowerCase().split(",").map(x=>x.trim()).filter(Boolean);
    if (!live && !testers.includes(email.toLowerCase())) {
      return reply({message:"Sandbox access is limited to verified testers."},403);
    }
    const sales = live ? env("SF_LIVE_SALES") === "enabled" : true;
    if (!sales && action==="checkout") return reply({message:"New subscriptions are paused."},503);
    const returnUrl=site+(live ? "/?billing=pro" : "/?billing=sandbox");
    const owner = "?owner_id=eq." + id;
    async function db(table: string, method = "GET", data?: object) {
      const r = await fetch(base + (live ? "/rest/v1/sf_live_" : "/rest/v1/sf_") + table, {
        method,
        headers: {
          apikey: admin,
          Authorization: "Bearer " + admin,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=representation",
        },
        body: JSON.stringify(data),
      });
      if (!r.ok) throw Error("Storage unavailable");
      return await r.json();
    }
    // A request records first contact only. No charges or refunds are made here.
    if (action === "request_refund") {
      const [updated] = await db("customers"+owner+"&refund_requested_at=is.null","PATCH",{
        refund_requested_at:new Date().toISOString()
      });
      const record=updated || (await db("customers"+owner))[0];
      if (!record?.refund_requested_at) return reply({message:"No billing record found."},404);
      return reply({requestedAt:record.refund_requested_at});
    }
    // Existing backups belong to the verified owner independently of billing.
    if (action === "read" || action === "delete") {
      if (!Number.isInteger(slot) || slot < 1 || slot > 5) return reply({}, 400);
      const path = "backups" + owner + "&slot=eq." + slot;
      if (action === "read") return reply((await db(path))[0] || {});
      await db(path, "DELETE");
      return reply({ ok: true });
    }
    const files = () =>
      db("backups" + owner + "&select=slot,label,saved&order=slot");
    const unavailable = (saved: unknown[]) => reply({
      active: false, sales: false, live, billingUnavailable: true, files: saved,
    });
    if (!key.startsWith(live ? "rk_live_" : "rk_test_") || !/^price_\w+$/.test(price)) {
      if (action === "status") {
        const saved = await files();
        if (saved.length) return unavailable(saved);
      }
      return reply({ message: live ? "Paid plans are not available yet." : "Test billing is disabled." }, 503);
    }
    async function stripe(
      path: string,
      data?: Record<string, string>,
      nonce?: string,
    ) {
      const r = await fetch("https://api.stripe.com/v1/" + path, {
        method: data ? "POST" : "GET",
        signal: AbortSignal.timeout(8000),
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/x-www-form-urlencoded",
          ...(nonce ? { "Idempotency-Key": nonce } : {}),
        },
        body: data ? new URLSearchParams(data) : undefined,
      });
      if (!r.ok) throw Error("Billing unavailable");
      return await r.json();
    }
    const [row] = await db("customers" + owner);
    let customer = row?.customer;
    if (!customer && action === "checkout") {
      customer = (await stripe(
        "customers",
        { email, "metadata[sortflow]": id },
        "sf-create-" + id,
      )).id;
      await db("customers", "POST", { owner_id: id, customer });
    }
    let list;
    try {
      list = customer
        ? await stripe(
          "subscriptions?customer=" + customer + "&status=all&limit=100",
        )
        : { data: [] };
      if (list.has_more || !Array.isArray(list.data)) throw Error("Billing unavailable");
    } catch (error) {
      if (action === "status") return unavailable(await files());
      throw error;
    }
    const current = list.data.filter((s: { status: string }) =>
      !["canceled", "incomplete_expired"].includes(s.status)
    );
    const active = current.some((
      s: { status: string; items: { data: { price: { id: string } }[] } },
    ) =>
      s.status === "active" && s.items.data.some((i) => i.price.id === price)
    );
    if (action === "status") {
      return reply({
        active, sales, live, refundRequestedAt:row?.refund_requested_at || null,
        ending: current.some((s:{cancel_at_period_end:boolean;cancel_at:number})=>s.cancel_at_period_end||!!s.cancel_at),
        customer: !!customer,
        subscribed: !!current.length,
        files: await files(),
      });
    }
    if (action === "portal" && customer) {
      return reply({
        url: (await stripe("billing_portal/sessions", {
          customer,
          return_url: returnUrl,
        })).url,
      });
    }
    if (action === "release" && !customer) return reply({ ok: true });
    if (action === "release" && customer) {
      if (current.length || Date.parse(row.pending_until) > Date.now()) {
        return reply({
          message:
            "End subscriptions and wait for open checkouts to expire before deleting.",
        }, 409);
      }
      await db(
        "customers" + owner +
          "&or=(pending_until.is.null,pending_until.lt.now())",
        "DELETE",
      );
      return reply({ ok: true });
    }
    if (action === "checkout" && !current.length) {
      const p = await stripe("prices/" + price);
      if (
        !p.active || p.livemode !== live || p.unit_amount !== 999 ||
        p.currency !== "usd" || p.recurring?.interval !== "month" ||
        p.recurring.interval_count !== 1 ||
        p.recurring.usage_type !== "licensed"
      ) throw Error();
      const open = await stripe(
        "checkout/sessions?customer=" + customer + "&status=open",
      );
      if (open.data.length) {
        const existing=open.data.find((x:{metadata?:{sf_price:string};mode:string;livemode:boolean}) =>
          x.mode==="subscription" && x.livemode===live && x.metadata?.sf_price===price);
        return existing ? reply({url:existing.url}) : reply({message:"Another checkout is open. Please let it expire first."},409);
      }
      const end = Math.floor(Date.now() / 1000 / 300) * 300 + 2400;
      if (
        !(await db("customers" + owner, "PATCH", {
          pending_until: new Date(end * 1000).toISOString(),
        })).length
      ) throw Error();
      const session = await stripe("checkout/sessions", {
        mode: "subscription",
        "metadata[sf_price]":price,
        "metadata[sortflow]":id,
        customer,
        "line_items[0][price]": price,
        "line_items[0][quantity]": "1",
        success_url: returnUrl,
        cancel_url: returnUrl,
        expires_at: String(end),
      }, "sf-" + customer + "-" + end);
      return reply({ url: session.url });
    }
    if (!Number.isInteger(slot) || slot < 1 || slot > 5) return reply({}, 400);
    if (action !== "save" || !active) return reply({}, 403);
    if (
      typeof payload !== "string" ||
      new TextEncoder().encode(payload).length > 3000000
    ) return reply({ message: "Backup exceeds 3 MB." }, 413);
    const data = JSON.parse(payload);
    if (
      data.format !== "SortFlow-1" || typeof data.project?.name !== "string"
    ) return reply({}, 400);
    await db("backups", "POST", {
      slot,
      owner_id: id,
      label: data.project.name.slice(0, 160),
      saved: new Date().toISOString(),
      payload,
    });
    return reply({ ok: true });
  } catch {
    return reply({
      message: "Unable to complete this request. Try again later.",
    }, 502);
  }
}
if (import.meta.main) Deno.serve(handle);
