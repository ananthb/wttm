import * as THREE from "three";

export const GREEN = 0x4dff9e;
export const GREEN_DIM = 0x1f7a4d;
export const RED = 0xff3b5c;
export const BLUE = 0x3b7bff;
export const CYAN = 0x6cf0ff;

export const FLOOR_Y = -1.98;

export const CARD_W = 2.2;
export const CARD_H = 1.375;
export const GRID_X = 2.5;
export const GRID_Y = 1.8;

export const ACCENTS = {
  apps: 0x6cf0ff,
  media: 0xff8f3b,
  websites: 0x8f7bff,
  platform: 0x4dff9e,
  homeassistant: 0x3bd1ff,
  build: 0xffd23b,
};

export const GLYPHS =
  "ｦｧｨｩｪｫｬｭｮｯｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789";

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const smoothFactor = (dt, rate) => 1 - Math.exp(-Math.max(0, dt) * rate);

export function wrapAngle(a) {
  let r = (a + Math.PI) % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r - Math.PI;
}

export function lerpAngle(a, b, t) {
  return a + wrapAngle(b - a) * t;
}

export function colorToCss(hex) {
  return "#" + hex.toString(16).padStart(6, "0");
}

export function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function ellipsize(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + "…").width > maxWidth) t = t.slice(0, -1);
  return t + "…";
}

// Shrink the font until the text fits, then ellipsize as a last resort so a
// long name never spills out of its card.
export function fitText(ctx, text, maxWidth, size, minSize, weight = 600) {
  let s = size;
  ctx.font = `${weight} ${s}px monospace`;
  while (s > minSize && ctx.measureText(text).width > maxWidth) {
    s -= 2;
    ctx.font = `${weight} ${s}px monospace`;
  }
  return { size: s, text: s <= minSize ? ellipsize(ctx, text, maxWidth) : text };
}

