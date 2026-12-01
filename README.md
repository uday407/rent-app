# 🏠 Roommate Match — Production Shared Living & Rental Property Platform

Full-stack rental property, bed-booking, lease, payment gateway, and roommate matching platform built with **Spring Boot 3.2 (Java 17)**, **React 19**, and **PostgreSQL**.

---

## Key Capabilities
- **Public Marketplace & Verified Property Passports (`/explore`):** AI natural-language search, house facing (`East`, `North`, etc.), allowed residents (`Boys Only`, `Girls Only`, `Co-Ed`), food policy, multi-photo galleries (house, rooms, beds), and itemized appliance/furniture lists.
- **Role-Based Portals & Customized Onboarding:** Multi-step registration & editable profiles for **Tenants** (budget, lifestyle, languages, home state, optional Aadhaar verification), **Landlords** (business name, payout UPI ID, KYC), **Field Agents** (service areas), and **Admin**.
- **Double-Booking Prevention:** Pessimistic DB write lock (`PESSIMISTIC_WRITE`) with 15-minute bed hold, expiry validation, and automatic hold release.
- **Live Payment Gateway (Razorpay + Webhooks):** Supports Razorpay Orders API, Checkout SDK, HMAC-SHA256 client + webhook verification (`/api/payments/webhook/razorpay`), security deposit payment, monthly rent invoices, and printable digital receipts.
- **End-to-End Rental Operations:** Property visits, Move-In/Move-Out photo audits, maintenance tickets with photo upload & AI triage, roommate compatibility matching with private in-app chat, vacate notices, and human-reviewed disputes.

---

## Quick Production Deployment
See **[PRODUCTION_DEPLOYMENT.md](PRODUCTION_DEPLOYMENT.md)** and env templates:
- [backend/.env.example](backend/.env.example)
- [frontend/.env.example](frontend/.env.example)

To bootstrap the initial Admin account on first production launch, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` environment variables and start with `--spring.profiles.active=prod`.
