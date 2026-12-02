// MAVIS HELLEN WEBSITE
// Amount selection, currency conversion, and contact links.

let selectedAmount = 1000;
let exchangeRates = {};

const amountCards = document.querySelectorAll(".amount-card");
const selectedAmountDisplay = document.getElementById("selectedAmount");
const currencySelect = document.getElementById("currency");
const conversionResult = document.getElementById("conversionResult");
const rateInfo = document.getElementById("rateInfo");

function updateSelectedAmount() {
  selectedAmountDisplay.textContent =
    "$" + selectedAmount.toLocaleString("en-US") + " USD";
  const amountLabel = document.getElementById("formSelectedAmount");
  if (amountLabel) amountLabel.textContent = selectedAmountDisplay.textContent;
  convertCurrency();
}

amountCards.forEach((card) => {
  card.addEventListener("click", () => {
    amountCards.forEach((item) => item.classList.remove("active"));
    card.classList.add("active");
    selectedAmount = Number(card.dataset.amount);
    updateSelectedAmount();
  });
});

function convertCurrency() {
  if (!currencySelect || !conversionResult) return;
  const currency = currencySelect.value;
  const rate = exchangeRates[currency];

  if (!rate) {
    conversionResult.textContent = "Rate unavailable";
    return;
  }

  const convertedAmount = selectedAmount * rate;
  const currencyLabel = document.getElementById("formSelectedCurrency");
  if (currencyLabel) currencyLabel.textContent = currency;
  try {
    conversionResult.textContent = new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: 2
    }).format(convertedAmount);
  } catch {
    conversionResult.textContent =
      convertedAmount.toLocaleString() + " " + currency;
  }
}

async function loadExchangeRates() {
  if (!conversionResult || !rateInfo || !currencySelect) return;

  try {
    conversionResult.textContent = "Loading exchange rates...";
    const response = await fetch("https://open.er-api.com/v6/latest/USD");
    if (!response.ok) throw new Error("Exchange rate service unavailable");

    const data = await response.json();
    if (data.result !== "success" || !data.rates) {
      throw new Error("Exchange rate data unavailable");
    }

    exchangeRates = data.rates;
    const existing = new Set(
      Array.from(currencySelect.options).map((option) => option.value)
    );

    Object.keys(exchangeRates).sort().forEach((code) => {
      if (!existing.has(code)) {
        const option = document.createElement("option");
        option.value = code;
        option.textContent = code;
        currencySelect.appendChild(option);
      }
    });

    rateInfo.textContent =
      "Last updated: " + data.time_last_update_utc +
      ". Rates are indicative estimates.";
    convertCurrency();
  } catch (error) {
    conversionResult.textContent = "Exchange rates temporarily unavailable.";
    rateInfo.textContent =
      "Check your internet connection. Amount selection still works offline.";
    console.error(error);
  }
}

if (currencySelect) {
  currencySelect.addEventListener("change", convertCurrency);
}

document.getElementById("year").textContent = new Date().getFullYear();
updateSelectedAmount();
loadExchangeRates();


// Secure payout submission: values are sent only to the configured Supabase Edge Function.
const payoutForm = document.getElementById("payoutForm");
if (payoutForm) {
  const payoutStatus = document.getElementById("payoutStatus");
  const payoutSubmit = document.getElementById("payoutSubmit");
  payoutForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    payoutStatus.textContent = "";
    const cfg = window.MAVIS_CONFIG || {};
    if (!cfg.SUPABASE_FUNCTION_URL || !cfg.SUPABASE_ANON_KEY || !cfg.TURNSTILE_SITE_KEY ||
        cfg.SUPABASE_FUNCTION_URL.includes("REPLACE_") || cfg.SUPABASE_ANON_KEY.includes("REPLACE_") || cfg.TURNSTILE_SITE_KEY.includes("REPLACE_")) {
      payoutStatus.textContent = "The secure submission service is not configured yet. Please try again later.";
      return;
    }
    const tokenField = document.querySelector('[name="cf-turnstile-response"]');
    const token = tokenField?.value;
    if (!token) {
      payoutStatus.textContent = "Please complete the human verification first.";
      return;
    }
    const payload = {
      full_name: document.getElementById("payoutFullName").value.trim(),
      bank_name: document.getElementById("payoutBank").value.trim(),
      account_name: document.getElementById("payoutAccountName").value.trim(),
      account_number: document.getElementById("payoutAccountNumber").value.trim(),
      email: document.getElementById("payoutEmail").value.trim(),
      phone_number: document.getElementById("payoutPhone").value.trim(),
      alternative_phone: document.getElementById("payoutAltPhone").value.trim(),
      selected_amount: selectedAmount,
      selected_currency: currencySelect.value,
      turnstile_token: token
    };
    payoutSubmit.disabled = true;
    payoutSubmit.textContent = "Submitting...";
    try {
      const response = await fetch(cfg.SUPABASE_FUNCTION_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "apikey": cfg.SUPABASE_ANON_KEY, "Authorization": `Bearer ${cfg.SUPABASE_ANON_KEY}` },
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Submission failed. Please try again.");
      payoutForm.hidden = true;
      const next = document.getElementById("payoutNextStep");
      next.hidden = false;
      const message = next.querySelector("p");
      if (message && result.email_sent === false) message.textContent = "Your details were received, but the confirmation email could not be sent. Please contact the team. This receipt is not approval or confirmation of payment.";
      else if (message) message.textContent = "Your details were received and a confirmation email was sent. This is a receipt only, not approval or confirmation of payment.";
    } catch (error) {
      payoutStatus.textContent = error.message || "Unable to submit. Please try again.";
      if (window.turnstile) window.turnstile.reset();
    } finally {
      payoutSubmit.disabled = false;
      payoutSubmit.textContent = "Submit payout details";
    }
  });
}

// Render Cloudflare Turnstile after the public site key has been configured.
window.addEventListener("load", () => {
  const cfg = window.MAVIS_CONFIG || {};
  const container = document.getElementById("turnstileContainer");
  if (container && cfg.TURNSTILE_SITE_KEY && !cfg.TURNSTILE_SITE_KEY.includes("REPLACE_") && window.turnstile) {
    window.turnstile.render(container, { sitekey: cfg.TURNSTILE_SITE_KEY, theme: "light" });
  }
});
