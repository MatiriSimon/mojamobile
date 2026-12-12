import { createAdminClient } from "../_shared/supabase.ts";

const response = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method !== "POST") return response(405, { error: "Method not allowed." });

  let body: Record<string, any>;
  try {
    body = await req.json();
  } catch {
    return response(400, { error: "Invalid callback body." });
  }
  const callback = body.Body?.stkCallback;
  const checkoutId = callback?.CheckoutRequestID;
  if (typeof checkoutId !== "string") return response(400, { error: "Missing checkout request ID." });

  const admin = createAdminClient();
  const { data: donation, error: lookupError } = await admin.from("donations")
    .select("id, amount, phone_number, gateway, payment_status")
    .eq("checkout_request_id", checkoutId)
    .eq("gateway", "mpesa")
    .maybeSingle();
  if (lookupError) return response(500, { error: "Could not verify the donation." });
  if (!donation || donation.payment_status !== "pending") return response(200, { ResultCode: 0, ResultDesc: "Accepted" });

  const key = Deno.env.get("MPESA_CONSUMER_KEY");
  const consumerSecret = Deno.env.get("MPESA_CONSUMER_SECRET");
  const shortcode = Deno.env.get("MPESA_SHORTCODE");
  const passkey = Deno.env.get("MPESA_PASSKEY");
  if (!key || !consumerSecret || !shortcode || !passkey) {
    return response(500, { error: "M-Pesa is not configured." });
  }
  const environment = Deno.env.get("MPESA_ENVIRONMENT") ?? Deno.env.get("MPESA_ENV");
  const host = environment === "production"
    ? "https://api.safaricom.co.ke"
    : "https://sandbox.safaricom.co.ke";
  const tokenResponse = await fetch(`${host}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${btoa(`${key}:${consumerSecret}`)}` },
  });
  if (!tokenResponse.ok) return response(502, { error: "Could not verify payment with M-Pesa." });
  const tokenBody = await tokenResponse.json();
  const token = tokenBody.access_token;
  if (typeof token !== "string") return response(502, { error: "Could not verify payment with M-Pesa." });

  const timestamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
  const query = await fetch(`${host}/mpesa/stkpushquery/v1/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      BusinessShortCode: shortcode,
      Password: btoa(`${shortcode}${passkey}${timestamp}`),
      Timestamp: timestamp,
      CheckoutRequestID: checkoutId,
    }),
  });
  if (!query.ok) return response(502, { error: "Could not verify payment with M-Pesa." });
  const result = await query.json();
  if (String(result.ResultCode) !== "0" || String(callback.ResultCode) !== "0") {
    if (callback.ResultCode !== undefined && String(callback.ResultCode) !== "0" &&
      String(result.ResultCode) === String(callback.ResultCode)) {
      const { error } = await admin.from("donations").update({ payment_status: "failed" })
        .eq("id", donation.id).eq("payment_status", "pending");
      if (error) return response(500, { error: "Could not record failed payment." });
    }
    return response(200, { ResultCode: 0, ResultDesc: "Accepted" });
  }
  if (result.CheckoutRequestID !== checkoutId) return response(200, { ResultCode: 0, ResultDesc: "Accepted" });

  const items = callback.CallbackMetadata?.Item ?? [];
  const amount = items.find((item: { Name?: string }) => item.Name === "Amount")?.Value;
  const phone = items.find((item: { Name?: string }) => item.Name === "PhoneNumber")?.Value;
  const normalizedPhone = String(phone ?? "").replace(/\D/g, "");
  if (Number(amount) !== Number(donation.amount) ||
    (donation.phone_number && normalizedPhone !== donation.phone_number)) {
    return response(200, { ResultCode: 0, ResultDesc: "Accepted" });
  }
  const receipt = items.find((item: { Name?: string }) => item.Name === "MpesaReceiptNumber")?.Value;
  const { error } = await admin.from("donations").update({
    payment_status: "completed",
    mpesa_receipt: receipt ? String(receipt) : null,
    gateway_transaction_id: receipt ? String(receipt) : checkoutId,
  }).eq("id", donation.id).eq("payment_status", "pending");
  if (error) return response(500, { error: "Could not record completed payment." });
  return response(200, { ResultCode: 0, ResultDesc: "Accepted" });
});
