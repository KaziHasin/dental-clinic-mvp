# Bright Smile Dental Clinic — Website MVP

A working prototype of the 5-page public site + admin dashboard described in the brief.
Everything below is functional right now: booking a real appointment, viewing it in
the dashboard, changing its status, and editing site content.

## Stack (and why)

| Layer | Choice | Why |
|---|---|---|
| Frontend | Static HTML/CSS/vanilla JS | Fastest possible load times, zero build step, trivial for any future developer to hand off, great for SEO (real HTML per page, not a JS-rendered SPA) |
| Backend | Node.js + Express | Lightweight, runs on any shared/VPS host that supports Node, easy for a junior dev to maintain |
| Database | SQLite (via `better-sqlite3`) | Zero-config, file-based — perfect for an MVP's appointment volume; upgrade path to Postgres/MySQL later is a one-line change if the clinic outgrows it |
| Email | Nodemailer (SMTP) | Works with Gmail, SendGrid, Mailgun, or the hosting provider's own SMTP — no vendor lock-in |
| CMS | JSON content file + admin UI | "Basic CMS" from the brief without the overhead of a full headless CMS; staff edit real form fields, not JSON directly |

This keeps hosting cheap (runs comfortably on a $5-10/mo VPS or any Node-capable shared host) and hand-off simple — no framework build pipeline, no external CMS subscription.

**If you'd rather go WordPress or a headless CMS (Sanity/Strapi) instead**, the same
page structure and content model transfers directly — happy to re-platform once the
MVP validates the flow with real patients.

## What's included

- `public/index.html` — Home
- `public/about.html` — About (clinic story + doctor bios, editable)
- `public/services.html` — Services (editable list)
- `public/appointment.html` — Booking form → posts to the dashboard + fires email
- `public/contact.html` — Contact info + hours
- `public/admin.html` — Password-protected dashboard: appointment queue with
  Confirm/Decline/Handled status controls and timestamps, plus a content editor
- `server.js` — Express API (appointments, content, admin auth)
- `content.json` — All editable text lives here; the admin panel edits this file
- `clinic.db` — SQLite database (created automatically on first run)

## Running it locally

```bash
npm install
cp .env.example .env      # then edit ADMIN_PASSWORD and SMTP_* values
node server.js
```

Visit `http://localhost:3000`. Admin dashboard: `http://localhost:3000/admin.html`
(default password `changeme123` — **change this in `.env` before going live**).

## Email notifications

Fill in `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, and `CLINIC_INBOX` in `.env`. Until
those are set, the server logs what the email would have said to the console instead
of failing silently — so the booking flow still works during development.

## Deploying to a shared host or VPS

1. Copy the whole project to the server (excluding `node_modules`).
2. `npm install --production`
3. Set real environment variables (`.env` or your host's dashboard).
4. Run with a process manager so it survives reboots/crashes:
   ```bash
   npm install -g pm2
   pm2 start server.js --name dental-clinic
   pm2 save
   ```
5. Put Nginx (or your host's reverse proxy) in front on port 80/443 pointing to
   the Node port (default 3000), with a free Let's Encrypt SSL cert.

## What's next (beyond this MVP)

- Replace placeholder photography with real clinic/staff photos (drop files into
  `public/images/` and update the `src` attributes)
- Add reCAPTCHA or rate-limiting on the booking form to block spam
- Add a "Doctors" image field to the content editor (currently uses initials as
  placeholder avatars)
- Optional: SMS notifications alongside email (Twilio integrates cleanly with the
  same `notifyClinic()` function in `server.js`)

## Acceptance criteria check

| Criteria | Status |
|---|---|
| Responsive on mobile/tablet/desktop | ✅ CSS Grid + breakpoints, hamburger nav under 640px |
| Appointment requests appear instantly with status + timestamp | ✅ Dashboard polls every 8s; timestamp stored server-side |
| Staff can edit content without a developer | ✅ Admin "Edit Content" tab |
| Basic on-page SEO | ✅ Unique title + meta description per page, alt text on images, semantic headings |
| Source code + build instructions delivered | ✅ This repo + README |