export function rainTexture(repeatX = 6, repeatY = 3) {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, size, size);
  ctx.font = "16px monospace";
  ctx.textBaseline = "top";
  const columns = 16;
  const step = size / columns;
  for (let c = 0; c < columns; c++) {
    const x = c * step + step * 0.15;
    const glyphs = 18;
    for (let i = 0; i < glyphs; i++) {
      const y = (i / glyphs) * size;
      const head = i / glyphs;
      const alpha = clamp(1 - head, 0.06, 1) * (0.35 + Math.random() * 0.65);
      ctx.fillStyle = head > 0.92 ? "rgba(220,255,235,0.95)" : `rgba(77,255,158,${alpha})`;
      ctx.fillText(GLYPHS[(Math.random() * GLYPHS.length) | 0], x, y);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function labelSprite(text, color, width = 3) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const f = fitText(ctx, text, 470, 56, 24);
  ctx.font = `700 ${f.size}px monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = colorToCss(color);
  ctx.shadowBlur = 24;
  ctx.fillStyle = colorToCss(color);
  ctx.fillText(f.text, 256, 66);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  sprite.scale.set(width, width * 0.25, 1);
  return sprite;
}

export function portalSignTexture(roomLabel, accent = GREEN, eyebrow = "NEXT SECTOR") {
  const w = 768;
  const h = 192;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  const css = colorToCss(accent);

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "rgba(6, 16, 20, 0.96)");
  bg.addColorStop(1, "rgba(2, 8, 12, 0.98)");
  ctx.fillStyle = bg;
  roundedRect(ctx, 8, 8, w - 16, h - 16, 18);
  ctx.fill();

  ctx.lineWidth = 4;
  ctx.strokeStyle = css;
  ctx.shadowColor = css;
  ctx.shadowBlur = 14;
  roundedRect(ctx, 8, 8, w - 16, h - 16, 18);
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "600 26px monospace";
  ctx.fillStyle = css;
  ctx.globalAlpha = 0.85;
  ctx.fillText(eyebrow, w / 2, 52);
  ctx.globalAlpha = 1;

  const title = fitText(ctx, (roomLabel || "SECTOR").toUpperCase(), w - 72, 58, 28, 700);
  ctx.font = `700 ${title.size}px monospace`;
  ctx.fillStyle = "#ecfff5";
  ctx.shadowColor = css;
  ctx.shadowBlur = 10;
  ctx.fillText(title.text, w / 2, 124);
  ctx.shadowBlur = 0;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// --- Icon pack resolution & async image cache ------------------------------

export function resolveIconSource(raw) {
  if (typeof raw !== "string") return null;
  const v = raw.trim();
  if (!v) return null;
  if (v.startsWith("di:")) {
    const slug = v.slice(3).trim().replace(/^\/+/, "").replace(/\.svg$/i, "");
    return slug ? `https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/svg/${slug}.svg` : null;
  }
  if (v.startsWith("sh:")) {
    const slug = v.slice(3).trim().replace(/^\/+/, "").replace(/\.svg$/i, "");
    return slug ? `https://cdn.jsdelivr.net/gh/selfhst/icons/svg/${slug}.svg` : null;
  }
  if (v.startsWith("si:")) {
    const slug = v.slice(3).trim().replace(/^\/+/, "");
    return slug ? `https://cdn.simpleicons.org/${slug}/4dff9e` : null;
  }
  if (/^https?:\/\//i.test(v)) return v;
  return null;
}

function isSlugOrUrl(raw) {
  if (typeof raw !== "string") return false;
  const v = raw.trim();
  return (
    v.startsWith("di:") ||
    v.startsWith("sh:") ||
    v.startsWith("si:") ||
    /^https?:\/\//i.test(v)
  );
}

export function resolveAppIcon(app) {
  const url = resolveIconSource(app?.favicon) || resolveIconSource(app?.icon) || null;
  const rawIcon = typeof app?.icon === "string" ? app.icon.trim() : "";
  const emoji = rawIcon && !isSlugOrUrl(rawIcon) ? rawIcon : "";
  const titleChar = ((app?.title || "?").trim().match(/[A-Za-z0-9]/) || ["?"])[0].toUpperCase();
  return { url, emoji, monogram: titleChar };
}

const iconCache = new Map();

function loadIconImage(url, onLoaded) {
  let entry = iconCache.get(url);
  if (!entry) {
    entry = { status: "loading", img: null, listeners: new Set() };
    iconCache.set(url, entry);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => {
      entry.status = "loaded";
      entry.img = img;
      for (const cb of entry.listeners) cb(img);
      entry.listeners.clear();
    };
    img.onerror = () => {
      entry.status = "error";
      entry.listeners.clear();
    };
    img.src = url;
  }
  if (entry.status === "loaded" && entry.img) {
    return entry.img;
  }
  if (entry.status === "loading" && onLoaded) {
    entry.listeners.add(onLoaded);
  }
  return null;
}

function drawCardCanvas(canvas, app, accent, expanded, loadedImg) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, w, h);

  const accentCss = colorToCss(accent);
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, expanded ? "rgba(10, 34, 40, 0.98)" : "rgba(8, 26, 32, 0.96)");
  bg.addColorStop(1, "rgba(3, 11, 15, 0.97)");
  ctx.fillStyle = bg;
  roundedRect(ctx, 6, 6, w - 12, h - 12, 30);
  ctx.fill();

  ctx.lineWidth = expanded ? 4 : 3;
  ctx.strokeStyle = expanded ? accentCss : "rgba(77, 255, 158, 0.38)";
  roundedRect(ctx, 6, 6, w - 12, h - 12, 30);
  ctx.stroke();

  ctx.fillStyle = accentCss;
  ctx.globalAlpha = 0.9;
  roundedRect(ctx, 0, 34, 8, h - 68, 4);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Icon badge container on left side
  const badgeCx = 128;
  const badgeCy = h / 2;
  const badgeSize = 148;
  ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
  ctx.strokeStyle = "rgba(77, 255, 158, 0.22)";
  ctx.lineWidth = 2;
  roundedRect(ctx, badgeCx - badgeSize / 2, badgeCy - badgeSize / 2, badgeSize, badgeSize, 26);
  ctx.fill();
  ctx.stroke();

  const { emoji, monogram } = resolveAppIcon(app);
  let drewImage = false;
  if (loadedImg) {
    try {
      const maxIcon = 108;
      const nw = loadedImg.naturalWidth || maxIcon;
      const nh = loadedImg.naturalHeight || maxIcon;
      const scale = Math.min(maxIcon / nw, maxIcon / nh);
      const dw = nw * scale;
      const dh = nh * scale;
      ctx.drawImage(loadedImg, badgeCx - dw / 2, badgeCy - dh / 2, dw, dh);
      drewImage = true;
    } catch {
      drewImage = false;
    }
  }

  if (!drewImage) {
    if (emoji) {
      ctx.font = "92px sans-serif";
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.fillStyle = "#eafff4";
      ctx.fillText(emoji, badgeCx, badgeCy + 4);
    } else {
      ctx.font = "700 74px monospace";
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.fillStyle = accentCss;
      ctx.shadowColor = accentCss;
      ctx.shadowBlur = 16;
      ctx.fillText(monogram, badgeCx, badgeCy + 4);
      ctx.shadowBlur = 0;
    }
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 6;
  const title = fitText(ctx, app.title || "", 360, 56, 24);
  ctx.font = `600 ${title.size}px monospace`;
  ctx.fillStyle = "#e2ffef";
  ctx.fillText(title.text, 232, expanded ? 168 : 206);
  ctx.shadowBlur = 0;

  if (expanded) {
    const desc = (app.description || "").trim();
    if (desc) {
      ctx.font = "28px monospace";
      ctx.fillStyle = "rgba(148, 224, 190, 0.92)";
      ctx.fillText(ellipsize(ctx, desc, 370), 232, 228);
    }

    ctx.strokeStyle = "rgba(77, 255, 158, 0.55)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(232, 268);
    ctx.lineTo(582, 268);
    ctx.stroke();

    ctx.font = "25px monospace";
    ctx.fillStyle = accentCss;
    ctx.fillText("click to open ›", 232, 314);
  } else {
    ctx.textAlign = "right";
    ctx.font = "52px monospace";
    ctx.fillStyle = "rgba(77, 255, 158, 0.65)";
    ctx.fillText("›", 596, 222);
    ctx.textAlign = "left";
  }
}

