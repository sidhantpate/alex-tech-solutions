# Alex Tech Solutions 💻🔧

**Alex Tech Solutions** ल्यापटप मर्मत (Laptop Repairing) तथा प्राविधिक सेवाहरू प्रदान गर्ने एउटा वेब आधारित प्रोजेक्ट हो। यस प्रोजेक्टमार्फत ग्राहकहरूले ल्यापटप मर्मत सम्बन्धी जानकारी लिन र हाम्रो एन्ड्रोइड एप डाउनलोड गर्न सक्छन्।

---

## 🚀 विशेषताहरू (Features)

* **उत्तरदायी डिजाइन (Responsive Design):** मोबाइल र डेस्कटप दुवैमा सजिलै चलाउन सकिने।
* **Light/Dark Theme:** System preference अनुसार theme छनोट गर्ने र प्रयोगकर्ताको चयन सुरक्षित राख्ने।
* **एन्ड्रोइड एप डाउनलोड:** सोझै एप (`alextech.apk`) डाउनलोड गर्ने सुविधा।
* **प्राविधिक बायोडाटा:** प्राविधिकको CV/Resume हेर्न सकिने।
* **QR कोड र सम्पर्क:** मर्मत र सोधपुछका लागि QR कोड र सम्पर्क विवरण।

---

## 🛠️ प्रयोग गरिएका प्रविधिहरू (Technologies Used)

* **HTML5:** वेबसाइटको ढाँचा तयार पार्न
* **CSS3:** आकर्षक डिजाइन र स्टाइलिङको लागि
* **JavaScript:** इन्टरएक्टिभ र गतिशीलताका लागि

---

## 📁 फाइल संरचना (File Structure)

```text
├── index.html           # मुख्य वेबसाइट पृष्ठ
├── styles.css           # CSS स्टाइल फाइल
├── script.js            # JavaScript कोड
├── alextech.apk         # एन्ड्रोइड एप
├── resume.html / .pdf   # बायोडाटा फाइलहरू
├── sitemap.xml          # SEO म्यापिङ
├── robot.txt            # वेब क्रोलर निर्देशिका
└── images/              # तस्बिरहरू (laptop1, qr, etc.)
```

## Repair tracking deployment

The public repair lookup is served by `GET /api/track` in `worker.js`. It reads Firestore only through the Worker; the Firestore rules remain staff-only for reads. Configure a Google service account for project `alex-tech-portal` with the read-only **Cloud Datastore Viewer** role, then add its JSON credentials to the Cloudflare Worker as the `FIREBASE_SERVICE_ACCOUNT_JSON` secret:

```sh
wrangler secret put FIREBASE_SERVICE_ACCOUNT_JSON
```

Do not commit the service-account JSON or grant this account write access. Ticket lookup accepts the Firestore document ID or the portal's `ticketId` value and requires both that ticket match and the booking Mobile Number. Bookings store the number in the `mobile` field; lookup strips formatting and compares the last 10 digits, so numbers with or without Nepal's `+977` country code (including existing formatted records) remain searchable. The public response includes a masked customer name and repair details only; it never includes a phone number or email address.
