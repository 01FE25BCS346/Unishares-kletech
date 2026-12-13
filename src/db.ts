import { PGlite } from '@electric-sql/pglite';
import type { Category, ExchangeType, Item, Role, User } from '@/types';

let dbPromise: Promise<PGlite> | null = null;

export function getDb(): Promise<PGlite> {
  if (!dbPromise) {
    dbPromise = initDb();
  }
  return dbPromise;
}

async function initDb(): Promise<PGlite> {
  const db = new PGlite('idb://unishares-db');
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      usn TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'student'
    );
    CREATE TABLE IF NOT EXISTS items (
      id SERIAL PRIMARY KEY,
      owner_id INTEGER NOT NULL REFERENCES users(id),
      owner_name TEXT NOT NULL,
      owner_usn TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      exchange_type TEXT NOT NULL,
      mobile TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      condition TEXT NOT NULL DEFAULT 'Good',
      pickup_location TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Available',
      requester_name TEXT,
      requester_usn TEXT,
      created_at TEXT NOT NULL
    );
  `);
  await db.exec(`
    ALTER TABLE items ADD COLUMN IF NOT EXISTS condition TEXT NOT NULL DEFAULT 'Good';
    ALTER TABLE items ADD COLUMN IF NOT EXISTS pickup_location TEXT NOT NULL DEFAULT '';
  `);
  await seed(db);
  return db;
}

// Passwords are stored hashed (SHA-256); this demo app has no server, so the
// hash lives in the browser database only.
async function hashPassword(password: string): Promise<string> {
  const data = new TextEncoder().encode(password);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function seed(db: PGlite) {
  const existing = await db.query<{ n: number }>('SELECT COUNT(*)::int AS n FROM users');
  if ((existing.rows[0]?.n ?? 0) > 0) return;

  const [studentPw, adminPw] = await Promise.all([
    hashPassword('student123'),
    hashPassword('admin123'),
  ]);

  await db.query(
    `INSERT INTO users (name, usn, email, password, role) VALUES
      ($1, $2, $3, $4, 'student'),
      ($5, $6, $7, $8, 'admin')`,
    [
      'Demo Student', '1RV22CS001', 'student@unishares.edu', studentPw,
      'Demo Admin', '1RV22AD001', 'admin@unishares.edu', adminPw,
    ]
  );

  await db.query(
    `INSERT INTO items (owner_id, owner_name, owner_usn, title, category, exchange_type, mobile, description, condition, pickup_location, created_at) VALUES
      (1, 'Demo Student', '1RV22CS001', 'Operating System Concepts (Silberschatz)', 'Books', 'sell', '9876543210', '9th edition, minimal highlighting, includes practice question bank.', 'Like new', 'Central Library front desk', $1),
      (1, 'Demo Student', '1RV22CS001', 'Arduino Uno R3 Starter Kit', 'Electronics', 'lend', '9812345678', 'Full kit with breadboard, jumper wires and sensors. Lend for a semester project.', 'Good', 'ESB Block, Room 204', $1),
      (1, 'Demo Student', '1RV22CS001', 'Data Structures Handwritten Notes', 'Notes', 'donate', '9700112233', 'Complete unit-wise notes covering stacks, queues, trees and graphs.', 'Fair', 'Hostel B common room', $1)`,
    [new Date().toISOString()]
  );
}

export interface RegisterInput {
  name: string;
  usn: string;
  email: string;
  password: string;
  role: Role;
}

export async function registerUser(input: RegisterInput): Promise<User> {
  const db = await getDb();
  const usn = input.usn.toUpperCase();
  const email = input.email.toLowerCase();

  const dup = await db.query<{ usn: string; email: string }>(
    'SELECT usn, email FROM users WHERE LOWER(usn) = $1 OR email = $2',
    [usn.toLowerCase(), email]
  );
  if (dup.rows.length > 0) {
    if (dup.rows[0].usn.toUpperCase() === usn) {
      throw new Error('An account with this USN already exists');
    }
    throw new Error('An account with this email already exists');
  }

  const password = await hashPassword(input.password);
  const result = await db.query<{ id: number; role: string }>(
    `INSERT INTO users (name, usn, email, password, role)
     VALUES ($1, $2, $3, $4, $5) RETURNING id, role`,
    [input.name, usn, email, password, input.role]
  );
  return {
    id: result.rows[0].id,
    name: input.name,
    usn,
    email,
    role: result.rows[0].role as Role,
  };
}

export async function loginUser(email: string, password: string): Promise<User> {
  const db = await getDb();
  const hashed = await hashPassword(password);
  const result = await db.query<{
    id: number;
    name: string;
    usn: string;
    email: string;
    role: string;
  }>(
    'SELECT id, name, usn, email, role FROM users WHERE email = $1 AND password = $2',
    [email.toLowerCase(), hashed]
  );
  if (result.rows.length === 0) {
    throw new Error('Invalid email or password');
  }
  const row = result.rows[0];
  return { id: row.id, name: row.name, usn: row.usn, email: row.email, role: row.role as Role };
}

export interface NewItemInput {
  ownerId: number;
  ownerName: string;
  ownerUsn: string;
  title: string;
  category: Category;
  exchangeType: ExchangeType;
  mobile: string;
  description: string;
  condition: Item['condition'];
  pickupLocation: string;
}

export async function createItem(input: NewItemInput): Promise<void> {
  const db = await getDb();
  await db.query(
    `INSERT INTO items (owner_id, owner_name, owner_usn, title, category, exchange_type, mobile, description, condition, pickup_location, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      input.ownerId,
      input.ownerName,
      input.ownerUsn,
      input.title,
      input.category,
      input.exchangeType,
      input.mobile,
      input.description,
      input.condition,
      input.pickupLocation,
      new Date().toISOString(),
    ]
  );
}