// A card is drawn twice: collapsed shows the icon and name, expanded adds the
// description, so looking at one opens it the way the simple view does.
export function cardTexture(app, accent = GREEN, expanded = false) {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 400;

  const { url } = resolveAppIcon(app);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData = { disposed: false };

  const immediateImg = url
    ? loadIconImage(url, (img) => {
        if (tex.userData?.disposed) return;
        drawCardCanvas(canvas, app, accent, expanded, img);
        tex.needsUpdate = true;
      })
    : null;

  drawCardCanvas(canvas, app, accent, expanded, immediateImg);
  return tex;
}

export function gridFor(count) {
  const cols = count <= 1 ? 1 : count <= 4 ? 2 : count <= 9 ? 3 : 4;
  return { cols, rows: Math.ceil(count / cols) || 1 };
}

// One group's block of cards, facing +z and centred at (x, y, z). The world
// gives every group its own scene and lays that scene's cards out with this.
export function layoutCategory(category, { x = 0, y = 2, z = 0 } = {}) {
  const apps = category.apps ?? [];
  const { cols, rows } = gridFor(apps.length);
  const panels = apps.map((app, i) => {
    const col = i % cols;
    const row = (i / cols) | 0;
    return {
      app,
      categoryId: category.id,
      groupX: x,
      groupZ: z,
      x: x + (col - (cols - 1) / 2) * GRID_X,
      y: y + ((rows - 1) / 2 - row) * GRID_Y,
      z,
    };
  });
  const headers = [
    {
      label: category.label,
      accentId: category.id,
      x,
      y: y + (rows / 2) * GRID_Y + 0.85,
      z,
    },
  ];
  return { panels, headers };
}

export function makeCard(app, accent) {
  return new THREE.Mesh(
    new THREE.PlaneGeometry(CARD_W, CARD_H),
    new THREE.MeshBasicMaterial({
      map: cardTexture(app, accent, false),
      transparent: true,
      side: THREE.DoubleSide,
    })
  );
}

