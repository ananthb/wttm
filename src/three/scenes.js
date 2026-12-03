import * as THREE from "three";
import * as util from "./util.js";

const {
  GREEN,
  RED,
  CYAN,
  ACCENTS,
  FLOOR_Y,
  box,
  cyl,
  layoutCategory,
  portalSignTexture,
  rainTexture,
  asphaltTexture,
  asphaltRoughnessTexture,
  plateTexture,
  plateBumpTexture,
  panelTexture,
  brickTexture,
  brickBumpTexture,
  plasterTexture,
  stoneTexture,
  stoneBumpTexture,
  woodTexture,
  woodBumpTexture,
  gridTexture,
  marbleTexture,
  rugTexture,
  softParticleTexture,
  rainStreakTexture,
} = util;

// One scene per group, joined end-to-end along -Z. Each room spans local
// z in [-28, +8] (total length SPACING = 36), with its exit portal at z = BACK (-28).
const SPACING = 36;
const FIRST_Z = 6;
const CARD_X = 8;
const CARD_LOCAL_Z = -9;
const ROOM_FRONT = 8;
const BACK = -28;
const ROOM_HALF_W = 18;

const CATEGORY_THEME = {
  apps: "street",
  media: "lobby",
  websites: "construct",
  platform: "ship",
  homeassistant: "oracle",
  build: "keymaker",
};

const THEME_ORDER = ["street", "construct", "keymaker", "oracle", "lobby", "ship"];

export const THEME_ATMOS = {
  street: {
    background: 0x030812,
    fogColor: 0x050d1a,
    fogDensity: 0.022,
    ambientColor: 0x20354f,
    ambientIntensity: 1.3,
    hemiSky: 0x4b74a8,
    hemiGround: 0x090f17,
    hemiIntensity: 0.85,
    accent: 0x6cf0ff,
  },
  construct: {
    background: 0xf1f5f2,
    fogColor: 0xf1f5f2,
    fogDensity: 0.021,
    ambientColor: 0xffffff,
    ambientIntensity: 2.15,
    hemiSky: 0xffffff,
    hemiGround: 0xdce4df,
    hemiIntensity: 1.05,
    accent: 0x4dff9e,
  },
  lobby: {
    background: 0x131820,
    fogColor: 0x171d26,
    fogDensity: 0.017,
    ambientColor: 0x7e8fa8,
    ambientIntensity: 1.4,
    hemiSky: 0xd8e6ff,
    hemiGround: 0x2c261f,
    hemiIntensity: 0.9,
    accent: 0xffd27d,
  },
  ship: {
    background: 0x050c0b,
    fogColor: 0x06110e,
    fogDensity: 0.024,
    ambientColor: 0x1f3d33,
    ambientIntensity: 1.2,
    hemiSky: 0x3b6d5c,
    hemiGround: 0x070d0a,
    hemiIntensity: 0.75,
    accent: 0x4dff9e,
  },
  oracle: {
    background: 0x181009,
    fogColor: 0x22160c,
    fogDensity: 0.019,
    ambientColor: 0x6f4e32,
    ambientIntensity: 1.4,
    hemiSky: 0xffd7a3,
    hemiGround: 0x2b1c11,
    hemiIntensity: 0.85,
    accent: 0xffb35c,
  },
  keymaker: {
    background: 0x140e06,
    fogColor: 0x1c1308,
    fogDensity: 0.021,
    ambientColor: 0x614623,
    ambientIntensity: 1.3,
    hemiSky: 0xffcf87,
    hemiGround: 0x1c1309,
    hemiIntensity: 0.8,
    accent: 0xd9b26a,
  },
};

function point(color, intensity, distance, x, y, z) {
  const light = new THREE.PointLight(color, intensity, distance);
  light.position.set(x, y, z);
  return light;
}

function solid(cols, cx, cz, hx, hz) {
  if (cols) cols.push({ x0: cx - hx, x1: cx + hx, z0: cz - hz, z1: cz + hz });
}

function makeProp(group, id, label, text, highlightMats = []) {
  group.userData = {
    kind: "prop",
    id,
    label,
    text,
    baseY: group.position.y,
    highlightMats,
  };
  return group;
}

function floorPatch(
  map,
  {
    x = 0,
    z = -10,
    w = 40,
    d = 36,
    color = 0xffffff,
    roughness = 0.9,
    metalness = 0.05,
    bumpMap = null,
    bumpScale = 0.03,
    roughnessMap = null,
  } = {}
) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshStandardMaterial({
      map,
      color,
      roughness,
      metalness,
      bumpMap,
      bumpScale,
      roughnessMap,
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, FLOOR_Y, z);
  return mesh;
}

function sideWalls(map, { x = ROOM_HALF_W, h = 11.5, d = 36, color = 0xffffff, bumpMap = null, bumpScale = 0.04 } = {}) {
  const group = new THREE.Group();
  for (const sx of [-x, x]) {
    const w = box(0.6, h, d, color, { map, bumpMap, bumpScale });
    w.position.set(sx, FLOOR_Y + h / 2, -10);
    group.add(w);
  }
  return group;
}

function ceilingSlab(map, { w = 36.6, d = 36, y = 9.2, color = 0xffffff, roughness = 0.85, metalness = 0.1 } = {}) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshStandardMaterial({ map, color, roughness, metalness, side: THREE.FrontSide })
  );
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(0, y, -10);
  return mesh;
}

// Architectural portal doorway connecting rooms, with side wall panels, an upper
// lintel panel, framed jambs, glowing inner accent trim, and an overhead room plaque.
function portalArchway({
  z = BACK,
  width = 36.6,
  height = 11.5,
  map = null,
  bumpMap = null,
  color = 0xffffff,
  frameColor = 0x1a222b,
  accent = GREEN,
  nextLabel = "NEXT",
  eyebrow = "NEXT SECTOR",
  cols = null,
  solidify = true,
}) {
  const group = new THREE.Group();
  const gap = 6.4;
  const portalH = 5.4;
  const sideW = Math.max(0.2, (width - gap) / 2);

  for (const sx of [-1, 1]) {
    const cx = sx * (gap / 2 + sideW / 2);
    const panel = box(sideW, height, 0.7, color, { map, bumpMap, bumpScale: 0.04 });
    panel.position.set(cx, FLOOR_Y + height / 2, z);
    group.add(panel);
    if (solidify) solid(cols, cx, z, sideW / 2, 0.55);

    // Architectural pillar jamb + glowing inner edge strip
    const jamb = box(0.42, portalH + 0.3, 0.96, frameColor, { roughness: 0.45, metalness: 0.45 });
    jamb.position.set(sx * (gap / 2 + 0.14), FLOOR_Y + (portalH + 0.3) / 2, z);
    const strip = box(0.08, portalH, 1.02, accent, { emissive: true });
    strip.position.set(sx * (gap / 2 - 0.06), FLOOR_Y + portalH / 2, z);
    group.add(jamb, strip);
  }

  // Upper lintel wall filling above doorway up to ceiling
  const lintelH = Math.max(0.4, height - portalH);
  const lintel = box(gap + 0.4, lintelH, 0.7, color, { map, bumpMap, bumpScale: 0.04 });
  lintel.position.set(0, FLOOR_Y + portalH + lintelH / 2, z);
  group.add(lintel);

  // Arch header beam + glowing top trim
  const headerBeam = box(gap + 1.1, 0.48, 1.05, frameColor, { roughness: 0.4, metalness: 0.5 });
  headerBeam.position.set(0, FLOOR_Y + portalH + 0.18, z);
  const topStrip = box(gap + 0.1, 0.09, 1.08, accent, { emissive: true });
  topStrip.position.set(0, FLOOR_Y + portalH - 0.04, z);
  group.add(headerBeam, topStrip);

  // Overhead sign/plaque facing approaching viewer (+Z)
  const signTex = portalSignTexture(nextLabel, accent, eyebrow);
  const signW = 4.6;
  const signH = 1.15;
  const backing = box(signW + 0.2, signH + 0.16, 0.18, frameColor, { roughness: 0.35, metalness: 0.55 });
  backing.position.set(0, FLOOR_Y + portalH + 0.95, z + 0.46);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(signW, signH),
    new THREE.MeshBasicMaterial({ map: signTex, transparent: true })
  );
  face.position.set(0, FLOOR_Y + portalH + 0.95, z + 0.56);
  group.add(backing, face);

  return group;
}

