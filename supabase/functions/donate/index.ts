import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { createAdminClient, requireUser } from "../_shared/supabase.ts";

type Gateway = "mpesa" | "paystack";

function mpesaHost() {
  const environment = Deno.env.get("MPESA_ENVIRONMENT") ?? Deno.env.get("MPESA_ENV");
  return environment === "production"
    ? "https://api.safaricom.co.ke"
    : "https://sandbox.safaricom.co.ke";
}

class PaymentStartError extends Error {
  constructor(message: string, readonly terminal: boolean) {
    super(message);
  }
}

function normalizeKenyanPhone(value: string) {
  const digits = value.replace(/\D/g, "");
  const normalized = digits.startsWith("0")
    ? `254${digits.slice(1)}`
    : digits.startsWith("254")
    ? digits
    : `254${digits}`;
  return /^254[17]\d{8}$/.test(normalized) ? normalized : null;
}

function requiredSecret(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new PaymentStartError("Payment service is not configured. Please contact support.", true);
  return value;
}

async function getMpesaAccessToken() {
  const key = requiredSecret("MPESA_CONSUMER_KEY");
  const secret = requiredSecret("MPESA_CONSUMER_SECRET");
  const host = mpesaHost();
  const response = await fetch(`${host}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${btoa(`${key}:${secret}`)}` },
  });
  if (!response.ok) {
    throw new PaymentStartError("M-Pesa could not be reached. Please try again.", response.status < 500);
  }
  const data = await response.json();
  if (typeof data.access_token !== "string") {
    throw new PaymentStartError("M-Pesa could not authorize this payment. Please try again.", true);
  }
  return { token: data.access_token as string, host };
}

async function startMpesaPayment(
  donationId: string,
  amount: number,
  phone: string,
  title: string,
) {
  const shortcode = requiredSecret("MPESA_SHORTCODE");
  const passkey = requiredSecret("MPESA_PASSKEY");
  const callbackUrl = `${requiredSecret("SUPABASE_URL").replace(/\/$/, "")}/functions/v1/payment-webhook?gateway=mpesa`;
  const { token, host } = await getMpesaAccessToken();
  const timestamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
  const password = btoa(`${shortcode}${passkey}${timestamp}`);
  const response = await fetch(`${host}/mpesa/stkpush/v1/processrequest`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      BusinessShortCode: shortcode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: "CustomerPayBillOnline",
      Amount: Math.round(amount),
      PartyA: phone,
      PartyB: shortcode,
      PhoneNumber: phone,
      CallBackURL: callbackUrl,
      AccountReference: donationId.slice(0, 12),
      TransactionDesc: title.slice(0, 20),
    }),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new PaymentStartError(
      typeof result.errorMessage === "string"
        ? result.errorMessage
        : "M-Pesa could not start the payment. Check the phone number and try again.",
      response.status < 500,
    );
  }
  if (!result.CheckoutRequestID) {
    throw new PaymentStartError("M-Pesa did not confirm whether the payment prompt started. Check payment status before retrying.", false);
  }
  return {
    checkoutRequestId: result.CheckoutRequestID as string,
    message: "Approve the M-Pesa prompt on your phone to complete your donation.",
  };
}