export function loginTexture(subtitle) {
  const w = 640;
  const h = 400;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "rgba(6,30,34,0.97)");
  bg.addColorStop(1, "rgba(2,10,14,0.97)");
  ctx.fillStyle = bg;
  roundedRect(ctx, 6, 6, w - 12, h - 12, 30);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = colorToCss(CYAN);
  roundedRect(ctx, 6, 6, w - 12, h - 12, 30);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = colorToCss(CYAN);
  ctx.shadowBlur = 24;
  ctx.fillStyle = "#eafffb";
  ctx.font = "700 92px monospace";
  ctx.fillText("LOG IN", w / 2, 160);

  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(150,220,235,0.9)";
  ctx.font = "30px monospace";
  ctx.fillText(subtitle, w / 2, 250);

  ctx.strokeStyle = colorToCss(CYAN);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 90, 300);
  ctx.lineTo(w / 2 + 90, 300);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeLoginPanel(subtitle) {
  return new THREE.Mesh(
    new THREE.PlaneGeometry(2.7, 1.65),
    new THREE.MeshBasicMaterial({
      map: loginTexture(subtitle),
      transparent: true,
      side: THREE.DoubleSide,
    })
  );
}

// Geometry helpers for scenes with optional bump/roughness/emissive materials.
export function box(
  w,
  h,
  d,
  color,
  {
    emissive = false,
    emissiveColor = null,
    emissiveIntensity = 1,
    opacity = 1,
    map = null,
    bumpMap = null,
    bumpScale = 0.04,
    roughnessMap = null,
    roughness = 0.85,
    metalness = 0.15,
  } = {}
) {
  const mat = emissive
    ? new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, map })
    : new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        transparent: opacity < 1,
        opacity,
        map,
        bumpMap,
        bumpScale,
        roughnessMap,
        ...(emissiveColor != null ? { emissive: emissiveColor, emissiveIntensity } : {}),
      });
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
}

export function cyl(
  rt,
  rb,
  h,
  color,
  {
    emissive = false,
    emissiveColor = null,
    emissiveIntensity = 1,
    opacity = 1,
    map = null,
    bumpMap = null,
    bumpScale = 0.03,
    roughness = 0.7,
    metalness = 0.3,
    segments = 20,
  } = {}
) {
  const mat = emissive
    ? new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, map })
    : new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        transparent: opacity < 1,
        opacity,
        map,
        bumpMap,
        bumpScale,
        ...(emissiveColor != null ? { emissive: emissiveColor, emissiveIntensity } : {}),
      });
  return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segments), mat);
}

// Procedural surfaces. Nothing is loaded from disk: each is drawn once to a
// cached canvas and wrapped in a CanvasTexture per call so repeats vary cleanly.
const surfaceCanvases = {};