// Shimmering Matrix-code loop vestibule placed outside the first entrance and
// final exit portals so looking through either loop end never shows empty void.
function loopVestibule(zStart, dirZ, accent = GREEN) {
  const g = new THREE.Group();
  const depth = 7.5;
  const midZ = zStart + dirZ * (depth / 2);
  const floor = floorPatch(plateTexture([3, 3]), {
    x: 0,
    z: midZ,
    w: 7.4,
    d: depth,
    color: 0x3b584b,
    roughness: 0.6,
    metalness: 0.5,
  });
  const ceil = ceilingSlab(panelTexture([3, 3]), { w: 7.4, d: depth, y: FLOOR_Y + 5.5, color: 0x263830 });
  g.add(floor, ceil);
  for (const sx of [-3.6, 3.6]) {
    const wall = box(0.3, 5.6, depth, 0x0b1614, { map: panelTexture([2, 2]) });
    wall.position.set(sx, FLOOR_Y + 2.8, midZ);
    g.add(wall);
  }
  const endWall = box(7.4, 5.6, 0.3, 0x030c09);
  endWall.position.set(0, FLOOR_Y + 2.8, zStart + dirZ * depth);
  const veilTex = rainTexture(2, 1);
  const veil = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 5.3),
    new THREE.MeshBasicMaterial({
      map: veilTex,
      color: accent,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  veil.position.set(0, FLOOR_Y + 2.68, zStart + dirZ * (depth - 0.5));
  g.add(endWall, veil);
  return { group: g, veilTex };
}

function makeRoomParticles({ count, xSpan, yMin, yMax, zMin, zMax, color, size, opacity, streak = false }) {
  const pos = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * xSpan;
    pos[i * 3 + 1] = yMin + Math.random() * (yMax - yMin);
    pos[i * 3 + 2] = zMin + Math.random() * (zMax - zMin);
    speeds[i] = 0.6 + Math.random() * 0.8;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      color,
      size,
      map: streak ? rainStreakTexture() : softParticleTexture(),
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  return { points, speeds, yMin, yMax };
}

// Grounded potted plant with rimmed planter, soil, and multi-clustered foliage.
function plant(x, z, scale = 1, potColor = 0x5c3e28) {
  const g = new THREE.Group();
  const pot = cyl(0.38, 0.28, 0.72, potColor, { roughness: 0.85, metalness: 0.05 });
  pot.position.y = 0.36;
  const rim = cyl(0.42, 0.4, 0.09, potColor, { roughness: 0.8 });
  rim.position.y = 0.72;
  const soil = cyl(0.35, 0.35, 0.04, 0x22170e, { roughness: 1 });
  soil.position.y = 0.73;
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x225c30, roughness: 0.85 });
  const center = new THREE.Mesh(new THREE.SphereGeometry(0.54, 14, 10), leafMat);
  center.position.y = 1.18;
  const left = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), leafMat);
  left.position.set(-0.26, 1.05, 0.14);
  const right = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), leafMat);
  right.position.set(0.26, 1.02, -0.14);
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), leafMat);
  top.position.set(0.04, 1.48, 0.04);
  g.add(pot, rim, soil, center, left, right, top);
  g.scale.setScalar(scale);
  g.position.set(x, FLOOR_Y, z);
  return g;
}

function windowsTexture(tints = [0xffd27a, 0x6cf0ff, 0x9fc8ff], density = 0.46) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#050910";
  ctx.fillRect(0, 0, 256, 512);
  const cssTints = tints.map((t) => "#" + t.toString(16).padStart(6, "0"));
  for (let y = 10; y < 500; y += 22) {
    // Occasional dark mechanical floor
    const floorLit = Math.random() < 0.85;
    for (let x = 12; x < 244; x += 22) {
      if (floorLit && Math.random() < density) {
        ctx.globalAlpha = 0.35 + Math.random() * 0.65;
        ctx.fillStyle = cssTints[(Math.random() * cssTints.length) | 0];
        ctx.fillRect(x, y, 13, 15);
      } else {
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = "#0c141e";
        ctx.fillRect(x, y, 13, 15);
      }
    }
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function screenMesh(w, h, lines, tint = "#4dff9e") {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 160;
  const c = canvas.getContext("2d");
  c.fillStyle = "#02120b";
  c.fillRect(0, 0, 256, 160);
  c.strokeStyle = tint;
  c.lineWidth = 4;
  c.strokeRect(4, 4, 248, 152);
  c.fillStyle = tint;
  c.font = "bold 20px monospace";
  lines.forEach((t, i) => c.fillText(t, 16, 42 + i * 32));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
}

// ===========================================================================
// 1. THE STREET: moody rain-slicked cyberpunk night street
// ===========================================================================
function street({ cols, side, nextLabel, nextAccent }) {
  const env = new THREE.Group();
  const roomLights = [];

  // Wet asphalt roadway + roughness map for reflections
  env.add(
    floorPatch(asphaltTexture([12, 10]), {
      z: -10,
      w: 38,
      d: 36,
      color: 0x9aa6b4,
      roughness: 0.55,
      metalness: 0.25,
      roughnessMap: asphaltRoughnessTexture([10, 8]),
    })
  );

  // Raised concrete sidewalks & kerbs on both sides
  const sideH = 0.16;
  for (const sx of [-1, 1]) {
    const walk = box(6.5, sideH, 36, 0x262e38, { map: plateTexture([2, 8]), roughness: 0.85 });
    walk.position.set(sx * 16.2, FLOOR_Y + sideH / 2, -10);
    env.add(walk);
    const kerb = box(0.28, sideH + 0.02, 36, 0x45515e, { roughness: 0.8 });
    kerb.position.set(sx * 13.0, FLOOR_Y + (sideH + 0.02) / 2, -10);
    env.add(kerb);
  }

  // Skyscrapers with INWARD-facing windows (along X faces) and varied patterns
  const winVariants = [
    windowsTexture([0xffd27a, 0xffe4a8, 0x6cf0ff], 0.5),
    windowsTexture([0x6cf0ff, 0xa8d8ff, 0x4dff9e], 0.42),
    windowsTexture([0xffd27a, 0xff8a65, 0x80d8ff], 0.48),
  ];
  const neons = [0xff2f6d, 0x2ff5ff, 0xffd23b, 0x9b5cff];
  const brickTex = brickTexture([3, 4]);
  const brickBump = brickBumpTexture([3, 4]);

  for (let i = 0; i < 8; i++) {
    const sx = i % 2 === 0 ? -1 : 1;
    const h = 15 + ((i * 5) % 16);
    const bw = 7.5;
    const bd = 7.2;
    const bz = 4 - i * 4.6;
    const bx = sx * (22.5 + (i % 3) * 1.4);

    const b = box(bw, h, bd, 0x161b24, {
      map: brickTex,
      bumpMap: brickBump,
      bumpScale: 0.04,
      roughness: 0.9,
    });
    b.position.set(bx, FLOOR_Y + h / 2, bz);

    // Inward-facing windows facing toward the street (x = 0)
    const winTex = winVariants[i % winVariants.length].clone();
    winTex.repeat.set(1, Math.max(1, Math.round(h / 10)));
    winTex.needsUpdate = true;
    const winMat = new THREE.MeshBasicMaterial({ map: winTex });

    const inward = new THREE.Mesh(new THREE.PlaneGeometry(bd - 0.6, h - 1.4), winMat);
    inward.position.set(-sx * (bw / 2 + 0.04), 0.3, 0);
    inward.rotation.y = -sx * (Math.PI / 2);
    b.add(inward);

    // Street-facing end windows visible as you walk along Z
    const frontWin = new THREE.Mesh(new THREE.PlaneGeometry(bw - 0.8, h - 1.4), winMat);
    frontWin.position.set(0, 0.3, bd / 2 + 0.04);
    b.add(frontWin);

    if (i % 2 === 0) {
      const neon = box(0.28, 3.6, 0.28, neons[i % neons.length], { emissive: true });
      neon.position.set(sx * 16.8, FLOOR_Y + 6.4, bz);
      env.add(neon);
    }
    env.add(b);
  }

  // Distant skyline silhouettes beyond the street horizon
  for (let i = 0; i < 6; i++) {
    const sx = i % 2 === 0 ? -1 : 1;
    const h = 24 + (i % 4) * 7;
    const tower = box(9, h, 9, 0x080d14);
    tower.position.set(sx * (30 + (i % 2) * 5), FLOOR_Y + h / 2, 2 - i * 6.5);
    env.add(tower);
  }

  // Storefronts grounded cleanly on sidewalks (y = FLOOR_Y + sideH)
  for (let i = 0; i < 6; i++) {
    const sx = i % 2 === 0 ? -1 : 1;
    const sz = 2 - i * 5.4;
    const shopH = 3.8;
    const shop = box(1.2, shopH, 4.8, 0x161e26, { map: brickTexture([2, 1]), roughness: 0.85 });
    shop.position.set(sx * 17.6, FLOOR_Y + sideH + shopH / 2, sz);
    env.add(shop);

    for (const wz of [-1.2, 1.2]) {
      const pane = box(0.12, 2.0, 1.9, i % 2 === 0 ? 0x1e4d5c : 0x5c361e, { emissive: true });
      pane.position.set(sx * 16.95, FLOOR_Y + sideH + 1.5, sz + wz);
      env.add(pane);
    }

    const awning = box(1.8, 0.16, 5.0, i % 2 ? 0x611333 : 0x114552, { roughness: 0.7 });
    awning.position.set(sx * 16.6, FLOOR_Y + sideH + 3.0, sz);
    env.add(awning);
  }

  // Grounded streetlamps on the kerb
  for (let i = 0; i < 6; i++) {
    const sx = i % 2 === 0 ? -1 : 1;
    const lz = 3 - i * 5.6;
    const lampGroup = new THREE.Group();
    const base = cyl(0.22, 0.28, 0.25, 0x1a242c, { metalness: 0.6, roughness: 0.4 });
    base.position.y = 0.125;
    const pole = cyl(0.08, 0.1, 4.8, 0x22303c, { metalness: 0.7, roughness: 0.35 });
    pole.position.y = 0.25 + 2.4;
    const arm = box(0.95, 0.08, 0.08, 0x22303c, { metalness: 0.7 });
    arm.position.set(-sx * 0.42, 5.0, 0);
    const lantern = box(0.45, 0.16, 0.28, 0x9eeeff, { emissive: true });
    lantern.position.set(-sx * 0.85, 4.9, 0);
    lampGroup.add(base, pole, arm, lantern);
    lampGroup.position.set(sx * 13.6, FLOOR_Y + sideH, lz);
    env.add(lampGroup);
  }

  // Overhead cables slung across the street
  for (let i = 0; i < 4; i++) {
    const cable = cyl(0.03, 0.03, 32, 0x16202a);
    cable.rotation.z = Math.PI / 2;
    cable.position.set(0, 7.4 + (i % 2) * 0.4, 2 - i * 7.5);
    env.add(cable);
  }

  // Grounded reflective puddles (flush on asphalt)
  const puddleCoords = [
    [-4.5, -2, 1.8],
    [5.2, -7, 2.2],
    [-2.2, -13, 1.5],
    [3.8, -18, 2.0],
    [-6.0, -22, 1.7],
  ];
  for (const [px, pz, pr] of puddleCoords) {
    const puddle = new THREE.Mesh(
      new THREE.CircleGeometry(pr, 24),
      new THREE.MeshStandardMaterial({
        color: 0x0b2230,
        metalness: 0.94,
        roughness: 0.07,
      })
    );
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set(px, FLOOR_Y + 0.008, pz);
    env.add(puddle);
  }

  // Exit portal archway to next room
  env.add(
    portalArchway({
      z: BACK,
      width: 36,
      height: 12,
      map: brickTexture([10, 4]),
      bumpMap: brickBumpTexture([10, 4]),
      color: 0x7e8a94,
      frameColor: 0x16202a,
      accent: nextAccent,
      nextLabel,
      cols,
    })
  );

  // Two key lights (performance-lean)
  const l1 = point(0x7cc8ff, 22, 70, 0, 8.2, -8);
  const l2 = point(CYAN, 16, 48, -side * 5.5, 4.2, -5);
  env.add(l1, l2);
  roomLights.push({ light: l1, base: 22 }, { light: l2, base: 16 });

  // Continuous rain streaks (fixed stride-3 loop & FLOOR_Y wrap)
  const rain = makeRoomParticles({
    count: 1500,
    xSpan: 52,
    yMin: FLOOR_Y,
    yMax: 24,
    zMin: -28,
    zMax: 8,
    color: 0x8ef2ff,
    size: 0.42,
    opacity: 0.58,
    streak: true,
  });
  env.add(rain.points);

  // Interactive multi-part glowing Phone Booth opposite the cards
  const propX = -side * 7.2;
  const propZ = -4.5;
  const boothGroup = new THREE.Group();
  const boothBase = box(1.6, 0.12, 1.6, 0x16222c, { metalness: 0.6, roughness: 0.4 });
  boothBase.position.y = 0.06;
  boothGroup.add(boothBase);
  for (const [px, pz] of [
    [-0.68, -0.68],
    [0.68, -0.68],
    [-0.68, 0.68],
    [0.68, 0.68],
  ]) {
    const post = box(0.1, 2.55, 0.1, 0x1c2c38, { metalness: 0.7, roughness: 0.3 });
    post.position.set(px, 0.12 + 1.275, pz);
    boothGroup.add(post);
  }
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x35b8d8,
    emissive: 0x124c60,
    emissiveIntensity: 0.7,
    transparent: true,
    opacity: 0.36,
    roughness: 0.15,
    metalness: 0.2,
  });
  for (const [gx, gz, gw, gd] of [
    [0, -0.68, 1.26, 0.04],
    [-0.68, 0, 0.04, 1.26],
    [0.68, 0, 0.04, 1.26],
  ]) {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(gw, 2.35, gd), glassMat);
    pane.position.set(gx, 0.12 + 1.22, gz);
    boothGroup.add(pane);
  }
  const roof = box(1.72, 0.24, 1.72, 0x16222c, { metalness: 0.6, roughness: 0.4 });
  roof.position.y = 2.78;
  const marquee = box(1.42, 0.26, 1.48, 0x5ff0ff, { emissive: true });
  marquee.position.y = 2.58;
  const phoneBox = box(0.38, 0.56, 0.22, 0x20323e, { metalness: 0.7, roughness: 0.3 });
  phoneBox.position.set(0, 1.52, -0.5);
  const keypad = box(0.24, 0.24, 0.05, 0x70f8ff, { emissive: true });
  keypad.position.set(0, 1.46, -0.37);
  const handset = box(0.12, 0.42, 0.12, 0x0b1014, { roughness: 0.4 });
  handset.position.set(-0.22, 1.56, -0.44);
  const bulb = box(0.32, 0.08, 0.32, 0xd8fbff, { emissive: true });
  bulb.position.set(0, 2.5, 0);
  boothGroup.add(roof, marquee, phoneBox, keypad, handset, bulb);

  boothGroup.position.set(propX, FLOOR_Y, propZ);
  boothGroup.rotation.y = side > 0 ? 0.55 : -0.55;
  solid(cols, propX, propZ, 0.95, 0.95);
  const boothProp = makeProp(
    boothGroup,
    "prop-street-booth",
    "Telephone Booth",
    "Follow the white rabbit. Knock, knock.",
    [glassMat]
  );
  env.add(boothProp);

  return {
    env,
    props: [boothProp],
    roomLights,
    animate: (dt, _t, active) => {
      if (!active) return;
      const attr = rain.points.geometry.getAttribute("position");
      const arr = attr.array;
      for (let i = 1; i < arr.length; i += 3) {
        arr[i] -= dt * 15.5;
        if (arr[i] < FLOOR_Y) {
          arr[i] = 22 + Math.random() * 6;
        }
      }
      attr.needsUpdate = true;
    },
  };
}

