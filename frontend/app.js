import { initScene } from './scene.js';

/* ============================================================
   ProofPin front-end controller
   ============================================================ */
const API = '/api';
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ico = (name, cls = '') => `<svg class="${cls}"><use href="#i-${name}"/></svg>`;
const fmt = (n) => Number(n || 0).toLocaleString('en-IN');
const dateLabel = (d) => {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const state = {
  token: localStorage.getItem('pp_token') || null,
  user: null,
  mine: [],
  catalog: [],
  view: 'home',
  filter: 'all',
  search: ''
};

/* ---------------- api ---------------- */
async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  if (!(options.body instanceof FormData) && options.body) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(`${API}${path}`, {
      ...options,
      headers,
      body: options.body instanceof FormData ? options.body : (options.body ? JSON.stringify(options.body) : undefined)
    });
  } catch {
    throw new Error('Cannot reach the server. Is the backend running?');
  }

  let data;
  try { data = await res.json(); } catch { data = {}; }
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

/* ---------------- feedback ---------------- */
function toast(message, type = 'ok') {
  const el = document.createElement('div');
  el.className = `toast ${type === 'error' ? 'error' : ''}`;
  el.innerHTML = `${ico(type === 'error' ? 'close' : 'check')}<span>${esc(message)}</span>`;
  $('#toastStack').appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateX(20px)'; el.style.transition = '.3s'; }, 3600);
  setTimeout(() => el.remove(), 4000);
}

function openModal(html) {
  $('#modalBox').innerHTML = html;
  $('#modalRoot').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  const first = $('#modalBox input');
  if (first) setTimeout(() => first.focus(), 80);
}
function closeModal() {
  $('#modalRoot').classList.add('hidden');
  $('#modalBox').innerHTML = '';
  document.body.style.overflow = '';
}

/* ---------------- views ---------------- */
function setView(name) {
  state.view = name;
  $$('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${name}`));
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (name === 'dashboard') loadDashboard();
  if (name === 'verify') setTimeout(() => $('#verifyInput')?.focus(), 100);
}

function goSection(id) {
  if (state.view !== 'home') {
    setView('home');
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 120);
  } else {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  }
}

/* ---------------- auth modal ---------------- */
function openAuth(mode = 'login') {
  openModal(`
    <div class="modal-head">
      <div><div class="section-index">MEMBER ACCESS</div><h2>${mode === 'login' ? 'Welcome back.' : 'Join ProofPin.'}</h2></div>
      <button class="icon-btn" data-close-modal aria-label="Close">${ico('close')}</button>
    </div>
    <div class="modal-body">
      <div class="tabs">
        <button class="tab ${mode === 'login' ? 'active' : ''}" data-auth-tab="login">SIGN IN</button>
        <button class="tab ${mode === 'register' ? 'active' : ''}" data-auth-tab="register">CREATE ACCOUNT</button>
      </div>
      <form id="authForm">
        ${mode === 'register' ? `<div class="field"><label>Full name</label><input name="name" required placeholder="Your name" /></div>` : ''}
        <div class="field"><label>Email address</label><input name="email" type="email" required placeholder="you@example.com" value="${mode === 'login' ? 'demo@proofpin.in' : ''}" /></div>
        <div class="field"><label>Password</label><input name="password" type="password" required placeholder="••••••••" value="${mode === 'login' ? 'demo1234' : ''}" /></div>
        <div class="form-error" id="authError"></div>
        <button class="btn btn-lime btn-lg" style="width:100%" type="submit">${mode === 'login' ? 'Sign in' : 'Create account'} ${ico('arrow')}</button>
      </form>
      <div class="modal-note">DEMO ACCOUNT · demo@proofpin.in / demo1234</div>
    </div>`);

  $$('[data-auth-tab]').forEach((t) => t.addEventListener('click', () => openAuth(t.dataset.authTab)));
  $('#authForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    const mode = $('[data-auth-tab].active')?.dataset.authTab || 'login';
    const body = Object.fromEntries(new FormData(f));
    const btn = $('button[type=submit]', f);
    btn.disabled = true; btn.textContent = 'Please wait…';
    try {
      const res = await api(`/auth/${mode === 'login' ? 'login' : 'register'}`, { method: 'POST', body });
      state.token = res.token;
      state.user = res.user;
      localStorage.setItem('pp_token', res.token);
      closeModal();
      toast(mode === 'login' ? `Welcome back, ${res.user.name.split(' ')[0]}.` : 'Account created. Welcome to ProofPin.');
      setView('dashboard');
    } catch (err) {
      $('#authError').textContent = err.message;
      btn.disabled = false;
      btn.innerHTML = `${mode === 'login' ? 'Sign in' : 'Create account'} ${ico('arrow')}`;
    }
  });
}