export async function listItems(search: string, category: string): Promise<Item[]> {
  const db = await getDb();
  const params: string[] = [];
  let sql = 'SELECT * FROM items';

  const conditions: string[] = [];
  if (search.trim()) {
    params.push(`%${search.trim()}%`);
    conditions.push(`(title ILIKE $${params.length} OR description ILIKE $${params.length})`);
  }
  if (category !== 'All') {
    params.push(category);
    conditions.push(`category = $${params.length}`);
  }
  if (conditions.length > 0) {
    sql += ' WHERE ' + conditions.join(' AND ');
  }
  sql += ' ORDER BY created_at DESC, id DESC';

  const result = await db.query<Item>(sql, params);
  return result.rows;
}

export async function requestItem(
  itemId: number,
  requesterName: string,
  requesterUsn: string
): Promise<void> {
  const db = await getDb();
  const result = await db.query<{ status: string }>('SELECT status FROM items WHERE id = $1', [itemId]);
  if (result.rows.length === 0) throw new Error('Item not found');
  if (result.rows[0].status !== 'Available') {
    throw new Error('This item has already been requested');
  }
  await db.query(
    `UPDATE items
     SET status = 'Requested', requester_name = $1, requester_usn = $2
     WHERE id = $3 AND status = 'Available'`,
    [requesterName, requesterUsn.toUpperCase(), itemId]
  );
}

export async function deleteItem(
  itemId: number,
  user: Pick<User, 'id' | 'role'>
): Promise<void> {
  const db = await getDb();
  const result = await db.query<{ owner_id: number }>('SELECT owner_id FROM items WHERE id = $1', [itemId]);
  if (result.rows.length === 0) throw new Error('Item not found');
  if (result.rows[0].owner_id !== user.id && user.role !== 'admin') {
    throw new Error('You can only delete your own items');
  }
  await db.query('DELETE FROM items WHERE id = $1', [itemId]);
}