// ===========================================================================
// 2. THE CONSTRUCT: stark bright-white infinite loading program void
// ===========================================================================
function construct({ cols, side, nextLabel, nextAccent }) {
  const env = new THREE.Group();
  const roomLights = [];
  const gridTex = gridTexture([10, 9]);

  // Bright seamless floor, ceiling, and wide white walls dissolving into fog
  env.add(
    floorPatch(gridTex, {
      z: -10,
      w: 44,
      d: 36,
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.02,
    })
  );
  const fineGrid = new THREE.GridHelper(44, 44, 0xcad4ce, 0xdfe6e2);
  fineGrid.material.transparent = true;
  fineGrid.material.opacity = 0.4;
  fineGrid.position.set(0, FLOOR_Y + 0.01, -10);
  env.add(fineGrid);

  // Subtle white ceiling grid high overhead (NO industrial pipes!)
  env.add(ceilingSlab(gridTexture([10, 9]), { w: 44, d: 36, y: 10.6, color: 0xfbfdfb, roughness: 0.9 }));
  const ceilGrid = new THREE.GridHelper(44, 22, 0xd4ddd8, 0xe6ece8);
  ceilGrid.material.transparent = true;
  ceilGrid.material.opacity = 0.28;
  ceilGrid.position.set(0, 10.55, -10);
  env.add(ceilGrid);

  env.add(sideWalls(gridTexture([9, 3]), { x: 21, h: 12.6, d: 36, color: 0xf7faf8 }));

  env.add(
    portalArchway({
      z: BACK,
      width: 42,
      height: 12.6,
      map: gridTexture([11, 3]),
      color: 0xf6faf7,
      frameColor: 0xd6deda,
      accent: nextAccent,
      nextLabel,
      cols,
    })
  );

  // Grounded Construct armchair builder (legs flush at y = 0)
  const makeLeatherChair = () => {
    const g = new THREE.Group();
    const leather = 0x16181a;
    const chrome = 0xc8d0d4;
    for (const [lx, lz] of [
      [-0.48, -0.42],
      [0.48, -0.42],
      [-0.48, 0.42],
      [0.48, 0.42],
    ]) {
      const leg = cyl(0.04, 0.03, 0.34, chrome, { metalness: 0.85, roughness: 0.2 });
      leg.position.set(lx, 0.17, lz);
      g.add(leg);
    }
    const baseFrame = box(1.16, 0.14, 1.04, leather, { roughness: 0.45, metalness: 0.1 });
    baseFrame.position.y = 0.41;
    const seat = box(1.0, 0.18, 0.92, 0x1e2124, { roughness: 0.38 });
    seat.position.set(0, 0.56, 0.04);
    const back = box(1.16, 0.92, 0.24, leather, { roughness: 0.42 });
    back.position.set(0, 0.94, -0.4);
    back.rotation.x = -0.1;
    for (const ax of [-0.56, 0.56]) {
      const arm = box(0.18, 0.36, 0.98, leather, { roughness: 0.42 });
      arm.position.set(ax, 0.66, -0.02);
      g.add(arm);
    }
    g.add(baseFrame, seat, back);
    return g;
  };

  // Place two leather chairs and retro CRT TV cleanly on the opposite side of cards
  const vx = -side * 7.0;
  const chair1 = makeLeatherChair();
  chair1.position.set(vx - 1.15, FLOOR_Y, -3.5);
  chair1.rotation.y = 0.22;
  const chair2 = makeLeatherChair();
  chair2.position.set(vx + 1.15, FLOOR_Y, -3.5);
  chair2.rotation.y = -0.22;
  env.add(chair1, chair2);
  solid(cols, vx, -3.5, 2.0, 0.95);

  // Grounded Retro CRT TV on minimalist stand facing the chairs
  const tvGroup = new THREE.Group();
  const standBase = box(1.6, 0.08, 0.9, 0x1c2024, { roughness: 0.4, metalness: 0.3 });
  standBase.position.y = 0.04;
  const standPed = box(0.28, 0.62, 0.28, 0x262b30, { roughness: 0.4, metalness: 0.4 });
  standPed.position.y = 0.39;
  const standTop = box(1.7, 0.08, 0.96, 0x1c2024, { roughness: 0.4 });
  standTop.position.y = 0.74;
  const cabinet = box(1.65, 1.12, 0.92, 0x111315, { roughness: 0.55 });
  cabinet.position.y = 1.34;
  const crtScreen = screenMesh(1.24, 0.84, ["CONSTRUCT", "LOAD: READY", "SIMULATION 01"], "#4dff9e");
  crtScreen.position.set(0, 1.38, 0.47);
  const antL = cyl(0.015, 0.015, 0.55, 0x8d959c, { metalness: 0.8 });
  antL.position.set(-0.2, 2.1, 0);
  antL.rotation.z = 0.45;
  const antR = cyl(0.015, 0.015, 0.55, 0x8d959c, { metalness: 0.8 });
  antR.position.set(0.2, 2.1, 0);
  antR.rotation.z = -0.45;
  tvGroup.add(standBase, standPed, standTop, cabinet, crtScreen, antL, antR);
  tvGroup.position.set(vx, FLOOR_Y, -0.5);
  tvGroup.rotation.y = Math.PI;
  env.add(tvGroup);
  solid(cols, vx, -0.5, 1.0, 0.7);

  // Floating geometric minimalist sculptures
  const prims = [
    new THREE.BoxGeometry(0.95, 0.95, 0.95),
    new THREE.SphereGeometry(0.62, 20, 20),
    new THREE.TetrahedronGeometry(0.85),
    new THREE.TorusGeometry(0.62, 0.16, 10, 24),
  ];
  const floaters = [];
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(
      prims[i % prims.length],
      new THREE.MeshStandardMaterial({
        color: i % 3 === 0 ? 0xe5ece8 : 0xffffff,
        roughness: 0.45,
        metalness: 0.12,
      })
    );
    const fx = (i % 2 === 0 ? -1 : 1) * (5 + ((i * 3.7) % 12));
    const fy = 2.8 + (i % 4) * 1.3;
    const fz = -4 - i * 1.6;
    m.position.set(fx, fy, fz);
    m.rotation.set(i * 0.6, i * 0.9, 0.3);
    env.add(m);
    floaters.push({ m, baseY: fy, spin: (i % 2 === 0 ? 1 : -1) * (0.25 + (i % 3) * 0.12), phase: i * 0.7 });
  }

  // Two crisp studio lights
  const l1 = point(0xffffff, 26, 75, 0, 8.5, -5);
  const l2 = point(0xf4fff9, 20, 65, 0, 7.5, -20);
  env.add(l1, l2);
  roomLights.push({ light: l1, base: 26 }, { light: l2, base: 20 });

  // Subtle digital motes
  const motes = makeRoomParticles({
    count: 260,
    xSpan: 36,
    yMin: FLOOR_Y + 0.3,
    yMax: 9,
    zMin: -27,
    zMax: 7,
    color: 0x4dff9e,
    size: 0.08,
    opacity: 0.3,
  });
  env.add(motes.points);

  // Interactive prop: Construct Loading Terminal Pedestal
  const pedX = -side * 7.0;
  const pedZ = -9.0;
  const pedGroup = new THREE.Group();
  const plinth = box(1.1, 1.15, 1.1, 0xe8eeea, { roughness: 0.35, metalness: 0.1 });
  plinth.position.y = 0.575;
  const rim = box(1.16, 0.08, 1.16, 0x1a2220, { roughness: 0.3 });
  rim.position.y = 1.18;
  const holoMat = new THREE.MeshStandardMaterial({
    color: 0x101815,
    emissive: GREEN,
    emissiveIntensity: 0.55,
    roughness: 0.2,
    metalness: 0.7,
  });
  const holoCube = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), holoMat);
  holoCube.position.y = 1.85;
  const holoRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.03, 10, 32),
    new THREE.MeshBasicMaterial({ color: GREEN })
  );
  holoRing.rotation.x = Math.PI / 2;
  holoRing.position.y = 1.85;
  pedGroup.add(plinth, rim, holoCube, holoRing);
  pedGroup.position.set(pedX, FLOOR_Y, pedZ);
  solid(cols, pedX, pedZ, 0.75, 0.75);
  const constructProp = makeProp(
    pedGroup,
    "prop-construct-core",
    "Construct Terminal",
    "Anything you can imagine, we can put you in.",
    [holoMat]
  );
  env.add(constructProp);

  return {
    env,
    props: [constructProp],
    roomLights,
    animate: (dt, t, active) => {
      if (!active) return;
      for (const f of floaters) {
        f.m.rotation.y += f.spin * dt;
        f.m.rotation.x += f.spin * 0.4 * dt;
        f.m.position.y = f.baseY + Math.sin(t * 0.9 + f.phase) * 0.18;
      }
      holoCube.rotation.y += dt * 1.1;
      holoCube.position.y = 1.85 + Math.sin(t * 1.8) * 0.08;
      holoRing.rotation.z += dt * 0.7;
    },
  };
}