async function restoreSession() {
  if (!state.token) return;
  try {
    const res = await api('/auth/me');
    state.user = res.user;
  } catch {
    state.token = null;
    state.user = null;
    localStorage.removeItem('pp_token');
  }
}

/* ---------------- products ---------------- */
function productCard(p) {
  const glyph = (p.name || 'P').trim()[0].toUpperCase();
  const img = p.images?.[0] ? `<img src="${esc(p.images[0])}" alt="" loading="lazy" />` : '';
  return `
    <article class="product-card" data-product="${esc(p.id)}" tabindex="0">
      <div class="pcard-art tone-${esc(p.tone || 'mint')}">
        ${img}<span class="pcard-glyph">${esc(glyph)}</span>
        <span class="pcard-pin">${esc(p.pin)}</span>
      </div>
      <div class="pcard-body">
        <div class="pcard-cat">${esc(p.category)}</div>
        <h3>${esc(p.name)}</h3>
        <div class="pcard-foot">
          <div class="pcard-trust"><b>${p.trust.score}</b> / 100 · ${esc(p.trust.grade)}</div>
          <span>${esc(p.condition)}</span>
        </div>
      </div>
    </article>`;
}

function renderGrid(sel, items, emptyMsg) {
  const grid = $(sel);
  if (!grid) return;
  grid.innerHTML = items.length ? items.map(productCard).join('') : `<div class="empty-state">${esc(emptyMsg)}</div>`;
  $$('[data-product]', grid).forEach((card) => {
    card.addEventListener('click', () => openProduct(card.dataset.product));
    card.addEventListener('keydown', (e) => { if (e.key === 'Enter') openProduct(card.dataset.product); });
  });
}

function filteredMine() {
  const q = state.search.toLowerCase();
  return state.mine.filter((p) =>
    (state.filter === 'all' || p.category.toLowerCase() === state.filter) &&
    (!q || [p.name, p.brand, p.model, p.pin, p.category].join(' ').toLowerCase().includes(q))
  );
}

async function loadDashboard() {
  if (!state.token) {
    $('#dashAuth').classList.remove('hidden');
    $('#dashContent').classList.add('hidden');
    return;
  }
  $('#dashAuth').classList.add('hidden');
  $('#dashContent').classList.remove('hidden');

  try {
    const [mineRes, allRes] = await Promise.all([
      api('/products/mine'),
      api(`/products${state.search ? `?q=${encodeURIComponent(state.search)}` : ''}`)
    ]);
    state.mine = mineRes.products;
    state.catalog = allRes.products;

    const avg = state.mine.length
      ? Math.round(state.mine.reduce((a, p) => a + p.trust.score, 0) / state.mine.length) : 0;
    $('#statProducts').textContent = state.mine.length;
    $('#statTrust').textContent = avg || '—';
    $('#statEvents').textContent = state.mine.reduce((a, p) => a + p.timeline.length, 0);
    $('#statCats').textContent = new Set(state.mine.map((p) => p.category)).size;

    const cats = ['all', ...new Set([...state.mine, ...state.catalog].map((p) => p.category))];
    $('#dashFilters').innerHTML = cats.map((c) =>
      `<button class="chip ${state.filter === c ? 'active' : ''}" data-filter="${esc(c)}">${esc(c === 'all' ? 'All items' : c)}</button>`
    ).join('');
    $$('[data-filter]').forEach((b) => b.addEventListener('click', () => {
      state.filter = b.dataset.filter;
      renderGrid('#productGrid', filteredMine(), 'No products match this filter.');
      $$('[data-filter]').forEach((x) => x.classList.toggle('active', x === b));
    }));

    renderGrid('#productGrid', filteredMine(), 'No products yet. Register your first item to create a verified identity.');
    renderGrid('#catalogGrid', state.catalog.slice(0, 9), 'No products in the registry yet.');
  } catch (err) {
    toast(err.message, 'error');
  }
}

/* ---------------- product detail ---------------- */
const typeLabel = {
  registered: 'REGISTERED', repair: 'REPAIR', service: 'SERVICE',
  condition_check: 'CONDITION CHECK', ownership_transfer: 'OWNERSHIP TRANSFER', note: 'NOTE'
};

function trustFactors(t) {
  if (!t.factors.length) return '<span>No factors recorded</span>';
  return t.factors.map((f) => `<span class="${f.delta >= 0 ? 'pos' : 'neg'}">${esc(f.label)} ${f.delta > 0 ? '+' : ''}${f.delta}</span>`).join('');
}

