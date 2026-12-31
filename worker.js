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
  laptopModel: 100,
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
const hasHoneypotValue = (inquiry) => ["honeypot", "_honeypot", "website", "_gotcha"].some((field) => {
  const value = inquiry[field];
  return typeof value === "string" ? value.trim().length > 0 : Boolean(value);
});

const createEmailBodies = ({ name, email, mobile, laptopModel, serviceNeeds, message, origin, source, timestamp }) => {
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
    ["Laptop model", laptopModel || "Not provided"],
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
      laptopModel: isNonEmptyString(inquiry.laptopModel) ? inquiry.laptopModel.trim() : "",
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