// ===========================================================================
// 3. THE LOBBY: grand marble hall, pillars, chandelier, slow-motion bullets
// ===========================================================================
function lobby({ cols, side, nextLabel, nextAccent }) {
  const env = new THREE.Group();
  const roomLights = [];
  const marbleTex = marbleTexture([6, 5]);

  env.add(
    floorPatch(marbleTex, {
      z: -10,
      w: 38,
      d: 36,
      color: 0xe6e0d4,
      roughness: 0.24,
      metalness: 0.14,
    })
  );
  env.add(sideWalls(marbleTexture([5, 2]), { x: ROOM_HALF_W, h: 11.5, d: 36, color: 0xc8c0b2 }));
  env.add(ceilingSlab(marbleTexture([5, 5]), { w: 36.6, d: 36, y: 9.5, color: 0xbcb4a6 }));

  // Skylight coffer trim on ceiling
  for (let z = 1; z >= -22; z -= 7.5) {
    const beam = box(35.8, 0.4, 0.7, 0x9b9284, { roughness: 0.5 });
    beam.position.set(0, 9.3, z);
    env.add(beam);
  }

  // Grand marble columns grounded on FLOOR_Y
  for (const sx of [-14.8, 14.8]) {
    for (let i = 0; i < 5; i++) {
      const cz = 3 - i * 6.5;
      const colGroup = new THREE.Group();
      const base = box(1.5, 0.46, 1.5, 0xb8b0a0, { roughness: 0.4 });
      base.position.y = 0.23;
      const shaft = cyl(0.58, 0.68, 10.6, 0xdbd4c6, { map: marbleTexture([2, 3]), roughness: 0.35 });
      shaft.position.y = 0.46 + 5.3;
      const cap = box(1.48, 0.44, 1.48, 0xb8b0a0, { roughness: 0.4 });
      cap.position.y = 11.28;
      colGroup.add(base, shaft, cap);
      colGroup.position.set(sx, FLOOR_Y, cz);
      env.add(colGroup);
      solid(cols, sx, cz, 0.85, 0.85);
    }
  }

  // Grand brass chandelier over the hall
  const chand = new THREE.Group();
  const chain = cyl(0.05, 0.05, 2.8, 0xb59656, { metalness: 0.85, roughness: 0.25 });
  chain.position.y = 8.1;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2.5, 0.09, 10, 40),
    new THREE.MeshStandardMaterial({ color: 0xd9b86c, metalness: 0.85, roughness: 0.25 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 6.7;
  chand.add(chain, ring);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const candle = cyl(0.06, 0.07, 0.36, 0xfff4d0, { emissive: true });
    candle.position.set(Math.cos(a) * 2.5, 6.88, Math.sin(a) * 2.5);
    chand.add(candle);
  }
  chand.position.set(0, 0, -10);
  env.add(chand);

  // Grounded potted plants + framed illuminated art
  env.add(
    plant(-12.6, -15.5, 1.15, 0x8e8678),
    plant(12.6, -15.5, 1.15, 0x8e8678),
    plant(-12.6, 0.5, 1.15, 0x8e8678),
    plant(12.6, 0.5, 1.15, 0x8e8678)
  );
  for (const sx of [-17.55, 17.55]) {
    for (let i = 0; i < 3; i++) {
      const az = 0 - i * 7.5;
      const frame = box(0.16, 2.6, 2.0, 0x4b4234, { roughness: 0.5 });
      frame.position.set(sx, 2.2, az);
      const art = box(0.1, 2.15, 1.55, i % 2 ? 0x3b5c7a : 0x704a38, { emissive: true });
      art.position.set(sx + (sx < 0 ? 0.08 : -0.08), 2.2, az);
      env.add(frame, art);
    }
  }

  // Grounded brass stanchions with velvet ropes flanking the aisle
  for (const rx of [-5.8, 5.8]) {
    const stanchionGroup = new THREE.Group();
    for (const rz of [-12, -16]) {
      const sBase = cyl(0.28, 0.3, 0.08, 0xc7a354, { metalness: 0.85, roughness: 0.25 });
      sBase.position.set(0, 0.04, rz);
      const sPost = cyl(0.045, 0.045, 1.0, 0xd4b05c, { metalness: 0.85, roughness: 0.25 });
      sPost.position.set(0, 0.54, rz);
      const sTop = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xd4b05c, metalness: 0.85, roughness: 0.25 })
      );
      sTop.position.set(0, 1.08, rz);
      stanchionGroup.add(sBase, sPost, sTop);
    }
    const rope = cyl(0.03, 0.03, 4.0, 0x6b1520, { roughness: 0.9 });
    rope.rotation.x = Math.PI / 2;
    rope.position.set(0, 0.95, -14);
    stanchionGroup.add(rope);
    stanchionGroup.position.set(rx, FLOOR_Y, 0);
    env.add(stanchionGroup);
    solid(cols, rx, -14, 0.45, 2.2);
  }

  // Slow-motion bullet-time trails with glowing tracer tips
  const bullets = [];
  for (let i = 0; i < 28; i++) {
    const bg = new THREE.Group();
    const trail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.055, 2.1, 10),
      new THREE.MeshBasicMaterial({
        color: 0xffe8b0,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    trail.rotation.z = Math.PI / 2;
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.055, 0.24, 10),
      new THREE.MeshBasicMaterial({ color: 0xfff5d4 })
    );
    tip.rotation.z = -Math.PI / 2;
    tip.position.x = 1.12;
    bg.add(trail, tip);
    const dir = i % 2 === 0 ? 1 : -1;
    if (dir < 0) bg.rotation.y = Math.PI;
    const baseY = 2.6 + (i % 5) * 0.95;
    const baseZ = -21 + (i % 4) * 1.4;
    bg.position.set(-12 + (i % 7) * 4, baseY, baseZ);
    env.add(bg);
    bullets.push({ bg, dir, phase: i * 0.55, baseY });
  }

  env.add(
    portalArchway({
      z: BACK,
      width: 36,
      height: 11.5,
      map: marbleTexture([8, 3]),
      color: 0xd0c8ba,
      frameColor: 0x453b2c,
      accent: nextAccent,
      nextLabel,
      cols,
    })
  );

  // Two key lights
  const l1 = point(0xfff0cc, 30, 75, 0, 6.2, -10);
  const l2 = point(0xc2d8ff, 20, 65, 0, 8.2, -21);
  env.add(l1, l2);
  roomLights.push({ light: l1, base: 30 }, { light: l2, base: 20 });

  const dust = makeRoomParticles({
    count: 350,
    xSpan: 32,
    yMin: FLOOR_Y + 0.4,
    yMax: 8.8,
    zMin: -26,
    zMax: 6,
    color: 0xffe5b4,
    size: 0.08,
    opacity: 0.35,
  });
  env.add(dust.points);

  // Interactive prop: Security Plinth & Frozen Bullet Cluster opposite cards
  const propX = -side * 7.0;
  const propZ = -4.5;
  const propGroup = new THREE.Group();
  const plinth = box(1.2, 1.05, 1.2, 0x242830, { map: marbleTexture([1, 1]), roughness: 0.3 });
  plinth.position.y = 0.525;
  const brassPlate = box(1.28, 0.08, 1.28, 0xc8a458, { metalness: 0.85, roughness: 0.25 });
  brassPlate.position.y = 1.09;
  // Stylized weapon case + suspended golden casings
  const weaponCase = box(0.95, 0.18, 0.52, 0x101318, { roughness: 0.45, metalness: 0.4 });
  weaponCase.position.y = 1.22;
  const gunBody = box(0.75, 0.16, 0.1, 0x283038, { metalness: 0.85, roughness: 0.25 });
  gunBody.position.y = 1.56;
  const gunGrip = box(0.12, 0.22, 0.09, 0x14181c);
  gunGrip.position.set(-0.22, 1.42, 0);
  gunGrip.rotation.z = 0.22;
  const casingMat = new THREE.MeshStandardMaterial({
    color: 0xffd268,
    emissive: 0xffa830,
    emissiveIntensity: 0.45,
    metalness: 0.9,
    roughness: 0.2,
  });
  const orbitGroup = new THREE.Group();
  orbitGroup.position.y = 1.72;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 8), casingMat);
    shell.rotation.z = Math.PI / 2;
    shell.position.set(Math.cos(a) * 0.42, Math.sin(a * 2) * 0.08, Math.sin(a) * 0.35);
    orbitGroup.add(shell);
  }
  propGroup.add(plinth, brassPlate, weaponCase, gunBody, gunGrip, orbitGroup);
  propGroup.position.set(propX, FLOOR_Y, propZ);
  propGroup.rotation.y = side > 0 ? 0.5 : -0.5;
  solid(cols, propX, propZ, 0.8, 0.8);
  const lobbyProp = makeProp(
    propGroup,
    "prop-lobby-bullets",
    "Bullet-Time Case",
    "Dodge. Do not let go of the link.",
    [casingMat]
  );
  env.add(lobbyProp);

  return {
    env,
    props: [lobbyProp],
    roomLights,
    animate: (dt, t, active) => {
      if (!active) return;
      for (const b of bullets) {
        b.bg.position.x = b.dir * Math.sin(t * 0.45 + b.phase) * 12;
        b.bg.position.y = b.baseY + Math.sin(t * 0.8 + b.phase) * 0.08;
      }
      orbitGroup.rotation.y += dt * 0.5;
    },
  };
}