function timelineHtml(timeline) {
  return [...timeline].sort((a, b) => new Date(b.date) - new Date(a.date)).map((e) => `
    <div class="tl-item">
      <div class="tl-dot"></div>
      <div class="tl-date">${typeLabel[e.type] || esc(e.type)} · ${esc(dateLabel(e.date))}</div>
      <h4>${esc(e.title)}</h4>
      ${e.description ? `<p>${esc(e.description)}</p>` : ''}
      <div class="tl-actor">RECORDED BY ${esc(e.actor)}</div>
    </div>`).join('');
}

async function openProduct(id) {
  setView('product');
  const host = $('#productDetail');
  host.innerHTML = '<div class="empty-state">Loading verified record…</div>';
  try {
    const { product: p } = await api(`/products/${encodeURIComponent(id)}`);
    const glyph = (p.name || 'P')[0].toUpperCase();
    const img = p.images?.[0] ? `<img src="${esc(p.images[0])}" alt="${esc(p.name)}" />` : `<span class="pd-glyph">${esc(glyph)}</span>`;
    const canEdit = state.user && (p.ownerName === state.user.name);

    host.innerHTML = `
      <div class="pd-hero">
        <div class="pd-art tone-${esc(p.tone || 'mint')}">${img}<div class="pd-badge">${ico('shield')} ${esc(p.pin)}</div></div>
        <div class="pd-info">
          <div class="section-index">VERIFIED PRODUCT RECORD</div>
          <h1>${esc(p.name)}</h1>
          <p class="pd-sub">${esc(p.description || 'A verified product identity on the ProofPin registry.')}</p>
          <div class="trust-panel">
            <div class="trust-ring" style="--pct:${p.trust.score}"><div><b>${p.trust.score}</b><small>${esc(p.trust.grade)}</small></div></div>
            <div class="trust-copy">
              <h4>${esc(p.trust.label)}</h4>
              <p>TRUST SCORE · ${p.trust.score}/100<br>${p.trust.verified ? 'IDENTITY VERIFIED' : 'AWAITING VERIFICATION'}</p>
              <div class="trust-factors">${trustFactors(p.trust)}</div>
            </div>
          </div>
          <div class="pd-grid">
            <div><span>CATEGORY</span><b>${esc(p.category)}</b></div>
            <div><span>BRAND / MODEL</span><b>${esc([p.brand, p.model].filter(Boolean).join(' · ') || '—')}</b></div>
            <div><span>SERIAL NUMBER</span><b>${esc(p.serialNumber || 'Not provided')}</b></div>
            <div><span>CURRENT OWNER</span><b>${esc(p.ownerName)}</b></div>
            <div><span>PURCHASED</span><b>${esc(dateLabel(p.purchaseDate))}</b></div>
            <div><span>CONDITION</span><b>${esc(p.condition)}</b></div>
          </div>
          <div class="pd-actions">
            <button class="btn btn-lime" id="pdVerifyBtn">${ico('qr')} Verify this PIN</button>
            <button class="btn btn-outline" id="pdCopy">Copy PIN</button>
          </div>
        </div>
      </div>

      <div class="pd-bottom" style="display:grid;grid-template-columns:1.2fr .8fr;gap:50px">
        <div>
          <h3 class="pd-section-title">Product history</h3>
          <div class="timeline">${timelineHtml(p.timeline)}</div>
        </div>
        <div class="pd-side">
          <div class="qr-panel">
            <img src="/api/products/qr/${encodeURIComponent(p.pin)}" alt="QR code for ${esc(p.pin)}" />
            <h4>Scan to verify</h4>
            <p>CODE · ${esc(p.pin)}<br>${fmt(p.timeline.length)} RECORDED EVENTS</p>
          </div>
          ${canEdit ? `
          <div class="event-form">
            <h4>Add a history event</h4>
            <form id="eventForm">
              <div class="field"><label>Event type</label>
                <select name="type"><option value="condition_check">Condition check</option><option value="service">Service</option><option value="repair">Repair</option><option value="note">Note</option></select>
              </div>
              <div class="field"><label>Title</label><input name="title" required placeholder="e.g. Battery health checked" /></div>
              <div class="field"><label>Details</label><textarea name="description" placeholder="What was checked or changed?"></textarea></div>
              <button class="btn btn-outline" style="width:100%" type="submit">${ico('plus')} Add to history</button>
            </form>
          </div>
          <div class="event-form">
            <h4>Transfer ownership</h4>
            <form id="transferForm">
              <div class="field"><label>New owner name</label><input name="newOwnerName" required placeholder="Full name" /></div>
              <div class="field"><label>New owner email</label><input name="newOwnerEmail" type="email" required placeholder="name@example.com" /></div>
              <div class="field"><label>Note</label><input name="note" placeholder="Optional transfer note" /></div>
              <button class="btn btn-lime" style="width:100%" type="submit">${ico('swap')} Transfer securely</button>
            </form>
          </div>` : ''}
        </div>
      </div>`;

    $('#pdVerifyBtn').addEventListener('click', () => {
      setView('verify');
      $('#verifyInput').value = p.pin;
      doVerify();
    });
    $('#pdCopy').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(p.pin); toast('PIN copied to clipboard'); }
      catch { toast(`PIN: ${p.pin}`); }
    });

    $('#eventForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const body = Object.fromEntries(new FormData(e.currentTarget));
      try {
        await api(`/products/${p.id}/events`, { method: 'POST', body });
        toast('History event added and verified');
        openProduct(p.id);
      } catch (err) { toast(err.message, 'error'); }
    });
    $('#transferForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const body = Object.fromEntries(new FormData(e.currentTarget));
      try {
        await api(`/products/${p.id}/transfer`, { method: 'POST', body });
        toast('Ownership transferred on-chain with a new history entry');
        openProduct(p.id);
      } catch (err) { toast(err.message, 'error'); }
    });
  } catch (err) {
    host.innerHTML = `<div class="empty-state">${esc(err.message)}</div>`;
    toast(err.message, 'error');
  }
}

