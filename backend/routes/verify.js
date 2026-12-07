import { Router } from 'express';
import { getDb, save } from '../src/store.js';
import { publicProduct } from '../src/trust.js';

const router = Router();

// Public verification — this is what a buyer sees after scanning a ProofPin tag
router.post('/', async (req, res) => {
  const pin = String(req.body?.pin || req.query.pin || '').trim().toUpperCase();
  if (!pin) return res.status(400).json({ error: 'Enter a ProofPin code to verify' });

  const db = await getDb();
  const product = db.products.find((p) => p.pin === pin);
  if (!product) {
    db.stats = db.stats || { scans: 0, verifications: 0 };
    db.stats.scans += 1;
    await save();
    return res.status(404).json({ error: 'No product found for this ProofPin code', pin });
  }

  db.stats = db.stats || { scans: 0, verifications: 0 };
  db.stats.scans += 1;
  db.stats.verifications += 1;
  await save();

  res.json({
    verified: true,
    scannedAt: new Date().toISOString(),
    product: publicProduct(product)
  });
});

export default router;