// ===========================================================================
// 4. THE NEBUCHADNEZZAR: gritty steel hovercraft deck, green telemetry
// ===========================================================================
function ship({ cols, side, nextLabel, nextAccent }) {
  const env = new THREE.Group();
  const roomLights = [];

  env.add(
    floorPatch(plateTexture([9, 8]), {
      z: -10,
      w: 38,
      d: 36,
      color: 0x8d9aa6,
      metalness: 0.65,
      roughness: 0.48,
      bumpMap: plateBumpTexture([9, 8]),
      bumpScale: 0.04,
    })
  );
  env.add(sideWalls(panelTexture([8, 3]), { x: ROOM_HALF_W, h: 10.5, d: 36, color: 0x93a4b0 }));
  env.add(ceilingSlab(panelTexture([8, 8]), { w: 36.6, d: 36, y: 8.5, color: 0x62727c }));

  // Ribbed steel hull arches & heavy overhead coolant pipes
  for (let z = 4; z >= -24; z -= 7) {
    for (const sx of [-17.4, 17.4]) {
      const rib = box(0.65, 10.4, 0.55, 0x1a262e, { metalness: 0.6, roughness: 0.45 });
      rib.position.set(sx, FLOOR_Y + 5.2, z);
      env.add(rib);
    }
    const archBeam = box(35.2, 0.42, 0.55, 0x162028, { metalness: 0.65, roughness: 0.4 });
    archBeam.position.set(0, 8.3, z);
    env.add(archBeam);
  }
  for (const px of [-14, -10.5, 10.5, 14]) {
    const p = cyl(0.2, 0.2, 35, 0x24343c, { metalness: 0.7, roughness: 0.35 });
    p.rotation.x = Math.PI / 2;
    p.position.set(px, 7.6, -10);
    env.add(p);
  }

  // Grounded steel cargo crates along outer hull
  const crateTex = panelTexture([1, 1]);
  const crateCoords = [
    [-14.5, -1, 1.3],
    [-13.0, -2.5, 1.0],
    [14.5, -3, 1.4],
    [-14.8, -16, 1.2],
    [14.2, -18, 1.5],
    [15.6, -19.5, 1.05],
  ];
  for (const [cx, cz, s] of crateCoords) {
    const m = box(s, s, s, 0x283840, { map: crateTex, metalness: 0.5, roughness: 0.5 });
    m.position.set(cx, FLOOR_Y + s / 2, cz);
    m.rotation.y = (cx + cz) * 0.3;
    env.add(m);
    solid(cols, cx, cz, s * 0.55, s * 0.55);
  }

  // Grounded monitor telemetry racks along side bulkheads
  for (const sx of [-16.2, 16.2]) {
    for (let i = 0; i < 3; i++) {
      const bz = -4 - i * 8;
      const bank = new THREE.Group();
      const plinth = box(1.35, 0.35, 4.4, 0x131d22, { metalness: 0.7, roughness: 0.4 });
      plinth.position.y = 0.175;
      const cabinet = box(1.2, 2.75, 4.2, 0x0d171c, { metalness: 0.55, roughness: 0.45 });
      cabinet.position.y = 0.35 + 1.375;
      const scr = screenMesh(
        3.6,
        1.8,
        ["LINK 98.4%", "HULL: NOMINAL", "SENTINELS: 0", "CARRIER: LIVE"],
        "#4dff9e"
      );
      scr.position.set(sx < 0 ? 0.62 : -0.62, 1.85, 0);
      scr.rotation.y = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
      bank.add(plinth, cabinet, scr);
      bank.position.set(sx, FLOOR_Y, bz);
      env.add(bank);
      solid(cols, sx, bz, 0.85, 2.25);
    }
  }

  // Volumetric-style overhead alert beacon + glowing cone
  const alertBeacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.28, 16),
    new THREE.MeshBasicMaterial({ color: RED })
  );
  alertBeacon.position.set(0, 8.05, -10);
  const alertConeMat = new THREE.MeshBasicMaterial({
    color: RED,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const alertCone = new THREE.Mesh(new THREE.ConeGeometry(4.2, 6.2, 24, 1, true), alertConeMat);
  alertCone.position.set(0, 4.9, -10);
  env.add(alertBeacon, alertCone);

  env.add(
    portalArchway({
      z: BACK,
      width: 36,
      height: 10.5,
      map: panelTexture([8, 3]),
      color: 0x7e919b,
      frameColor: 0x142028,
      accent: nextAccent,
      nextLabel,
      cols,
    })
  );

  // Two key lights
  const alertLight = point(RED, 16, 56, 0, 7.0, -10);
  const consoleLight = point(GREEN, 18, 52, -side * 6.5, 2.4, -7);
  env.add(alertLight, consoleLight);
  roomLights.push({ light: alertLight, base: 16 }, { light: consoleLight, base: 18 });

  const sparks = makeRoomParticles({
    count: 320,
    xSpan: 32,
    yMin: FLOOR_Y + 0.2,
    yMax: 7.8,
    zMin: -26,
    zMax: 6,
    color: 0x4dff9e,
    size: 0.08,
    opacity: 0.4,
  });
  env.add(sparks.points);

  // Interactive prop: Operator Jack-In Chair & Neural Console opposite cards
  const propX = -side * 7.2;
  const propZ = -5.0;
  const chairGroup = new THREE.Group();
  const basePlate = cyl(0.58, 0.65, 0.12, 0x1e282e, { metalness: 0.75, roughness: 0.35 });
  basePlate.position.y = 0.06;
  const stem = cyl(0.14, 0.18, 0.42, 0x2a363c, { metalness: 0.8, roughness: 0.3 });
  stem.position.y = 0.33;
  const seat = box(0.95, 0.18, 0.95, 0x12181a, { roughness: 0.6 });
  seat.position.set(0, 0.62, 0.05);
  const backrest = box(0.9, 1.05, 0.2, 0x12181a, { roughness: 0.6 });
  backrest.position.set(0, 1.15, -0.4);
  backrest.rotation.x = -0.25;
  const headrest = box(0.46, 0.28, 0.18, 0x1a2224, { roughness: 0.5 });
  headrest.position.set(0, 1.72, -0.54);
  headrest.rotation.x = -0.2;
  const jackPortMat = new THREE.MeshStandardMaterial({
    color: GREEN,
    emissive: GREEN,
    emissiveIntensity: 0.85,
    metalness: 0.7,
    roughness: 0.2,
  });
  const jackNode = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.18, 12), jackPortMat);
  jackNode.rotation.x = Math.PI / 2;
  jackNode.position.set(0, 1.72, -0.66);
  const armConsole = box(0.58, 0.4, 0.38, 0x162228, { metalness: 0.6, roughness: 0.4 });
  armConsole.position.set(0.75, 1.0, 0.25);
  const armScr = screenMesh(0.5, 0.3, ["JACK IN", "NEURAL LINK"], "#4dff9e");
  armScr.position.set(0.75, 1.04, 0.45);
  chairGroup.add(basePlate, stem, seat, backrest, headrest, jackNode, armConsole, armScr);
  chairGroup.position.set(propX, FLOOR_Y, propZ);
  chairGroup.rotation.y = side > 0 ? 0.55 : -0.55;
  solid(cols, propX, propZ, 0.95, 0.95);
  const jackProp = makeProp(
    chairGroup,
    "prop-ship-jack",
    "Operator Jack-In Chair",
    "The jack goes in the back of the skull. Here, it is a button.",
    [jackPortMat]
  );
  env.add(jackProp);

  return {
    env,
    props: [jackProp],
    roomLights,
    animate: (dt, t, active) => {
      if (!active) return;
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
      alertLight.userData.animBase = 8 + pulse * 10;
      alertConeMat.opacity = 0.06 + pulse * 0.12;
      const attr = sparks.points.geometry.getAttribute("position");
      const arr = attr.array;
      for (let i = 1; i < arr.length; i += 3) {
        arr[i] += dt * 0.45;
        if (arr[i] > 7.8) arr[i] = FLOOR_Y + 0.2;
      }
      attr.needsUpdate = true;
    },
  };
}

