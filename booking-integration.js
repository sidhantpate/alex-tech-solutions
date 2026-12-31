/* Alex Tech Solutions: copy each Book Repair request into Firestore.
   Add before </body>:  <script src="booking-integration.js"></script>
   It does not replace or block your current email sending. */
(() => {
  const PROJECT_ID = "alex-tech-portal";
  const API_KEY = "AIzaSyB0Ma6nWebmLEbZgKrAS_osECO5bWH0sR0";

  // Change these to match your form's real id / name attributes
  const FORM = "#contactForm";
  const FIELDS = {
    customerName: '[name="name"], #name',
    email:        '[name="email"], #email',
    mobile:       '[name="phone"], #phone',
    laptopModel:  '#model, [name="model"], [name="laptopModel"]',
    service:      '[name="service"], #service',
    details:      '[name="message"], #message'
  };
  const LIMITS = { customerName: 80, email: 120, mobile: 20, laptopModel: 100 };
  let pendingBooking = null;
  let savedBooking = null;

  function read(form, selector) {
    const els = [...form.querySelectorAll(selector)]
      .filter(el => !["checkbox", "radio"].includes(el.type) || el.checked);
    return els.map(el => el.value.trim()).filter(Boolean).join(", ");
  }

  function generateTicketId(length = 5) {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    let code = "";
    for (let i = 0; i < length; i++) code += alphabet[bytes[i] % alphabet.length];
    return `TKT-${code}`;
  }

  async function save(form) {
    if (!form) throw new Error("Repair booking form was not found.");
    const v = {};
    for (const key in FIELDS) v[key] = read(form, FIELDS[key]).slice(0, LIMITS[key] || 1000);
    const digits = v.mobile.replace(/\D/g, "");
    const mobile = digits.length > 10 ? digits.slice(-10) : digits;
    if (!v.customerName || mobile.length < 10) {
      throw new Error("Enter a valid name and Mobile Number before creating a repair ticket.");
    }
    const data = {
      customerName: v.customerName, mobile, email: v.email,
      laptopModel: v.laptopModel,
      issue: [v.service, v.details].filter(Boolean).join(" - ").slice(0, 1000),
      condition: "Not Working", status: "Received", paymentStatus: "Unpaid"
    };
    const signature = JSON.stringify(data);
    if (savedBooking?.signature === signature) {
      window.dispatchEvent(new CustomEvent("repair-ticket-created", { detail: { ticketId: savedBooking.ticketId } }));
      return savedBooking.ticketId;
    }
    if (pendingBooking) {
      if (pendingBooking.signature === signature) return pendingBooking.promise;
      throw new Error("A repair ticket is already being created. Please wait.");
    }

    const fields = {};
    for (const k in data) fields[k] = { stringValue: data[k] };
    fields.repairCost = { integerValue: "0" };
    fields.completedAt = { nullValue: null };
    fields.paidAt = { nullValue: null };

    const root = `projects/${PROJECT_ID}/databases/(default)/documents`;
    const promise = (async () => {
      try {
        let id = "";
        let committed = false;
        for (let attempt = 0; attempt < 5; attempt++) {
          id = generateTicketId(5);
          const docFields = { ...fields, ticketId: { stringValue: id } };
          const res = await fetch(`https://firestore.googleapis.com/v1/${root}:commit?key=${API_KEY}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ writes: [{
              update: { name: `${root}/repairs/${id}`, fields: docFields },
              currentDocument: { exists: false },
              updateTransforms: [{ fieldPath: "createdAt", setToServerValue: "REQUEST_TIME" }]
            }] })
          });
          if (res.ok) {
            committed = true;
            break;
          }
          if (res.status !== 409) throw new Error(await res.text());
        }
        if (!committed) throw new Error("Could not allocate a unique Ticket ID.");
        savedBooking = { signature, ticketId: id };
        window.dispatchEvent(new CustomEvent("repair-ticket-created", { detail: { ticketId: id } }));
        return id;
      } catch (err) {
        console.error("Booking not saved to Firestore:", err);
        throw new Error("We couldn't create your repair ticket. Please try again.");
      } finally {
        pendingBooking = null;
      }
    })();
    pendingBooking = { signature, promise };
    return promise;
  }

  // The form handler awaits this before confirming a successful booking.
  window.saveRepairBooking = (form) => save(form || document.querySelector(FORM));
})();
