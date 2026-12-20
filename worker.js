import { EmailMessage } from "cloudflare:email";

const allowedOrigins = new Set([
  "https://alextechsolutions.sidhantpatel.com.np",
  "https://www.alextechsolutions.sidhantpatel.com.np",
  "https://sidhantpatel.com.np"
]);

const fromAddress = "hello@alextechsolutions.sidhantpatel.com.np";
const toAddress = "patelalex2728@gmail.com";
const fieldMaxLengths = {
  name: 120,
  email: 254,
  mobile: 40,
  serviceNeeds: 160,
  message: 5000,
  source: 200
};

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
const escapeHtml = (value) => value.replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\"": "&quot;",
  "'": "&#39;"
})[character]);
const cleanSubjectPart = (value) => value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();

const createEmailBodies = ({ name, email, mobile, serviceNeeds, message, origin, source, timestamp }) => {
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
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:640px;border-collapse:collapse;background-color:#ffffff;border:1px solid #e5e7eb;border-radius:12px;">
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
              </td>
            </tr>
            <tr>
              <td style="padding:16px 24px;background-color:#f9fafb;border-top:1px solid #e5e7eb;color:#6b7280;font-size:12px;line-height:1.6;overflow-wrap:anywhere;">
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

    return jsonResponse({ success: true }, 200, origin);
  }
};