// ===========================================================================
// 5. THE ORACLE'S APARTMENT: warm kitchen, cozy sofa, cookies, red rotary phone
// ===========================================================================
function oracle({ cols, side, nextLabel, nextAccent }) {
  const env = new THREE.Group();
  const roomLights = [];
  const woodFloor = woodTexture([10, 9]);
  const woodBump = woodBumpTexture([10, 9]);

  env.add(
    floorPatch(woodFloor, {
      z: -10,
      w: 38,
      d: 36,
      color: 0xb0906c,
      roughness: 0.65,
      metalness: 0.05,
      bumpMap: woodBump,
      bumpScale: 0.025,
    })
  );
  env.add(sideWalls(plasterTexture([8, 3]), { x: ROOM_HALF_W, h: 10.4, d: 36, color: 0xab957b }));
  env.add(ceilingSlab(plasterTexture([6, 6]), { w: 36.6, d: 36, y: 8.4, color: 0x99856d }));

  // Wooden ceiling beams + wall baseboards
  for (let z = 2; z >= -22; z -= 6.5) {
    const beam = box(35.6, 0.32, 0.42, 0x422b18, { map: woodTexture([4, 1]), roughness: 0.8 });
    beam.position.set(0, 8.24, z);
    env.add(beam);
  }
  for (const sx of [-17.65, 17.65]) {
    const baseTrim = box(0.14, 0.24, 36, 0x422b18, { roughness: 0.75 });
    baseTrim.position.set(sx, FLOOR_Y + 0.12, -10);
    env.add(baseTrim);
  }

  const cabinetWood = woodTexture([2, 1]);

  // Grounded kitchen counter on left/right (placed along wall, away from walkway)
  const kitchen = new THREE.Group();
  const kick = box(9.6, 0.12, 1.3, 0x261a10, { roughness: 0.9 });
  kick.position.y = 0.06;
  const cabBody = box(9.8, 0.88, 1.45, 0x523c28, { map: cabinetWood, roughness: 0.75 });
  cabBody.position.y = 0.12 + 0.44;
  const counterTop = box(10.1, 0.09, 1.6, 0xd8cdb8, { map: marbleTexture([3, 1]), roughness: 0.35 });
  counterTop.position.y = 1.045;
  kitchen.add(kick, cabBody, counterTop);
  // Glowing cookie jar & warm jars resting flush on countertop (y = 1.09)
  const cookieJar = cyl(0.24, 0.26, 0.48, 0xe8b86b, {
    emissiveColor: 0xffa84c,
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });
  cookieJar.position.set(-2.5, 1.09 + 0.24, 0);
  const jarLid = cyl(0.2, 0.22, 0.08, 0x6b3e24);
  jarLid.position.set(-2.5, 1.09 + 0.52, 0);
  const kettle = cyl(0.16, 0.22, 0.34, 0xc86432, { metalness: 0.6, roughness: 0.3 });
  kettle.position.set(1.2, 1.09 + 0.17, 0);
  kitchen.add(cookieJar, jarLid, kettle);
  for (let i = 0; i < 3; i++) {
    const spice = cyl(0.1, 0.1, 0.26, [0xc9a84c, 0x8b4a2b, 0x4b6e4a][i], { roughness: 0.4 });
    spice.position.set(-0.6 + i * 0.42, 1.09 + 0.13, -0.3);
    kitchen.add(spice);
  }
  kitchen.position.set(-12.2, FLOOR_Y, -1.5);
  env.add(kitchen);
  solid(cols, -12.2, -1.5, 5.1, 0.85);

  // Grounded cozy sofa with wooden legs, cushions, armrests & backrest
  const sofa = new THREE.Group();
  for (const [lx, lz] of [
    [-2.0, -0.6],
    [2.0, -0.6],
    [-2.0, 0.6],
    [2.0, 0.6],
  ]) {
    const leg = cyl(0.06, 0.04, 0.16, 0x3b2616);
    leg.position.set(lx, 0.08, lz);
    sofa.add(leg);
  }
  const sBase = box(4.4, 0.28, 1.5, 0x6b412e, { roughness: 0.85 });
  sBase.position.y = 0.16 + 0.14;
  const sCushion = box(4.0, 0.18, 1.25, 0x7d4c36, { roughness: 0.9 });
  sCushion.position.set(0, 0.44 + 0.09, 0.06);
  const sBack = box(4.4, 0.72, 0.3, 0x613a28, { roughness: 0.88 });
  sBack.position.set(0, 0.44 + 0.36, -0.6);
  for (const ax of [-2.08, 2.08]) {
    const arm = box(0.28, 0.46, 1.5, 0x613a28, { roughness: 0.88 });
    arm.position.set(ax, 0.44 + 0.23, 0);
    sofa.add(arm);
  }
  sofa.add(sBase, sCushion, sBack);
  sofa.position.set(12.6, FLOOR_Y, -2.0);
  sofa.rotation.y = -0.32;
  env.add(sofa);
  solid(cols, 12.6, -2.0, 2.3, 1.0);

  // Grounded woven area rug flush on hardwood floor
  const rug = box(7.6, 0.024, 5.4, 0xffffff, { map: rugTexture([1, 1]), roughness: 0.95 });
  rug.position.set(0, FLOOR_Y + 0.012, -5.0);
  env.add(rug);

  // Grounded standing floor lamps
  const makeFloorLamp = (x, z) => {
    const g = new THREE.Group();
    const base = cyl(0.32, 0.36, 0.06, 0x4b3520, { metalness: 0.4, roughness: 0.5 });
    base.position.y = 0.03;
    const pole = cyl(0.045, 0.055, 1.72, 0x8b6b3e, { metalness: 0.65, roughness: 0.35 });
    pole.position.y = 0.06 + 0.86;
    const shade = cyl(0.26, 0.42, 0.5, 0xffdfb0, {
      emissiveColor: 0xffb868,
      emissiveIntensity: 0.85,
      roughness: 0.8,
    });
    shade.position.y = 1.98;
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xfff3d4 })
    );
    bulb.position.y = 1.9;
    g.add(base, pole, shade, bulb);
    g.position.set(x, FLOOR_Y, z);
    return g;
  };
  env.add(makeFloorLamp(-8.5, 2.5), makeFloorLamp(10.0, 2.0));

  // Grounded bookshelf packed with books
  const shelfGroup = new THREE.Group();
  const sPlinth = box(0.85, 0.14, 5.4, 0x3b2716, { map: cabinetWood });
  sPlinth.position.y = 0.07;
  const sBacking = box(0.08, 4.4, 5.4, 0x2e1e10);
  sBacking.position.set(-0.38, 0.14 + 2.2, 0);
  shelfGroup.add(sPlinth, sBacking);
  for (const sz of [-2.64, 2.64]) {
    const sideP = box(0.82, 4.4, 0.12, 0x3b2716, { map: cabinetWood });
    sideP.position.set(0, 0.14 + 2.2, sz);
    shelfGroup.add(sideP);
  }
  const bookColors = [0x7a3a2a, 0x4a6446, 0x38506b, 0x8a6432, 0x5c3c5c];
  for (let i = 0; i < 5; i++) {
    const sy = 0.14 + i * 0.92;
    const board = box(0.8, 0.08, 5.2, 0x452e1a, { map: cabinetWood });
    board.position.set(0, sy + 0.04, 0);
    shelfGroup.add(board);
    if (i < 4) {
      for (let b = 0; b < 9; b++) {
        const bh = 0.44 + ((i + b) % 3) * 0.08;
        const book = box(0.45, bh, 0.42, bookColors[(i + b) % bookColors.length], { roughness: 0.75 });
        book.position.set(0.05, sy + 0.08 + bh / 2, -2.1 + b * 0.52);
        shelfGroup.add(book);
      }
    }
  }
  shelfGroup.position.set(-17.1, FLOOR_Y, -9.5);
  env.add(shelfGroup);
  solid(cols, -17.1, -9.5, 0.55, 2.8);

  // Grounded potted plants + warm wall artwork
  env.add(plant(-13.8, -14.5, 1.15), plant(13.8, -14.5, 1.15));
  for (const sx of [-17.55, 17.55]) {
    for (let i = 0; i < 3; i++) {
      const az = 1 - i * 7;
      const frame = box(0.14, 2.0, 1.5, 0x422b18);
      frame.position.set(sx, 2.1, az);
      const art = box(0.08, 1.6, 1.1, [0x8a523a, 0x567460, 0x6b5480][i], { emissive: true });
      art.position.set(sx + (sx < 0 ? 0.07 : -0.07), 2.1, az);
      env.add(frame, art);
    }
  }

  env.add(
    portalArchway({
      z: BACK,
      width: 36,
      height: 10.4,
      map: plasterTexture([9, 3]),
      color: 0xa38e74,
      frameColor: 0x422b18,
      accent: nextAccent,
      nextLabel,
      cols,
    })
  );

  // Two key warm lights
  const mainWarm = point(0xffcf94, 24, 65, 0, 6.2, -6);
  const lampGlow = point(0xffb466, 18, 50, -side * 6.0, 2.8, 1.5);
  env.add(mainWarm, lampGlow);
  roomLights.push({ light: mainWarm, base: 24 }, { light: lampGlow, base: 18 });

  const dust = makeRoomParticles({
    count: 300,
    xSpan: 32,
    yMin: FLOOR_Y + 0.3,
    yMax: 7.5,
    zMin: -26,
    zMax: 6,
    color: 0xffd8a4,
    size: 0.075,
    opacity: 0.32,
  });
  env.add(dust.points);

  // Interactive prop: Red Rotary Phone on grounded round wooden side table opposite cards
  const propX = -side * 6.8;
  const propZ = -4.0;
  const phonePropGroup = new THREE.Group();
  const tableBase = cyl(0.32, 0.38, 0.07, 0x452c17, { map: cabinetWood });
  tableBase.position.y = 0.035;
  const tableLeg = cyl(0.06, 0.08, 0.84, 0x452c17, { map: cabinetWood });
  tableLeg.position.y = 0.07 + 0.42;
  const tableTop = cyl(0.56, 0.56, 0.07, 0x563820, { map: cabinetWood });
  tableTop.position.y = 0.945;
  const phoneMat = new THREE.MeshStandardMaterial({
    color: RED,
    emissive: 0x700c1e,
    emissiveIntensity: 0.45,
    roughness: 0.28,
    metalness: 0.2,
  });
  const phoneBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.44), phoneMat);
  phoneBody.position.y = 0.98 + 0.09;
  const dialFace = cyl(0.14, 0.14, 0.03, 0xf2ece2, { roughness: 0.3 });
  dialFace.rotation.x = 0.65;
  dialFace.position.set(0, 1.15, 0.15);
  const handsetBar = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.07, 0.09), phoneMat);
  handsetBar.position.set(0, 1.24, -0.05);
  const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 12), phoneMat);
  earL.position.set(-0.22, 1.19, -0.05);
  const earR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 12), phoneMat);
  earR.position.set(0.22, 1.19, -0.05);
  phonePropGroup.add(tableBase, tableLeg, tableTop, phoneBody, dialFace, handsetBar, earL, earR);
  phonePropGroup.position.set(propX, FLOOR_Y, propZ);
  phonePropGroup.rotation.y = side > 0 ? 0.5 : -0.5;
  solid(cols, propX, propZ, 0.7, 0.7);
  const phoneProp = makeProp(
    phonePropGroup,
    "prop-oracle-phone",
    "Red Rotary Phone",
    "It rings. You already know who it is.",
    [phoneMat]
  );
  env.add(phoneProp);

  return {
    env,
    props: [phoneProp],
    roomLights,
    animate: (_dt, t, active) => {
      if (!active) return;
      lampGlow.userData.animBase = 16 + Math.sin(t * 1.6) * 2.5;
    },
  };
}