/* ---------------- verify ---------------- */
async function doVerify() {
  const pin = $('#verifyInput').value.trim().toUpperCase();
  const host = $('#verifyResult');
  if (!pin) { toast('Enter a ProofPin code first', 'error'); return; }
  host.innerHTML = '<div class="vr-card">Verifying against the registry…</div>';
  try {
    const res = await api('/verify', { method: 'POST', body: { pin } });
    const p = res.product;
    host.innerHTML = `
      <div class="vr-card">
        <div class="vr-head">
          <div class="vr-stamp">${ico('check')}</div>
          <div><span>AUTHENTIC · VERIFIED</span><h3>${esc(p.name)}</h3></div>
        </div>
        <div class="vr-mini">
          <div><span>PIN</span><b>${esc(p.pin)}</b></div>
          <div><span>OWNER</span><b>${esc(p.ownerName)}</b></div>
          <div><span>TRUST</span><b style="color:var(--lime)">${p.trust.score}/100 · ${esc(p.trust.grade)}</b></div>
        </div>
        <div style="color:var(--muted);font-size:13px;line-height:1.7;margin-bottom:16px">
          ${esc(p.description || 'Verified product record found.')}
        </div>
        <div class="timeline" style="margin:18px 0 22px">${timelineHtml(p.timeline.slice(0, 4))}</div>
        <button class="btn btn-outline" id="vrFull">Open full product record ${ico('arrow')}</button>
      </div>`;
    $('#vrFull').addEventListener('click', () => openProduct(p.id));
  } catch (err) {
    host.innerHTML = `<div class="vr-error">✕ ${esc(err.message)}<br><span style="opacity:.7">No record exists for ${esc(pin)}.</span></div>`;
  }
}

/* ---------------- register product modal ---------------- */
function openRegister() {
  if (!state.token) { openAuth('login'); return; }
  openModal(`
    <div class="modal-head">
      <div><div class="section-index">NEW VERIFIED IDENTITY</div><h2>Register a product.</h2></div>
      <button class="icon-btn" data-close-modal aria-label="Close">${ico('close')}</button>
    </div>
    <div class="modal-body">
      <form id="registerForm">
        <div class="field-row">
          <div class="field"><label>Product name *</label><input name="name" required placeholder="e.g. MacBook Air M1" /></div>
          <div class="field"><label>Category *</label>
            <select name="category"><option>Electronics</option><option>Cycles</option><option>Cameras</option><option>Furniture</option><option>Books</option><option>Other</option></select>
          </div>
        </div>
        <div class="field-row">
          <div class="field"><label>Brand</label><input name="brand" placeholder="Apple" /></div>
          <div class="field"><label>Model</label><input name="model" placeholder="MacBook Air M1 2020" /></div>
        </div>
        <div class="field-row">
          <div class="field"><label>Serial number</label><input name="serialNumber" placeholder=" boosts trust score" /></div>
          <div class="field"><label>Purchase date</label><input name="purchaseDate" type="date" /></div>
        </div>
        <div class="field-row">
          <div class="field"><label>Purchase price (₹)</label><input name="purchasePrice" type="number" min="0" placeholder="0" /></div>
          <div class="field"><label>Condition</label>
            <select name="condition"><option>Excellent</option><option>Very Good</option><option selected>Good</option><option>Fair</option></select>
          </div>
        </div>
        <div class="field"><label>Description</label><textarea name="description" placeholder="Condition details, included accessories, anything a buyer should know…"></textarea></div>
        <label class="file-drop">${ico('plus')}<div>Add product photos (up to 4, max 4 MB each)<input id="regImages" name="images" type="file" accept="image/*" multiple /></div></label>
        <div class="form-error" id="regError"></div>
        <button class="btn btn-lime btn-lg" style="width:100%;margin-top:16px" type="submit">Create ProofPin identity ${ico('arrow')}</button>
      </form>
      <div class="modal-note">A unique PIN and QR tag are generated instantly. Every registration is added to the permanent product history.</div>
    </div>`);

  $('#registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const btn = $('button[type=submit]', form);
    btn.disabled = true; btn.textContent = 'Creating identity…';
    try {
      const fd = new FormData(form);
      const res = await api('/products', { method: 'POST', body: fd });
      closeModal();
      toast(`ProofPin ${res.product.pin} created successfully`);
      await loadDashboard();
      openProduct(res.product.id);
    } catch (err) {
      $('#regError').textContent = err.message;
      btn.disabled = false;
      btn.innerHTML = `Create ProofPin identity ${ico('arrow')}`;
    }
  });
}

