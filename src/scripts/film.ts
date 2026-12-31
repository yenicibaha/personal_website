// Plays a film rendered in Blender forwards and backwards with the scroll position. The browser only shows finished
// pictures, so the scene can be as detailed as it likes. Where the film rests, a sharper still takes over.
export type Point = { x: number; y: number };
export interface Cut { dir: string; at: number[]; spots: Record<string, [number, number][]>; size: [number, number] }
interface Options { canvas: HTMLCanvasElement; wide: Cut; tall: Cut; keys: string[]; first: number; still: boolean; pictures: string[]; onDraw?: (u: number, target: number) => void; onReady?: () => void }

const NEAR = 10, AHEAD = 40, name = (n: number) => String(n).padStart(3, "0");

/** The matrix3d that lays a w x h box on four corners: top left, top right, bottom right, bottom left. */
export function lay(w: number, h: number, [a, b, c, d]: Point[]) {
  const dx1 = b.x - c.x, dx2 = d.x - c.x, dx3 = a.x - b.x + c.x - d.x, dy1 = b.y - c.y, dy2 = d.y - c.y, dy3 = a.y - b.y + c.y - d.y;
  const det = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / det, k = (dx1 * dy3 - dx3 * dy1) / det;
  const m = [(b.x - a.x + g * b.x) / w, (b.y - a.y + g * b.y) / w, 0, g / w, (d.x - a.x + k * d.x) / h, (d.y - a.y + k * d.y) / h, 0, k / h, 0, 0, 1, 0, a.x, a.y, 0, 1];
  return `matrix3d(${m.map((v) => +v.toFixed(7)).join(",")})`;
}