// ===========================================================================
// 6. THE KEYMAKER'S ROOM: stone workshop, workbench with locks, swaying keys
// ===========================================================================
function keymaker({ cols, side, nextLabel, nextAccent }) {
  const env = new THREE.Group();
  const roomLights = [];
  const stoneTex = stoneTexture([9, 8]);
  const stoneBump = stoneBumpTexture([9, 8]);

  env.add(
    floorPatch(stoneTex, {
      z: -10,
      w: 38,
      d: 36,
      color: 0xa48a6a,
      roughness: 0.9,
      bumpMap: stoneBump,
      bumpScale: 0.045,
    })
  );
  env.add(
    sideWalls(stoneTexture([8, 4]), {
      x: ROOM_HALF_W,
      h: 11.2,
      d: 36,
      color: 0x9b8262,
      bumpMap: stoneBumpTexture([8, 4]),
      bumpScale: 0.05,
    })
  );
  env.add(ceilingSlab(woodTexture([7, 7]), { w: 36.6, d: 36, y: 9.2, color: 0x5c4228 }));

  // Heavy dark timber rafters across ceiling
  for (let z = 3; z >= -23; z -= 6.5) {
    const beam = box(35.6, 0.42, 0.5, 0x342110, { map: woodTexture([4, 1]), roughness: 0.85 });
    beam.position.set(0, 8.95, z);
    env.add(beam);
  }

  // Wall-mounted key shelves flush against side stone walls
  const wood = woodTexture([1, 6]);
  for (const sx of [-17.45, 17.45]) {
    for (let i = 0; i < 4; i++) {
      const shelf = box(0.6, 0.16, 22, 0x3a2513, { map: wood, roughness: 0.8 });
      shelf.position.set(sx, FLOOR_Y + 2.2 + i * 1.5, -10);
      env.add(shelf);
    }
  }

  // Swaying hanging brass & golden keys
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe0b96e,
    emissive: 0x50340a,
    emissiveIntensity: 0.35,
    metalness: 0.88,
    roughness: 0.26,
  });
  const keys = [];
  for (let i = 0; i < 84; i++) {
    const key = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.025, 8, 14), goldMat);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.36, 0.045), goldMat);
    shaft.position.y = -0.24;
    const bit = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.045), goldMat);
    bit.position.set(0.05, -0.38, 0);
    key.add(ring, shaft, bit);

    const overhead = i < 52;
    const kx = overhead ? ((i % 13) - 6) * 2.4 + (Math.random() - 0.5) * 0.8 : i % 2 === 0 ? -17.1 : 17.1;
    const ky = overhead ? 7.2 + (i % 3) * 0.5 : FLOOR_Y + 2.1 + (i % 4) * 1.5;
    const kz = -23 + ((i * 2.1) % 27);
    key.position.set(kx, ky, kz);
    env.add(key);
    keys.push({ key, phase: i * 0.45 });
  }

  // Grounded Wooden Workbench with heavy legs & brass padlocks sitting flush on top
  const benchGroup = new THREE.Group();
  const benchW = 6.2;
  const benchD = 1.9;
  const legH = 1.02;
  const topH = 0.12;
  for (const [lx, lz] of [
    [-2.75, -0.75],
    [2.75, -0.75],
    [-2.75, 0.75],
    [2.75, 0.75],
  ]) {
    const leg = box(0.22, legH, 0.22, 0x352211, { map: wood, roughness: 0.85 });
    leg.position.set(lx, legH / 2, lz);
    benchGroup.add(leg);
  }
  const lowerStretcher = box(5.5, 0.08, 1.4, 0x3a2614, { map: wood });
  lowerStretcher.position.y = 0.3;
  const tabletop = box(benchW, topH, benchD, 0x4b3119, { map: woodTexture([3, 1]), roughness: 0.75 });
  tabletop.position.y = legH + topH / 2;
  benchGroup.add(lowerStretcher, tabletop);
  // Padlocks & lock cylinders resting cleanly ON TOP of tabletop (y = legH + topH = 1.14)
  const topSurface = legH + topH;
  for (let i = 0; i < 5; i++) {
    const lx = -2.2 + i * 1.1;
    const lockBody = box(0.46, 0.44, 0.26, 0x7e6036, { metalness: 0.78, roughness: 0.35 });
    lockBody.position.set(lx, topSurface + 0.22, (i % 2 === 0 ? 0.2 : -0.2));
    const shackle = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.04, 8, 16, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x9aa2a8, metalness: 0.85, roughness: 0.3 })
    );
    shackle.position.set(lx, topSurface + 0.44, (i % 2 === 0 ? 0.2 : -0.2));
    benchGroup.add(lockBody, shackle);
  }
  benchGroup.position.set(-15.4, FLOOR_Y, -9.0);
  benchGroup.rotation.y = Math.PI / 2;
  env.add(benchGroup);
  solid(cols, -15.4, -9.0, 1.15, 3.2);

  // Warm hanging Edison bulbs
  for (let i = 0; i < 4; i++) {
    const bx = (i % 2 === 0 ? -1 : 1) * 5.5;
    const bz = -3 - i * 6;
    const cord = cyl(0.015, 0.015, 2.2, 0x1a140e);
    cord.position.set(bx, 8.0, bz);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffe0a8 })
    );
    bulb.position.set(bx, 6.85, bz);
    env.add(cord, bulb);
  }

  env.add(
    portalArchway({
      z: BACK,
      width: 36,
      height: 11.2,
      map: stoneTexture([10, 4]),
      bumpMap: stoneBumpTexture([10, 4]),
      color: 0x927858,
      frameColor: 0x2c1d10,
      accent: nextAccent,
      nextLabel,
      cols,
    })
  );

  // Two warm flickering workshop lights
  const candleKey = point(0xffb857, 24, 62, 0, 5.5, -8);
  const benchLamp = point(0xffd692, 16, 46, -side * 6.5, 3.2, -5);
  env.add(candleKey, benchLamp);
  roomLights.push({ light: candleKey, base: 24 }, { light: benchLamp, base: 16 });

  const embers = makeRoomParticles({
    count: 340,
    xSpan: 32,
    yMin: FLOOR_Y + 0.2,
    yMax: 8.2,
    zMin: -26,
    zMax: 6,
    color: 0xffc86b,
    size: 0.08,
    opacity: 0.38,
  });
  env.add(embers.points);

  // Interactive prop: Glowing Master Key hovering over a velvet-topped pedestal opposite cards
  const propX = -side * 7.0;
  const propZ = -4.5;
  const masterGroup = new THREE.Group();
  const pBase = box(1.2, 0.16, 1.2, 0x3b2614, { map: wood });
  pBase.position.y = 0.08;
  const pCol = box(0.86, 0.96, 0.86, 0x4b3119, { map: wood });
  pCol.position.y = 0.16 + 0.48;
  const pVelvet = box(0.92, 0.1, 0.92, 0x6e1420, { roughness: 0.95 });
  pVelvet.position.y = 1.17;
  const masterKeyMat = new THREE.MeshStandardMaterial({
    color: 0xffd578,
    emissive: 0xffaa30,
    emissiveIntensity: 0.8,
    metalness: 0.92,
    roughness: 0.18,
  });
  const masterKey = new THREE.Group();
  const mkBow = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 10, 24), masterKeyMat);
  mkBow.position.y = 0.28;
  const mkShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.64, 12), masterKeyMat);
  mkShaft.position.y = -0.22;
  const mkTeeth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.05), masterKeyMat);
  mkTeeth.position.set(0.11, -0.44, 0);
  masterKey.add(mkBow, mkShaft, mkTeeth);
  masterKey.position.y = 1.78;
  masterGroup.add(pBase, pCol, pVelvet, masterKey);
  masterGroup.position.set(propX, FLOOR_Y, propZ);
  solid(cols, propX, propZ, 0.8, 0.8);
  const keyProp = makeProp(
    masterGroup,
    "prop-keymaker-master",
    "The Master Key",
    "One of these opens a door you have not found yet.",
    [masterKeyMat]
  );
  env.add(keyProp);

  return {
    env,
    props: [keyProp],
    roomLights,
    animate: (dt, t, active) => {
      if (!active) return;
      candleKey.userData.animBase = 21 + Math.sin(t * 4.2) * 3.5;
      for (const { key: k, phase } of keys) k.rotation.z = Math.sin(t * 1.1 + phase) * 0.14;
      masterKey.rotation.y += dt * 0.9;
      masterKey.position.y = 1.78 + Math.sin(t * 1.7) * 0.08;
      const attr = embers.points.geometry.getAttribute("position");
      const arr = attr.array;
      for (let i = 1; i < arr.length; i += 3) {
        arr[i] += dt * 0.32;
        if (arr[i] > 8.2) arr[i] = FLOOR_Y + 0.2;
      }
      attr.needsUpdate = true;
    },
  };
}

