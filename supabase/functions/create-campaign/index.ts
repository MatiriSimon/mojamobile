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

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description =
    typeof body.description === "string" ? body.description.trim() : "";
  const goalAmount = Number(body.goal_amount);
  const endDate = typeof body.end_date === "string" && body.end_date
    ? body.end_date
    : null;
  const coverImageUrl = typeof body.cover_image_url === "string" &&
      body.cover_image_url.trim()
    ? body.cover_image_url.trim()
    : null;

  if (!title || !Number.isFinite(goalAmount) || goalAmount <= 0) {
    return jsonResponse(
      { error: "title and a positive goal_amount are required" },
      400,
    );
  }

  if (endDate && (
    !/^\d{4}-\d{2}-\d{2}$/.test(endDate) ||
    Number.isNaN(Date.parse(`${endDate}T00:00:00Z`)) ||
    new Date(`${endDate}T00:00:00Z`) <= new Date(new Date().toISOString().slice(0, 10))
  )) {
    return jsonResponse({ error: "end_date must be a future date in YYYY-MM-DD format" }, 400);
  }

  if (coverImageUrl) {
    try {
      const url = new URL(coverImageUrl);
      if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error();
    } catch {
      return jsonResponse({ error: "cover_image_url must be a valid HTTP or HTTPS URL" }, 400);
    }
  }

  const { data, error } = await supabase
    .from("campaigns")
    .insert({
      creator_id: user.id,
      title,
      description,
      goal_amount: goalAmount,
      current_amount: 0,
      status: "active",
      end_date: endDate,
      cover_image_url: coverImageUrl,
    })
    .select()
    .single();

  if (error) return jsonResponse({ error: error.message }, 400);
  return jsonResponse({ campaign: data }, 201);
});
