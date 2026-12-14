# Pop Hop – Flea Market Platform

**Pop Hop** helps flea market organizers and vendors in Angeles City manage events, applications, payments, booths, and messages. Local development stores data in files; deployment uses PostgreSQL.

---

## 🚀 Key Features

### For Organizers
- **Event Management:** Create, edit, publish, close, or cancel events.
- **Event Information:** Add booth dimensions, inclusions, application deadlines, product rules, arrival instructions, and payment or cancellation details.
- **Organizer Profile:** Publish an organizer page with contact details and upcoming events.
- **Interactive Booth Assignment:** High-fidelity **Drag-and-Drop** grid for assigning vendors to stalls.
- **Multi-Organizer Support:** Add an already registered organizer by email. No email is sent.
- **Payment Verification:** Review uploaded payment images.
- **Broadcast System:** Send announcements directly to all event participants.
- **Market Day Operations:** Assign booths by date, check vendors in, and export an event CSV.
- **Floor Plan:** Upload a venue image and place numbered booths so approved vendors can reserve a free spot.
- **Booth Pricing:** Set a type, per-day fee, and amenities for each space. Approved vendors reserve their spaces before submitting payment proof.
- **Payment Deadlines:** Remind vendors two days before and on the due date, then release unpaid reservations for the waitlist after the deadline. Proof awaiting review keeps the reservation.
- **Reusable Events:** Duplicate event details and booth layout into a new draft with new dates.

### For Vendors
- **Event Discovery:** Browse public event pages and filter by date, area, product category, fee, and booth availability.
- **Applications:** Describe products and setup needs for each event, attach a required document when applicable, and read organizer decision notes.
- **Digital Storefront:** Manage a vendor profile with shop details, product photos, booth photo, and private contact details for event organizers.
- **Status Tracking:** View application, payment, and booth status when you open the dashboard.
- **Updates:** Receive in-app notifications for decisions, payment reviews, booth changes, and announcements. Email is available when configured.
- **Date Changes:** Request different market days and track the organizer's decision. Changed bookings recalculate the payment balance or flag a refund.
- **Feedback System:** View ratings after events on a public vendor profile.

---

## 🛠 Tech Stack

- **Frontend:** Next.js 16 (App Router), Tailwind CSS, Lucide Icons.
- **Backend:** Next.js Route Handlers with a local file store for development or PostgreSQL for deployment.
- **Auth:** Custom JWT-based Role-Based Access Control.
- **Design:** Custom "Soft-Black" UI system for reduced eyestrain and high accessibility.

---

## 📦 Getting Started

### 1. Prerequisites
- Node.js 20.9+

### 2. Installation
```bash
# Clone the repository
git clone https://github.com/raldddddddd/pop-hop.git

npm ci
```

### 3. Running Locally
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) to view the platform.
Register one organizer and one vendor account to test the workflow. No database server or `DATABASE_URL` is needed. Local accounts, events, uploaded photos, application documents, and private payment images are saved in `.local-data/`, which Git ignores. Delete that folder to reset the demo. A development session secret is generated there automatically.

Run `npm run test:smoke` for an isolated API smoke test. The local file store is intended only for one development server process. It is not ready for production deployment.

### Deployment

Set `DATABASE_URL` to a PostgreSQL connection string and `JWT_SECRET` to a long random secret. Run `npm run db:migrate` before starting the app. App data and uploaded images, documents, and payment proofs are stored in PostgreSQL when `DATABASE_URL` is set. Use a database with backups; a production start without `DATABASE_URL` fails rather than writing to an ephemeral local disk.

For email updates, set `RESEND_API_KEY`, `EMAIL_FROM` (a verified sender), and `APP_URL` (the public site URL). In-app updates work without email configuration. Email delivery is attempted when a new notification is saved; a provider failure is logged and the in-app notification remains available. Email sending has no automatic retry yet.

Set `CRON_SECRET` to a long random value for payment reminders and expiry. The included Vercel schedule calls `/api/jobs/payment-deadlines` daily at 08:00 Manila time and sends `Authorization: Bearer $CRON_SECRET`. On another host, schedule the same authenticated GET once daily. Without a scheduler, deadlines are shown but reminders and automatic release do not run.

The payment record shows the organizer's manual verification, amount, reference, and refund status. It can be printed from the vendor or organizer dashboard; Pop Hop does not collect payments or issue a payment processor receipt.

To move an existing local demo into an empty database, set `DATABASE_URL` and optionally `POP_HOP_DATA_DIR`, then run `npm run db:import` after migrations. The import refuses to replace existing app data. Existing booth assignments are carried across all days of their events.

---

## 📄 Documentation
- For a deep dive into the technical requirements, see [Information.md](./Information.md).
- User guides are available in the app under `/how-it-works`.

---

## 🤝 Built For the Community
Pop Hop is built to empower local small businesses and event creators in Pampanga. 🤙
