import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { requireUser } from "../_shared/supabase.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const { supabase, user } = await requireUser(req);
  if (!user) return jsonResponse({ error: "Unauthorized" }, 401);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  const campaignId =
    typeof body.campaign_id === "string" ? body.campaign_id : "";
  const amount = Number(body.amount);
  if (!campaignId || !Number.isFinite(amount) || amount <= 0) {
    return jsonResponse(
      { error: "campaign_id and a positive amount are required" },
      400,
    );
  }

  const { data: campaign, error: campaignError } = await supabase
    .from("campaigns")
    .select("id, status")
    .eq("id", campaignId)
    .single();

  if (campaignError || !campaign) {
    return jsonResponse({ error: "Campaign not found" }, 404);
  }
  if (campaign.status !== "active") {
    return jsonResponse({ error: "Campaign is not accepting donations" }, 409);
  }

  const { data: donation, error: donationError } = await supabase
    .from("donations")
    .insert({
      campaign_id: campaignId,
      donor_id: user.id,
      amount,
    })
    .select()
    .single();

  if (donationError) return jsonResponse({ error: donationError.message }, 400);
  return jsonResponse({ donation }, 201);
});
