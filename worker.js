import { EmailMessage } from "cloudflare:email";

const allowedOrigins = new Set([
  "https://alextechsolution.com.np",
  "https://www.alextechsolution.com.np",
  "https://sidhantpatel.com.np"
]);

const fromAddress = "info@alextechsolution.com.np";
const toAddress = "patelalex2728@gmail.com";
const fieldMaxLengths = {
  name: 120,
  email: 254,
  mobile: 40,
  serviceNeeds: 160,
  message: 5000,
  source: 200
};
const FIRESTORE_PROJECT_ID = "alex-tech-portal";
const firestoreScope = "https://www.googleapis.com/auth/datastore";
let firestoreAccessToken = "";
let firestoreAccessTokenExpiresAt = 0;

const jsonResponse = (body, status, origin) => {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Vary": "Origin"
  });
  if (allowedOrigins.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type");
    headers.set("Access-Control-Max-Age", "86400");
  }

  return new Response(status === 204 ? null : JSON.stringify(body), { status, headers });
};

  const base64UrlEncode = (value) => {
    const bytes = typeof value === "string" ? new TextEncoder().encode(value) : new Uint8Array(value);
    let binary = "";
    bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  };
  const pemToArrayBuffer = (pem) => {
    const binary = atob(pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, ""));
    return Uint8Array.from(binary, (character) => character.charCodeAt(0)).buffer;
  };

  const getFirestoreAccessToken = async (serviceAccountJson) => {
    if (firestoreAccessToken && firestoreAccessTokenExpiresAt > Date.now() + 60_000) {
      return firestoreAccessToken;
    }
    const serviceAccount = JSON.parse(serviceAccountJson);
    if (!serviceAccount.client_email || !serviceAccount.private_key) {
      throw new Error("Firestore service account credentials are incomplete.");
    }
    const now = Math.floor(Date.now() / 1000);
    const unsignedToken = [
      base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" })),
      base64UrlEncode(JSON.stringify({
        iss: serviceAccount.client_email,
        scope: firestoreScope,
        aud: "https://oauth2.googleapis.com/token",
        iat: now,
        exp: now + 3600
      }))
    ].join(".");
    const signingKey = await crypto.subtle.importKey(
      "pkcs8",
      pemToArrayBuffer(serviceAccount.private_key),
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const signature = await crypto.subtle.sign(
      "RSASSA-PKCS1-v1_5",
      signingKey,
      new TextEncoder().encode(unsignedToken)
    );
    const assertion = `${unsignedToken}.${base64UrlEncode(signature)}`;
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion
      })
    });
    if (!tokenResponse.ok) {
      throw new Error(`Firestore token request failed (${tokenResponse.status}).`);
    }
    const tokenData = await tokenResponse.json();
    if (!tokenData.access_token) {
      throw new Error("Firestore token response did not contain an access token.");
    }
    firestoreAccessToken = tokenData.access_token;
    firestoreAccessTokenExpiresAt = Date.now() + Number(tokenData.expires_in || 3600) * 1000;
    return firestoreAccessToken;
  };

  const firestoreValue = (value) => {
    if (!value) return null;
    if ("stringValue" in value) return value.stringValue;
    if ("integerValue" in value) return Number(value.integerValue);
    if ("doubleValue" in value) return Number(value.doubleValue);
    if ("timestampValue" in value) return value.timestampValue;
    return null;
  };
  const normalizeNepalMobile = (value) => {
    const digits = String(value || "").replace(/\D/g, "");
    return digits.length >= 10 ? digits.slice(-10) : "";
  };
  const maskName = (name) => String(name || "Customer").trim().split(/\s+/).filter(Boolean)
    .map((part) => `${Array.from(part)[0] || "*"}***`).join(" ") || "Customer";
  const publicRepairStatus = (status) => {
    const normalized = String(status || "").trim().toLowerCase();
    if (["completed", "delivered"].includes(normalized)) return "Completed";
    if (["ready", "ready/completed"].includes(normalized)) return "Ready";
    if (["received", "pending", ""].includes(normalized)) return "Received";
    return "In Progress";
  };
  const firestoreDate = (value) => {
    const date = value ? new Date(value) : null;
    return date && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 10) : "";
  };
  const publicRepair = (document) => {
    const fields = document.fields || {};
    const cost = Number(firestoreValue(fields.repairCost) || 0);
    const updatedAt = firestoreValue(fields.updatedAt) || document.updateTime ||
      firestoreValue(fields.completedAt) || firestoreValue(fields.createdAt);
    const condition = firestoreValue(fields.condition);
    const paymentStatus = firestoreValue(fields.paymentStatus);
    return {
      ticketId: firestoreValue(fields.ticketId) || document.name.split("/").pop(),
      maskedName: maskName(firestoreValue(fields.customerName)),
      laptopModel: String(firestoreValue(fields.laptopModel) || "Not specified").slice(0, 100),
      issue: String(firestoreValue(fields.issue) || "Not specified").slice(0, 1000),
      condition: ["Working", "Not Working"].includes(condition) ? condition : "Not specified",
      status: publicRepairStatus(firestoreValue(fields.status)),
      repairCost: Number.isFinite(cost) && cost >= 0 ? cost : 0,
      paymentStatus: paymentStatus === "Paid" ? "Paid" : "Unpaid",
      updatedAt: firestoreDate(updatedAt)
    };
  };
  const findRepairByTicket = async (ticketId, accessToken) => {
    const root = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/(default)/documents`;
    const headers = { Authorization: `Bearer ${accessToken}` };
    const documentResponse = await fetch(`${root}/repairs/${encodeURIComponent(ticketId)}`, { headers });
    if (documentResponse.ok) return documentResponse.json();
    if (documentResponse.status !== 404) throw new Error(`Firestore document lookup failed (${documentResponse.status}).`);

    const queryResponse = await fetch(`${root}:runQuery`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: "repairs" }],
          where: {
            fieldFilter: {
              field: { fieldPath: "ticketId" },
              op: "EQUAL",
              value: { stringValue: ticketId }
            }
          },
          limit: 1
        }
      })
    });
    if (!queryResponse.ok) throw new Error(`Firestore ticket lookup failed (${queryResponse.status}).`);
    const rows = await queryResponse.json();
    return rows.find((row) => row.document)?.document || null;
  };
  const trackRepair = async (url, env, origin) => {
    const mobile = normalizeNepalMobile(url.searchParams.get("mobile"));
    const ticketId = (url.searchParams.get("ticketId") || "").trim();
    if (!mobile ||
        !ticketId || ticketId.length > 150) {
      return jsonResponse({ error: "Enter a valid Mobile Number and ticket ID." }, 400, origin);
    }
    if (!env.FIREBASE_SERVICE_ACCOUNT_JSON) {
      console.error("Repair tracking is unavailable: FIREBASE_SERVICE_ACCOUNT_JSON is not configured.");
      return jsonResponse({ error: "Repair tracking is temporarily unavailable." }, 503, origin);
    }
    try {
      const accessToken = await getFirestoreAccessToken(env.FIREBASE_SERVICE_ACCOUNT_JSON);
      const document = await findRepairByTicket(ticketId, accessToken);
      const storedMobile = document && (
        firestoreValue(document.fields?.mobile) ||
        firestoreValue(document.fields?.phone) ||
        firestoreValue(document.fields?.phoneNumber)
      );
      if (!document || normalizeNepalMobile(storedMobile) !== mobile) {
        return jsonResponse({ error: "No repair matched that Mobile Number and ticket ID." }, 404, origin);
      }
      return jsonResponse({ repair: publicRepair(document) }, 200, origin);
    } catch (error) {
      console.error("Repair status lookup failed.", error);
      return jsonResponse({ error: "Unable to look up this repair right now. Please try again later." }, 502, origin);
    }
  };

const isNonEmptyString = (value) => typeof value === "string" && value.trim().length > 0;
const escapeHtml = (value) => value.replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\"": "&quot;",
  "'": "&#39;"
})[character]);
const cleanSubjectPart = (value) => value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
const hasHoneypotValue = (inquiry) => ["honeypot", "_honeypot", "website", "_gotcha"].some((field) => {
  const value = inquiry[field];
  return typeof value === "string" ? value.trim().length > 0 : Boolean(value);
});

const createEmailBodies = ({ name, email, mobile, serviceNeeds, message, origin, source, timestamp }) => {
  const customerPhoneLink = `tel:${encodeURIComponent(mobile)}`;
  const customerWhatsAppNumber = mobile.replace(/\D/g, "");
  const customerWhatsAppLink = customerWhatsAppNumber
    ? `https://wa.me/${customerWhatsAppNumber}`
    : "";
  const plainText = [
    "Repair Inquiry",
    "==============",
    "",
    "Customer details",
    `Customer Name: ${name || "Not provided"}`,
    `Email: ${email}`,
    `Mobile: ${mobile}`,
    `Service needs: ${serviceNeeds || "Not provided"}`,
    "",
    "Review notes / message:",
    message.replace(/\r\n|\r|\n/g, "\r\n"),
    "",
    "Metadata",
    "Alex Tech Solutions WhatsApp: +977 974-1684071 (https://wa.me/9779741684071)",
    `Customer phone: ${mobile}`,
    ...(customerWhatsAppLink ? [`Customer WhatsApp: ${customerWhatsAppLink}`] : []),
    `Origin: ${origin}`,
    `Source: ${source}`,
    `Timestamp (Asia/Kathmandu): ${timestamp}`
  ].join("\r\n");

  const detailRows = [
    ["Customer Name", name || "Not provided"],
    ["Email", email],
    ["Mobile", mobile],
    ["Service needs", serviceNeeds || "Not provided"]
  ].map(([label, value]) => `
            <tr>
              <th align="left" style="padding:10px 12px;border-bottom:1px solid #e5e7eb;color:#4b5563;font-size:14px;font-weight:600;">${label}</th>
              <td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;color:#111827;font-size:14px;overflow-wrap:anywhere;">${escapeHtml(value)}</td>
            </tr>`).join("");
  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background-color:#f3f4f6;font-family:Arial,Helvetica,sans-serif;color:#111827;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;">
      <tr>
        <td align="center" style="padding:0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;border-collapse:collapse;background-color:#ffffff;border:1px solid #e5e7eb;border-radius:12px;">
            <tr>
              <td style="padding:24px 24px 12px;">
                <h1 style="margin:0;color:#111827;font-size:22px;line-height:1.3;">Repair Inquiry</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:0 24px 20px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;">
                  ${detailRows}
                </table>
                <h2 style="margin:22px 0 8px;color:#111827;font-size:16px;">Review notes / message</h2>
                <div style="padding:14px;background-color:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;color:#374151;font-size:14px;line-height:1.6;overflow-wrap:anywhere;">${escapeHtml(message).replace(/\r\n|\r|\n/g, "<br>")}</div>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin-top:20px;border-collapse:collapse;background-color:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px;">
                  <tr>
                    <td style="padding:14px 16px;">
                      <a href="https://wa.me/9779741684071" style="color:#065f46;text-decoration:none;font-size:15px;font-weight:700;line-height:1.5;">
                        <span style="display:inline-block;margin-right:8px;padding:5px 7px;background-color:#25D366;border-radius:20px;color:#ffffff;font-size:12px;font-weight:700;">WA</span>
                        Alex Tech Solutions WhatsApp: +977 974-1684071
                      </a>
                    </td>
                  </tr>
                </table>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin-top:14px;border-collapse:collapse;">
                  <tr>
                    <td align="center" bgcolor="#25D366" style="padding:11px 8px;background-color:#25D366;border-radius:6px;">
                      <a href="https://wa.me/9779741684071" style="color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;">WA&nbsp; Message Business WhatsApp</a>
                    </td>
                    <td width="8" style="width:8px;font-size:0;line-height:0;">&nbsp;</td>
                    <td align="center" bgcolor="#2563eb" style="padding:11px 8px;background-color:#2563eb;border-radius:6px;">
                      <a href="mailto:${escapeHtml(email)}" style="color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;">Reply via Email</a>
                    </td>
                    <td width="8" style="width:8px;font-size:0;line-height:0;">&nbsp;</td>
                    <td align="center" bgcolor="#f97316" style="padding:11px 8px;background-color:#f97316;border-radius:6px;">
                      <a href="${escapeHtml(customerPhoneLink)}" style="color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;">Call Customer</a>
                    </td>
                  </tr>
                </table>
                <p style="margin:12px 0 0;color:#6b7280;font-size:12px;line-height:1.6;">
                  Customer quick contact:
                  <a href="${escapeHtml(customerPhoneLink)}" style="color:#2563eb;text-decoration:underline;">Call ${escapeHtml(mobile)}</a>
                  ${customerWhatsAppLink ? `&nbsp;|&nbsp;<a href="${escapeHtml(customerWhatsAppLink)}" style="color:#16a34a;text-decoration:underline;">WhatsApp customer</a>` : ""}
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 24px;background-color:#f9fafb;border-top:1px solid #e5e7eb;color:#6b7280;font-size:12px;line-height:1.6;overflow-wrap:anywhere;">
                <strong style="color:#374151;">Business:</strong> <a href="https://alextechsolution.com.np" style="color:#2563eb;text-decoration:underline;">alextechsolution.com.np</a><br>
                <strong style="color:#374151;">WhatsApp:</strong> <a href="https://wa.me/9779741684071" style="color:#16a34a;text-decoration:underline;">+977 974-1684071</a><br>
                <strong style="color:#374151;">Origin:</strong> ${escapeHtml(origin)}<br>
                <strong style="color:#374151;">Source:</strong> ${escapeHtml(source)}<br>
                <strong style="color:#374151;">Timestamp (Asia/Kathmandu):</strong> ${escapeHtml(timestamp)}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { plainText, html };
};