export function createFilm({ canvas, wide, tall, keys, first, still, pictures, onDraw, onReady }: Options) {
  const ctx = canvas.getContext("2d", { alpha: false })!;
  let cut = wide, W = 1, H = 1, ratio = 1, target = first, cur = first, raf = 0, last = 0, ready = false, drawn = "", rest = 0, way = 1, hidden = false;
  const files = new Map<string, Promise<Blob>>(), done = new Map<string, Blob>(), shots = new Map<string, ImageBitmap | null>();
  let queue: string[] = [], busy = 0;

  function pump() {
    while (busy < 6 && queue.length) {
      const url = queue.shift()!; if (files.has(url)) continue;
      busy++;
      const p = fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.blob(); });
      files.set(url, p); p.then((b) => { done.set(url, b); }, () => { files.delete(url); }).finally(() => { busy--; pump(); wake(); });
    }
  }
  const frame = (i: number) => `${cut.dir}/${name(i)}.webp`, sharp = (u: number) => `${cut.dir}/s${u - first}.webp`;
  /** Where in the film moment u is, in pictures. */
  function index(u: number) {
    const a = cut.at; let lo = 0, hi = a.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m] <= u) lo = m; else hi = m; }
    return lo + Math.min(1, Math.max(0, (u - a[lo]) / (a[hi] - a[lo] || 1)));
  }
  function plan(i: number) {
    const n = cut.at.length, want: string[] = [], add = (k: number) => { if (k >= 0 && k < n && !files.has(frame(k))) want.push(frame(k)); };
    const s = sharp(Math.round(target)); if (!files.has(s)) want.push(s);
    if (!still) {
      add(i); for (let d = 4; d <= AHEAD; d += 4) { add(i + d * way); if (d <= 12) add(i - d * way); }
      for (let d = 1; d <= AHEAD; d++) { add(i + d * way); if (d <= AHEAD / 2) add(i - d * way); }
    }
    queue = want; pump();
  }
  function unpack(url: string) {
    const b = done.get(url); if (!b || shots.has(url)) return;
    shots.set(url, null);
    createImageBitmap(b).then((m) => { if (shots.has(url)) { shots.set(url, m); wake(); } else m.close(); }, () => shots.delete(url));
  }
  const drop = (keep: Set<string>) => shots.forEach((m, url) => { if (m && !keep.has(url)) { m.close(); shots.delete(url); } });
  const fit = () => { const [w, h] = cut.size, s = Math.max(W / w, H / h); return { s, x: (W - w * s) / 2, y: (H - h * s) / 2, w: w * s, h: h * s }; };
  function paint(m: ImageBitmap, alpha: number) { const f = fit(); ctx.globalAlpha = alpha; ctx.drawImage(m, f.x * ratio, f.y * ratio, f.w * ratio, f.h * ratio); }

  function tick(ms: number) {
    raf = 0; if (hidden) return;
    const dt = Math.min(0.05, (ms - last) / 1000 || 0.016); last = ms;
    if (still) cur = target = Math.round(target); else { cur += (target - cur) * (1 - Math.exp(-6 * dt)); if (Math.abs(target - cur) < 0.0015) cur = target; }
    const moving = cur !== target, f = index(cur), i = Math.floor(f), t = f - i, near = Math.round(cur), calm = !moving && Math.abs(cur - near) < 0.035;
    rest = calm ? Math.min(1, rest + dt * 4) : Math.max(0, rest - dt * 7);
    if (still) rest = 1;
    plan(Math.round(f));
    const keep = new Set<string>([sharp(near)]);
    if (Math.abs(cur - near) < 0.2) unpack(sharp(near));
    if (!still) for (let d = -NEAR; d <= NEAR; d++) { const url = frame(i + d); keep.add(url); if (d * way > -4 && d * way < 7) unpack(url); }
    // The nearest picture that has arrived.
    let a: ImageBitmap | null | undefined, from = i;
    for (let d = 0; d <= NEAR && !a; d++) for (const k of [i - d, i + d]) if ((a = shots.get(frame(k)))) { from = k; break; }
    const b = moving ? shots.get(frame(i + 1)) : null, s = shots.get(sharp(near)), off = Math.abs(from - f) > 1, show = s && (rest > 0 || (!a && !ready)) ? (a && !off ? rest : 1) : 0; // never fade over a picture from elsewhere
    const key = `${from}|${b ? t.toFixed(2) : t > 0.5}|${show.toFixed(2)}|${near}|${canvas.width}x${canvas.height}|${cut.dir}`;
    if ((a || show) && key !== drawn) {
      const next = !moving && t > 0.5 && from === i ? shots.get(frame(i + 1)) : null;
      if (show < 1) { paint((next ?? a)!, 1); if (b && from === i && t > 0.02) paint(b, t); }
      if (show) paint(s!, show);
      drawn = key; drop(keep);
      if (!ready) { ready = true; canvas.classList.add("ready"); onReady?.(); }
    }
    glow(near, calm && ready && rest === 1, ms);
    onDraw?.(cur, target);
    if (moving || (rest > 0 && rest < 1) || (calm && rest < 1)) wake();
  }
  function wake() { if (!raf && !hidden) raf = requestAnimationFrame(tick); }

  // ---- while the film rests in front of a screen, the screen shows the app from the inside
  const pane = document.createElement("img"); pane.alt = ""; pane.className = "pane"; pane.setAttribute("aria-hidden", "true"); canvas.after(pane);
  let shown = -1, timer = 0;
  function corners(u: number): Point[] | null {
    const spot = cut.spots[keys[u]]; if (!spot) return null;
    const f = fit(); return spot.map(([x, y]) => ({ x: f.x + x * f.w, y: f.y + y * f.h }));
  }
  let spotOf = (u: number) => u;
  function glow(near: number, on: boolean, _ms: number) {
    const k = on ? spotOf(near) : -1; if (k === shown) return;
    shown = k; clearInterval(timer); pane.classList.remove("on");
    const c = k >= 0 ? corners(k) : null; if (!c || still) return;
    timer = window.setTimeout(() => {
      pane.src = pictures[k];
      pane.decode().then(() => {
        if (shown !== k) return;
        pane.style.transform = lay(1024, 500, corners(k)!); pane.classList.add("on");
        timer = window.setInterval(() => pane.classList.toggle("on"), 3600);
      }, () => {});
    }, 2200);
  }

  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight; ratio = Math.min(devicePixelRatio || 1, 2, Math.max(1, 2400 / W)); // the stills are 2400 wide
    canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio); ctx.imageSmoothingQuality = "high";
    const now = W / H < 0.85 ? tall : wide;
    if (now !== cut) { cut = now; drop(new Set()); }
    drawn = ""; shown = -1; pane.classList.remove("on"); wake();
  }
  document.addEventListener("visibilitychange", () => { hidden = document.hidden; if (!hidden) { last = performance.now(); wake(); } });
  resize();
  return {
    to(u: number) { if (u !== target) { way = u > target ? 1 : -1; target = u; } wake(); },
    jump(u: number) { target = cur = u; wake(); },
    corners, resize,
    /** Which screen stands in front of the camera at stop u. */
    screens(f: (u: number) => number) { spotOf = f; },
    info: () => ({ u: cur, target, ready, dir: cut.dir, files: done.size, waiting: queue.length + busy, shots: shots.size, rest }),
  };
}
