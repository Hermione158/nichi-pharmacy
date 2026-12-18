import * as THREE from "three";

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const lerp = (a, b, t) => a + (b - a) * t;

function hasWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

function radial(ctx, x, y, r0, r1, stops) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach(([offset, color]) => g.addColorStop(offset, color));
  ctx.fillStyle = g;
  ctx.fillRect(x - r1, y - r1, r1 * 2, r1 * 2);
}

/* Procedural studio environment with softboxes for glass reflections */
function makeEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");

  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, "#1a5245");
  bg.addColorStop(0.42, "#082f27");
  bg.addColorStop(1, "#020f0c");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  radial(ctx, 250, 96, 12, 250, [
    [0, "rgba(244,255,250,1)"],
    [0.35, "rgba(220,255,242,0.72)"],
    [1, "rgba(220,255,242,0)"],
  ]);
  radial(ctx, 500, 44, 4, 100, [
    [0, "rgba(255,255,255,1)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  radial(ctx, 840, 190, 8, 260, [
    [0, "rgba(16,185,129,0.98)"],
    [0.5, "rgba(5,150,105,0.5)"],
    [1, "rgba(5,150,105,0)"],
  ]);
  radial(ctx, 110, 305, 8, 230, [
    [0, "rgba(20,184,166,0.86)"],
    [1, "rgba(20,184,166,0)"],
  ]);
  radial(ctx, 555, 420, 8, 210, [
    [0, "rgba(190,255,236,0.62)"],
    [1, "rgba(190,255,236,0)"],
  ]);

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const target = pmrem.fromEquirectangular(tex);
  tex.dispose();
  pmrem.dispose();
  return target;
}

function makeGlowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(256, 256, 10, 256, 256, 250);
  g.addColorStop(0, "rgba(16,185,129,0.55)");
  g.addColorStop(0.42, "rgba(13,148,136,0.22)");
  g.addColorStop(1, "rgba(13,148,136,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* Wraparound clinical label drawn into a texture */
function makeLabelTexture(renderer) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 448;
  const ctx = canvas.getContext("2d");
  const pine = "#052e26";
  const emerald = "#059669";

  const bg = ctx.createLinearGradient(0, 0, 1024, 448);
  bg.addColorStop(0, "#f7fdfa");
  bg.addColorStop(0.55, "#eef9f4");
  bg.addColorStop(1, "#dcf5ea");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 448);

  // Soft emerald wash on the right edge
  radial(ctx, 930, 230, 10, 300, [
    [0, "rgba(167,243,208,0.55)"],
    [1, "rgba(167,243,208,0)"],
  ]);

  // Pine bands top and bottom
  ctx.fillStyle = pine;
  ctx.fillRect(0, 0, 1024, 52);
  ctx.fillRect(0, 396, 1024, 52);

  ctx.fillStyle = "#a7f3d0";
  ctx.font = "700 21px 'Plus Jakarta Sans', 'Inter', Arial, sans-serif";
  ctx.textBaseline = "middle";
  if ("letterSpacing" in ctx) ctx.letterSpacing = "3px";
  ctx.fillText("PHARMACY INVENTORY PRO", 64, 28);
  ctx.fillText("LIVE-VERIFIED DISPENSING", 656, 422);
  if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";

  // Clinical cross emblem
  const x = 66;
  const y = 142;
  ctx.fillStyle = emerald;
  ctx.beginPath();
  ctx.roundRect(x, y, 132, 132, 34);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(x + 36, y + 54, 60, 24, 8);
  ctx.roundRect(x + 54, y + 36, 24, 60, 8);
  ctx.fill();

  // Product name
  ctx.fillStyle = pine;
  ctx.font = "800 58px 'Plus Jakarta Sans', 'Inter', Arial, sans-serif";
  ctx.fillText("Electrolyte", 232, 184);
  ctx.fillText("Concentrate", 232, 244);

  ctx.fillStyle = "#3b5b52";
  ctx.font = "500 25px 'Inter', Arial, sans-serif";
  ctx.fillText("Oral solution · 500 mg / 5 mL", 232, 300);

  ctx.fillStyle = emerald;
  ctx.font = "700 22px 'Inter', Arial, sans-serif";
  ctx.fillText("30-day supply", 232, 344);
  ctx.fillStyle = "#5b726b";
  ctx.font = "500 21px 'Inter', Arial, sans-serif";
  ctx.fillText("Shake well · Store below 25°C", 472, 344);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

