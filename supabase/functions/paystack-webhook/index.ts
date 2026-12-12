import { createAdminClient } from "../_shared/supabase.ts";

const response = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

function toHex(bytes: ArrayBuffer) {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let index = 0; index < a.length; index += 1) {
    mismatch |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return mismatch === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return response(405, { error: "Method not allowed." });
  const secret = Deno.env.get("PAYSTACK_SECRET_KEY");
  if (!secret) return response(500, { error: "Paystack is not configured." });
  const rawBody = await req.arrayBuffer();
  const signature = req.headers.get("x-paystack-signature") ?? "";
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-512" },
    false,
    ["sign"],
  );
  const expected = toHex(await crypto.subtle.sign("HMAC", key, rawBody));
  if (!safeEqual(signature, expected)) return response(401, { error: "Invalid webhook signature." });

  let event: Record<string, any>;
  try {
    event = JSON.parse(new TextDecoder().decode(rawBody));
  } catch {
    return response(400, { error: "Invalid webhook body." });
  }
  if (!["charge.success", "charge.failed"].includes(event.event) || typeof event.data?.reference !== "string") {
    return response(200, { received: true });
  }
  const reference = event.data.reference as string;
  const admin = createAdminClient();
  const { data: donation, error: lookupError } = await admin.from("donations")
    .select("id, amount, gateway, payment_status")
    .eq("id", reference)
    .eq("gateway", "paystack")
    .maybeSingle();
  if (lookupError) return response(500, { error: "Could not verify the donation." });
  if (!donation) return response(200, { received: true });
  if (donation.payment_status !== "pending") return response(200, { received: true });

  const verify = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${secret}` },
  });
  if (!verify.ok) return response(502, { error: "Could not verify payment with Paystack." });
  const result = await verify.json();
  const expectedStatus = event.event === "charge.success" ? "success" : "failed";
  if (result.data?.status !== expectedStatus ||
    result.data?.currency !== "KES" ||
    Number(result.data?.amount) !== Math.round(Number(donation.amount) * 100)) {
    return response(200, { received: true });
  }
  const { error: updateError } = await admin.from("donations")
    .update(event.event === "charge.success"
      ? {
        payment_status: "completed",
        gateway_transaction_id: String(result.data.id),
      }
      : { payment_status: "failed" })
    .eq("id", donation.id)
    .eq("payment_status", "pending");
  if (updateError) return response(500, { error: "Could not record completed payment." });
  return response(200, { received: true });
});
