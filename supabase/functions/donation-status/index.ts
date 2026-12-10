import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { createAdminClient } from "../_shared/supabase.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }
  const donationId = typeof body.donation_id === "string" ? body.donation_id : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(donationId)) {
    return jsonResponse({ error: "A valid donation ID is required." }, 400);
  }

  const { data, error } = await createAdminClient().from("donations")
    .select("id, payment_status, gateway, created_at")
    .eq("id", donationId)
    .maybeSingle();
  if (error) return jsonResponse({ error: "Could not check the donation status. Please retry." }, 500);
  if (!data) return jsonResponse({ error: "Donation not found." }, 404);
  return jsonResponse({ donation: data });
});
