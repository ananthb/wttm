import * as THREE from "three";
import * as util from "./three/util.js";
import { getScene } from "./three/scenes.js";

const {
  GREEN,
  RED,
  BLUE,
  ACCENTS,
  clamp,
  lerp,
  lerpAngle,
  easeOut,
  smoothFactor,
  colorToCss,
  makeCard,
  makeLoginPanel,
  labelSprite,
  rainTexture,
  box,
} = util;

// The opening is fixed: over Neo's shoulder, down to his desk and the pills.
const ATTRACT_START = new THREE.Vector3(1.15, 2.1, 3.5);
const ATTRACT_END = new THREE.Vector3(0.45, 1.78, 1.9);
const ATTRACT_LOOK = new THREE.Vector3(0.1, 1.4, 0.2);
const ATTRACT_ZOOM = 4.0;
const ENTER_DURATION = 1.7;

const SPEED = 7.2;
const LOOK = 0.0024;
const GLIDE_DURATION = 0.65;

const reduced =
  typeof matchMedia === "function" &&
  matchMedia("(prefers-reduced-motion: reduce)").matches;

const SCOPED_CSS = `
wttm-scene .minimap {
  position: absolute;
  right: clamp(0.85rem, 2.6vw, 2rem);
  top: 50%;
  transform: translateY(-50%);
  z-index: 6;
  pointer-events: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.55rem;
  padding: 0.7rem 0.45rem;
  border-radius: 999px;
  background: rgba(3, 12, 16, 0.78);
  border: 1px solid rgba(77, 255, 158, 0.28);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(8px);
}

wttm-scene .minimap-track {
  position: relative;
  width: 2px;
  height: min(44vh, 19rem);
  margin: 0.45rem 0.65rem;
  background: linear-gradient(rgba(77, 255, 158, 0.55), rgba(77, 255, 158, 0.18));
}

wttm-scene .minimap-place {
  position: absolute;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 1.45rem;
  height: 1.45rem;
  padding: 0;
  border-radius: 50%;
  border: 1px solid rgba(77, 255, 158, 0.55);
  background: rgba(4, 16, 14, 0.92);
  color: #a9f5cd;
  font-family: inherit;
  font-size: 0.65rem;
  font-weight: 700;
  line-height: 1;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: transform 0.15s ease, background 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
}

wttm-scene .minimap-place:hover,
wttm-scene .minimap-place:focus-visible {
  transform: translate(-50%, -50%) scale(1.14);
  border-color: var(--room-accent, #4dff9e);
  background: rgba(12, 36, 28, 0.98);
  color: #ffffff;
  outline: none;
}

wttm-scene .minimap-place.is-active {
  background: var(--room-accent, #4dff9e);
  border-color: #ffffff;
  color: #03100a;
  box-shadow: 0 0 12px var(--room-accent, #4dff9e);
  transform: translate(-50%, -50%) scale(1.12);
}

wttm-scene .minimap-label {
  position: absolute;
  right: 1.95rem;
  top: 50%;
  transform: translateY(-50%) translateX(4px);
  white-space: nowrap;
  font-family: inherit;
  font-size: 0.64rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #e4fff0;
  background: rgba(3, 12, 16, 0.92);
  border: 1px solid rgba(77, 255, 158, 0.35);
  border-radius: 0.35rem;
  padding: 0.2rem 0.5rem;
  opacity: 0;
  transition: opacity 0.16s ease, transform 0.16s ease;
  pointer-events: none;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.4);
}

wttm-scene .minimap-place:hover .minimap-label,
wttm-scene .minimap-place:focus-visible .minimap-label {
  opacity: 1;
  transform: translateY(-50%) translateX(0);
}

@media (min-width: 720px) {
  wttm-scene .minimap-place.is-active .minimap-label {
    opacity: 0.88;
    border-color: var(--room-accent, rgba(77, 255, 158, 0.5));
    transform: translateY(-50%) translateX(0);
  }
}

wttm-scene .minimap-you {
  position: absolute;
  left: 50%;
  width: 0.55rem;
  height: 0.55rem;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  background: #6cf0ff;
  box-shadow: 0 0 10px #6cf0ff;
  pointer-events: none;
  z-index: 2;
}

wttm-scene .minimap-lock {
  font-family: inherit;
  font-size: 0.56rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #a9f5cd;
  background: rgba(8, 24, 20, 0.9);
  border: 1px solid rgba(77, 255, 158, 0.38);
  border-radius: 999px;
  padding: 0.25rem 0.45rem;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}

wttm-scene .minimap-lock:hover,
wttm-scene .minimap-lock:focus-visible {
  background: rgba(77, 255, 158, 0.18);
  border-color: #4dff9e;
  outline: none;
}

wttm-scene .minimap-lock.is-locked {
  color: #03100a;
  background: #6cf0ff;
  border-color: #ffffff;
}

wttm-scene .room-banner {
  position: absolute;
  top: clamp(1rem, 3.6vh, 2.5rem);
  left: 50%;
  transform: translateX(-50%) translateY(-8px);
  z-index: 7;
  pointer-events: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
  padding: 0.45rem 1.25rem 0.5rem;
  border-radius: 0.45rem;
  background: rgba(3, 12, 16, 0.82);
  border: 1px solid var(--banner-accent, rgba(77, 255, 158, 0.45));
  box-shadow: 0 8px 26px rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(8px);
  opacity: 0;
  transition: opacity 0.35s ease, transform 0.35s ease;
  text-align: center;
}

wttm-scene .room-banner.is-visible {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}

wttm-scene .room-banner-sector {
  font-size: 0.62rem;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--banner-accent, #4dff9e);
  opacity: 0.9;
}

wttm-scene .room-banner-title {
  font-size: clamp(0.85rem, 1.8vw, 1.15rem);
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #ecfff5;
}

wttm-scene .prop-hint {
  position: absolute;
  left: 50%;
  bottom: clamp(4.2rem, 8.5vh, 6.2rem);
  transform: translateX(-50%) translateY(6px);
  z-index: 7;
  pointer-events: none;
  padding: 0.4rem 0.95rem;
  border-radius: 999px;
  background: rgba(3, 12, 16, 0.88);
  border: 1px solid rgba(77, 255, 158, 0.45);
  color: #e4fff0;
  font-size: 0.74rem;
  letter-spacing: 0.06em;
  white-space: nowrap;
  opacity: 0;
  transition: opacity 0.16s ease, transform 0.16s ease;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(6px);
}

wttm-scene .prop-hint.is-visible {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}
`;

