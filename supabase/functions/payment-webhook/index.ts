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

async function paystackWebhook(req: Request) {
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

  const event = JSON.parse(new TextDecoder().decode(rawBody));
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
        payment_status: "successful",
        gateway_transaction_id: String(result.data.id),
      }
      : { payment_status: "failed" })
    .eq("id", donation.id)
    .eq("payment_status", "pending");
  if (updateError) return response(500, { error: "Could not record completed payment." });
  return response(200, { received: true });
}

async function mpesaCallback(req: Request) {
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
    payment_status: "successful",
    mpesa_receipt: receipt ? String(receipt) : null,
    gateway_transaction_id: receipt ? String(receipt) : checkoutId,
  }).eq("id", donation.id).eq("payment_status", "pending");
  if (error) return response(500, { error: "Could not record completed payment." });
  return response(200, { ResultCode: 0, ResultDesc: "Accepted" });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return response(405, { error: "Method not allowed." });
  if (new URL(req.url).searchParams.get("gateway") === "mpesa") return await mpesaCallback(req);
  return await paystackWebhook(req);
});
