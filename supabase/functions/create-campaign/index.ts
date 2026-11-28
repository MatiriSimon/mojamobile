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

  if (!title || !Number.isFinite(goalAmount) || goalAmount <= 0) {
    return jsonResponse(
      { error: "title and a positive goal_amount are required" },
      400,
    );
  }

  const { data, error } = await supabase
    .from("campaigns")
    .insert({
      owner_id: user.id,
      title,
      description,
      goal_amount: goalAmount,
      raised_amount: 0,
      status: "active",
    })
    .select()
    .single();

  if (error) return jsonResponse({ error: error.message }, 400);
  return jsonResponse({ campaign: data }, 201);
});