/* ---------------- home stats ---------------- */
async function loadStats() {
  try {
    const { stats } = await api('/stats');
    $('#heroScans').textContent = fmt(stats.scans);
    $('#heroVerified').textContent = fmt(stats.verifications);
    try {
      const { products } = await api('/products?sort=trust');
      if (products?.[0]?.pin) $('#tryPin').textContent = products[0].pin;
    } catch { /* keep the fallback PIN shown in HTML */ }
    $$('.stat-num').forEach((el) => {
      if (el.dataset.count === '12847') el.dataset.count = stats.scans;
      if (el.dataset.count === '9234') el.dataset.count = stats.verifications;
    });
  } catch { /* landing still works with seeded numbers */ }
}

function initReveal() {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('visible');
      if (e.target.classList.contains('stat-num')) countUp(e.target);
      io.unobserve(e.target);
    });
  }, { threshold: 0.12 });
  $$('.reveal, .stat-num').forEach((el) => io.observe(el));
}

function countUp(el) {
  const target = Number(el.dataset.count || 0);
  const suffix = el.dataset.suffix || '';
  const dur = 1400;
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / dur);
    const ease = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(Math.round(target * ease)) + suffix;
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ---------------- wiring ---------------- */
function wire() {
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-close-modal]')) { closeModal(); return; }
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (action === 'launch') { setView('dashboard'); return; }
    if (action === 'verify') { setView('verify'); return; }
    const scroll = e.target.closest('[data-scroll]');
    if (scroll) { e.preventDefault(); goSection(scroll.getAttribute('href').slice(1)); }
    const link = e.target.closest('[data-link]');
    if (link) { e.preventDefault(); setView(link.dataset.link); }
  });

  $('#navVerify').addEventListener('click', () => setView('verify'));
  $('#navLaunch').addEventListener('click', () => setView('dashboard'));
  $('#navMenu').addEventListener('click', () => $('#navLinks').classList.toggle('open'));
  $('#dashNew').addEventListener('click', openRegister);
  $('#dashSignIn').addEventListener('click', () => openAuth('login'));
  $('#dashExplore').addEventListener('click', () => {
    $('#catalogWrap').scrollIntoView({ behavior: 'smooth' });
  });
  $('#productBack').addEventListener('click', () => setView('dashboard'));
  $('#verifyBtn').addEventListener('click', doVerify);
  $('#verifyInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') doVerify(); });
  $('#tryPin').addEventListener('click', () => {
    const pin = state.catalog[0]?.pin || 'PP-4A2F-9C71';
    $('#verifyInput').value = pin;
    doVerify();
  });
  $('#dashSearch').addEventListener('input', (e) => {
    state.search = e.target.value.trim();
    renderGrid('#productGrid', filteredMine(), 'No products match your search.');
  });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
}

/* ---------------- boot ---------------- */
async function boot() {
  initScene($('#heroCanvas'));
  wire();
  initReveal();
  await Promise.all([restoreSession(), loadStats()]);
  if (state.view === 'home' && state.token) {
    // keep landing as default; dashboard loads when user launches
  }
  const pin = new URLSearchParams(location.search).get('pin');
  if (pin) {
    setView('verify');
    $('#verifyInput').value = pin.toUpperCase();
    doVerify();
  }
}

boot();
