require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');
const nodemailer = require('nodemailer');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'changeme123';
const CONTENT_PATH = path.join(__dirname, 'content.json');

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---------- Database setup ----------
const db = new Database(path.join(__dirname, 'clinic.db'));
db.exec(`
  CREATE TABLE IF NOT EXISTS appointments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    service TEXT,
    preferred_date TEXT,
    preferred_time TEXT,
    message TEXT,
    status TEXT DEFAULT 'pending',
    created_at TEXT DEFAULT (datetime('now'))
  )
`);

// ---------- Email setup ----------
// Configure real SMTP credentials in .env (see .env.example). Falls back to
// logging to console if not configured, so the form still works out of the box.
let transporter = null;
if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: false,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
}

async function notifyClinic(appointment) {
  const subject = `New Appointment Request: ${appointment.name}`;
  const body = `
New appointment request received.

Name: ${appointment.name}
Phone: ${appointment.phone}
Email: ${appointment.email || 'N/A'}
Service: ${appointment.service}
Preferred Date: ${appointment.preferred_date}
Preferred Time: ${appointment.preferred_time}
Message: ${appointment.message || 'N/A'}

Please log in to the admin dashboard to confirm or decline.
`;

  if (transporter) {
    try {
      await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: process.env.CLINIC_INBOX || process.env.SMTP_USER,
        subject,
        text: body
      });
    } catch (err) {
      console.error('Email send failed:', err.message);
    }
  } else {
    console.log('--- SMTP not configured, would have sent email: ---');
    console.log(subject);
    console.log(body);
  }
}

// ---------- Simple admin auth middleware ----------
function requireAdmin(req, res, next) {
  const token = req.headers['x-admin-token'];
  if (token !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

// ---------- Public content API (CMS-lite) ----------
app.get('/api/content', (req, res) => {
  const content = JSON.parse(fs.readFileSync(CONTENT_PATH, 'utf-8'));
  res.json(content);
});

app.put('/api/content', requireAdmin, (req, res) => {
  fs.writeFileSync(CONTENT_PATH, JSON.stringify(req.body, null, 2));
  res.json({ success: true });
});

// ---------- Appointment booking (public) ----------
app.post('/api/appointments', (req, res) => {
  const { name, phone, email, service, preferred_date, preferred_time, message } = req.body;
  if (!name || !phone || !service || !preferred_date) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  const stmt = db.prepare(`
    INSERT INTO appointments (name, phone, email, service, preferred_date, preferred_time, message)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const info = stmt.run(name, phone, email || '', service, preferred_date, preferred_time || '', message || '');
  const appointment = db.prepare('SELECT * FROM appointments WHERE id = ?').get(info.lastInsertRowid);

  notifyClinic(appointment); // fire and forget

  res.json({ success: true, appointment });
});

// ---------- Admin: list / update appointments ----------
app.get('/api/admin/appointments', requireAdmin, (req, res) => {
  const rows = db.prepare('SELECT * FROM appointments ORDER BY created_at DESC').all();
  res.json(rows);
});

app.patch('/api/admin/appointments/:id', requireAdmin, (req, res) => {
  const { status } = req.body; // 'pending' | 'confirmed' | 'declined' | 'handled'
  const allowed = ['pending', 'confirmed', 'declined', 'handled'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  db.prepare('UPDATE appointments SET status = ? WHERE id = ?').run(status, req.params.id);
  const updated = db.prepare('SELECT * FROM appointments WHERE id = ?').get(req.params.id);
  res.json({ success: true, appointment: updated });
});

app.post('/api/admin/login', (req, res) => {
  const { password } = req.body;
  if (password === ADMIN_PASSWORD) {
    res.json({ success: true, token: ADMIN_PASSWORD });
  } else {
    res.status(401).json({ success: false, error: 'Incorrect password' });
  }
});

app.listen(PORT, () => {
  console.log(`Bright Smile Dental server running at http://localhost:${PORT}`);
});
