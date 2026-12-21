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
  const key = env("STRIPE_SECRET_KEY"),
    price = env("STRIPE_PRICE_ID"),
    base = env("SUPABASE_URL"),
    admin = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!key.startsWith("rk_test_") || !/^price_\w+$/.test(price)) {
    return reply({ message: "Test billing is disabled." }, 503);
  }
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
    if (!testers.includes(email.toLowerCase())) {
      return reply({message:"Sandbox access is limited to verified testers."},403);
    }
    if (Number(req.headers.get("content-length")) > 3500000) {
      return reply({}, 413);
    }
    const { action, slot, payload } = await req.json();
    const owner = "?owner_id=eq." + id;
    async function db(table: string, method = "GET", data?: object) {
      const r = await fetch(base + "/rest/v1/sf_" + table, {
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
    async function stripe(
      path: string,
      data?: Record<string, string>,
      nonce?: string,
    ) {
      const r = await fetch("https://api.stripe.com/v1/" + path, {
        method: data ? "POST" : "GET",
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
    const list = customer
      ? await stripe(
        "subscriptions?customer=" + customer + "&status=all&limit=100",
      )
      : { data: [] };
    if (list.has_more) throw Error();
    const current = list.data.filter((s: { status: string }) =>
      !["canceled", "incomplete_expired"].includes(s.status)
    );
    const active = current.some((
      s: { status: string; items: { data: { price: { id: string } }[] } },
    ) =>
      s.status === "active" && s.items.data.some((i) => i.price.id === price)
    );
    const files = () =>
      db("backups" + owner + "&select=slot,label,saved&order=slot");
    if (action === "status") {
      return reply({
        active,
        customer: !!customer,
        subscribed: !!current.length,
        files: await files(),
      });
    }
    if (action === "portal" && customer) {
      return reply({
        url: (await stripe("billing_portal/sessions", {
          customer,
          return_url: site + "/?billing=sandbox",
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
        !p.active || p.livemode || p.unit_amount !== 999 ||
        p.currency !== "usd" || p.recurring?.interval !== "month" ||
        p.recurring.interval_count !== 1 ||
        p.recurring.usage_type !== "licensed"
      ) throw Error();
      const open = await stripe(
        "checkout/sessions?customer=" + customer + "&status=open",
      );
      if (open.data.length) return reply({ url: open.data[0].url });
      const end = Math.floor(Date.now() / 1000 / 300) * 300 + 2400;
      if (
        !(await db("customers" + owner, "PATCH", {
          pending_until: new Date(end * 1000).toISOString(),
        })).length
      ) throw Error();
      const session = await stripe("checkout/sessions", {
        mode: "subscription",
        customer,
        "line_items[0][price]": price,
        "line_items[0][quantity]": "1",
        success_url: site + "/?billing=sandbox",
        cancel_url: site + "/?billing=sandbox",
        expires_at: String(end),
      }, "sf-" + customer + "-" + end);
      return reply({ url: session.url });
    }
    if (!Number.isInteger(slot) || slot < 1 || slot > 5) return reply({}, 400);
    const path = "backups" + owner + "&slot=eq." + slot;
    if (action === "read") return reply((await db(path))[0] || {});
    if (action === "delete") {
      await db(path, "DELETE");
      return reply({ ok: true });
    }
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
