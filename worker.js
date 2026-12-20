import { EmailMessage } from "cloudflare:email";

const allowedOrigins = new Set([
  "https://alextechsolutions.sidhantpatel.com.np",
  "https://www.alextechsolutions.sidhantpatel.com.np",
  "https://sidhantpatel.com.np"
]);

const fromAddress = "hello@alextechsolutions.sidhantpatel.com.np";
const toAddress = "patelalex2728@gmail.com";

const jsonResponse = (body, status, origin) => {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Vary": "Origin"
  });

  if (allowedOrigins.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type");
    headers.set("Access-Control-Max-Age", "86400");
  }

  return new Response(status === 204 ? null : JSON.stringify(body), { status, headers });
};

const isNonEmptyString = (value) => typeof value === "string" && value.trim().length > 0;

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";

    if (origin && !allowedOrigins.has(origin)) {
      return jsonResponse({ error: "Origin is not allowed." }, 403, "");
    }

    if (request.method === "OPTIONS") {
      if (!origin || !allowedOrigins.has(origin)) {
        return jsonResponse({ error: "Origin is not allowed." }, 403, "");
      }

      return jsonResponse(null, 204, origin);
    }

    if (request.method !== "POST") {
      return jsonResponse({ error: "Method not allowed." }, 405, origin);
    }

    let inquiry;
    try {
      inquiry = await request.json();
    } catch {
      return jsonResponse({ error: "Request body must be valid JSON." }, 400, origin);
    }

    if (
      !inquiry ||
      !isNonEmptyString(inquiry.name) ||
      !isNonEmptyString(inquiry.email) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inquiry.email.trim()) ||
      !isNonEmptyString(inquiry.mobile) ||
      !isNonEmptyString(inquiry.serviceNeeds) ||
      !isNonEmptyString(inquiry.message)
    ) {
      return jsonResponse({ error: "Please provide a name, valid email, mobile, service needs, and review notes." }, 400, origin);
    }

    if (!env.EMAIL) {
      return jsonResponse({ error: "Email delivery is not configured." }, 500, origin);
    }

    const fields = [
      ["Name", inquiry.name],
      ["Email", inquiry.email],
      ["Mobile", inquiry.mobile],
      ["Service needs", inquiry.serviceNeeds],
      ["Review notes", inquiry.message],
      ["Origin", origin || "Not provided"],
      ["Source", isNonEmptyString(inquiry.source) ? inquiry.source : "Not provided"]
    ];
    const body = fields.map(([label, value]) => `${label}: ${value.trim()}`).join("\r\n\r\n");
    const rawMessage = [
      `From: Alex Tech Solutions <${fromAddress}>`,
      `To: ${toAddress}`,
      `Reply-To: ${inquiry.email.trim()}`,
      "Subject: New repair inquiry - Alex Tech Solutions",
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: 8bit",
      "",
      body
    ].join("\r\n");

    try {
      await env.EMAIL.send(new EmailMessage(fromAddress, toAddress, rawMessage));
    } catch (error) {
      console.error("Email delivery failed.", error);
      return jsonResponse({ error: "Unable to send your inquiry right now. Please try again later." }, 502, origin);
    }

    return jsonResponse({ success: true }, 200, origin);
  }
};
