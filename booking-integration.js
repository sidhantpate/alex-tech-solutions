/* Alex Tech Solutions: copy each Book Repair request into Firestore.
   Add before </body>:  <script src="booking-integration.js"></script>
   It does not replace or block your current email sending. */
(() => {
  const PROJECT_ID = "alex-tech-portal";
  const API_KEY = "AIzaSyB0Ma6nWebmLEbZgKrAS_osECO5bWH0sR0";

  // Change these to match your form's real id / name attributes
  const FORM = "#contact form";
  const FIELDS = {
    customerName: '[name="name"], [name="fullName"], [name="full_name"], #name, #fullName',
    email:        '[name="email"], input[type="email"]',
    mobile:       '[name="mobile"], [name="phone"], input[type="tel"]',
    laptopModel:  '[name="model"], [name="laptopModel"], [name="brand"]',
    service:      '[name="service"], [name="services"], [name="serviceType"]',
    details:      'textarea'
  };
  const LIMITS = { customerName: 80, email: 120, mobile: 20, laptopModel: 100 };
  let last = "";

  function read(form, selector) {
    const els = [...form.querySelectorAll(selector)]
      .filter(el => !["checkbox", "radio"].includes(el.type) || el.checked);
    return els.map(el => el.value.trim()).filter(Boolean).join(", ");
  }

  async function save(form) {
    const v = {};
    for (const key in FIELDS) v[key] = read(form, FIELDS[key]).slice(0, LIMITS[key] || 1000);
    if (!v.customerName || v.mobile.length < 7) {
      return console.warn("Booking not saved: check FIELDS selectors", v);
    }
    const data = {
      customerName: v.customerName, mobile: v.mobile, email: v.email,
      laptopModel: v.laptopModel,
      issue: [v.service, v.details].filter(Boolean).join(" - ").slice(0, 1000),
      condition: "Not Working", status: "Received", paymentStatus: "Unpaid"
    };
    const signature = JSON.stringify(data);
    if (signature === last) return; // ignore double submits
    last = signature;

    const fields = {};
    for (const k in data) fields[k] = { stringValue: data[k] };
    fields.repairCost = { integerValue: "0" };
    fields.completedAt = { nullValue: null };
    fields.paidAt = { nullValue: null };

    const root = `projects/${PROJECT_ID}/databases/(default)/documents`;
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    try {
      const res = await fetch(`https://firestore.googleapis.com/v1/${root}:commit?key=${API_KEY}`, {
        method: "POST",
        keepalive: true, // finishes even if the page redirects after submit
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ writes: [{
          update: { name: `${root}/repairs/${id}`, fields },
          currentDocument: { exists: false },
          updateTransforms: [{ fieldPath: "createdAt", setToServerValue: "REQUEST_TIME" }]
        }] })
      });
      if (!res.ok) throw new Error(await res.text());
    } catch (err) {
      last = "";
      console.error("Booking not saved to Firestore:", err);
    }
  }

  // Capture phase: reads the values before your own handler can reset the form
  document.addEventListener("submit", e => {
    if (e.target.matches(FORM)) save(e.target);
  }, true);

  // If your form sends from a button click instead of "submit", call this there
  window.saveRepairBooking = () => save(document.querySelector(FORM));
})();