const THEMES = { street, lobby, construct, ship, oracle, keymaker };

function buildWorld(ctx) {
  const categories = (ctx.catalog.categories ?? []).filter((c) => (c.apps ?? []).length > 0);
  const env = new THREE.Group();
  const panels = [];
  const headers = [];
  const props = [];
  const places = [];
  const rooms = [];
  const animators = [];
  const colliders = [];
  const allRoomLights = [];

  const firstThemeId = categories.length
    ? CATEGORY_THEME[categories[0].id] ?? THEME_ORDER[0]
    : "street";
  const initialAtmos = THEME_ATMOS[firstThemeId] ?? THEME_ATMOS.street;

  // Dynamic global ambient & hemisphere lights lerped per room by scene.js
  const ambientLight = new THREE.AmbientLight(
    initialAtmos.ambientColor,
    initialAtmos.ambientIntensity
  );
  const hemiLight = new THREE.HemisphereLight(
    initialAtmos.hemiSky,
    initialAtmos.hemiGround,
    initialAtmos.hemiIntensity
  );
  env.add(ambientLight, hemiLight);

  // Subtle under-floor safety plane below FLOOR_Y so no floor ever Z-fights
  const subFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(500, 500),
    new THREE.MeshBasicMaterial({ color: 0x020408 })
  );
  subFloor.rotation.x = -Math.PI / 2;
  subFloor.position.y = FLOOR_Y - 0.06;
  env.add(subFloor);

  const count = categories.length;
  const veilTextures = [];

  categories.forEach((category, i) => {
    const z = FIRST_Z - i * SPACING;
    const side = i % 2 === 0 ? 1 : -1;
    const id = CATEGORY_THEME[category.id] ?? THEME_ORDER[i % THEME_ORDER.length];
    const atmos = THEME_ATMOS[id] ?? THEME_ATMOS.street;
    const nextCat = categories[(i + 1) % count];
    const nextId = CATEGORY_THEME[nextCat.id] ?? THEME_ORDER[(i + 1) % THEME_ORDER.length];
    const nextAccent = ACCENTS[nextCat.id] ?? THEME_ATMOS[nextId]?.accent ?? GREEN;

    const cols = [];
    const scene = (THEMES[id] ?? THEMES.street)({
      cols,
      side,
      nextLabel: nextCat.label,
      nextAccent,
    });
    scene.env.position.set(0, 0, z);
    env.add(scene.env);

    // Entry portal archway on Room 0 and loop vestibules on both loop boundaries
    if (i === 0) {
      const entryArch = portalArchway({
        z: ROOM_FRONT,
        width: id === "construct" ? 42 : 36,
        height: 11.5,
        map: id === "construct" ? gridTexture([10, 3]) : brickTexture([10, 4]),
        color: id === "construct" ? 0xf6faf7 : 0x7e8a94,
        frameColor: 0x16202a,
        accent: ACCENTS[category.id] ?? atmos.accent,
        nextLabel: category.label,
        eyebrow: "SECTOR 01",
        cols,
        solidify: true,
      });
      entryArch.position.set(0, 0, z);
      env.add(entryArch);

      const frontVestibule = loopVestibule(z + ROOM_FRONT, 1, atmos.accent);
      env.add(frontVestibule.group);
      veilTextures.push(frontVestibule.veilTex);
    }

    if (i === count - 1) {
      const backVestibule = loopVestibule(z + BACK, -1, nextAccent);
      env.add(backVestibule.group);
      veilTextures.push(backVestibule.veilTex);
    }

    const zStart = z + ROOM_FRONT;
    const zEnd = z + BACK;
    const zCenter = (zStart + zEnd) / 2;

    if (scene.animate) {
      animators.push({ zCenter, fn: scene.animate });
    }
    for (const p of scene.props ?? []) props.push(p);
    for (const c of cols) colliders.push({ x0: c.x0, x1: c.x1, z0: c.z0 + z, z1: c.z1 + z });

    for (const rl of scene.roomLights ?? []) {
      rl.light.userData.animBase = rl.base;
      allRoomLights.push({ ...rl, zCenter });
    }

    const cardCenterX = side * CARD_X;
    const cardCenterZ = z + CARD_LOCAL_Z;
    const laid = layoutCategory(category, { x: cardCenterX, y: 2.1, z: cardCenterZ });
    panels.push(...laid.panels);
    headers.push(...laid.headers);

    const safeSpawnZ = z + 3;
    const spawnYaw = Math.atan2(-cardCenterX, safeSpawnZ - cardCenterZ);
    const accent = ACCENTS[category.id] ?? atmos.accent ?? GREEN;

    places.push({
      index: i,
      id: category.id,
      label: category.label,
      theme: id,
      accent,
      x: 0,
      z: safeSpawnZ,
      yaw: spawnYaw,
      zStart,
      zEnd,
      zCenter,
      cardX: cardCenterX,
      cardZ: cardCenterZ,
    });

    rooms.push({
      index: i,
      id: category.id,
      label: category.label,
      theme: id,
      accent,
      zStart,
      zEnd,
      zCenter,
      atmos,
    });
  });

  const lastZ = count ? FIRST_Z - (count - 1) * SPACING : FIRST_Z;
  const zTop = FIRST_Z + ROOM_FRONT;
  const zBottom = lastZ + BACK;

  return {
    env,
    layout: { panels, headers },
    places,
    rooms,
    roomLights: allRoomLights,
    ambientLight,
    hemiLight,
    colliders,
    loop: { near: zTop, far: zBottom },
    spawn: [0, 1.7, FIRST_Z + 4.5],
    look: [0, 1.7, FIRST_Z - 10],
    bounds: { x: 15.2, zMin: zBottom - 2, zMax: zTop + 2 },
    fog: [initialAtmos.fogColor, initialAtmos.fogDensity],
    background: initialAtmos.background,
    props,
    animate: (dt, t, camZ = 0) => {
      for (const tex of veilTextures) tex.offset.y -= dt * 0.28;
      for (const a of animators) {
        const active = Math.abs(camZ - a.zCenter) < 62;
        a.fn(dt, t, active);
      }
    },
  };
}

export const SCENE_ORDER = ["street", "lobby", "construct", "ship", "oracle", "keymaker"];

export const SCENE_NAMES = {
  street: "The Street",
  lobby: "The Lobby",
  construct: "The Construct",
  ship: "The Nebuchadnezzar",
  oracle: "The Oracle's Apartment",
  keymaker: "The Keymaker's Room",
};

// The world is one traversal of a scene per group, so the id only covers the
// `?scene=` override; the catalog decides the scenes.
export function getScene(_id) {
  return buildWorld;
}