async function startPaystackPayment(
  donationId: string,
  amount: number,
  email: string,
) {
  const secret = requiredSecret("PAYSTACK_SECRET_KEY");
  const response = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      amount: Math.round(amount * 100),
      currency: "KES",
      reference: donationId,
      callback_url: Deno.env.get("PAYSTACK_CALLBACK_URL") || undefined,
      metadata: { donation_id: donationId },
    }),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new PaymentStartError(
      typeof result.message === "string" ? result.message : "Paystack could not start checkout. Please try again.",
      response.status < 500,
    );
  }
  if (!result.status || !result.data?.authorization_url) {
    throw new PaymentStartError(
      typeof result.message === "string" ? result.message : "Paystack could not start checkout. Please try again.",
      true,
    );
  }
  return {
    transactionId: result.data.reference as string,
    paymentUrl: result.data.authorization_url as string,
    message: "Complete checkout on Paystack. Your donation remains pending until payment is confirmed.",
  };
}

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
  const gateway = body.gateway;
  const amount = Number(body.amount);
  const requestKey = typeof body.request_key === "string" ? body.request_key : "";
  const donorName = typeof body.donor_name === "string" ? body.donor_name.trim().slice(0, 100) : null;
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 500) : null;

  if (!campaignId || !["mpesa", "paystack"].includes(String(gateway)) ||
    !Number.isFinite(amount) || amount <= 0 || !requestKey || requestKey.length > 100) {
    return jsonResponse({ error: "A campaign, valid payment method, positive amount, and request key are required." }, 400);
  }
  if (gateway === "mpesa" && !Number.isInteger(amount)) {
    return jsonResponse({ error: "M-Pesa donations must be a whole amount in KES." }, 400);
  }
  if (gateway === "paystack" && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || Math.round(amount * 100) <= 0)) {
    return jsonResponse({ error: "Enter a valid email address for Paystack." }, 400);
  }
  const phone = gateway === "mpesa" && typeof body.phone_number === "string"
    ? normalizeKenyanPhone(body.phone_number)
    : null;
  if (gateway === "mpesa" && !phone) {
    return jsonResponse({ error: "Enter a valid Kenyan mobile number, such as 0712345678." }, 400);
  }

  const auth = await requireUser(req);
  const user = auth.user;
  const admin = createAdminClient();
  const { data: existing, error: existingError } = await admin.from("donations")
    .select("id, payment_status, gateway, checkout_request_id, gateway_transaction_id, payment_url, campaign_id, amount, email, phone_number, donor_id, donor_name, message")
    .eq("idempotency_key", requestKey)
    .maybeSingle();
  if (existingError) {
    return jsonResponse({ error: "Could not check for a previous payment attempt. Please try again." }, 500);
  }
  if (existing) {
    if (existing.campaign_id !== campaignId ||
      existing.gateway !== gateway ||
      Number(existing.amount) !== amount ||
      existing.email !== (email || null) ||
      existing.phone_number !== phone ||
      existing.donor_id !== (user?.id ?? null) ||
      existing.donor_name !== (donorName || null) ||
      existing.message !== (message || null)) {
      return jsonResponse({ error: "This request key belongs to a different payment attempt." }, 409);
    }
    if (existing.payment_status === "failed") {
      return jsonResponse({ error: "This payment attempt failed. Start a new attempt to retry.", donation: existing }, 409);
    }
    return jsonResponse({
      donation: existing,
      payment_url: existing.payment_url ?? null,
      message: "This payment attempt is already in progress.",
    });
  }

  const { data: campaign, error: campaignError } = await admin.from("campaigns")
    .select("id, title, status, end_date")
    .eq("id", campaignId)
    .maybeSingle();
  if (campaignError) return jsonResponse({ error: "Could not verify this fundraiser. Please try again." }, 500);
  if (!campaign) return jsonResponse({ error: "Fundraiser not found." }, 404);
  if (campaign.status !== "active" || (campaign.end_date && campaign.end_date < new Date().toISOString().slice(0, 10))) {
    return jsonResponse({ error: "This fundraiser is not accepting donations." }, 409);
  }

  const { data: donation, error: insertError } = await admin.from("donations")
    .insert({
      campaign_id: campaignId,
      donor_id: user?.id ?? null,
      donor_name: donorName || null,
      campaign_title: campaign.title,
      amount,
      currency: "KES",
      gateway,
      payment_status: "pending",
      email: email || null,
      phone_number: phone,
      message: message || null,
      idempotency_key: requestKey,
    })
    .select("id, payment_status, gateway")
    .single();
  if (insertError) {
    if (insertError.code === "23505") {
      return jsonResponse({ error: "This payment request has already been submitted." }, 409);
    }
    return jsonResponse({ error: "Could not save your donation request. Please try again." }, 500);
  }

  try {
    let payment: Record<string, string>;
    if (gateway === "mpesa") {
      const result = await startMpesaPayment(donation.id, amount, phone!, campaign.title);
      payment = { checkout_request_id: result.checkoutRequestId, message: result.message };
    } else {
      const result = await startPaystackPayment(donation.id, amount, email);
      payment = {
        gateway_transaction_id: result.transactionId,
        payment_url: result.paymentUrl,
        message: result.message,
      };
    }
    const update: Record<string, string> = {};
    if (payment.checkout_request_id) update.checkout_request_id = payment.checkout_request_id;
    if (payment.gateway_transaction_id) update.gateway_transaction_id = payment.gateway_transaction_id;
    if (payment.payment_url) update.payment_url = payment.payment_url;
    const { error: updateError } = await admin.from("donations").update(update).eq("id", donation.id);
    if (updateError) throw new Error("Payment started but its status could not be saved. Check donation status before retrying.");
    return jsonResponse({
      donation: { ...donation, ...update },
      payment_url: payment.payment_url ?? null,
      message: payment.message,
    }, 201);
  } catch (error) {
    const terminalError = error instanceof PaymentStartError && error.terminal
      ? error
      : null;
    if (terminalError) {
      const { error: updateError } = await admin.from("donations")
        .update({ payment_status: "failed" })
        .eq("id", donation.id)
        .eq("payment_status", "pending");
      if (updateError) {
        return jsonResponse({ error: "Payment status could not be updated. Check its status before retrying.", donation }, 500);
      }
    }
    return jsonResponse({
      error: terminalError
        ? terminalError.message
        : "The provider did not confirm whether the payment started. Check payment status before retrying to avoid duplicate charges.",
      donation: { ...donation, payment_status: terminalError ? "failed" : "pending" },
    }, 502);
  }
});
