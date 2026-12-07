# ProofPin — Full-Stack Website

**Verified digital identity for second-hand goods.**
Built from the ProofPin proposal PDF (12 pages) shared in the WhatsApp group.

> “Every product has a story. We make it trustworthy.”

---

## Quick start

```bash
cd ProofPin/backend
npm install
npm start
```

Then open **http://localhost:3000** in your browser.

Everything is served by one Express server: the static frontend plus the REST API.

**Demo login:** `demo@proofpin.in` / `demo1234`

---

## Folder structure

```
ProofPin/
├── backend/
│   ├── server.js            Express app, static hosting, uploads, error handling
│   ├── package.json
│   ├── routes/
│   │   ├── auth.js          Register, login, /me
│   │   ├── products.js      Catalogue, register, timeline events, ownership transfer, QR
│   │   └── verify.js        Public tag verification (what a buyer sees)
│   ├── src/
│   │   ├── store.js         JSON persistence + seeded demo data
│   │   ├── auth.js          Password hashing (scrypt) + signed JWT tokens
│   │   └── trust.js         Explainable trust-score engine
│   └── data/
│       └── db.json          Created on first run (delete to reset demo data)
├── uploads/                 Product photos uploaded through the register form
└── frontend/
    ├── index.html           Landing page + dashboard + verify views + SVG icon sprite
    ├── styles.css           Full design system (editorial / industrial dark, lime accent)
    ├── app.js               Router, API client, auth, dashboard, product detail, verification
    └── scene.js             Three.js 3D hero (interactive draggable product-passport scene)
```

---

## Features implemented

### Frontend
- Editorial/industrial dark design system — deliberately **not** a generic AI look: sharp corners, mono micro-labels, oversized display type, acid-lime accent, grain texture, marquee band.
- **Real 3D hero** built with Three.js: glossy icosahedral “verified core”, orbital rings, extruded QR passport tag, floating shards, dust particles, drag-to-rotate, parallax, scroll-aware rendering.
- Fully responsive, with a reduced-motion fallback.
- Working views: landing (problem → mechanism → product → features → stats → vision), dashboard, product detail, verification terminal.
- Modals for sign-in / register / product registration with file upload, toasts, filters, search, count-up stats.
- Deep link: `?pin=PP-XXXX-XXXX` opens the verification terminal with the code filled in (QR scan flow).

### Backend
- REST API with JWT auth and scrypt password hashing.
- Persistent JSON store with realistic seeded products and timelines.
- Product registration with image uploads (PNG/JPG/WEBP/GIF, max 4 MB each).
- Immutable-style timeline events (repair, service, condition check, note) with actor + date.
- Secure ownership transfer that appends a permanent history entry.
- QR code generation (PNG) for every product’s verification URL.
- Public verification endpoint that records scan/verification stats.
- Explainable trust score (serial number, purchase proof, photos, condition checks, services, repairs, transfers) — every delta shown in the UI.

---

## API reference

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | – | Create account |
| POST | `/api/auth/login` | – | Sign in, returns JWT |
| GET | `/api/auth/me` | ✓ | Current user |
| GET | `/api/products` | – | Catalogue (`?q=`, `?category=`, `?sort=trust\|name\|newest`) |
| GET | `/api/products/mine` | ✓ | Signed-in user’s products |
| GET | `/api/products/:id` | – | Product by id or PIN |
| GET | `/api/products/qr/:pin` | – | QR code PNG |
| POST | `/api/products` | ✓ | Register product (multipart/form-data, up to 4 images) |
| POST | `/api/products/:id/events` | ✓ | Add timeline event (owner only) |
| POST | `/api/products/:id/transfer` | ✓ | Transfer ownership (owner only) |
| POST | `/api/verify` | – | Verify a PIN (`{ "pin": "PP-XXXX-XXXX" }`) |
| GET | `/api/stats` | – | Network stats |
| GET | `/api/health` | – | Health check |

---

## Notes
- The 3D scene loads Three.js from jsDelivr via an import map, so first load needs an internet connection. If WebGL is unavailable, it falls back to a CSS orb.
- For production, set `PROOFPIN_SECRET` to a strong random value and replace the JSON store with a real database.
- To reset all demo data: stop the server, delete `backend/data/db.json`, and restart.
