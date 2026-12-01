# Production Deployment Guide — Roommate Match

This guide covers deploying **Roommate Match** for live public users with PostgreSQL, Razorpay Live payments + webhooks, secure file uploads, and Nginx/TLS.

---

## 1. Prerequisites
- **Java 17+** (JDK 17)
- **PostgreSQL 15+**
- **Node.js 18+** (for building the React production bundle)
- **Razorpay Merchant Account** (KYC verified + bank account linked for live payouts)
- **HTTPS Domain** (required by Razorpay Live Checkout and secure JWT transport)

---

## 2. Database Setup (PostgreSQL)
1. Create the database:
   ```sql
   CREATE DATABASE rentapp_db;
   ```
2. Set `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD` in your server environment (see `backend/.env.example`).
3. Spring Boot (`ddl-auto=update`) creates and updates all tables automatically on first boot.

---

## 3. Configure Environment Variables (Backend)
Set the following environment variables on your production server (never commit real secrets to Git):

| Variable | Description |
| :--- | :--- |
| `SPRING_PROFILES_ACTIVE` | Set to `prod` |
| `DB_URL` | `jdbc:postgresql://<host>:5432/rentapp_db` |
| `DB_USERNAME` | PostgreSQL username |
| `DB_PASSWORD` | Strong PostgreSQL password |
| `JWT_SECRET` | Random 64-char secret string |
| `ADMIN_EMAIL` | Initial platform admin email |
| `ADMIN_PASSWORD` | Strong initial admin password (bootstrapped once if no admin exists) |
| `SEED_DEMO_DATA` | Keep `false` in production |
| `CORS_ORIGINS` | Exact production frontend origin, e.g. `https://app.yourdomain.com` |
| `UPLOAD_DIR` | Persistent directory for local uploads, e.g. `/var/rentapp/uploads` |
| `MEDIA_STORAGE` | `CLOUDINARY` (recommended for cloud) or `LOCAL` |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary Cloud Name (when `MEDIA_STORAGE=CLOUDINARY`) |
| `CLOUDINARY_API_KEY` | Cloudinary API Key |
| `CLOUDINARY_API_SECRET` | Cloudinary API Secret |
| `PAYMENT_MODE` | `HYBRID` (supports both Direct PhonePe/GPay UPI QR + Razorpay) or `RAZORPAY` |
| `RAZORPAY_KEY_ID` | Your Razorpay `rzp_live_...` Key ID |
| `RAZORPAY_KEY_SECRET` | Your Razorpay Key Secret |
| `RAZORPAY_WEBHOOK_SECRET` | Webhook secret configured in Razorpay Dashboard |
| `GEMINI_API_KEY` / `OPENAI_API_KEY` | Optional — leave blank to use built-in `SMART_LOCAL_AI` (multi-language ready) |
| `REACT_APP_GOOGLE_MAPS_API_KEY` | Optional frontend build arg for official Google Maps Embed v1 |

### Razorpay Webhook Configuration
In your **Razorpay Dashboard → Webhooks**:
- **Webhook URL:** `https://api.yourdomain.com/api/payments/webhook/razorpay`
- **Secret:** Same value as `RAZORPAY_WEBHOOK_SECRET`
- **Active Events:** `payment.captured`, `order.paid`

---

## 4. Option A: One-Command Docker Compose Deployment (Recommended)
Run PostgreSQL 16 (`pgdata` persistent volume), Spring Boot Backend (`uploads_data` persistent volume), and Nginx + React Frontend (`port 80`) together:

1. Create a root `.env` file next to `docker-compose.yml`:
   ```env
   DB_USERNAME=postgres
   DB_PASSWORD=your_strong_postgres_password
   JWT_SECRET=your_random_64_char_secret_key_for_jwt_signing
   ADMIN_EMAIL=admin@yourdomain.com
   ADMIN_PASSWORD=your_strong_admin_password
   CORS_ORIGINS=http://localhost
   PAYMENT_MODE=HYBRID
   ```
2. Launch all containers:
   ```bash
   docker compose up -d --build
   ```
3. Open `http://localhost` (or your domain with HTTPS reverse proxy). PostgreSQL stores every user, room, bed, booking, and payment reliably across restarts and multi-user sessions (`pgdata` volume).

---

## 5. Option B: Manual Build & Run (Without Docker)

### Backend JAR
```bash
cd backend
gradle bootJar --no-daemon
java -jar build/libs/rent-app-backend-1.0.0.jar --spring.profiles.active=prod
```

### Frontend Bundle
```bash
cd frontend
# Set REACT_APP_API_URL=https://api.yourdomain.com/api
npm ci
npm run build
```
Serve `frontend/build/` behind **Nginx** (see `frontend/nginx.conf`) with SPA fallback (`try_files $uri /index.html;`) and HTTPS (Let's Encrypt).

---

## 6. Security Notes
- Public `/api/auth/register` rejects `ADMIN` role registration.
- API Rate Limiting (`RateLimitFilter`) protects `/api/auth/**` (45 req/min/IP) and `/api/ai/**` (60 req/min/IP) from brute-force and abuse.
- HTTP security headers (`X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`) are enforced on both Backend and Nginx.
- Uploaded files at `/api/media/upload` are strictly restricted to `JPG`, `PNG`, `WEBP`, `GIF`, and `PDF`.
- Aadhaar storage keeps **only the last 4 digits** plus optional masked document image; full 12-digit Aadhaar numbers are never stored.
- Razorpay payments are verified using HMAC-SHA256 signatures both on client callback (`/api/payments/verify`) and server-side webhook (`/api/payments/webhook/razorpay`).

---

## 7. 24×7 Zero-Downtime Checklist (VPS + Docker)
1. **Always-On Auto-Restart & Healthchecks:**
   - Both `backend` (`/api/health` checking live DB `SELECT 1`) and `db` (`pg_isready`) have Docker `HEALTHCHECK`s and `restart: unless-stopped`.
   - `frontend` waits for `backend` to be `service_healthy` before starting Nginx, preventing `502 Bad Gateway` during boots.
2. **Free HTTPS + DDoS Protection:**
   - Point your domain DNS `A` record to your VPS IP through **Cloudflare** (Proxy ON + SSL `Full`) or configure Let's Encrypt Certbot in front of port 80/443.
   - Set `CORS_ORIGINS=https://yourdomain.com` in `.env`.
3. **24×7 Uptime Monitoring:**
   - Point a free uptime monitor (e.g., UptimeRobot / BetterStack) at `https://yourdomain.com/api/health` every 5 minutes to alert you immediately if the server ever drops.
4. **Automated Daily PostgreSQL Backup:**
   - Run a daily cron on the VPS:
     ```bash
     docker exec roommate-match-db pg_dump -U postgres rentapp_db > /root/backups/rentapp_$(date +%F).sql
     ```