const createConfirmationBodies = ({ name, mobile, serviceNeeds, message, origin, source, timestamp }) => {
  const displayName = name || "Customer";
  const displayService = serviceNeeds || "General inquiry";
  const messageSummary = message.length > 500
    ? `${message.slice(0, 500).trimEnd()}…`
    : message;
  const plainText = [
    `Hello ${displayName},`,
    "",
    "Thank you for contacting Alex Tech Solutions. We received your repair inquiry.",
    "Our team expects to respond within 1 business day.",
    "",
    "Your inquiry",
    `Name: ${displayName}`,
    `Service needs: ${displayService}`,
    `Mobile: ${mobile}`,
    "",
    "Review notes summary:",
    messageSummary.replace(/\r\n|\r|\n/g, "\r\n"),
    "",
    "Site and contact information",
    `Site: ${origin}`,
    `Source: ${source}`,
    `Contact: info@alextechsolution.com.np | +977 9810286732`,
    `Submitted: ${timestamp}`
  ].join("\r\n");
  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background-color:#f3f4f6;font-family:Arial,Helvetica,sans-serif;color:#111827;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;">
      <tr>
        <td align="center" style="padding:0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;border-collapse:collapse;background-color:#ffffff;border:1px solid #e5e7eb;border-radius:12px;">
            <tr>
              <td style="padding:24px;">
                <h1 style="margin:0 0 16px;color:#111827;font-size:22px;line-height:1.3;">We received your repair inquiry</h1>
                <p style="margin:0 0 12px;color:#374151;font-size:15px;line-height:1.6;">Hello ${escapeHtml(displayName)},</p>
                <p style="margin:0 0 8px;color:#374151;font-size:15px;line-height:1.6;">Thank you for contacting Alex Tech Solutions. We have received your inquiry.</p>
                <p style="margin:0 0 20px;color:#374151;font-size:15px;line-height:1.6;">Our team expects to respond within 1 business day.</p>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;background-color:#f9fafb;">
                  <tr><th align="left" style="padding:10px 12px;color:#4b5563;font-size:14px;">Name</th><td style="padding:10px 12px;color:#111827;font-size:14px;overflow-wrap:anywhere;">${escapeHtml(displayName)}</td></tr>
                  <tr><th align="left" style="padding:10px 12px;border-top:1px solid #e5e7eb;color:#4b5563;font-size:14px;">Service needs</th><td style="padding:10px 12px;border-top:1px solid #e5e7eb;color:#111827;font-size:14px;overflow-wrap:anywhere;">${escapeHtml(displayService)}</td></tr>
                  <tr><th align="left" style="padding:10px 12px;border-top:1px solid #e5e7eb;color:#4b5563;font-size:14px;">Mobile</th><td style="padding:10px 12px;border-top:1px solid #e5e7eb;color:#111827;font-size:14px;overflow-wrap:anywhere;">${escapeHtml(mobile)}</td></tr>
                </table>
                <h2 style="margin:20px 0 8px;color:#111827;font-size:16px;">Review notes summary</h2>
                <div style="padding:14px;background-color:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;color:#374151;font-size:14px;line-height:1.6;overflow-wrap:anywhere;">${escapeHtml(messageSummary).replace(/\r\n|\r|\n/g, "<br>")}</div>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 24px;background-color:#f9fafb;border-top:1px solid #e5e7eb;color:#6b7280;font-size:12px;line-height:1.6;overflow-wrap:anywhere;">
                <strong style="color:#374151;">Site:</strong> ${escapeHtml(origin)}<br>
                <strong style="color:#374151;">Source:</strong> ${escapeHtml(source)}<br>
                <strong style="color:#374151;">Contact:</strong> info@alextechsolution.com.np | +977 9810286732<br>
                <strong style="color:#374151;">Submitted:</strong> ${escapeHtml(timestamp)}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { plainText, html };
};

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

    const url = new URL(request.url);
    if (url.pathname === "/api/track") {
      if (request.method !== "GET") return jsonResponse({ error: "Method not allowed." }, 405, origin);
      return trackRepair(url, env, origin);
    }

    if (url.pathname !== "/api/contact") {
      return jsonResponse({ error: "Not found." }, 404, origin);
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
      !isNonEmptyString(inquiry.email) ||
      !isNonEmptyString(inquiry.mobile) ||
      !isNonEmptyString(inquiry.message)
    ) {
      return jsonResponse({ error: "Please provide a valid email, mobile, and review notes." }, 400, origin);
    }

    const fields = {
      name: isNonEmptyString(inquiry.name) ? inquiry.name.trim() : "",
      email: inquiry.email.trim(),
      mobile: inquiry.mobile.trim(),
      serviceNeeds: isNonEmptyString(inquiry.serviceNeeds) ? inquiry.serviceNeeds.trim() : "",
      message: inquiry.message.trim(),
      source: isNonEmptyString(inquiry.source) ? inquiry.source.trim() : "Not provided"
    };

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email) ||
      Object.entries(fieldMaxLengths).some(([field, maxLength]) => fields[field].length > maxLength)
    ) {
      return jsonResponse({ error: "Please provide a valid email and keep each field within its length limit." }, 400, origin);
    }

    if (!env.EMAIL) {
      return jsonResponse({ error: "Email delivery is not configured." }, 500, origin);
    }

    const subjectService = cleanSubjectPart(fields.serviceNeeds) || "General inquiry";
    const subjectName = cleanSubjectPart(fields.name) || "Customer";
    const subject = `[Repair Inquiry] ${subjectService} — ${subjectName}`;
    const emailOrigin = origin || "Not provided";
    const timestamp = new Date(Date.now() + 345 * 60 * 1000).toISOString().replace("Z", "+05:45");
    const { plainText, html } = createEmailBodies({
      ...fields,
      origin: emailOrigin,
      timestamp
    });
    const boundary = `----alex-tech-solutions-${crypto.randomUUID()}`;
    const rawMessage = [
      `From: Alex Tech Solutions <${fromAddress}>`,
      `To: ${toAddress}`,
      `Reply-To: ${fields.email}`,
      `Subject: ${subject}`,
      "MIME-Version: 1.0",
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      "",
      `--${boundary}`,
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: 8bit",
      "",
      plainText,
      `--${boundary}`,
      "Content-Type: text/html; charset=UTF-8",
      "Content-Transfer-Encoding: 8bit",
      "",
      html,
      `--${boundary}--`,
      ""
    ].join("\r\n");

    try {
      await env.EMAIL.send(new EmailMessage(fromAddress, toAddress, rawMessage));
    } catch (error) {
      console.error("Email delivery failed.", error);
      return jsonResponse({ error: "Unable to send your inquiry right now. Please try again later." }, 502, origin);
    }

    const customerEmail = fields.email.replace(/[\r\n]/g, "").trim();
    const internalAddresses = new Set([fromAddress, toAddress].map((address) => address.toLowerCase()));
    if (!hasHoneypotValue(inquiry) && !internalAddresses.has(customerEmail.toLowerCase())) {
      try {
        const { plainText: confirmationText, html: confirmationHtml } = createConfirmationBodies({
          ...fields,
          origin: emailOrigin,
          timestamp
        });
        const confirmationBoundary = `----alex-tech-solutions-confirmation-${crypto.randomUUID()}`;
        const confirmationRawMessage = [
          `From: Alex Tech Solutions <${fromAddress}>`,
          `To: ${customerEmail}`,
          `Reply-To: ${fromAddress}`,
          `Subject: ${cleanSubjectPart("We received your repair inquiry — Alex Tech Solutions")}`,
          "MIME-Version: 1.0",
          `Content-Type: multipart/alternative; boundary="${confirmationBoundary}"`,
          "",
          `--${confirmationBoundary}`,
          "Content-Type: text/plain; charset=UTF-8",
          "Content-Transfer-Encoding: 8bit",
          "",
          confirmationText,
          `--${confirmationBoundary}`,
          "Content-Type: text/html; charset=UTF-8",
          "Content-Transfer-Encoding: 8bit",
          "",
          confirmationHtml,
          `--${confirmationBoundary}--`,
          ""
        ].join("\r\n");

        await env.EMAIL.send(new EmailMessage(fromAddress, customerEmail, confirmationRawMessage));
      } catch (error) {
        console.error("Customer confirmation email delivery failed.", error);
      }
    }

    return jsonResponse({ success: true }, 200, origin);
  }
};
