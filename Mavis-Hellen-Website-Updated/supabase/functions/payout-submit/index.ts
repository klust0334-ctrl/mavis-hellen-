import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@^9";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
function reply(data: object, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
const allowedAmounts = new Set([1000, 5000, 10000, 20000, 50000, 100000]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Method not allowed." }, 405);
  try {
    const body = await req.json();
    const { full_name, bank_name, account_name, account_number, email, phone_number,
      alternative_phone, selected_amount, selected_currency, turnstile_token } = body;
    if ([full_name, bank_name, account_name, account_number, email, phone_number, turnstile_token]
      .some(v => typeof v !== "string" || !v.trim()) || typeof selected_amount !== "number" ||
      typeof selected_currency !== "string" || typeof alternative_phone !== "string") {
      return reply({ error: "Please complete all required fields and verification." }, 400);
    }
    const fullName = full_name.trim(), bankName = bank_name.trim(), accountName = account_name.trim();
    const accountNumber = account_number.replace(/\s/g, ""), cleanEmail = email.trim().toLowerCase();
    const phone = phone_number.trim(), altPhone = alternative_phone.trim();
    const currency = selected_currency.trim().toUpperCase();
    if (!fullName || fullName.length > 100 || !bankName || bankName.length > 100 || !accountName || accountName.length > 100 ||
      !/^[0-9]{6,20}$/.test(accountNumber) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 254 ||
      phone.length < 7 || phone.length > 30 || altPhone.length > 30 || !allowedAmounts.has(selected_amount) || !/^[A-Z]{3}$/.test(currency)) {
      return reply({ error: "Please check your contact and payout details." }, 400);
    }
    const secret = Deno.env.get("TURNSTILE_SECRET_KEY"), supabaseUrl = Deno.env.get("SUPABASE_URL"), serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!secret || !supabaseUrl || !serviceKey) return reply({ error: "Server configuration is incomplete." }, 500);
    const verify = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: turnstile_token }),
    });
    const verified = await verify.json();
    if (!verified.success) return reply({ error: "Verification failed. Please try again." }, 403);
    const supabase = createClient(supabaseUrl, serviceKey);
    const { data, error } = await supabase.from("payout_submissions").insert({
      full_name: fullName, bank_name: bankName, account_name: accountName, account_number: accountNumber,
      email: cleanEmail, phone_number: phone, alternative_phone: altPhone || null,
      selected_amount, selected_currency: currency, status: "Pending",
    }).select("id").single();
    if (error) { console.error("Database submission failed:", error.message); return reply({ error: "Submission failed. Please try again." }, 500); }

    let emailSent = false;
    const gmailUser = Deno.env.get("GMAIL_USER"), gmailPassword = Deno.env.get("GMAIL_APP_PASSWORD"), fromName = Deno.env.get("GMAIL_FROM_NAME") || "Mavis Hellen";
    if (gmailUser && gmailPassword) {
      try {
        const transporter = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: gmailUser, pass: gmailPassword } });
        await transporter.sendMail({
          from: `"${fromName.replace(/["\r\n]/g, "")}" <${gmailUser}>`, to: cleanEmail,
          subject: "We received your giveaway submission",
          text: `Hello ${fullName},\n\nWe have received your submission.\nSelected amount: $${selected_amount.toLocaleString("en-US")} USD\nSelected currency: ${currency}\nReference: ${data.id}\n\nThis message confirms receipt only. It does not mean your submission has been approved or that payment has been made. The team will review your submission separately.\n\nFor follow-up, contact us on WhatsApp: https://wa.me/message/4WGA5JG2ARZAE1\nTelegram: https://t.me/mavis2988\n\nMavis Hellen`,
        });
        emailSent = true;
      } catch (mailError) { console.error("Confirmation email failed:", mailError); }
    }
    return reply({ success: true, email_sent: emailSent, message: "Submission received.", reference: data.id });
  } catch (error) {
    console.error("Submission error:", error);
    return reply({ error: "Something went wrong. Please try again." }, 400);
  }
});