class WttmScene extends HTMLElement {
  constructor() {
    super();
    this.stage = "attract";
    this.sceneId = "downtown";
    this.catalog = null;
    this.def = null;
    this.env = null;
    this.panels = [];
    this.headers = [];
    this.pills = [];
    this.interactives = [];
    this.cardTextures = new Map();
    this.minimapEl = null;
    this.minimapYou = null;
    this.minimapSpan = null;
    this.minimapItems = [];
    this.lockBtn = null;
    this.roomBannerEl = null;
    this.roomBannerSector = null;
    this.roomBannerTitle = null;
    this.roomBannerTtl = 0;
    this.propHintEl = null;
    this.hintText = "";
    this.styleEl = null;
    this.colliders = [];
    this.loopBounds = null;
    this.hovered = null;
    this.pointer = new THREE.Vector2();
    this.yaw = 0;
    this.pitch = 0;
    this.parallaxYaw = 0;
    this.parallaxPitch = 0;
    this.targetParallaxYaw = 0;
    this.targetParallaxPitch = 0;
    this.keys = {};
    this.vel = new THREE.Vector2();
    this.walkPhase = 0;
    this.time = 0;
    this.introT = 0;
    this.enterT = 0;
    this.glide = null;
    this.activeRoomIdx = -1;
    this.locked = false;
    this.mouseDrag = null;
    this.lastActive = -1;
    this.loggedIn = false;
    this.loginPanel = null;
    this.touchDrag = null;
    this.gyroEnabled = false;
    this.gyroBase = null;
    this._bgTarget = new THREE.Color();
    this._fogTarget = new THREE.Color();
    this._ambTarget = new THREE.Color();
    this._hemiSkyTarget = new THREE.Color();
    this._hemiGroundTarget = new THREE.Color();
  }

  connectedCallback() {
    if (this.renderer) return;
    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      this.emit({ type: "nogl" });
      return;
    }
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.appendChild(this.renderer.domElement);

    if (!this.styleEl) {
      const style = document.createElement("style");
      style.textContent = SCOPED_CSS;
      this.appendChild(style);
      this.styleEl = style;
    }

