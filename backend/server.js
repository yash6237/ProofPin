import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import authRoutes from './routes/auth.js';
import productRoutes from './routes/products.js';
import verifyRoutes from './routes/verify.js';
import { getDb } from './src/store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const FRONTEND = path.join(ROOT, 'frontend');
const UPLOADS = path.join(ROOT, 'uploads');
const PORT = Number(process.env.PORT) || 3000;

await fs.mkdir(UPLOADS, { recursive: true });
await getDb();

const app = express();
app.disable('x-powered-by');
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Uploads: images only, max 4 MB each
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS,
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '') || '.png';
      cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 10)}${ext}`);
    }
  }),
  limits: { fileSize: 4 * 1024 * 1024, files: 4 },
  fileFilter: (_req, file, cb) => {
    if (/^image\/(png|jpe?g|webp|gif)$/i.test(file.mimetype)) cb(null, true);
    else cb(new Error('Only PNG, JPG, WEBP or GIF images are allowed'));
  }
});

app.use('/uploads', express.static(UPLOADS, { maxAge: '7d' }));

app.use('/api/auth', authRoutes);
app.use('/api/products', upload.array('images', 4), productRoutes);
app.use('/api/verify', verifyRoutes);

app.get('/api/stats', async (_req, res) => {
  const db = await getDb();
  res.json({
    stats: {
      ...db.stats,
      products: db.products.length,
      owners: new Set(db.products.map((p) => p.ownerId)).size,
      categories: [...new Set(db.products.map((p) => p.category))]
    }
  });
});

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'ProofPin API', time: new Date().toISOString() }));

// Frontend (SPA-style: unknown non-API routes serve index.html)
app.use(express.static(FRONTEND, { extensions: ['html'] }));
app.get('*', (_req, res) => res.sendFile(path.join(FRONTEND, 'index.html')));

app.use((err, _req, res, _next) => {
  console.error('[error]', err.message);
  res.status(err.status || 400).json({ error: err.message || 'Something went wrong' });
});

app.listen(PORT, () => {
  console.log(`\n  ProofPin running at http://localhost:${PORT}`);
  console.log(`  Demo login: demo@proofpin.in / demo1234\n`);
});
