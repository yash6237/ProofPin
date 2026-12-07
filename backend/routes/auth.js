import { Router } from 'express';
import { getDb, save, uid, now } from '../src/store.js';
import { hashPassword, verifyPassword, signToken, publicUser, authRequired } from '../src/auth.js';

const router = Router();

router.post('/register', async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password are required' });
  if (String(password).length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });

  const db = await getDb();
  const normalised = String(email).trim().toLowerCase();
  if (db.users.some((u) => u.email === normalised)) return res.status(409).json({ error: 'An account with this email already exists' });

  const user = { id: uid(), name: String(name).trim(), email: normalised, password: hashPassword(password), createdAt: now() };
  db.users.push(user);
  await save();

  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });

  const db = await getDb();
  const user = db.users.find((u) => u.email === String(email).trim().toLowerCase());
  if (!user || !verifyPassword(password, user.password)) return res.status(401).json({ error: 'Invalid email or password' });

  res.json({ token: signToken(user), user: publicUser(user) });
});

router.get('/me', authRequired, async (req, res) => {
  const db = await getDb();
  const user = db.users.find((u) => u.id === req.user.sub);
  if (!user) return res.status(401).json({ error: 'Account not found' });
  res.json({ user: publicUser(user) });
});

export default router;
