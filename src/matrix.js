// The falling-glyph canvas behind the simple view. One instance at a time,
// sized to the element it is dropped into. Callers stop it when the view leaves,
// and reduced motion never starts it.
const GLYPHS =
  "ｦｧｨｩｪｫｬｭｮｯｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789";

const SPEED = 0.55; // rows per throttled frame; a glyph appears only as its column advances
const FADE = 0.08; // trail persistence
const FRAME_MS = 1000 / 30; // ~30fps throttle

export function matrixRain(canvas) {
  const ctx = canvas.getContext("2d");
  const fontSize = 16;
  let columns = 0;
  let drops = [];
  let acc = [];
  let dpr = 1;
  let raf = 0;
  let lastFrame = 0;
  let stopped = false;

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    canvas.height = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    columns = Math.max(1, Math.floor(canvas.width / (fontSize * dpr)));
    drops = new Array(columns).fill(0).map(() => Math.random() * -50);
    acc = new Array(columns).fill(0);
  };

  const draw = (now) => {
    if (stopped) return;
    raf = requestAnimationFrame(draw);
    if (now - lastFrame < FRAME_MS) return;
    lastFrame = now;

    ctx.fillStyle = `rgba(4, 9, 7, ${FADE})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = `${fontSize * dpr}px monospace`;
    ctx.textBaseline = "top";
    const row = fontSize * dpr;

    for (let c = 0; c < columns; c++) {
      acc[c] += SPEED;
      if (acc[c] < 1) continue;
      acc[c] -= 1;
      drops[c] += 1;
      const x = c * row + 2 * dpr;
      const y = drops[c] * row;
      if (y > canvas.height && Math.random() > 0.975) {
        drops[c] = 0;
        continue;
      }
      ctx.fillStyle = "#c8fae0";
      ctx.fillText(GLYPHS[(Math.random() * GLYPHS.length) | 0], x, y);
      ctx.fillStyle = "#34d399";
      ctx.fillText(GLYPHS[(Math.random() * GLYPHS.length) | 0], x, y - row);
    }
  };

  const onVisibility = () => {
    if (stopped) return;
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else if (!raf) {
      lastFrame = 0;
      raf = requestAnimationFrame(draw);
    }
  };

  resize();
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", onVisibility);
  if (!document.hidden) {
    raf = requestAnimationFrame(draw);
  }

  return {
    stop() {
      stopped = true;
      cancelAnimationFrame(raf);
      raf = 0;
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
}
