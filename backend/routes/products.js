import { Router } from 'express';
import path from 'node:path';
import QRCode from 'qrcode';
import { getDb, save, uid, now, makePin } from '../src/store.js';
import { authRequired } from '../src/auth.js';
import { publicProduct } from '../src/trust.js';

const router = Router();
const TONES = ['mint', 'amber', 'violet', 'blue', 'rose'];

// Public, filterable catalogue
router.get('/', async (req, res) => {
  const db = await getDb();
  const q = String(req.query.q || '').toLowerCase().trim();
  const category = String(req.query.category || '').toLowerCase().trim();
  const sort = String(req.query.sort || 'newest');

  let items = db.products.slice();
  if (q) {
    items = items.filter((p) =>
      [p.name, p.brand, p.model, p.category, p.pin, p.description]
        .join(' ').toLowerCase().includes(q)
    );
  }
  if (category && category !== 'all') items = items.filter((p) => p.category.toLowerCase() === category);

  items.sort((a, b) => {
    if (sort === 'trust') return (b.trust?.score || 0) - (a.trust?.score || 0);
    if (sort === 'name') return a.name.localeCompare(b.name);
    return new Date(b.createdAt) - new Date(a.createdAt);
  });

  res.json({ products: items.map(publicProduct), total: items.length });
});

router.get('/mine', authRequired, async (req, res) => {
  const db = await getDb();
  const items = db.products
    .filter((p) => p.ownerId === req.user.sub)
    .map(publicProduct);
  res.json({ products: items, total: items.length });
});

// QR code for a product's public verification URL
router.get('/qr/:pin', async (req, res) => {
  const db = await getDb();
  const pin = String(req.params.pin).toUpperCase();
  const product = db.products.find((p) => p.pin === pin);
  if (!product) return res.status(404).json({ error: 'Product not found' });

  const origin = `${req.protocol}://${req.get('host')}`;
  const url = `${origin}/?pin=${encodeURIComponent(product.pin)}`;
  const png = await QRCode.toBuffer(url, {
    errorCorrectionLevel: 'H',
    width: 512,
    margin: 2,
    color: { dark: '#071019', light: '#f2ffd9' }
  });
  res.type('png').set('Cache-Control', 'public, max-age=3600').send(png);
});

router.get('/:id', async (req, res) => {
  const db = await getDb();
  const product = db.products.find((p) => p.id === req.params.id || p.pin === String(req.params.id).toUpperCase());
  if (!product) return res.status(404).json({ error: 'Product not found' });
  res.json({ product: publicProduct(product) });
});

// Register a new product (with optional photos)
router.post('/', authRequired, (req, res, next) => {
  // multer is applied in server.js via a mount-specific middleware wrapper
  next();
}, async (req, res) => {
  const db = await getDb();
  const b = req.body || {};
  if (!b.name || !b.category) return res.status(400).json({ error: 'Product name and category are required' });

  let pin = makePin();
  while (db.products.some((p) => p.pin === pin)) pin = makePin();

  const images = (req.files || []).slice(0, 4).map((f) => `/uploads/${f.filename}`);
  const product = {
    id: uid(),
    pin,
    name: String(b.name).trim(),
    category: String(b.category).trim(),
    brand: String(b.brand || '').trim(),
    model: String(b.model || '').trim(),
    serialNumber: String(b.serialNumber || '').trim(),
    purchaseDate: String(b.purchaseDate || ''),
    purchasePrice: Number(b.purchasePrice) || 0,
    condition: String(b.condition || 'Good'),
    description: String(b.description || '').trim(),
    images,
    ownerId: req.user.sub,
    ownerName: req.user.name,
    createdAt: now(),
    featured: false,
    tone: TONES[db.products.length % TONES.length],
    timeline: [{
      id: uid(),
      type: 'registered',
      title: 'Product registered on ProofPin',
      description: 'Digital identity created and tag issued.',
      date: now(),
      actor: req.user.name,
      meta: {}
    }]
  };

  db.products.unshift(product);
  db.stats = db.stats || { scans: 0, verifications: 0 };
  db.stats.verifications += 1;
  await save();

  res.status(201).json({ product: publicProduct(product) });
});

// Add a history event (repair / service / condition check / custom)
router.post('/:id/events', authRequired, async (req, res) => {
  const db = await getDb();
  const product = db.products.find((p) => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  if (product.ownerId !== req.user.sub) return res.status(403).json({ error: 'Only the owner can add history' });

  const { type, title, description, date } = req.body || {};
  const allowed = ['repair', 'service', 'condition_check', 'note'];
  if (!allowed.includes(type)) return res.status(400).json({ error: `Event type must be one of: ${allowed.join(', ')}` });
  if (!title) return res.status(400).json({ error: 'Event title is required' });

  const event = {
    id: uid(),
    type,
    title: String(title).trim(),
    description: String(description || '').trim(),
    date: date ? new Date(date).toISOString() : now(),
    actor: req.user.name,
    meta: {}
  };
  product.timeline.push(event);
  await save();
  res.status(201).json({ product: publicProduct(product) });
});

// Secure ownership transfer — the core of ProofPin
router.post('/:id/transfer', authRequired, async (req, res) => {
  const db = await getDb();
  const product = db.products.find((p) => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  if (product.ownerId !== req.user.sub) return res.status(403).json({ error: 'Only the current owner can transfer' });

  const { newOwnerName, newOwnerEmail, note } = req.body || {};
  if (!newOwnerName || !newOwnerEmail) return res.status(400).json({ error: 'New owner name and email are required' });

  const recipient = db.users.find((u) => u.email === String(newOwnerEmail).trim().toLowerCase());

  product.ownerId = recipient ? recipient.id : `external:${String(newOwnerEmail).trim().toLowerCase()}`;
  product.ownerName = String(newOwnerName).trim();
  product.timeline.push({
    id: uid(),
    type: 'ownership_transfer',
    title: `Ownership transferred to ${product.ownerName}`,
    description: String(note || 'Verified digital transfer recorded on the ProofPin tag.').trim(),
    date: now(),
    actor: req.user.name,
    meta: { to: String(newOwnerEmail).trim().toLowerCase() }
  });

  await save();
  res.json({ product: publicProduct(product) });
});

export default router;
