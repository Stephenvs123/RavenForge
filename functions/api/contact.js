// Cloudflare Pages Function: POST /api/contact
// Validates the contact form and emails it through Resend (https://resend.com).
//
// Environment variables (Cloudflare dashboard > Pages project > Settings > Variables and Secrets):
//   RESEND_API_KEY        (secret)   Resend API key
//   CONTACT_TO            (text)     Where enquiries go, e.g. hello@yourdomain.co.za (comma-separate for several)
//   CONTACT_FROM          (text)     Verified sender, e.g. "RavenForge Website <website@yourdomain.co.za>"
//   TURNSTILE_SECRET_KEY  (secret)   Optional. When set, a valid Cloudflare Turnstile token is required.

const LIMITS = { name: 100, company: 120, email: 200, phone: 40, service: 60, message: 5000 };
const SERVICES = ["General enquiry", "IT Support", "Development", "Hardware", "Networks"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function onRequestPost({ request, env }) {
  const wantsJson = (request.headers.get("Accept") || "").includes("application/json");
  const respond = (status, payload) => reply(request, wantsJson, status, payload);

  let form;
  try {
    form = await request.formData();
  } catch {
    return respond(400, { ok: false, error: "Invalid form submission." });
  }

  const field = (key) => String(form.get(key) || "").trim().slice(0, LIMITS[key] || 200);

  // Spam checks: honeypot filled in, or submitted faster than a person could type.
  // Bots get a fake success so they do not retry.
  const elapsed = Number(form.get("elapsed") || 0);
  if (String(form.get("website") || "").trim() !== "" || (elapsed > 0 && elapsed < 2500)) {
    return respond(200, { ok: true });
  }

  const data = {
    name: field("name"),
    company: field("company"),
    email: field("email"),
    phone: field("phone"),
    service: SERVICES.includes(field("service")) ? field("service") : "General enquiry",
    message: field("message"),
  };

  if (!data.name || !EMAIL_RE.test(data.email) || data.message.length < 10) {
    return respond(422, { ok: false, error: "Please fill in your name, a valid email address and a message." });
  }

  if (env.TURNSTILE_SECRET_KEY) {
    const passed = await verifyTurnstile(
      env.TURNSTILE_SECRET_KEY,
      String(form.get("cf-turnstile-response") || ""),
      request.headers.get("CF-Connecting-IP")
    );
    if (!passed) {
      return respond(403, { ok: false, error: "Please complete the security check and try again." });
    }
  }

  if (!env.RESEND_API_KEY || !env.CONTACT_TO || !env.CONTACT_FROM) {
    console.error("Contact form is not configured: set RESEND_API_KEY, CONTACT_TO and CONTACT_FROM.");
    return respond(500, { ok: false, error: "The contact form is not set up yet. Please email us directly." });
  }

  const subject = `Website enquiry: ${data.service} from ${data.name}`.replace(/[\r\n]+/g, " ");
  const rows = [
    ["Name", data.name],
    ["Company", data.company || "-"],
    ["Email", data.email],
    ["Phone", data.phone || "-"],
    ["Service", data.service],
  ];

  const text =
    rows.map(([k, v]) => `${k}: ${v}`).join("\n") + `\n\nMessage:\n${data.message}\n`;

  const html = `
    <div style="font-family:Segoe UI,Arial,sans-serif;font-size:15px;color:#1b2430;max-width:600px">
      <h2 style="margin:0 0 16px;font-size:18px">New website enquiry</h2>
      <table cellpadding="6" style="border-collapse:collapse">
        ${rows
          .map(
            ([k, v]) =>
              `<tr><td style="color:#6b788b;padding-right:16px">${k}</td><td>${escapeHtml(v)}</td></tr>`
          )
          .join("")}
      </table>
      <h3 style="margin:20px 0 8px;font-size:15px">Message</h3>
      <p style="white-space:pre-wrap;margin:0">${escapeHtml(data.message)}</p>
    </div>`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.CONTACT_FROM,
        to: env.CONTACT_TO.split(",").map((s) => s.trim()).filter(Boolean),
        reply_to: data.email,
        subject,
        text,
        html,
      }),
    });

    if (!res.ok) {
      console.error("Resend error", res.status, await res.text());
      return respond(502, { ok: false, error: "Sorry, we could not send your message right now. Please email us directly." });
    }
  } catch (err) {
    console.error("Resend request failed", err);
    return respond(502, { ok: false, error: "Sorry, we could not send your message right now. Please email us directly." });
  }

  return respond(200, { ok: true });
}

// Anything other than POST
export function onRequest() {
  return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
}

async function verifyTurnstile(secret, token, ip) {
  if (!token) return false;
  const body = new FormData();
  body.append("secret", secret);
  body.append("response", token);
  if (ip) body.append("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
    const out = await res.json();
    return out.success === true;
  } catch {
    return false;
  }
}

// JSON for the JavaScript form; a redirect back to the page when JavaScript is off.
function reply(request, wantsJson, status, payload) {
  if (wantsJson) {
    return new Response(JSON.stringify(payload), {
      status,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  const url = new URL("/", request.url);
  url.search = payload.ok ? "?sent=1" : "?error=1";
  url.hash = "contact";
  return Response.redirect(url.toString(), 303);
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
