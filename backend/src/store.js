import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { hashPassword } from './auth.js';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();

function makePin() {
  const block = () => crypto.randomBytes(2).toString('hex').toUpperCase();
  return `PP-${block()}-${block()}`;
}

function seed() {
  const demoId = uid();
  const demo = {
    id: demoId,
    name: 'Yash Raut',
    email: 'demo@proofpin.in',
    password: hashPassword('demo1234'),
    createdAt: now()
  };

  const otherId = uid();
  const people = [
    { id: otherId, name: 'Aamna Mujawar' },
    { id: uid(), name: 'Arman Shaikh' },
    { id: uid(), name: 'Piyush Wani' }
  ];

  const mkProduct = (o) => ({
    id: uid(),
    pin: makePin(),
    name: o.name,
    category: o.category,
    brand: o.brand || '',
    model: o.model || '',
    serialNumber: o.serialNumber || '',
    purchaseDate: o.purchaseDate || '',
    purchasePrice: o.purchasePrice || 0,
    condition: o.condition || 'Good',
    description: o.description || '',
    images: [],
    ownerId: o.ownerId || demoId,
    ownerName: o.ownerName || demo.name,
    createdAt: o.createdAt || now(),
    featured: !!o.featured,
    tone: o.tone || 'mint',
    timeline: o.timeline.map((t) => ({
      id: uid(),
      type: t.type,
      title: t.title,
      description: t.description || '',
      date: t.date,
      actor: t.actor || 'ProofPin Verifier',
      meta: t.meta || {}
    }))
  });

  const products = [
    mkProduct({
      name: 'MacBook Air M1', category: 'Electronics', brand: 'Apple', model: 'MacBook Air M1 2020',
      serialNumber: 'C02ZQ1X3LVDL', purchaseDate: '2021-08-14', purchasePrice: 92000, condition: 'Excellent',
      description: 'College project laptop. Battery cycle count 82. Original charger and box included.',
      featured: true, tone: 'mint',
      timeline: [
        { type: 'registered', title: 'Product registered', description: 'Identity created with serial number and purchase proof.', date: '2021-08-14T09:20:00.000Z', actor: 'Apple Authorised Store' },
        { type: 'condition_check', title: 'Condition verified', description: 'Display, keyboard and battery health inspected. No scratches on body.', date: '2023-06-02T10:15:00.000Z' },
        { type: 'repair', title: 'Battery replaced', description: 'Battery service done at authorised centre, warranty receipt attached.', date: '2024-02-18T12:00:00.000Z', actor: 'Apple Service Centre' },
        { type: 'condition_check', title: 'Pre-sale inspection', description: '82 battery cycles, all ports functional, screen 100% healthy.', date: '2026-10-28T08:30:00.000Z' },
        { type: 'ownership_transfer', title: 'Ownership transferred', description: 'Transferred to a verified buyer with ProofPin tag intact.', date: '2026-11-02T16:45:00.000Z', actor: 'Yash Raut' }
      ]
    }),
    mkProduct({
      name: 'Trek Marlin 7 Cycle', category: 'Cycles', brand: 'Trek', model: 'Marlin 7 2022',
      serialNumber: 'WTU20483761', purchaseDate: '2022-03-09', purchasePrice: 48000, condition: 'Good',
      description: 'Mountain bike, used for weekend rides only. Recently serviced.',
      featured: true, tone: 'amber',
      timeline: [
        { type: 'registered', title: 'Product registered', description: 'Frame number verified against invoice.', date: '2022-03-09T11:00:00.000Z', actor: 'Trek Store Pune' },
        { type: 'service', title: 'Regular servicing', description: 'Brake pads and chain replaced.', date: '2024-01-12T09:00:00.000Z', actor: 'Ride Cycle Studio' },
        { type: 'condition_check', title: 'Frame inspection', description: 'No cracks or hidden damage found on frame.', date: '2026-09-21T14:20:00.000Z' }
      ]
    }),
    mkProduct({
      name: 'Sony Alpha ILCE-6000', category: 'Cameras', brand: 'Sony', model: 'Alpha 6000',
      serialNumber: 'S01-39284715', purchaseDate: '2020-12-01', purchasePrice: 55000, condition: 'Very Good',
      description: 'Mirrorless camera with 16-50mm kit lens. Shutter count 14,200.',
      featured: true, tone: 'violet',
      ownerId: otherId, ownerName: people[0].name,
      timeline: [
        { type: 'registered', title: 'Product registered', description: 'Camera body and lens serials recorded.', date: '2020-12-01T10:00:00.000Z' },
        { type: 'condition_check', title: 'Sensor cleaned', description: 'Sensor and lens elements cleaned professionally.', date: '2025-04-11T11:30:00.000Z' }
      ]
    }),
    mkProduct({
      name: 'IKEA Study Desk', category: 'Furniture', brand: 'IKEA', model: 'MICKE 105cm',
      serialNumber: '', purchaseDate: '2023-07-19', purchasePrice: 8500, condition: 'Good',
      description: 'Compact study desk, minor scratch on the right edge.',
      tone: 'blue',
      timeline: [
        { type: 'registered', title: 'Product registered', description: 'Registered with purchase bill photo.', date: '2023-07-19T18:00:00.000Z' },
        { type: 'condition_check', title: 'Visual condition check', description: 'Minor cosmetic scratch documented.', date: '2026-08-05T10:00:00.000Z' }
      ]
    }),
    mkProduct({
      name: 'iPad Air 4th Gen', category: 'Electronics', brand: 'Apple', model: 'iPad Air (2020)',
      serialNumber: 'F2LX9K1QJ6V8', purchaseDate: '2021-02-11', purchasePrice: 54000, condition: 'Excellent',
      description: 'Wi-Fi 64GB, includes original Pencil and case.',
      tone: 'rose',
      ownerId: people[1].id, ownerName: people[1].name,
      timeline: [
        { type: 'registered', title: 'Product registered', description: 'Device identity and invoice linked.', date: '2021-02-11T09:00:00.000Z' },
        { type: 'ownership_transfer', title: 'Ownership transferred', description: 'Verified transfer completed with bill of sale.', date: '2025-01-22T13:00:00.000Z', actor: 'Arman Shaikh' }
      ]
    })
  ];

  return {
    users: [demo, { ...people[0], email: 'aamna@proofpin.in', password: hashPassword('demo1234'), createdAt: now() }],
    products,
    stats: { scans: 12847, verifications: 9234 }
  };
}

let cache = null;

async function ensure() {
  if (cache) return cache;
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    cache = JSON.parse(await fs.readFile(DB_FILE, 'utf8'));
  } catch {
    cache = seed();
    await persist();
  }
  return cache;
}

async function persist() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(cache, null, 2), 'utf8');
  await fs.rename(tmp, DB_FILE);
}

export async function getDb() {
  return ensure();
}

export async function save() {
  await persist();
}

export { uid, now, makePin };