    this.ensureHudElements();

    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 260);
    this.camera.position.copy(ATTRACT_START);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x02040a);
    this.scene.fog = new THREE.FogExp2(0x02060a, 0.03);

    this.raycaster = new THREE.Raycaster();
    this.clock = new THREE.Clock();

    this.buildIntro();

    this.onResize = () => this.resize();
    this.onPointerMove = (e) => this.handlePointerMove(e);
    this.onPointerDown = (e) => this.handlePointerDown(e);
    this.onPointerUp = (e) => this.handlePointerUp(e);
    this.onKeyDown = (e) => this.handleKeyDown(e);
    this.onKeyUp = (e) => {
      this.keys[e.code] = false;
    };
    this.onLockChange = () => {
      const nextLocked = document.pointerLockElement === this.renderer?.domElement;
      if (nextLocked && !this.locked) {
        this.yaw += this.parallaxYaw;
        this.pitch = clamp(this.pitch + this.parallaxPitch, -1.15, 1.15);
        this.parallaxYaw = 0;
        this.parallaxPitch = 0;
        this.targetParallaxYaw = 0;
        this.targetParallaxPitch = 0;
      }
      this.locked = nextLocked;
      this.style.cursor = this.locked ? "none" : "default";
      if (this.lockBtn) {
        this.lockBtn.classList.toggle("is-locked", this.locked);
        this.lockBtn.textContent = this.locked ? "ESC" : "LOOK";
        this.lockBtn.title = this.locked ? "Press Esc to release pointer" : "Lock mouse look (Space)";
      }
    };

    addEventListener("resize", this.onResize);
    addEventListener("pointerup", this.onPointerUp);
    addEventListener("keydown", this.onKeyDown);
    addEventListener("keyup", this.onKeyUp);
    document.addEventListener("pointerlockchange", this.onLockChange);
    this.addEventListener("pointermove", this.onPointerMove);
    this.addEventListener("pointerdown", this.onPointerDown);
    this.addEventListener("wheel", (e) => e.preventDefault(), { passive: false });

    this.resize();
    this.emit({ type: "ready" });
    this.loop = () => {
      this.raf = requestAnimationFrame(this.loop);
      this.frame();
    };
    this.loop();
  }

  disconnectedCallback() {
    cancelAnimationFrame(this.raf);
    removeEventListener("resize", this.onResize);
    removeEventListener("pointerup", this.onPointerUp);
    removeEventListener("keydown", this.onKeyDown);
    removeEventListener("keyup", this.onKeyUp);
    document.removeEventListener("pointerlockchange", this.onLockChange);
    this.disposeScene();
    if (this.roomBannerEl) {
      this.roomBannerEl.remove();
      this.roomBannerEl = null;
    }
    if (this.propHintEl) {
      this.propHintEl.remove();
      this.propHintEl = null;
    }
    if (this.styleEl) {
      this.styleEl.remove();
      this.styleEl = null;
    }
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
  }

  ensureHudElements() {
    if (!this.roomBannerEl) {
      const banner = document.createElement("div");
      banner.className = "room-banner";
      const sector = document.createElement("div");
      sector.className = "room-banner-sector";
      const title = document.createElement("div");
      title.className = "room-banner-title";
      banner.append(sector, title);
      this.appendChild(banner);
      this.roomBannerEl = banner;
      this.roomBannerSector = sector;
      this.roomBannerTitle = title;
    }
    if (!this.propHintEl) {
      const hint = document.createElement("div");
      hint.className = "prop-hint";
      this.appendChild(hint);
      this.propHintEl = hint;
    }
  }

  // --- messaging -----------------------------------------------------------

  emit(detail) {
    this.dispatchEvent(new CustomEvent("wttm", { detail, bubbles: true, composed: true }));
  }

  active() {
    if (this.time - this.lastActive > 0.5) {
      this.lastActive = this.time;
      this.emit({ type: "active" });
    }
  }

  send(msg) {
    if (!msg || !this.scene) return;
    if (msg.type === "catalog") {
      this.catalog = msg;
      if (this.stage === "inside" || this.stage === "entering") this.loadScene(this.sceneId);
    } else if (msg.type === "scene") {
      this.sceneId = msg.id;
      if (this.stage === "inside" || this.stage === "entering") this.loadScene(this.sceneId);
    } else if (msg.type === "auth") {
      this.loggedIn = !!msg.loggedIn;
      if (this.stage === "inside" || this.stage === "entering") this.loadScene(this.sceneId);
    } else if (msg.type === "input") {
      this.keys[msg.key] = !!msg.down;
      if (msg.down) this.active();
    } else if (msg.type === "enter") {
      this.enter(!!msg.instant);
    } else if (msg.type === "jump") {
      if (Number.isInteger(msg.index)) this.jumpToRoom(msg.index);
    } else if (msg.type === "reset") {
      this.reset();
    }
  }

  // --- intro ---------------------------------------------------------------

  buildIntro() {
    const group = new THREE.Group();
    this.introGroup = group;
    this.scene.add(group);

    const rain = rainTexture();
    this.rain = rain;
    const rainPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 80),
      new THREE.MeshBasicMaterial({
        map: rain,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    rainPlane.position.set(0, 8, -28);
    group.add(rainPlane);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.MeshStandardMaterial({ color: 0x05080a, roughness: 1 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -2;
    group.add(floor);
    group.add(new THREE.AmbientLight(0x223a2c, 1.3));
    const key = new THREE.PointLight(GREEN, 14, 60);
    key.position.set(0, 6, -4);
    group.add(key);

    const dark = new THREE.MeshStandardMaterial({ color: 0x0b1418, roughness: 0.85, metalness: 0.1 });
    const desk = box(3.4, 0.08, 1.3, 0x0e1a1c);
    desk.position.set(0, 1.0, 0.35);
    group.add(desk);
    for (const lx of [-1.5, 1.5]) {
      const leg = box(0.1, 1.0, 1.1, 0x0b1418);
      leg.position.set(lx, 0.5, 0.35);
      group.add(leg);
    }
    const monitor = box(1.6, 1.05, 0.1, 0x0b1418);
    monitor.position.set(0, 1.58, 0.0);
    group.add(monitor);
    const stand = box(0.2, 0.6, 0.2, 0x0b1418);
    stand.position.set(0, 1.3, 0.02);
    group.add(stand);

    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 340;
    const sctx = canvas.getContext("2d");
    sctx.fillStyle = "#020806";
    sctx.fillRect(0, 0, 512, 340);
    sctx.font = "22px monospace";
    sctx.fillStyle = "#4dff9e";
    ["Wake up, Neo...", "The Matrix has you...", "Follow the white rabbit.", "Knock, knock, Neo."].forEach((line, i) =>
      sctx.fillText(line, 28, 74 + i * 48)
    );
    const screenTex = new THREE.CanvasTexture(canvas);
    screenTex.colorSpace = THREE.SRGBColorSpace;
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.42, 0.9),
      new THREE.MeshBasicMaterial({ map: screenTex })
    );
    screen.position.set(0, 1.58, 0.06);
    group.add(screen);
    const screenGlow = new THREE.PointLight(GREEN, 3, 6);
    screenGlow.position.set(0, 1.5, 0.6);
    group.add(screenGlow);

    const figure = new THREE.Group();
    figure.position.set(0, 0, 1.25);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.5, 12, 20), dark);
    torso.position.set(0, 1.0, 0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 24), dark);
    head.position.set(0, 1.52, -0.04);
    figure.add(torso, head);
    group.add(figure);

    this.pills = [this.makePill(RED, "red", -0.78), this.makePill(BLUE, "blue", 0.78)];
    for (const pill of this.pills) group.add(pill.group);
  }

  makePill(color, id, x) {
    const group = new THREE.Group();
    group.position.set(x, 1.18, 0.62);
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.85,
      roughness: 0.28,
      metalness: 0.4,
    });
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.44, 12, 24), mat);
    mesh.rotation.z = Math.PI / 2;
    mesh.userData = { kind: "pill", id };
    group.add(mesh);
    group.add(new THREE.PointLight(color, 5, 7));
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 24, 24),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    group.add(halo);
    const label = labelSprite(id.toUpperCase() + " PILL", color, 2.3);
    label.position.set(0, -0.62, 0);
    group.add(label);
    this.interactives.push(mesh);
    return { group, mesh, halo, id };
  }

  // --- scene ---------------------------------------------------------------

  disposeScene() {
    for (const panel of this.panels) {
      this.scene.remove(panel.mesh);
      panel.mesh.geometry.dispose();
      const cmap = panel.mesh.userData.collapsedMap;
      if (cmap) {
        if (cmap.userData) cmap.userData.disposed = true;
        cmap.dispose();
      }
      if (panel.mesh.material.map && panel.mesh.material.map !== cmap) {
        if (panel.mesh.material.map.userData) panel.mesh.material.map.userData.disposed = true;
        panel.mesh.material.map.dispose();
      }
      panel.mesh.material.dispose();
      panel.ring.geometry.dispose();
      panel.ring.material.dispose();
    }
    for (const tex of this.cardTextures.values()) {
      if (tex.userData) tex.userData.disposed = true;
      tex.dispose();
    }
    this.cardTextures.clear();
    if (this.minimapEl) {
      this.minimapEl.remove();
      this.minimapEl = null;
      this.minimapYou = null;
      this.minimapSpan = null;
      this.minimapItems = [];
      this.lockBtn = null;
    }
    for (const header of this.headers) {
      this.scene.remove(header);
      header.material.map?.dispose();
      header.material.dispose();
    }
    this.panels = [];
    this.headers = [];
    if (this.loginPanel) {
      this.scene.remove(this.loginPanel);
      this.loginPanel.geometry.dispose();
      this.loginPanel.material.map?.dispose();
      this.loginPanel.material.dispose();
      this.loginPanel = null;
    }
    if (this.env) {
      this.scene.remove(this.env);
      this.env.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of mats) {
          m.map?.dispose?.();
          m.bumpMap?.dispose?.();
          m.roughnessMap?.dispose?.();
          m.dispose?.();
        }
      });
      this.env = null;
    }
    this.def = null;
    this.activeRoomIdx = -1;
  }

  loadScene(id) {
    this.disposeScene();
    const catalog = this.catalog ?? { categories: [] };
    const def = getScene(id)({ THREE, catalog, util });
    this.def = def;
    this.colliders = def.colliders ?? [];
    this.loopBounds = def.loop ?? null;
    this.env = def.env;
    this.scene.add(def.env);
    this.scene.background = new THREE.Color(def.background);
    this.scene.fog = new THREE.FogExp2(def.fog[0], def.fog[1]);

    this.interactives = this.pills.map((p) => p.mesh);
    for (const p of def.props ?? []) this.interactives.push(p);

    const insideNow = this.stage === "inside";
    const { panels, headers } = def.layout;
    for (const header of headers) {
      const sprite = labelSprite(header.label.toUpperCase(), ACCENTS[header.accentId] ?? GREEN, 3.2);
      sprite.position.set(header.x, header.y, header.z);
      sprite.visible = insideNow;
      this.scene.add(sprite);
      this.headers.push(sprite);
    }
    for (const p of panels) {
      const accent = ACCENTS[p.categoryId] ?? GREEN;
      const mesh = makeCard(p.app, accent);
      mesh.position.set(p.x, p.y, p.z);
      mesh.scale.setScalar(insideNow ? 1 : 0.001);
      mesh.visible = insideNow;
      mesh.userData = {
        kind: "app",
        id: p.app.id,
        baseY: p.y,
        app: p.app,
        accent,
        collapsedMap: mesh.material.map,
        expanded: false,
      };
      const ring = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.PlaneGeometry(util.CARD_W * 1.02, util.CARD_H * 1.03)),
        new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: 0 })
      );
      ring.position.z = 0.01;
      mesh.add(ring);
      this.scene.add(mesh);
      this.interactives.push(mesh);
      this.panels.push({
        mesh,
        ring,
        pop: 0,
        base: {
          x: p.x,
          y: p.y,
          z: p.z,
          groupX: p.groupX ?? p.x,
          groupZ: p.groupZ ?? p.z,
        },
      });
    }

    this.buildMinimap();
    if (!this.loggedIn) this.addLoginPanel(insideNow);
    if (insideNow) {
      this.syncRoomAtmosphere(1, true);
      this.updateRoomTracking(true);
    }
  }

  addLoginPanel(visibleNow = false) {
    const panel = makeLoginPanel("See everything you can reach");
    const spawn = this.def.spawn;
    panel.position.set(-3.2, spawn[1] + 0.15, spawn[2] - 4.2);
    panel.scale.setScalar(visibleNow ? 1 : 0.001);
    panel.visible = visibleNow;
    panel.userData = {
      kind: "login",
      id: "login",
      baseX: panel.position.x,
      baseY: panel.position.y,
      baseZ: panel.position.z,
    };
    this.scene.add(panel);
    this.interactives.push(panel);
    this.loginPanel = panel;
  }

  spawnLookAngles() {
    if (!this.def) return { yaw: 0, pitch: 0 };
    const [sx, sy, sz] = this.def.spawn;
    const [lx, ly, lz] = this.def.look;
    const dx = lx - sx;
    const dy = ly - sy;
    const dz = lz - sz;
    const yaw = Math.atan2(-dx, -dz);
    const pitch = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -1.15, 1.15);
    return { yaw, pitch };
  }

  enter(instant = false) {
    if (instant) {
      if (this.stage === "inside") return;
      this.stage = "inside";
      this.enterT = 1;
      this.glide = null;
      this.introGroup.visible = false;
      this.loadScene(this.sceneId);
      if (this.def) {
        const [sx, sy, sz] = this.def.spawn;
        this.camera.position.set(sx, sy, sz);
        const { yaw, pitch } = this.spawnLookAngles();
        this.yaw = yaw;
        this.pitch = pitch;
        this.parallaxYaw = 0;
        this.parallaxPitch = 0;
        this.vel.set(0, 0);
        this.syncRoomAtmosphere(1, true);
        this.updateRoomTracking(true);
      }
      this.emit({ type: "entered" });
      return;
    }

    if (this.stage === "inside" || this.stage === "entering") return;
    this.stage = "entering";
    this.enterT = 0;
    this.glide = null;
    this.introGroup.visible = false;
    this.loadScene(this.sceneId);
    this.emit({ type: "entered" });
  }

  reset() {
    this.stage = "attract";
    this.introT = 0;
    this.enterT = 0;
    this.glide = null;
    this.yaw = 0;
    this.pitch = 0;
    this.parallaxYaw = 0;
    this.parallaxPitch = 0;
    this.targetParallaxYaw = 0;
    this.targetParallaxPitch = 0;
    this.vel.set(0, 0);
    this.introGroup.visible = true;
    this.disposeScene();
    this.scene.background = new THREE.Color(0x02040a);
    this.scene.fog = new THREE.FogExp2(0x02060a, 0.03);
    for (const pill of this.pills) pill.group.visible = true;
    this.camera.position.copy(ATTRACT_START);
    this.setPropHint("");
    this.hideRoomBanner();
    if (this.locked) document.exitPointerLock();
  }

  // --- input ---------------------------------------------------------------

  resize() {
    if (!this.renderer) return;
    const w = this.clientWidth || innerWidth;
    const h = this.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  requestLock() {
    try {
      this.renderer?.domElement?.requestPointerLock?.();
    } catch {
      /* ignore */
    }
  }

  setPointerFrom(e) {
    const rect = this.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.pointer.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -(((e.clientY - rect.top) / rect.height) * 2 - 1)
    );
  }

  handleKeyDown(e) {
    if (e.target?.closest?.(".group-dialog")) return;
    const tag = e.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

    this.keys[e.code] = true;
    this.active();

    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }

    if (this.stage === "inside" && !e.metaKey && !e.ctrlKey && !e.altKey) {
      if (e.code === "Space" && !e.repeat) {
        if (this.locked) document.exitPointerLock();
        else this.requestLock();
        return;
      }
      if (!e.repeat && e.key >= "1" && e.key <= "9") {
        this.jumpToRoom(Number(e.key) - 1);
      }
    }
  }

  handlePointerMove(e) {
    if (this.locked) {
      this.yaw -= e.movementX * LOOK;
      this.pitch = clamp(this.pitch - e.movementY * LOOK, -1.15, 1.15);
    } else if (e.pointerType === "touch" && this.touchDrag) {
      const dx = e.clientX - this.touchDrag.x;
      const dy = e.clientY - this.touchDrag.y;
      this.touchDrag.x = e.clientX;
      this.touchDrag.y = e.clientY;
      this.touchDrag.moved += Math.hypot(dx, dy);
      this.yaw -= dx * 0.005;
      this.pitch = clamp(this.pitch - dy * 0.005, -1.15, 1.15);
      this.setPointerFrom(e);
    } else {
      this.setPointerFrom(e);
      if (this.mouseDrag && (e.buttons & 1)) {
        const dx = e.clientX - this.mouseDrag.x;
        const dy = e.clientY - this.mouseDrag.y;
        this.mouseDrag.x = e.clientX;
        this.mouseDrag.y = e.clientY;
        this.mouseDrag.moved += Math.hypot(dx, dy);
        if (this.mouseDrag.moved > 5) {
          this.yaw -= dx * 0.0042;
          this.pitch = clamp(this.pitch - dy * 0.0042, -1.15, 1.15);
          this.glide = null;
        }
      } else {
        this.targetParallaxYaw = -this.pointer.x * 0.08;
        this.targetParallaxPitch = this.pointer.y * 0.05;
      }
    }
    this.active();
  }

  handlePointerDown(e) {
    if (e.pointerType === "touch") {
      this.touchDrag = { x: e.clientX, y: e.clientY, moved: 0 };
      this.setPointerFrom(e);
      return;
    }
    if (this.locked) return;
    if (e.button === 1 && this.stage === "inside") {
      e.preventDefault();
      this.requestLock();
      return;
    }
    if (e.button === 0) {
      this.setPointerFrom(e);
      this.mouseDrag = {
        x: e.clientX,
        y: e.clientY,
        moved: 0,
        hitAtDown: this.pick(),
      };
    }
  }

  handlePointerUp(e) {
    if (e.target?.closest?.(".group-dialog")) return;
    if (e.pointerType === "touch") {
      const dragged = this.touchDrag && this.touchDrag.moved > 12;
      this.touchDrag = null;
      if (dragged) return;
      this.triggerHit(this.pick());
      return;
    }
    if (this.locked) {
      if (e.button === 0) this.triggerHit(this.pick());
      return;
    }
    const drag = this.mouseDrag;
    this.mouseDrag = null;
    if (!drag || e.button !== 0) return;
    if (drag.moved > 6) return;

    this.setPointerFrom(e);
    const hit = this.pick() || drag.hitAtDown;
    if (hit) {
      this.triggerHit(hit);
    } else if (this.stage === "inside" && e.target === this.renderer?.domElement) {
      this.requestLock();
    }
  }

  triggerHit(hit) {
    if (!hit) return;
    const kind = hit.userData.kind;
    if (kind === "pill") {
      this.emit({ type: "pill", pill: hit.userData.id });
    } else if (kind === "app" && this.stage === "inside") {
      if (hit.userData.app.group) {
        this.keys = {};
        if (this.locked) document.exitPointerLock();
      }
      this.emit({ type: "open", id: hit.userData.id });
    } else if (kind === "login") {
      this.emit({ type: "login" });
    } else if (kind === "prop") {
      this.emit({ type: "note", text: hit.userData.text });
    }
  }

  gyro(alpha, beta) {
    if (alpha == null || beta == null) return;
    if (!this.gyroEnabled || !this.gyroBase) {
      this.gyroEnabled = true;
      this.gyroBase = { alpha, beta };
      return;
    }
    const wrap = (d) => ((d + 540) % 360) - 180;
    const da = wrap(alpha - this.gyroBase.alpha);
    this.yaw = -(da * Math.PI) / 180;
    this.pitch = clamp((((beta - this.gyroBase.beta) * Math.PI) / 180) * 0.6, -1.0, 1.0);
  }

  pick() {
    const ndc = this.locked ? new THREE.Vector2(0, 0) : this.pointer;
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactives, true);
    for (const hit of hits) {
      if (hit.object.type === "LineSegments") continue;
      let node = hit.object;
      while (node && !node.userData?.kind) node = node.parent;
      if (!node) continue;
      let check = hit.object;
      let shown = true;
      while (check) {
        if (!check.visible) {
          shown = false;
          break;
        }
        check = check.parent;
      }
      if (shown) return node;
    }
    return null;
  }

  // --- frame ---------------------------------------------------------------

  frame() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.time += dt;
    if (this.rain) this.rain.offset.y -= dt * 0.35;

    const hit = this.pick();
    const hitId = hit ? hit.userData.id : null;
    if (hitId !== this.hovered) {
      this.hovered = hitId;
      if (!this.locked) this.style.cursor = hitId ? "pointer" : "default";
      if (hitId) this.emit({ type: "hover", id: hitId });
    }

    this.updatePropHint(hit);
    this.animatePills(dt);
    this.animateStage(dt, hit);
    this.animateCamera(dt);
    this.updateRoomTracking(false, dt);
    this.syncRoomAtmosphere(dt, false);
    this.cullRoomLights();
    this.updateMinimap();

    this.renderer.render(this.scene, this.camera);
  }

  updatePropHint(hit) {
    if (!hit) {
      this.setPropHint("");
      return;
    }
    const u = hit.userData;
    if (u.kind === "app" && this.stage === "inside") {
      const action = u.app.group ? "Choose a link in" : "Open";
      this.setPropHint(`[CLICK] ${action} ${u.app.title}`);
    } else if (u.kind === "prop" && this.stage === "inside") {
      this.setPropHint(`[CLICK] Inspect ${u.label || "object"}`);
    } else if (u.kind === "login" && this.stage === "inside") {
      this.setPropHint("[CLICK] Log in to see all apps");
    } else if (u.kind === "pill" && this.stage === "attract") {
      this.setPropHint(`[CLICK] Take the ${u.id} pill`);
    } else {
      this.setPropHint("");
    }
  }

  setPropHint(text) {
    if (text === this.hintText || !this.propHintEl) return;
    this.hintText = text;
    if (text) {
      this.propHintEl.textContent = text;
      this.propHintEl.classList.add("is-visible");
    } else {
      this.propHintEl.classList.remove("is-visible");
    }
  }

  showRoomBanner(room) {
    if (!this.roomBannerEl || !room) return;
    const css = colorToCss(room.accent ?? GREEN);
    this.roomBannerEl.style.setProperty("--banner-accent", css);
    this.roomBannerSector.textContent = `SECTOR ${String(room.index + 1).padStart(2, "0")}`;
    this.roomBannerTitle.textContent = room.label || "SECTOR";
    this.roomBannerEl.classList.add("is-visible");
    this.roomBannerTtl = 2.4;
  }

  hideRoomBanner() {
    this.roomBannerTtl = 0;
    if (this.roomBannerEl) this.roomBannerEl.classList.remove("is-visible");
  }

  roomForZ(z) {
    const rooms = this.def?.rooms;
    if (!rooms || !rooms.length) return null;
    for (const r of rooms) {
      if (z <= r.zStart && z >= r.zEnd) return r;
    }
    let best = rooms[0];
    let bestDist = Infinity;
    for (const r of rooms) {
      const d = Math.abs(z - r.zCenter);
      if (d < bestDist) {
        bestDist = d;
        best = r;
      }
    }
    return best;
  }

  updateRoomTracking(forceBanner = false, dt = 0) {
    if (this.roomBannerTtl > 0 && dt > 0) {
      this.roomBannerTtl = Math.max(0, this.roomBannerTtl - dt);
      if (this.roomBannerTtl === 0) this.hideRoomBanner();
    }
    if (this.stage !== "inside") return;
    const room = this.roomForZ(this.camera.position.z);
    if (!room) return;
    if (room.index !== this.activeRoomIdx || forceBanner) {
      this.activeRoomIdx = room.index;
      for (let i = 0; i < this.minimapItems.length; i++) {
        this.minimapItems[i].classList.toggle("is-active", i === room.index);
      }
      this.showRoomBanner(room);
    }
  }

  syncRoomAtmosphere(dt, instant = false) {
    if (!this.def || (this.stage !== "inside" && this.stage !== "entering")) return;
    const room = this.roomForZ(this.camera.position.z);
    if (!room?.atmos) return;
    const a = room.atmos;
    const k = instant ? 1 : smoothFactor(dt, 3.6);

    this._bgTarget.setHex(a.background);
    this._fogTarget.setHex(a.fogColor);
    this.scene.background.lerp(this._bgTarget, k);
    this.scene.fog.color.lerp(this._fogTarget, k);
    this.scene.fog.density = lerp(this.scene.fog.density, a.fogDensity, k);

    if (this.def.ambientLight) {
      this._ambTarget.setHex(a.ambientColor);
      this.def.ambientLight.color.lerp(this._ambTarget, k);
      this.def.ambientLight.intensity = lerp(this.def.ambientLight.intensity, a.ambientIntensity, k);
    }
    if (this.def.hemiLight) {
      this._hemiSkyTarget.setHex(a.hemiSky);
      this._hemiGroundTarget.setHex(a.hemiGround);
      this.def.hemiLight.color.lerp(this._hemiSkyTarget, k);
      this.def.hemiLight.groundColor.lerp(this._hemiGroundTarget, k);
      this.def.hemiLight.intensity = lerp(this.def.hemiLight.intensity, a.hemiIntensity, k);
    }
  }

  cullRoomLights() {
    const lights = this.def?.roomLights;
    if (!lights) return;
    const camZ = this.camera.position.z;
    for (const rl of lights) {
      const dist = Math.abs(camZ - rl.zCenter);
      if (dist > 55) {
        rl.light.visible = false;
        rl.light.intensity = 0;
      } else {
        rl.light.visible = true;
        const fade = dist > 42 ? clamp(1 - (dist - 42) / 13, 0, 1) : 1;
        const target = rl.light.userData.animBase ?? rl.base;
        rl.light.intensity = target * fade;
      }
    }
  }

  animatePills(dt) {
    if (this.stage !== "attract") return;
    for (const pill of this.pills) {
      pill.group.position.y =
        1.18 + (reduced ? 0 : Math.sin(this.time * 1.6 + (pill.id === "red" ? 0 : 1.5)) * 0.07);
      if (!reduced) pill.group.rotation.y += dt * 0.6;
      const hot = this.hovered === pill.id;
      const k = smoothFactor(dt, 10);
      pill.group.scale.setScalar(lerp(pill.group.scale.x, hot ? 1.16 : 1, k));
      pill.mesh.material.emissiveIntensity = lerp(pill.mesh.material.emissiveIntensity, hot ? 1.5 : 0.85, k);
      pill.halo.material.opacity = lerp(pill.halo.material.opacity, hot ? 0.28 : 0.12, k);
    }
  }

  animateStage(dt, hit) {
    if (this.stage === "entering") {
      this.enterT = clamp(this.enterT + dt / ENTER_DURATION, 0, 1);
      const reveal = clamp((this.enterT - 0.35) / 0.65, 0, 1);
      for (const header of this.headers) header.visible = reveal > 0;
      for (const panel of this.panels) {
        panel.mesh.visible = reveal > 0;
        panel.mesh.scale.setScalar(Math.max(0.001, easeOut(reveal)));
      }
      if (this.loginPanel) {
        this.loginPanel.visible = reveal > 0;
        this.loginPanel.scale.setScalar(Math.max(0.001, easeOut(reveal)));
      }
      if (this.enterT >= 1) {
        this.stage = "inside";
        const { yaw, pitch } = this.spawnLookAngles();
        this.yaw = yaw;
        this.pitch = pitch;
        this.updateRoomTracking(true);
      }
    }
    if (this.stage !== "inside") return;

    const k = smoothFactor(dt, 11);
    const camX = this.camera.position.x;
    const camZ = this.camera.position.z;

    for (const panel of this.panels) {
      const { mesh, ring, base } = panel;
      const gx = base.groupX ?? base.x;
      const gz = base.groupZ ?? base.z;
      const dz = Math.max(2.5, camZ - gz);
      const dx = camX - gx;
      const targetYaw = clamp(Math.atan2(dx, dz), -0.56, 0.56);
      mesh.rotation.y = lerpAngle(mesh.rotation.y, targetYaw, k);
      mesh.rotation.x = 0;
      mesh.rotation.z = 0;

      const hot = hit === mesh;
      this.setCardExpanded(mesh, hot);
      panel.pop = lerp(panel.pop, hot ? 0.62 : 0, k);
      const sinY = Math.sin(mesh.rotation.y);
      const cosY = Math.cos(mesh.rotation.y);
      mesh.position.x = base.x + sinY * panel.pop;
      mesh.position.z = base.z + cosY * panel.pop;
      mesh.position.y = base.y + (reduced ? 0 : Math.sin(this.time * 1.1 + base.x * 1.7) * 0.045);
      mesh.scale.setScalar(lerp(mesh.scale.x, hot ? 1.18 : 1.0, k));
      ring.material.opacity = lerp(ring.material.opacity, hot ? 0.92 : 0, k);
    }

    if (this.loginPanel) {
      const u = this.loginPanel.userData;
      const dz = Math.max(2.5, camZ - u.baseZ);
      const dx = camX - u.baseX;
      const targetYaw = clamp(Math.atan2(dx, dz), -0.56, 0.56);
      this.loginPanel.rotation.y = lerpAngle(this.loginPanel.rotation.y, targetYaw, k);
      this.loginPanel.position.y = u.baseY + (reduced ? 0 : Math.sin(this.time * 1.3) * 0.04);
      const target = hit === this.loginPanel ? 1.1 : 1;
      this.loginPanel.scale.setScalar(lerp(this.loginPanel.scale.x, target, k));
    }

    for (const prop of this.def?.props ?? []) {
      const hot = hit === prop;
      const baseY = prop.userData.baseY ?? util.FLOOR_Y;
      prop.position.y =
        baseY + (hot && !reduced ? 0.05 + Math.sin(this.time * 4.0) * 0.025 : 0);
      prop.scale.setScalar(lerp(prop.scale.x, hot ? 1.05 : 1.0, k));
      for (const m of prop.userData.highlightMats ?? []) {
        if (m.userData.baseEmissive == null) m.userData.baseEmissive = m.emissiveIntensity ?? 0.5;
        m.emissiveIntensity = lerp(
          m.emissiveIntensity,
          hot ? m.userData.baseEmissive + 0.65 : m.userData.baseEmissive,
          k
        );
      }
    }

    if (this.def?.animate) this.def.animate(dt, this.time, camZ);
  }

  // Looking at a card swaps in a texture with the description, so it opens the
  // way the simple view's cards do. The bigger texture is built once and kept.
  setCardExpanded(mesh, expanded) {
    if (expanded === mesh.userData.expanded) return;
    mesh.userData.expanded = expanded;
    if (expanded) {
      const { app, accent } = mesh.userData;
      let tex = this.cardTextures.get(app.id);
      if (!tex) {
        tex = util.cardTexture(app, accent, true);
        this.cardTextures.set(app.id, tex);
      }
      mesh.material.map = tex;
    } else {
      mesh.material.map = mesh.userData.collapsedMap;
    }
    mesh.material.needsUpdate = true;
  }

  // Vertical room rail showing room numbers (1..N), active indicator, hover
  // labels, and a pointer-lock toggle button.
  buildMinimap() {
    if (this.minimapEl) this.minimapEl.remove();
    const places = this.def?.places ?? [];
    const el = document.createElement("div");
    el.className = "minimap";
    el.addEventListener("pointerdown", (e) => e.stopPropagation());
    el.addEventListener("pointerup", (e) => e.stopPropagation());

    const track = document.createElement("div");
    track.className = "minimap-track";
    const items = [];

    const zMax = this.loopBounds?.near ?? this.def.bounds.zMax;
    const zMin = this.loopBounds?.far ?? this.def.bounds.zMin;
    const span = zMax - zMin || 1;
    const count = places.length;

    places.forEach((place, i) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "minimap-place";
      const pct = place.zCenter != null
        ? clamp(((zMax - place.zCenter) / span) * 100, 4, 96)
        : count > 1 ? 6 + (i / (count - 1)) * 88 : 50;
      dot.style.top = `${pct}%`;
      dot.style.setProperty("--room-accent", colorToCss(place.accent ?? GREEN));
      dot.textContent = String(i + 1);
      dot.setAttribute("aria-label", `Jump to ${place.label} (${i + 1})`);

      const label = document.createElement("span");
      label.className = "minimap-label";
      label.textContent = `${i + 1} · ${place.label}`;
      dot.appendChild(label);
      dot.addEventListener("click", (event) => {
        event.stopPropagation();
        this.jumpToRoom(i);
      });
      track.appendChild(dot);
      items.push(dot);
    });

    const you = document.createElement("div");
    you.className = "minimap-you";
    track.appendChild(you);
    el.appendChild(track);

    const lockBtn = document.createElement("button");
    lockBtn.type = "button";
    lockBtn.className = "minimap-lock";
    lockBtn.textContent = this.locked ? "ESC" : "LOOK";
    lockBtn.title = this.locked ? "Press Esc to release pointer" : "Lock mouse look (Space)";
    lockBtn.classList.toggle("is-locked", this.locked);
    lockBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      if (this.locked) document.exitPointerLock();
      else this.requestLock();
    });
    el.appendChild(lockBtn);

    this.appendChild(el);
    this.minimapEl = el;
    this.minimapYou = you;
    this.minimapItems = items;
    this.lockBtn = lockBtn;
    this.minimapSpan = { zMax, span };
    this.updateMinimap();
  }

  updateMinimap() {
    if (!this.minimapYou || !this.minimapSpan) return;
    const { zMax, span } = this.minimapSpan;
    this.minimapYou.style.top = `${clamp(((zMax - this.camera.position.z) / span) * 100, 0, 100)}%`;
  }

  jumpToRoom(index) {
    if (this.stage !== "inside") return;
    const place = this.def?.places?.[index];
    if (!place) return;
    this.teleport(place);
  }

  teleport(place) {
    if (!place) return;
    this.vel.set(0, 0);
    if (reduced) {
      this.glide = null;
      this.camera.position.x = place.x;
      this.camera.position.z = place.z;
      this.yaw = place.yaw ?? 0;
      this.pitch = 0;
      this.parallaxYaw = 0;
      this.parallaxPitch = 0;
      this.updateRoomTracking(true);
      this.active();
      return;
    }

    this.glide = {
      t: 0,
      duration: GLIDE_DURATION,
      fromX: this.camera.position.x,
      fromZ: this.camera.position.z,
      fromYaw: this.yaw,
      fromPitch: this.pitch,
      toX: place.x,
      toZ: place.z,
      toYaw: place.yaw ?? 0,
      toPitch: 0,
    };
    this.active();
  }

  animateCamera(dt) {
    const pFactor = smoothFactor(dt, 9);
    if (!this.locked) {
      this.parallaxYaw = lerp(this.parallaxYaw, this.targetParallaxYaw, pFactor);
      this.parallaxPitch = lerp(this.parallaxPitch, this.targetParallaxPitch, pFactor);
    }

    const effYaw = this.yaw + (this.locked ? 0 : this.parallaxYaw);
    const effPitch = clamp(this.pitch + (this.locked ? 0 : this.parallaxPitch), -1.15, 1.15);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(effPitch, effYaw, 0, "YXZ"));

    if (this.stage === "attract") {
      this.introT = clamp(this.introT + dt / ATTRACT_ZOOM, 0, 1);
      const t = easeOut(this.introT);
      this.camera.position.lerpVectors(ATTRACT_START, ATTRACT_END, t);
      if (!reduced) this.camera.position.y += Math.sin(this.time * 0.7) * 0.03;
      this.camera.lookAt(ATTRACT_LOOK);
      this.camera.quaternion.multiply(q);
      return;
    }

    if (this.stage === "entering") {
      const t = easeOut(this.enterT);
      const spawn = this.def.spawn;
      this.camera.position.lerpVectors(ATTRACT_END, new THREE.Vector3(spawn[0], spawn[1], spawn[2]), t);
      const look = ATTRACT_LOOK.clone().lerp(
        new THREE.Vector3(this.def.look[0], this.def.look[1], this.def.look[2]),
        t
      );
      this.camera.lookAt(look);
      this.camera.quaternion.multiply(q);
      return;
    }

    this.move(dt, q);
  }

  move(dt, q) {
    const up = this.keys.KeyW || this.keys.ArrowUp ? 1 : 0;
    const down = this.keys.KeyS || this.keys.ArrowDown ? 1 : 0;
    const right = this.keys.KeyD || this.keys.ArrowRight ? 1 : 0;
    const left = this.keys.KeyA || this.keys.ArrowLeft ? 1 : 0;
    const forward = up - down;
    const strafe = right - left;

    if (forward !== 0 || strafe !== 0) {
      this.glide = null;
    }

    if (this.glide) {
      const g = this.glide;
      g.t = Math.min(1, g.t + dt / g.duration);
      const k = easeOut(g.t);
      this.camera.position.x = lerp(g.fromX, g.toX, k);
      this.camera.position.z = lerp(g.fromZ, g.toZ, k);
      this.camera.position.y = this.def.spawn[1];
      this.yaw = lerpAngle(g.fromYaw, g.toYaw, k);
      this.pitch = lerp(g.fromPitch, g.toPitch, k);
      this.vel.set(0, 0);
      const gEffYaw = this.yaw + (this.locked ? 0 : this.parallaxYaw);
      const gEffPitch = clamp(this.pitch + (this.locked ? 0 : this.parallaxPitch), -1.15, 1.15);
      this.camera.quaternion.setFromEuler(new THREE.Euler(gEffPitch, gEffYaw, 0, "YXZ"));
      if (g.t >= 1) this.glide = null;
      return;
    }

    let nf = forward;
    let ns = strafe;
    const mag = Math.hypot(nf, ns);
    if (mag > 1) {
      nf /= mag;
      ns /= mag;
    }

    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const ax = (-sin * nf + cos * ns) * SPEED;
    const az = (-cos * nf - sin * ns) * SPEED;
    const moving = mag > 0;
    const accel = smoothFactor(dt, moving ? 9.5 : 12.5);
    this.vel.x = lerp(this.vel.x, ax, accel);
    this.vel.y = lerp(this.vel.y, az, accel);

    const bounds = this.def.bounds;
    const radius = 0.55;
    const cx = this.camera.position.x;
    const cz = this.camera.position.z;
    let nx = clamp(cx + this.vel.x * dt, -bounds.x, bounds.x);
    let nz = cz + this.vel.y * dt;

    // Resolve each axis on its own so a wall stops the walker without sticking.
    if (this.blocked(nx, cz, radius)) nx = cx;
    if (this.blocked(nx, nz, radius)) nz = cz;

    // The corridor loops: past the far end you come back in at the near end.
    if (this.loopBounds) {
      const period = this.loopBounds.near - this.loopBounds.far;
      if (period > 0) {
        while (nz < this.loopBounds.far) nz += period;
        while (nz > this.loopBounds.near) nz -= period;
      }
    }

    this.camera.position.x = nx;
    this.camera.position.z = nz;
    const speed = Math.hypot(this.vel.x, this.vel.y);
    if (!reduced && speed > 0.15) {
      this.walkPhase += dt * speed * 1.45;
    }
    const bob = reduced ? 0 : Math.sin(this.walkPhase) * 0.042 * clamp(speed / SPEED, 0, 1);
    this.camera.position.y = this.def.spawn[1] + bob;
    this.camera.quaternion.copy(q);
  }

  blocked(x, z, r) {
    for (const c of this.colliders) {
      if (x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r) return true;
    }
    return false;
  }
}

customElements.define("wttm-scene", WttmScene);
