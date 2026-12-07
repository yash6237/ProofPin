import * as THREE from 'three';

/**
 * Hero 3D scene — a floating "product passport" tag orbiting a verified core.
 * Built with raw Three.js primitives, no external models or textures.
 */
export function initScene(canvas) {
  if (!canvas) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch {
    canvas.style.display = 'none';
    const orb = document.createElement('div');
    orb.style.cssText = 'position:absolute;inset:22%;border-radius:50%;border:1px solid #c8f45c;box-shadow:0 0 90px rgba(200,244,92,.25),inset 0 0 60px rgba(200,244,92,.1);animation:spin 18s linear infinite';
    canvas.parentElement.appendChild(orb);
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0, 7.4);

  const root = new THREE.Group();
  scene.add(root);

  // -------- lights --------
  scene.add(new THREE.AmbientLight(0xffffff, 0.75));
  const key = new THREE.DirectionalLight(0xc8f45c, 2.6);
  key.position.set(3.5, 4.5, 5);
  scene.add(key);
  const ember = new THREE.PointLight(0xff8b52, 22, 14);
  ember.position.set(-3.5, -1.5, 3.5);
  scene.add(ember);
  const cyan = new THREE.PointLight(0x66e0d0, 16, 12);
  cyan.position.set(2.5, -3, -2);
  scene.add(cyan);

  // -------- verified core --------
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.22, 1),
    new THREE.MeshPhysicalMaterial({
      color: 0x12251d, metalness: 0.45, roughness: 0.16,
      transmission: 0.42, thickness: 1.4, ior: 1.45,
      iridescence: 1, iridescenceIOR: 1.7,
      clearcoat: 1, clearcoatRoughness: 0.12,
      emissive: 0x0d3119, emissiveIntensity: 0.45
    })
  );
  core.position.z = -0.75;
  root.add(core);

  const inner = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.82, 0)),
    new THREE.LineBasicMaterial({ color: 0xc8f45c, transparent: true, opacity: 0.5 })
  );
  inner.position.z = -0.75;
  root.add(inner);

  const cage = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.72, 1)),
    new THREE.LineBasicMaterial({ color: 0xc8f45c, transparent: true, opacity: 0.16 })
  );
  cage.position.z = -0.75;
  root.add(cage);

  // -------- orbital rings --------
  const ringA = new THREE.Mesh(
    new THREE.TorusGeometry(2.05, 0.011, 8, 140),
    new THREE.MeshBasicMaterial({ color: 0xc8f45c, transparent: true, opacity: 0.55 })
  );
  ringA.rotation.set(1.15, 0.35, 0);
  root.add(ringA);

  const ringB = new THREE.Mesh(
    new THREE.TorusGeometry(2.35, 0.008, 8, 140),
    new THREE.MeshBasicMaterial({ color: 0xff8b52, transparent: true, opacity: 0.4 })
  );
  ringB.rotation.set(0.35, 1.05, 0.6);
  root.add(ringB);

  const ringC = new THREE.Mesh(
    new THREE.TorusGeometry(1.62, 0.014, 8, 120, Math.PI * 1.25),
    new THREE.MeshBasicMaterial({ color: 0x66e0d0, transparent: true, opacity: 0.45 })
  );
  ringC.rotation.set(-0.8, 0.5, 0.2);
  root.add(ringC);

  // -------- QR-ish canvas texture --------
  function makeQrTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = '#0a1410';
    x.fillRect(0, 0, 256, 256);
    const n = 21, cell = 256 / n;
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const inFinder = (i, j) =>
      (i < 7 && j < 7) || (i > n - 8 && j < 7) || (i < 7 && j > n - 8);
    const finder = (i, j) => {
      const ox = i < 7 ? i : i - (n - 7);
      const oy = j < 7 ? j : j - (n - 7);
      if (ox === 0 || ox === 6 || oy === 0 || oy === 6) return true;
      return ox >= 2 && ox <= 4 && oy >= 2 && oy <= 4;
    };
    x.fillStyle = '#d6ff86';
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const on = inFinder(i, j) ? finder(i, j) : rnd() > 0.52;
        if (on) x.fillRect(i * cell, j * cell, cell - 0.6, cell - 0.6);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return tex;
  }

  // -------- passport tag (rounded extruded shape) --------
  function roundedShape(w, h, r) {
    const s = new THREE.Shape();
    const x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }

  const tagGroup = new THREE.Group();
  const tagGeo = new THREE.ExtrudeGeometry(roundedShape(2.5, 1.6, 0.16), {
    depth: 0.09, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.035, bevelSegments: 3, curveSegments: 12
  });
  const tag = new THREE.Mesh(tagGeo, new THREE.MeshPhysicalMaterial({
    color: 0x101d22, metalness: 0.6, roughness: 0.28,
    clearcoat: 0.9, clearcoatRoughness: 0.2,
    emissive: 0x0a1c14, emissiveIntensity: 0.5
  }));
  tagGroup.add(tag);

  const qr = new THREE.Mesh(
    new THREE.PlaneGeometry(0.82, 0.82),
    new THREE.MeshBasicMaterial({ map: makeQrTexture(), transparent: true })
  );
  qr.position.set(-0.72, -0.05, 0.13);
  tagGroup.add(qr);

  const lineMat = new THREE.MeshBasicMaterial({ color: 0xc8f45c });
  const bar1 = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.045), lineMat);
  bar1.position.set(0.48, 0.44, 0.13);
  tagGroup.add(bar1);
  const bar2 = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.028), new THREE.MeshBasicMaterial({ color: 0xff8b52 }));
  bar2.position.set(0.34, 0.27, 0.13);
  tagGroup.add(bar2);
  const bar3 = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.018), new THREE.MeshBasicMaterial({ color: 0x5f7f75 }));
  bar3.position.set(0.22, -0.12, 0.13);
  tagGroup.add(bar3);
  const bar4 = bar3.clone();
  bar4.position.y = -0.33;
  bar4.scale.x = 0.75;
  tagGroup.add(bar4);

  // small status LED
  const led = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xc8f45c })
  );
  led.position.set(0.98, 0.46, 0.14);
  tagGroup.add(led);

  tagGroup.position.set(0.05, -0.05, 1.35);
  tagGroup.rotation.set(-0.08, -0.28, 0.035);
  root.add(tagGroup);

  // -------- floating shards --------
  const shards = [];
  const shardGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(shardGeo, new THREE.MeshBasicMaterial({
      color: i % 3 === 0 ? 0xff8b52 : 0xc8f45c, transparent: true, opacity: 0.7
    }));
    const a = (i / 9) * Math.PI * 2;
    m.userData = { a, r: 2.5 + (i % 3) * 0.35, y: Math.sin(i * 2.1) * 0.9, s: 0.6 + (i % 4) * 0.22 };
    m.scale.setScalar(m.userData.s);
    root.add(m);
    shards.push(m);
  }

  // -------- dust particles --------
  const pCount = 420;
  const pos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    const r = 2.4 + Math.random() * 2.6;
    const t = Math.random() * Math.PI * 2;
    const p = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(p) * Math.cos(t);
    pos[i * 3 + 1] = r * Math.sin(p) * Math.sin(t) * 0.75;
    pos[i * 3 + 2] = r * Math.cos(p);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: 0xc8f45c, size: 0.022, transparent: true, opacity: 0.55, sizeAttenuation: true
  }));
  scene.add(dust);

  // -------- interaction --------
  const mouse = { x: 0, y: 0 };
  const target = { x: 0, y: 0 };
  let dragging = false, lastX = 0, lastY = 0, spin = 0.0032;

  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    target.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    target.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    if (dragging) {
      root.rotation.y += (e.clientX - lastX) * 0.006;
      root.rotation.x += (e.clientY - lastY) * 0.004;
      lastX = e.clientX; lastY = e.clientY;
      spin = 0.0006;
    }
  });
  canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointerup', () => { dragging = false; });
  canvas.addEventListener('pointerleave', () => { dragging = false; target.x = 0; target.y = 0; });

  // -------- resize --------
  function resize() {
    const w = canvas.clientWidth || canvas.parentElement.clientWidth;
    const h = canvas.clientHeight || canvas.parentElement.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas.parentElement);
  resize();

  // -------- loop --------
  const clock = new THREE.Clock();
  let visible = true;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.01 });
  io.observe(canvas);

  function animate() {
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();
    if (!visible) return;

    spin += (0.0032 - spin) * 0.01;
    if (!dragging) root.rotation.y += spin;
    mouse.x += (target.x - mouse.x) * 0.045;
    mouse.y += (target.y - mouse.y) * 0.045;

    core.rotation.x = t * 0.12;
    core.rotation.y = t * 0.18;
    core.scale.setScalar(1 + Math.sin(t * 1.35) * 0.018);
    inner.rotation.x = -t * 0.22;
    inner.rotation.z = t * 0.1;
    cage.rotation.y = -t * 0.1;

    ringA.rotation.z = t * 0.16;
    ringB.rotation.x = 0.35 + t * 0.11;
    ringB.rotation.y = 1.05 - t * 0.08;
    ringC.rotation.z = 0.2 - t * 0.22;

    tagGroup.position.y = -0.05 + Math.sin(t * 1.1) * 0.07;
    tagGroup.rotation.y = -0.28 + Math.sin(t * 0.7) * 0.12;
    led.scale.setScalar(1 + Math.sin(t * 4) * 0.25);

    shards.forEach((m, i) => {
      const d = m.userData;
      const a = d.a + t * 0.18 * (i % 2 ? 1 : -1);
      m.position.set(Math.cos(a) * d.r, d.y + Math.sin(t + i) * 0.16, Math.sin(a) * d.r);
      m.rotation.x += 0.01; m.rotation.y += 0.008;
    });

    dust.rotation.y = t * 0.012;
    camera.position.x += (mouse.x * 0.55 - camera.position.x) * 0.04;
    camera.position.y += (-mouse.y * 0.38 - camera.position.y) * 0.04;
    camera.lookAt(0, 0, 0);

    renderer.render(scene, camera);
  }
  animate();
}
