import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { createUserClient } from "../_shared/supabase.ts";

const campaignIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const pageSize = 5;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  const campaignId = typeof body.campaign_id === "string" ? body.campaign_id : "";
  const offset = Number(body.p_offset ?? 0);
  if (!campaignIdPattern.test(campaignId) || !Number.isSafeInteger(offset) || offset < 0 || offset > 1_000_000) {
    return jsonResponse({ error: "A valid campaign ID and non-negative offset are required." }, 400);
  }

  const { data, error, count } = await createUserClient(req)
    .from("donations")
    .select("id, donor_name, amount, currency, created_at", { count: "exact" })
    .eq("campaign_id", campaignId)
    .eq("payment_status", "completed")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + pageSize - 1);

  if (error) {
    console.error("campaign-supporters query failed", { code: error.code, message: error.message });
    return jsonResponse({ error: "Could not load campaign donors." }, 500);
  }
  return jsonResponse({ supporters: data ?? [], count: count ?? 0 });
});
