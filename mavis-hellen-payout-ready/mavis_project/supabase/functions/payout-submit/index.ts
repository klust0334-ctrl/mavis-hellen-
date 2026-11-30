import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const reply = (data: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Method not allowed." }, 405);

  try {
    const body = await req.json();
    const { full_name, bank_name, account_name, account_number, turnstile_token } = body;
    if ([full_name, bank_name, account_name, account_number, turnstile_token].some(v => typeof v !== "string" || !v.trim())) {
      return reply({ error: "Please complete all fields and verification." }, 400);
    }

    const fullName = full_name.trim();
    const bankName = bank_name.trim();
    const accountName = account_name.trim();
    const accountNumber = account_number.replace(/\s/g, "");
    if (fullName.length > 100 || bankName.length > 100 || accountName.length > 100 || !/^\d{6,20}$/.test(accountNumber)) {
      return reply({ error: "Please check the details you entered." }, 400);
    }

    const secret = Deno.env.get("TURNSTILE_SECRET_KEY");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!secret || !supabaseUrl || !serviceKey) return reply({ error: "Server configuration is incomplete." }, 500);

    const verifyResponse = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: turnstile_token, remoteip: req.headers.get("CF-Connecting-IP") ?? "" }),
    });
    const verification = await verifyResponse.json();
    if (!verification.success) return reply({ error: "Human verification failed. Please try again." }, 403);

    const supabase = createClient(supabaseUrl, serviceKey);
    const { error } = await supabase.from("payout_submissions").insert({
      full_name: fullName,
      bank_name: bankName,
      account_name: accountName,
      account_number: accountNumber,
    });
    if (error) {
      console.error("Payout insert failed:", error.message);
      return reply({ error: "Submission could not be saved. Please try again later." }, 500);
    }
    return reply({ success: true });
  } catch (error) {
    console.error("Request failed:", error);
    return reply({ error: "Invalid request. Please try again." }, 400);
  }
});
