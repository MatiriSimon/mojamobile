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
  if (!campaignId)
    return jsonResponse({ error: "campaign_id is required" }, 400);

  const { data, error } = await supabase
    .from("campaigns")
    .update({ status: "closed" })
    .eq("id", campaignId)
    .eq("creator_id", user.id)
    .select()
    .maybeSingle();

  if (error) return jsonResponse({ error: error.message }, 400);
  if (!data)
    return jsonResponse(
      { error: "Campaign not found or you do not own it" },
      404,
    );

  return jsonResponse({ campaign: data });
});
