import express, { Request, Response } from 'express';
import cors from 'cors';
import sqlite3 from 'sqlite3';
import { open, Database } from 'sqlite';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const app = express();
app.use(cors());
app.use(express.json());

const PORT = 5000;
const JWT_SECRET = 'unishare_kletech_secret_2026';
let db: Database;

// Custom Exception Class for Self-Learning / SE Error Handling
class ResourceError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

// Initialize Relational SQLite Database (USERS 1 : N RESOURCES)
async function initializeDatabase() {
  db = await open({
    filename: './unishare.db',
    driver: sqlite3.Database,
  });

  await db.exec('PRAGMA foreign_keys = ON;');

  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      user_id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      usn TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT DEFAULT 'student' CHECK (role IN ('student', 'admin'))
    );

    CREATE TABLE IF NOT EXISTS resources (
      resource_id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      exchange_type TEXT NOT NULL,
      description TEXT DEFAULT '',
      contact TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      owner_usn TEXT NOT NULL,
      status TEXT DEFAULT 'Available',
      requested_by TEXT DEFAULT NULL,
      user_id INTEGER,
      FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
    );
  `);

  // Seed Demo Accounts if empty
  const userCount = await db.get<{ count: number }>('SELECT COUNT(*) as count FROM users');
  if (userCount && userCount.count === 0) {
    const studentHash = await bcrypt.hash('student123', 10);
    const adminHash = await bcrypt.hash('admin123', 10);

    await db.run(
      'INSERT INTO users (name, usn, email, password, role) VALUES (?, ?, ?, ?, ?)',
      ['Demo Student', '01FE25BCS346', 'student@kletech.ac.in', studentHash, 'student']
    );
    await db.run(
      'INSERT INTO users (name, usn, email, password, role) VALUES (?, ?, ?, ?, ?)',
      ['Faculty Admin', '01FE20ADMIN01', 'admin@kletech.ac.in', adminHash, 'admin']
    );
  }

  // Seed Sample Resources if empty
  const resCount = await db.get<{ count: number }>('SELECT COUNT(*) as count FROM resources');
  if (resCount && resCount.count === 0) {
    await db.run(`
      INSERT INTO resources (title, category, exchange_type, description, contact, owner_name, owner_usn, user_id) VALUES
      ('Operating System Concepts (Galvin)', 'Books', 'Donate', '9th Edition textbook with handwritten notes and question bank.', '9876543210', 'Sneha M', '01FE24BCS045', 1),
      ('Engineering Graphics Drafter', 'Lab Gear', 'Lend', 'Complete mini-drafter with scale and protective cover.', '9123456789', 'Rahul K', '01FE24BCS012', 1),
      ('Arduino Uno R3 Starter Kit', 'Electronics', 'Sell', 'Includes breadboard, jumper wires, ultrasonic sensor, and USB cable.', '9988776655', 'Amit P', '01FE24BCS088', 1)
    `);
  }
}

// 1. Register Endpoint
app.post('/api/register', async (req: Request, res: Response) => {
  try {
    const { name, usn, email, password, role } = req.body;
    if (!name || !usn || !email || !password) {
      throw new ResourceError('All fields are required', 400);
    }
    const hashed = await bcrypt.hash(password, 10);
    const result = await db.run(
      'INSERT INTO users (name, usn, email, password, role) VALUES (?, ?, ?, ?, ?)',
      [name.trim(), usn.trim().toUpperCase(), email.trim().toLowerCase(), hashed, role || 'student']
    );
    res.status(201).json({
      message: 'Registration successful',
      user: { id: result.lastID, name, usn: usn.toUpperCase(), email, role: role || 'student' },
    });
  } catch (err: any) {
    const msg = err.message?.includes('UNIQUE') ? 'USN or Email already registered' : err.message;
    res.status(400).json({ error: msg });
  }
});

// 2. Login Endpoint
app.post('/api/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    const user = await db.get('SELECT * FROM users WHERE email = ?', [email?.trim().toLowerCase()]);
    if (!user || !(await bcrypt.compare(password, user.password))) {
      throw new ResourceError('Invalid email or password', 401);
    }
    const token = jwt.sign({ id: user.user_id, role: user.role }, JWT_SECRET, { expiresIn: '24h' });
    res.json({
      token,
      user: { id: user.user_id, name: user.name, usn: user.usn, email: user.email, role: user.role },
    });
  } catch (err: any) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
});

// 3. Get All Resources Endpoint
app.get('/api/resources', async (_req: Request, res: Response) => {
  try {
    const rows = await db.all('SELECT * FROM resources ORDER BY resource_id DESC');
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Create New Resource Endpoint
app.post('/api/resources', async (req: Request, res: Response) => {
  try {
    const { title, category, exchange_type, description, contact, owner_name, owner_usn, user_id } = req.body;
    if (!title || !category || !exchange_type || !contact) {
      throw new ResourceError('Missing required resource fields', 400);
    }
    const result = await db.run(
      `INSERT INTO resources (title, category, exchange_type, description, contact, owner_name, owner_usn, user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [title, category, exchange_type, description || '', contact, owner_name, owner_usn, user_id || 1]
    );
    res.status(201).json({ message: 'Resource added', id: result.lastID });
  } catch (err: any) {
    res.status(err.statusCode || 400).json({ error: err.message });
  }
});

// 5. Request Item Endpoint (Updates Status to 'Requested')
app.put('/api/resources/:id/request', async (req: Request, res: Response) => {
  try {
    const { requested_by } = req.body;
    await db.run(
      "UPDATE resources SET status = 'Requested', requested_by = ? WHERE resource_id = ?",
      [requested_by, req.params.id]
    );
    res.json({ message: 'Resource requested successfully' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 6. Delete Resource Endpoint (Owner or Admin Moderation)
app.delete('/api/resources/:id', async (req: Request, res: Response) => {
  try {
    await db.run('DELETE FROM resources WHERE resource_id = ?', [req.params.id]);
    res.json({ message: 'Resource deleted successfully' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

initializeDatabase().then(() => {
  app.listen(PORT, () => {
    console.log(`✅ UniShare Express + SQLite Backend running on http://localhost:${PORT}`);
  });
});