function buildBottle(renderer) {
  const group = new THREE.Group();

  // Translucent apothecary bottle
  const profile = [
    [0.0, -1.82],
    [0.62, -1.82],
    [0.94, -1.74],
    [1.08, -1.5],
    [1.08, 0.42],
    [1.03, 0.68],
    [0.86, 0.92],
    [0.6, 1.08],
    [0.48, 1.24],
    [0.48, 1.55],
    [0.6, 1.62],
    [0.6, 1.76],
    [0.0, 1.78],
  ].map(([px, py]) => new THREE.Vector2(px, py));

  const glassGeo = new THREE.LatheGeometry(profile, 96);
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4fffb,
    metalness: 0,
    roughness: 0.08,
    transmission: 1,
    thickness: 1.15,
    ior: 1.45,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    attenuationColor: new THREE.Color(0x059669),
    attenuationDistance: 2.8,
    envMapIntensity: 1.3,
    specularIntensity: 1.0,
  });
  const glass = new THREE.Mesh(glassGeo, glassMat);
  glass.renderOrder = 2;
  group.add(glass);

  // Bright emerald inner liquid / glow core
  const liquidProfile = [
    [0.0, -1.48],
    [0.64, -1.48],
    [0.87, -1.4],
    [0.95, -1.2],
    [0.95, 0.3],
    [0.9, 0.5],
    [0.7, 0.62],
    [0.4, 0.68],
    [0.0, 0.68],
  ].map(([px, py]) => new THREE.Vector2(px, py));
  const liquidGeo = new THREE.LatheGeometry(liquidProfile, 72);
  const liquidMat = new THREE.MeshPhysicalMaterial({
    color: 0x059669,
    emissive: new THREE.Color(0x10b981),
    emissiveIntensity: 0.65,
    roughness: 0.18,
    metalness: 0,
    transmission: 0.3,
    thickness: 0.9,
    ior: 1.33,
    attenuationColor: new THREE.Color(0x047857),
    attenuationDistance: 1.6,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    envMapIntensity: 0.9,
  });
  const liquid = new THREE.Mesh(liquidGeo, liquidMat);
  liquid.renderOrder = 1;
  group.add(liquid);

  // Label wrapped across the front arc of the bottle
  const arc = Math.PI * 1.18;
  const labelGeo = new THREE.CylinderGeometry(
    1.092,
    1.092,
    0.98,
    96,
    1,
    true,
    -arc / 2,
    arc
  );
  const labelMat = new THREE.MeshPhysicalMaterial({
    map: makeLabelTexture(renderer),
    roughness: 0.5,
    metalness: 0,
    clearcoat: 0.25,
    clearcoatRoughness: 0.35,
    envMapIntensity: 0.7,
  });
  const label = new THREE.Mesh(labelGeo, labelMat);
  label.position.y = -0.24;
  label.renderOrder = 3;
  group.add(label);

  // Brushed metal cap assembly
  const metalMat = new THREE.MeshPhysicalMaterial({
    color: 0xdce8e3,
    metalness: 0.94,
    roughness: 0.27,
    clearcoat: 0.45,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.35,
  });
  const capGeo = new THREE.CylinderGeometry(0.64, 0.68, 0.46, 64);
  const cap = new THREE.Mesh(capGeo, metalMat);
  cap.position.y = 1.99;
  group.add(cap);

  const capTopGeo = new THREE.CylinderGeometry(0.55, 0.635, 0.09, 64);
  const capTop = new THREE.Mesh(capTopGeo, metalMat);
  capTop.position.y = 2.265;
  group.add(capTop);

  const ribGeo = new THREE.BoxGeometry(0.024, 0.38, 0.026);
  const ribs = new THREE.Group();
  for (let i = 0; i < 36; i += 1) {
    const angle = (i / 36) * Math.PI * 2;
    const rib = new THREE.Mesh(ribGeo, metalMat);
    rib.position.set(Math.sin(angle) * 0.665, 2.0, Math.cos(angle) * 0.665);
    rib.rotation.y = angle;
    ribs.add(rib);
  }
  group.add(ribs);

  const bandMat = new THREE.MeshPhysicalMaterial({
    color: 0x059669,
    emissive: new THREE.Color(0x10b981),
    emissiveIntensity: 0.25,
    metalness: 0.55,
    roughness: 0.24,
    clearcoat: 0.8,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.1,
  });
  const bandGeo = new THREE.CylinderGeometry(0.685, 0.685, 0.065, 64, 1, true);
  const band = new THREE.Mesh(bandGeo, bandMat);
  band.position.y = 1.79;
  group.add(band);

  return group;
}

