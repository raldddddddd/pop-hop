# Pop Hop: Technical Information for SRS

This document provides a comprehensive technical and functional overview of the **Pop Hop** platform. It is designed to be used as input for an AI to generate a Software Requirements Specification (SRS).

---

## 1. Product Overview
**Pop Hop** is a digital flea market management platform specifically built for the community in **Angeles City, Pampanga**. It bridges the gap between event organizers and vendors, streamlining the application, payment, and booth assignment processes.

---

## 2. Target Audience
- **Organizers:** Individuals or groups who manage flea market events.
- **Vendors:** Local sellers (Thrift, Food, Handmade, etc.) looking for market opportunities.

---

## 3. Technology Stack
- **Framework:** Next.js 16 (App Router)
- **Language:** TypeScript
- **Storage:** JSON files in `.local-data/` for local development; PostgreSQL for deployed app data and uploads.
- **Styling:** Tailwind CSS + Vanilla CSS (Dynamic Variables)
- **Icons:** Lucide React
- **Authentication:** Custom JWT-based authentication with role-based access control (RBAC).

---

## 4. User Roles & Permissions

### A. Vendor
- **Onboarding:** Create a vendor profile with products, photos, categories, social links, city, and private organizer contact details.
- **Event Discovery:** Browse public event pages and filter by date, location, category, fee, and available booths.
- **Applications:** Give event-specific product and setup details, upload a required document when applicable, withdraw before the event, and track status and decision notes (Pending, Approved, Rejected, Waitlisted, Withdrawn).
- **Payments:** Reserve positioned booths after approval, see the resulting fee, and upload payment confirmation (e.g., GCash screenshots) by the deadline.
- **Booth Management:** View assigned booth numbers and their locations on a live map.
- **Feedback:** View public ratings and feedback provided by organizers after events.

### B. Organizer
- **Event Management:** Create and edit events with dates, fees, booth size and inclusions, application deadlines, vendor setup instructions, product rules, and cancellation terms. Booth count stays fixed after creation.
- **Organizer Profile:** Publish organizer details, contact links, and upcoming events.
- **Workflow Control:** Set event status to **Draft**, **Published**, **Closed**, or **Cancelled**.
- **Application Review:** Approve or reject vendor applications based on their profiles.
- **Payment Verification:** Review and verify vendor payment proofs.
- **Booth Assignment:** Use a drag-and-drop grid or buttons to reserve spaces for approved vendors and unassign them when plans change.
- **Booth Pricing:** Set each positioned booth's type, amenities, and per-day price; the event fee is the default.
- **Repeat Events:** Duplicate event details and booth layout into a draft with fresh dates.
- **Date Changes:** Review vendors' requested changes and release removed bookings.
- **Collaboration:** Add an already registered organizer by email to co-manage an event. This does not send an email invitation.
- **Announcements:** Post announcements for event participants to see on their dashboards.
- **Feedback Loop:** Provide public ratings and text-based feedback for vendors.

---

## 5. Key Functional Requirements

### 1. Interactive Booth Grid
- **Drag-and-Drop:** Organizers can drag approved vendors from a sidebar and drop them onto a visual grid representing the market layout.
- **Sync:** Changes are saved to local files and visible after the relevant screen refreshes.

### 2. Public Vendor Rating System
- **Public Accountability:** Organizer feedback for vendors is public, helping build a trusted community of reliable sellers.
- **Transparency:** Vendors can see their rating history on their dashboard.

### 3. Multi-Organizer Collaboration
- **Shared Access:** Collaborators can manage event status, applications, payments, booths, and announcements. Only the event owner can add collaborators.
- **Add by email:** The event owner can add an already registered organizer. Email delivery is not part of this version.

### 4. Responsive UI/UX
- **Mobile-First:** Optimized for mobile use (hamburger menus, bottom sheets for event details).
- **Desktop Optimized:** Responsive grid layouts (CSS Grid) that utilize full screen width on larger monitors.
- **Accessibility:** Uses a soft black (`#3d3d3d`) instead of pure black to reduce eye strain.

---

## 6. System Architecture
- **API Layer:** Next.js Route Handlers with per-route session and event access checks.
- **State Management:** React `useState` and `useEffect`; chat polls for new messages.
- **Data Model:** 
    - `User`: Handles authentication and roles.
    - `Event`: Core entity for flea market details.
    - `Application`: Link between User and Event, carrying status and payment data.
    - `Booth`: Represents physical space in an event.
    - `Announcement`: Broadcast messages for event participants.