function surface(key, size, draw, repeat, srgb = true) {
  let canvas = surfaceCanvases[key];
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    draw(canvas.getContext("2d"), size);
    surfaceCanvases[key] = canvas;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function speckle(ctx, size, count, spread = 0, base = 155, alphaMax = 0.06) {
  for (let i = 0; i < count; i++) {
    const g = spread ? (Math.random() - 0.5) * spread : 0;
    const r = Math.max(0, Math.min(255, (base + g) | 0));
    ctx.fillStyle = `rgba(${r},${r + 4},${r + 8},${0.02 + Math.random() * alphaMax})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 1.8, 1.8);
  }
}

function drawAsphalt(ctx, s) {
  ctx.fillStyle = "#11171f";
  ctx.fillRect(0, 0, s, s);
  speckle(ctx, s, 9000, 60, 145, 0.08);
  // Subtle damp patches and oil streaks
  for (let i = 0; i < 16; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const r = 24 + Math.random() * 55;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, "rgba(8, 14, 22, 0.35)");
    g.addColorStop(1, "rgba(8, 14, 22, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.strokeStyle = "rgba(0,0,0,0.45)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    ctx.beginPath();
    let x = Math.random() * s;
    let y = Math.random() * s;
    ctx.moveTo(x, y);
    for (let j = 0; j < 4; j++) {
      x += (Math.random() - 0.5) * 90;
      y += (Math.random() - 0.5) * 90;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function drawAsphaltRoughness(ctx, s) {
  ctx.fillStyle = "#c8c8c8";
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 20; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const r = 22 + Math.random() * 64;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, "rgba(25,25,25,0.85)");
    g.addColorStop(1, "rgba(200,200,200,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  speckle(ctx, s, 4000, 40, 175, 0.12);
}

function drawPlate(ctx, s) {
  ctx.fillStyle = "#1d252d";
  ctx.fillRect(0, 0, s, s);
  speckle(ctx, s, 3200, 35, 130, 0.06);
  const step = 128;
  for (let y = 0; y < s; y += step) {
    for (let x = 0; x < s; x += step) {
      const shade = 26 + ((x + y) % 256 === 0 ? 5 : 0);
      ctx.fillStyle = `rgb(${shade},${shade + 7},${shade + 14})`;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      ctx.strokeStyle = "#32404d";
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 3, y + 3, step - 6, step - 6);
    }
  }
  // Diamond-plate tread nubs + corner rivets
  ctx.fillStyle = "#3f4e5c";
  for (let y = 16; y < s; y += 32) {
    for (let x = 16; x < s; x += 32) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(((x + y) / 32) % 2 === 0 ? 0.65 : -0.65);
      ctx.fillRect(-5, -1.6, 10, 3.2);
      ctx.restore();
    }
  }
}

function drawPlateBump(ctx, s) {
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = "#303030";
  ctx.lineWidth = 4;
  for (let i = 0; i <= s; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(s, i);
    ctx.stroke();
  }
  ctx.fillStyle = "#dcdcdc";
  for (let y = 16; y < s; y += 32) {
    for (let x = 16; x < s; x += 32) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(((x + y) / 32) % 2 === 0 ? 0.65 : -0.65);
      ctx.fillRect(-5, -1.6, 10, 3.2);
      ctx.restore();
    }
  }
}

function drawPanel(ctx, s) {
  ctx.fillStyle = "#18212a";
  ctx.fillRect(0, 0, s, s);
  speckle(ctx, s, 3200, 26, 120, 0.05);
  ctx.strokeStyle = "#0b1117";
  ctx.lineWidth = 4;
  for (let i = 0; i <= s; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(s, i);
    ctx.stroke();
  }
  ctx.fillStyle = "#2d3b48";
  for (let x = 14; x < s; x += 128) {
    for (let y = 14; y < s; y += 128) {
      for (const [rx, ry] of [
        [x, y],
        [x + 100, y],
        [x, y + 100],
        [x + 100, y + 100],
      ]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.fillStyle = "rgba(77, 255, 158, 0.14)";
  for (let i = 0; i < 10; i++) {
    ctx.fillRect((Math.random() * (s - 60)) | 0, (Math.random() * (s - 10)) | 0, 34 + Math.random() * 44, 5);
  }
}

function drawBrick(ctx, s) {
  ctx.fillStyle = "#191512";
  ctx.fillRect(0, 0, s, s);
  const bw = 64;
  const bh = 28;
  for (let row = 0, y = 0; y < s; y += bh, row++) {
    const off = row % 2 ? -bw / 2 : 0;
    for (let x = off; x < s; x += bw) {
      const v = 54 + Math.random() * 38;
      ctx.fillStyle = `rgb(${(v + 24) | 0},${(v + 4) | 0},${(v - 6) | 0})`;
      ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      ctx.fillStyle = "rgba(255,255,255,0.04)";
      ctx.fillRect(x + 2, y + 2, bw - 4, 3);
    }
  }
  speckle(ctx, s, 3200, 24, 110, 0.06);
}

function drawBrickBump(ctx, s) {
  ctx.fillStyle = "#353535";
  ctx.fillRect(0, 0, s, s);
  const bw = 64;
  const bh = 28;
  for (let row = 0, y = 0; y < s; y += bh, row++) {
    const off = row % 2 ? -bw / 2 : 0;
    for (let x = off; x < s; x += bw) {
      const v = 165 + Math.random() * 45;
      ctx.fillStyle = `rgb(${v | 0},${v | 0},${v | 0})`;
      ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
    }
  }
}

function drawPlaster(ctx, s) {
  ctx.fillStyle = "#6b5642";
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 65; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const r = 18 + Math.random() * 55;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, Math.random() < 0.5 ? "rgba(255,230,195,0.06)" : "rgba(35,20,10,0.08)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  speckle(ctx, s, 7000, 20, 175, 0.06);
}

function drawStone(ctx, s) {
  ctx.fillStyle = "#1c150c";
  ctx.fillRect(0, 0, s, s);
  const bw = 96;
  const bh = 48;
  for (let row = 0, y = 0; y < s; y += bh, row++) {
    const off = row % 2 ? -bw / 2 : 0;
    for (let x = off; x < s; x += bw) {
      const v = 46 + Math.random() * 34;
      ctx.fillStyle = `rgb(${(v + 30) | 0},${(v + 16) | 0},${(v - 2) | 0})`;
      ctx.fillRect(x + 3, y + 3, bw - 6, bh - 6);
      ctx.strokeStyle = "rgba(255, 220, 160, 0.08)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 4, y + 4, bw - 8, bh - 8);
    }
  }
  speckle(ctx, s, 4500, 28, 120, 0.07);
}

function drawStoneBump(ctx, s) {
  ctx.fillStyle = "#282828";
  ctx.fillRect(0, 0, s, s);
  const bw = 96;
  const bh = 48;
  for (let row = 0, y = 0; y < s; y += bh, row++) {
    const off = row % 2 ? -bw / 2 : 0;
    for (let x = off; x < s; x += bw) {
      const v = 160 + Math.random() * 50;
      ctx.fillStyle = `rgb(${v | 0},${v | 0},${v | 0})`;
      ctx.fillRect(x + 3, y + 3, bw - 6, bh - 6);
    }
  }
  speckle(ctx, s, 3000, 40, 160, 0.14);
}

function drawWood(ctx, s) {
  ctx.fillStyle = "#3a2514";
  ctx.fillRect(0, 0, s, s);
  const pw = 64;
  for (let x = 0; x < s; x += pw) {
    const v = 48 + Math.random() * 24;
    ctx.fillStyle = `rgb(${(v + 38) | 0},${(v + 14) | 0},${(v - 4) | 0})`;
    ctx.fillRect(x + 1, 0, pw - 2, s);
    ctx.strokeStyle = "rgba(18, 9, 4, 0.45)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, 0, pw - 2, s);
    // Horizontal plank joint
    const joint = ((x / pw) * 190 + 80) % s;
    ctx.beginPath();
    ctx.moveTo(x + 1, joint);
    ctx.lineTo(x + pw - 1, joint);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(15, 7, 2, 0.18)";
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 240; i++) {
    const x = Math.random() * s;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(
      x + (Math.random() - 0.5) * 10,
      s * 0.33,
      x + (Math.random() - 0.5) * 10,
      s * 0.66,
      x + (Math.random() - 0.5) * 8,
      s
    );
    ctx.stroke();
  }
}

function drawWoodBump(ctx, s) {
  ctx.fillStyle = "#b8b8b8";
  ctx.fillRect(0, 0, s, s);
  const pw = 64;
  ctx.strokeStyle = "#303030";
  ctx.lineWidth = 3;
  for (let x = 0; x < s; x += pw) {
    ctx.strokeRect(x + 1, 0, pw - 2, s);
  }
  ctx.strokeStyle = "rgba(60,60,60,0.35)";
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 200; i++) {
    const x = Math.random() * s;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (Math.random() - 0.5) * 6, s);
    ctx.stroke();
  }
}

function drawGrid(ctx, s) {
  ctx.fillStyle = "#f4f7f5";
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = "rgba(182, 194, 188, 0.45)";
  ctx.lineWidth = 1;
  for (let i = 0; i <= s; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(s, i);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(148, 164, 156, 0.7)";
  ctx.lineWidth = 2;
  for (let i = 0; i <= s; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(s, i);
    ctx.stroke();
  }
}

function drawMarble(ctx, s) {
  ctx.fillStyle = "#d5d0c4";
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 42; i++) {
    ctx.strokeStyle = `rgba(115, 110, 98, ${0.07 + Math.random() * 0.16})`;
    ctx.lineWidth = 1 + Math.random() * 2.5;
    ctx.beginPath();
    let x = Math.random() * s;
    let y = Math.random() * s;
    ctx.moveTo(x, y);
    for (let j = 0; j < 5; j++) {
      x += (Math.random() - 0.5) * 90;
      y += (Math.random() - 0.5) * 90;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(86, 82, 72, 0.55)";
  ctx.lineWidth = 3;
  for (let i = 0; i <= s; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(s, i);
    ctx.stroke();
  }
}

function drawRug(ctx, s) {
  ctx.fillStyle = "#6c2420";
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = "#c89652";
  ctx.lineWidth = 16;
  ctx.strokeRect(22, 22, s - 44, s - 44);
  ctx.strokeStyle = "#2b4139";
  ctx.lineWidth = 8;
  ctx.strokeRect(48, 48, s - 96, s - 96);
  // Central diamond motif
  ctx.fillStyle = "#8a372a";
  ctx.beginPath();
  ctx.moveTo(s / 2, 96);
  ctx.lineTo(s - 96, s / 2);
  ctx.lineTo(s / 2, s - 96);
  ctx.lineTo(96, s / 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#d9ad68";
  ctx.lineWidth = 4;
  ctx.stroke();
  speckle(ctx, s, 4000, 30, 150, 0.08);
}

function drawSoftParticle(ctx, s) {
  const r = s / 2;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.4, "rgba(255,255,255,0.6)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
}

function drawRainStreak(ctx, s) {
  const g = ctx.createLinearGradient(0, 0, 0, s);
  g.addColorStop(0, "rgba(180,245,255,0)");
  g.addColorStop(0.35, "rgba(160,240,255,0.65)");
  g.addColorStop(0.85, "rgba(220,255,255,0.95)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(s * 0.43, 0, s * 0.14, s);
}

export function asphaltTexture(repeat = [1, 1]) {
  return surface("asphalt512", 512, drawAsphalt, repeat);
}

export function asphaltRoughnessTexture(repeat = [1, 1]) {
  return surface("asphaltRough512", 512, drawAsphaltRoughness, repeat, false);
}

export function plateTexture(repeat = [1, 1]) {
  return surface("plate512", 512, drawPlate, repeat);
}

export function plateBumpTexture(repeat = [1, 1]) {
  return surface("plateBump512", 512, drawPlateBump, repeat, false);
}

export function panelTexture(repeat = [1, 1]) {
  return surface("panel512", 512, drawPanel, repeat);
}

export function brickTexture(repeat = [1, 1]) {
  return surface("brick512", 512, drawBrick, repeat);
}

export function brickBumpTexture(repeat = [1, 1]) {
  return surface("brickBump512", 512, drawBrickBump, repeat, false);
}

export function plasterTexture(repeat = [1, 1]) {
  return surface("plaster512", 512, drawPlaster, repeat);
}

export function stoneTexture(repeat = [1, 1]) {
  return surface("stone512", 512, drawStone, repeat);
}

export function stoneBumpTexture(repeat = [1, 1]) {
  return surface("stoneBump512", 512, drawStoneBump, repeat, false);
}

export function woodTexture(repeat = [1, 1]) {
  return surface("wood512", 512, drawWood, repeat);
}

export function woodBumpTexture(repeat = [1, 1]) {
  return surface("woodBump512", 512, drawWoodBump, repeat, false);
}

export function gridTexture(repeat = [1, 1]) {
  return surface("grid512", 512, drawGrid, repeat);
}

export function marbleTexture(repeat = [4, 4]) {
  return surface("marble512", 512, drawMarble, repeat);
}

export function rugTexture(repeat = [1, 1]) {
  return surface("rug512", 512, drawRug, repeat);
}

export function softParticleTexture() {
  return surface("softParticle", 64, drawSoftParticle, [1, 1]);
}

export function rainStreakTexture() {
  return surface("rainStreak", 64, drawRainStreak, [1, 1]);
}