function capsuleHalfMaterials(topColor, bottomColor, emissiveTop, emissiveBottom) {
  const shared = {
    roughness: 0.11,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    ior: 1.45,
    envMapIntensity: 1.15,
  };
  return {
    top: new THREE.MeshPhysicalMaterial({
      ...shared,
      color: topColor,
      emissive: new THREE.Color(emissiveTop),
      emissiveIntensity: 0.22,
      transmission: 0.1,
      thickness: 0.4,
    }),
    bottom: new THREE.MeshPhysicalMaterial({
      ...shared,
      color: bottomColor,
      emissive: new THREE.Color(emissiveBottom),
      emissiveIntensity: 0.05,
      transmission: 0.28,
      thickness: 0.42,
      attenuationColor: new THREE.Color(0x86efac),
      attenuationDistance: 1.2,
    }),
  };
}

function buildCapsule(topColor, bottomColor, emissiveTop, emissiveBottom) {
  const group = new THREE.Group();
  const radius = 0.27;
  const half = 0.34;
  const { top, bottom } = capsuleHalfMaterials(
    topColor,
    bottomColor,
    emissiveTop,
    emissiveBottom
  );

  const topDome = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2),
    top
  );
  topDome.position.y = half;

  const topBody = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, half, 40, 1, true),
    top
  );
  topBody.position.y = half / 2;

  const bottomDome = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 40, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    bottom
  );
  bottomDome.position.y = -half;

  const bottomBody = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, half, 40, 1, true),
    bottom
  );
  bottomBody.position.y = -half / 2;

  const seam = new THREE.Mesh(
    new THREE.TorusGeometry(radius + 0.003, 0.012, 10, 56),
    new THREE.MeshPhysicalMaterial({
      color: 0xf0fdf9,
      roughness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      transmission: 0.45,
      thickness: 0.08,
      ior: 1.45,
      envMapIntensity: 1.1,
    })
  );
  seam.rotation.x = Math.PI / 2;

  group.add(topDome, topBody, bottomDome, bottomBody, seam);
  return group;
}

function buildOrbits() {
  const group = new THREE.Group();
  const orbiters = [];
  const sphereGeo = new THREE.SphereGeometry(1, 20, 14);
  const colors = [0x10b981, 0x34d399, 0x22d3ee, 0xa7f3d0, 0x059669, 0x2dd4bf];

  for (let i = 0; i < 16; i += 1) {
    const material = new THREE.MeshBasicMaterial({
      color: colors[i % colors.length],
      transparent: true,
      opacity: 0.55 + (i % 4) * 0.1,
    });
    material.toneMapped = false;
    const mesh = new THREE.Mesh(sphereGeo, material);
    const size = 0.026 + (i % 5) * 0.009;
    mesh.scale.setScalar(size);
    group.add(mesh);

    orbiters.push({
      mesh,
      radius: 1.55 + (i % 4) * 0.24 + (i / 16) * 0.25,
      speed: (0.16 + (i % 3) * 0.05) * (i % 2 === 0 ? 1 : -1),
      phase: (i / 16) * Math.PI * 2 + (i % 3) * 0.5,
      baseY: -0.95 + (i / 16) * 2.2,
      yAmp: 0.18 + (i % 4) * 0.05,
      zScale: 0.62 + (i % 3) * 0.06,
    });
  }

  // Faint orbital rings add depth without competing with the bottle
  const ringMatA = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.16,
  });
  ringMatA.toneMapped = false;
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.007, 8, 160), ringMatA);
  ringA.rotation.x = Math.PI / 2;
  ringA.rotation.z = 0.16;
  ringA.position.y = 0.42;
  group.add(ringA);

  const ringMatB = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.1,
  });
  ringMatB.toneMapped = false;
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(2.22, 0.006, 8, 160), ringMatB);
  ringB.rotation.x = Math.PI / 2;
  ringB.rotation.z = -0.24;
  ringB.position.y = -0.58;
  group.add(ringB);

  group.rotation.x = 0.16;
  return { group, orbiters };
}

export function initPharmacyScene(mount, { reducedMotion = false } = {}) {
  if (!mount) return null;
  const stage = mount.parentElement;
  const fallback = stage?.querySelector("[data-scene-fallback]");

  const showFallback = () => {
    mount.classList.add("is-hidden");
    if (fallback) fallback.hidden = false;
    stage?.classList.add("is-fallback");
  };

  if (!hasWebGL()) {
    showFallback();
    return null;
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
  } catch {
    showFallback();
    return null;
  }

  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  if ("transmissionResolutionScale" in renderer) {
    renderer.transmissionResolutionScale = window.innerWidth < 768 ? 0.5 : 0.75;
  }

  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.tabIndex = -1;
  mount.appendChild(canvas);
  mount.dataset.scene = "ready";

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  const envTarget = makeEnvironment(renderer);
  scene.environment = envTarget.texture;

  /* Lighting: hemisphere fill, cool key, emerald rim, teal kicker */
  const hemi = new THREE.HemisphereLight(0xe8fff7, 0x052e26, 1.05);
  const key = new THREE.DirectionalLight(0xf1fffa, 3.3);
  key.position.set(4.5, 6, 6);
  const rim = new THREE.PointLight(0x10b981, 60, 16, 1.8);
  rim.position.set(-3.6, 2.0, -2.8);
  const kicker = new THREE.PointLight(0x2dd4bf, 26, 12, 1.8);
  kicker.position.set(3.8, -1.8, 2.6);
  const innerGlow = new THREE.PointLight(0x10b981, 3.2, 4, 2);
  innerGlow.position.set(0, 0.15, 0.6);
  scene.add(hemi, key, rim, kicker, innerGlow);

  const tiltRig = new THREE.Group();
  const floatRig = new THREE.Group();
  scene.add(tiltRig);
  tiltRig.add(floatRig);

  const bottle = buildBottle(renderer);
  const baseBottleRotY = -0.3;
  bottle.rotation.y = baseBottleRotY;
  floatRig.add(bottle);

  const capsuleOne = buildCapsule(0x10b981, 0xf0fdf9, 0x10b981, 0x34d399);
  capsuleOne.position.set(1.55, 1.18, 0.62);
  capsuleOne.rotation.set(0.28, -0.3, -0.56);
  capsuleOne.scale.setScalar(0.95);
  floatRig.add(capsuleOne);

  const capsuleTwo = buildCapsule(0x0d9488, 0xecfdf5, 0x2dd4bf, 0x34d399);
  capsuleTwo.position.set(-1.42, -1.06, 0.32);
  capsuleTwo.rotation.set(-0.2, 0.4, 0.86);
  capsuleTwo.scale.setScalar(0.66);
  floatRig.add(capsuleTwo);

  const { group: orbitGroup, orbiters } = buildOrbits();
  floatRig.add(orbitGroup);

  // Soft radial glow as a camera-facing sprite so it never shows plane edges
  const glowTexture = makeGlowTexture();
  const glowMat = new THREE.SpriteMaterial({
    map: glowTexture,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  glowMat.toneMapped = false;
  const glowSprite = new THREE.Sprite(glowMat);
  glowSprite.scale.set(6.4, 6.4, 1);
  glowSprite.position.set(0, -1.55, -0.8);
  glowSprite.renderOrder = -1;
  scene.add(glowSprite);

  /* State */
  let width = 1;
  let height = 1;
  let baseCameraZ = 9.3;
  const target = { x: 0, y: 0 };
  const pointer = { x: 0, y: 0 };
  let scrollTarget = 0;
  let scrollSmooth = 0;
  let time = 0;
  let last = performance.now();
  let raf = 0;
  let inView = true;
  let disposed = false;

  const updateCamera = (progress) => {
    camera.position.set(0.02 * progress, 0.24 + progress * 0.34, baseCameraZ - progress * 1.02);
    camera.lookAt(0, 0.06 + progress * 0.1, 0);
  };

  const renderFrame = (delta) => {
    time += delta;
    scrollSmooth = lerp(scrollSmooth, scrollTarget, 1 - Math.exp(-delta * 5.5));
    pointer.x = lerp(pointer.x, target.x, 1 - Math.exp(-delta * 4.2));
    pointer.y = lerp(pointer.y, target.y, 1 - Math.exp(-delta * 4.2));

    const s = scrollSmooth;
    const idle = time;

    // Gentle buoyancy
    floatRig.position.y = Math.sin(idle * 0.82) * 0.08;
    floatRig.rotation.z = Math.sin(idle * 0.46) * 0.016;

    // Mouse-tracking parallax tilt
    tiltRig.rotation.y = pointer.x * 0.26;
    tiltRig.rotation.x = -pointer.y * 0.11;
    tiltRig.position.y = -pointer.y * 0.05;

    // Scroll-linked bottle rotation + camera dolly
    bottle.rotation.y = baseBottleRotY + s * 1.05 + Math.sin(idle * 0.32) * 0.055;
    bottle.rotation.z = Math.sin(idle * 0.55) * 0.014;

    // Capsule drift
    capsuleOne.position.y = 1.18 + Math.sin(idle * 1.05 + 0.4) * 0.12;
    capsuleOne.position.x = 1.55 - s * 0.2;
    capsuleOne.rotation.z = -0.56 + Math.sin(idle * 0.52) * 0.16;
    capsuleOne.rotation.y = -0.3 + idle * 0.14;

    capsuleTwo.position.y = -1.06 + Math.sin(idle * 0.9 + 2.1) * 0.1;
    capsuleTwo.position.x = -1.42 + s * 0.16;
    capsuleTwo.rotation.z = 0.86 - Math.sin(idle * 0.48 + 0.8) * 0.14;
    capsuleTwo.rotation.y = 0.4 - idle * 0.11;

    // Orbiting micro-spheres
    orbitGroup.rotation.y = s * 0.5 + Math.sin(idle * 0.2) * 0.08;
    for (let i = 0; i < orbiters.length; i += 1) {
      const o = orbiters[i];
      const a = o.phase + idle * o.speed;
      o.mesh.position.set(
        Math.cos(a) * o.radius,
        o.baseY + Math.sin(a * 1.3 + o.phase) * o.yAmp + Math.sin(idle * 0.7 + i) * 0.04,
        Math.sin(a) * o.radius * o.zScale
      );
    }

    updateCamera(s);
    renderer.render(scene, camera);
  };

  const tick = (now) => {
    if (disposed) return;
    raf = requestAnimationFrame(tick);
    if (!inView || document.hidden) {
      last = now;
      return;
    }
    const delta = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    renderFrame(delta);
  };

  const resize = () => {
    if (disposed) return;
    const rect = mount.getBoundingClientRect();
    const nextW = Math.max(1, Math.round(rect.width));
    const nextH = Math.max(1, Math.round(rect.height));
    if (nextW === width && nextH === height && width > 1) return;
    width = nextW;
    height = nextH;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    baseCameraZ = Math.max(9.25, 8.95 / Math.max(0.55, camera.aspect));
    camera.updateProjectionMatrix();
    if (reducedMotion) {
      updateCamera(0);
      renderer.render(scene, camera);
    }
  };

  const onPointerMove = (event) => {
    if (event.pointerType === "touch") return;
    target.x = clamp((event.clientX / window.innerWidth - 0.5) * 2, -1, 1);
    target.y = clamp((event.clientY / window.innerHeight - 0.5) * 2, -1, 1);
  };

  const onContextLost = (event) => {
    event.preventDefault();
    if (raf) cancelAnimationFrame(raf);
    showFallback();
  };

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(mount);

  const visibilityObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        inView = entry.isIntersecting;
        if (inView && reducedMotion) {
          updateCamera(0);
          renderer.render(scene, camera);
        }
      });
    },
    { threshold: 0.01 }
  );
  visibilityObserver.observe(mount);

  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("resize", resize, { passive: true });
  canvas.addEventListener("webglcontextlost", onContextLost);

  resize();
  updateCamera(0);
  renderer.render(scene, camera);

  if (!reducedMotion) {
    raf = requestAnimationFrame(tick);
  }

  return {
    supported: true,
    setProgress(value) {
      scrollTarget = clamp(Number(value) || 0, 0, 1);
    },
    resize,
    dispose() {
      if (disposed) return;
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("webglcontextlost", onContextLost);

      scene.environment = null;
      envTarget.dispose();
      scene.traverse((object) => {
        if (!object.isMesh && !object.isSprite) return;
        object.geometry?.dispose();
        const materials = Array.isArray(object.material)
          ? object.material
          : [object.material];
        materials.forEach((material) => {
          if (!material) return;
          Object.values(material).forEach((value) => {
            if (value && value.isTexture) value.dispose();
          });
          material.dispose();
        });
      });
      scene.clear();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
