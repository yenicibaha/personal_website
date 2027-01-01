import { BufferAttribute, BufferGeometry, Color, Vector3 } from "three";
import shops from "../data/shops.json";

// The city, in metres. It is built street by street from boxes and from walls that wear two pictures rendered in Blender:
// how the material looks and how its rooms glow. All lamps and screens are worked out once per corner while the page loads,
// so a frame costs nothing extra for them.
export interface Sign { key: string; name: string; built: string; tone: string; light: number[] }
type P3 = [number, number, number];
type Place = (x: number, y: number, s: number) => P3; // across the street, up, down the street -> world

export const KERB = 11, ROAD = 7.2, BLOCK = 54, PER = 6, FLOOR = 3.6;
/** Where the first avenue meets the second, where the second one's first house stands, and where the Empire State does. */
export const JOIN = 320, SECOND = 14.6, EMPIRE = 600;
export const first: Place = (x, y, s) => [x, y, -s];
export const second: Place = (x, y, s) => [s, y, x - JOIN];
export const SHEET = { w: 108, h: 42 };

/** Every screen takes turns between its poster and the project itself. */
export const PICTURES = 2;
/** The big screens: one per project, on alternating corners, six on each avenue. */
export const spot = (i: number) => {
  const side = i % 2 ? -1 : 1, two = i >= PER, start = two ? SECOND + BLOCK * (i - PER + 1) : i * BLOCK;
  return { side, two, x: side * (KERB + 4.2), y: 15.4, s: start - 6.6, w: 21, h: 21 / 2.048, turn: side * 0.52 };
};

/** Upright letters, as in Tokyo: one to a row, numbers side by side. */
export const upright = (word: string) => (word.replace(/[.'’]/g, (c) => (c === "." ? " " : "")).toUpperCase().match(/\d{2}|\S| /g) ?? []).filter((c, i, all) => c !== " " || !/\d{2}/.test(all[i - 1] ?? "") || !/\d{2}/.test(all[i + 1] ?? ""));
/** How many letters high a word is. A space is half a letter. */
export const rows = (word: string) => upright(word).reduce((n, c) => n + (c === " " ? 0.5 : 1), 0) + 0.5;

interface Light { p: P3; n: P3 | null; c: number[]; a: number }
const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Collects quads for one stretch of street. `wall` ones are textured, the others carry their own colour. */
class Mesher {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; own: number[] = []; glow: number[] = []; index: number[] = [];
  quad(p: P3[], uv: number[][] | null, own: number[], glow = 0, nu = 1, nv = 1) {
    const [a, b, c, d] = p, at = this.pos.length / 3, n = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2])).normalize();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, w = [(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v], mix = (q: number[][], k: number) => q[0][k] * w[0] + q[1][k] * w[1] + q[2][k] * w[2] + q[3][k] * w[3];
      this.pos.push(mix(p, 0), mix(p, 1), mix(p, 2)); this.nor.push(n.x, n.y, n.z); if (uv) this.uv.push(mix(uv, 0), mix(uv, 1)); this.own.push(...own); this.glow.push(glow);
      if (i < nu && j < nv) { const k = at + j * (nu + 1) + i; this.index.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1); }
    }
    void c;
  }
  finish(lights: Light[]) {
    const n = this.pos.length / 3, color = new Float32Array(n * 3), g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.pos), 3)); g.computeBoundingSphere();
    const { center, radius } = g.boundingSphere!, near = lights.filter((l) => Math.hypot(l.p[0] - center.x, l.p[1] - center.y, l.p[2] - center.z) < radius + 48);
    for (let i = 0; i < n; i++) {
      const p = this.pos.slice(i * 3, i * 3 + 3), e = this.glow[i] ? [0, 0, 0] : gather(p, this.nor.slice(i * 3, i * 3 + 3), near);
      for (let k = 0; k < 3; k++) color[i * 3 + k] = this.own[i * 3 + k] * (this.glow[i] || e[k]);
    }
    g.setAttribute("color", new BufferAttribute(color, 3)); if (this.uv.length) g.setAttribute("uv", new BufferAttribute(new Float32Array(this.uv), 2));
    g.setIndex(this.index); return g;
  }
}

/** Light that reaches a point: the purple night, the glow of the street itself, and every lamp and screen near it. */
function gather(p: number[], n: number[], lights: Light[]) {
  const up = 0.75 + 0.25 * n[1], low = Math.exp(-p[1] / 9) * 0.26, e = [0.085 * up + low, 0.068 * up + low * 0.72, 0.17 * up + low * 0.6];
  for (const l of lights) {
    const d = [l.p[0] - p[0], l.p[1] - p[1], l.p[2] - p[2]], q = dot(d, d); if (q > 2300) continue;
    const r = Math.sqrt(q) || 1e-3, a = dot(n, d) / r; if (a <= 0) continue;
    const b = l.n ? -dot(l.n, d) / r : 0.35 + 0.65 * Math.max(0, d[1] / r); if (b <= 0) continue;
    const k = ((a * b * l.a) / (3.14 * q + l.a * 0.9)) * 2.3 * (1 - q / 2300); e[0] += l.c[0] * k; e[1] += l.c[1] * k; e[2] += l.c[2] * k;
  }
  return e;
}

export function buildCity(signs: Sign[]) {
  let seed = 77; const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), pick = <T,>(a: T[]) => a[Math.floor(random() * a.length)], range = (a: number, b: number) => a + random() * (b - a);
  const lights: Light[] = [], chunks: { wall: Mesher; plain: Mesher }[] = [];
  const neons: { sign: number; corners: P3[] }[] = [], steam: P3[] = [], counters: { sign: number; corners: P3[] }[] = [];
  let wall = new Mesher(), plain = new Mesher(), place = first;
  const open = () => { wall = new Mesher(); plain = new Mesher(); chunks.push({ wall, plain }); };

  // ---- drawing on a face: u to the right as one looks at it, y up, w out of the wall
  type Face = (u: number, y: number, w: number) => P3;
  const street: Face = (u, y, w) => place(u, y, -w);
  const turned = (x: number, y: number, s: number, turn: number): Face => { const c = Math.cos(turn), k = Math.sin(turn); return (u, v, w) => place(x + u * c - w * k, y + v, s - u * k - w * c); };
  const box = (f: Face, u0: number, u1: number, y0: number, y1: number, w0: number, w1: number, tone: number[], glow = 0, back = false) => {
    const q = (...p: P3[]) => plain.quad(p, null, tone, glow);
    q(f(u0, y0, w1), f(u1, y0, w1), f(u1, y1, w1), f(u0, y1, w1)); q(f(u0, y0, w0), f(u0, y0, w1), f(u0, y1, w1), f(u0, y1, w0)); q(f(u1, y0, w1), f(u1, y0, w0), f(u1, y1, w0), f(u1, y1, w1));
    q(f(u0, y1, w1), f(u1, y1, w1), f(u1, y1, w0), f(u0, y1, w0)); q(f(u0, y0, w0), f(u1, y0, w0), f(u1, y0, w1), f(u0, y0, w1)); if (back) q(f(u1, y0, w0), f(u0, y0, w0), f(u0, y1, w0), f(u1, y1, w0));
  };
  /** A box in street coordinates. */
  const B = (x0: number, x1: number, y0: number, y1: number, s0: number, s1: number, tone: number[], glow = 0) => box(street, x0, x1, y0, y1, -s1, -s0, tone, glow);
  const drum = (x: number, y0: number, y1: number, s: number, r0: number, r1: number, tone: number[], glow = 0, n = 14) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, q = (t: number, r: number, y: number) => place(x + Math.sin(t) * r, y, s - Math.cos(t) * r); plain.quad([q(b, r0, y0), q(a, r0, y0), q(a, r1, y1), q(b, r1, y1)].reverse() as P3[], null, tone, glow); } };
  const U = (k: number, u: number) => (k * 18 + Math.min(17.96, Math.max(0.04, u))) / SHEET.w, V = (y: number) => (y + 6) / SHEET.h;

  const FULL = [1, 1, 1], STEEL = [0.1, 0.105, 0.12], DARK = [0.02, 0.021, 0.026], CONCRETE = [0.27, 0.265, 0.27], WOOD = [0.3, 0.17, 0.09], AWNINGS = [[0.42, 0.03, 0.035], [0.03, 0.07, 0.24], [0.03, 0.2, 0.11], [0.03, 0.03, 0.035]];
  /** Floors of a wall, 18 m wide. Balconies, ribs and piers are real; the rest is in the pictures. */
  const floors = (f: Face, k: number, from: number, count: number, tint: number[], plainly: boolean) => {
    const start = Math.floor(random() * 10);
    if (plainly) { for (let y = from, i = start, left = count; left > 0; ) { const n = Math.min(left, 10 - (i % 10)), v = (i % 10) * FLOOR; wall.quad([f(0, y, 0), f(18, y, 0), f(18, y + n * FLOOR, 0), f(0, y + n * FLOOR, 0)], [[U(k, 0), V(v)], [U(k, 18), V(v)], [U(k, 18), V(v + n * FLOOR)], [U(k, 0), V(v + n * FLOOR)]], tint, 0, 2, 2); y += n * FLOOR; i += n; left -= n; } return; }
    const bands = [[[0, FLOOR, 0]], [[0, 1.31, 1.1], [1.31, FLOOR, 0]], [[0, FLOOR, 0]], [[0, 0.45, 0.14], [0.45, FLOOR, 0]], [[0, 1.31, 0.42], [1.31, FLOOR, 0]], [[0, FLOOR, 0]]][k];
    for (let i = 0; i < count; i++) {
      const y = from + i * FLOOR, v = ((start + i) % 10) * FLOOR;
      for (const [a, b, w] of bands) {
        wall.quad([f(0, y + a, w), f(18, y + a, w), f(18, y + b, w), f(0, y + b, w)], [[U(k, 0), V(v + a)], [U(k, 18), V(v + a)], [U(k, 18), V(v + b)], [U(k, 0), V(v + b)]], tint, 0, 3);
        if (w) { const row = V(v + (a + b) * 0.4), flat = [[U(k, 0), row], [U(k, 18), row], [U(k, 18), row], [U(k, 0), row]]; wall.quad([f(0, y + b, w), f(18, y + b, w), f(18, y + b, 0), f(0, y + b, 0)], flat, tint, 0, 3); wall.quad([f(0, y + a, 0), f(18, y + a, 0), f(18, y + a, w), f(0, y + a, w)], flat, tint, 0, 3); }
      }
      if (k === 2 && i < count - 1) { // the fire escape
        const e = 6.4 + (start % 2 ? 0 : 0.01); box(f, e, e + 5.2, y + 0.62, y + 0.68, 0, 1.15, DARK); for (const h of [1.1, 1.55]) box(f, e, e + 5.2, y + h, y + h + 0.04, 1.1, 1.14, DARK);
        for (let q = 0; q <= 5.2; q += 0.65) box(f, e + q - 0.015, e + q + 0.015, y + 0.68, y + 1.55, 1.1, 1.13, DARK);
        const l = i % 2 ? e + 0.5 : e + 4.7, r = i % 2 ? e + 4.7 : e + 0.5; plain.quad([f(l, y + 0.7, 0.95), f(r, y + 0.7 + FLOOR, 0.95), f(r, y + 0.86 + FLOOR, 0.95), f(l, y + 0.86, 0.95)].slice(0, 4) as P3[], null, DARK); plain.quad([f(r, y + 0.7 + FLOOR, 0.95), f(l, y + 0.7, 0.95), f(l, y + 0.86, 0.95), f(r, y + 0.86 + FLOOR, 0.95)], null, DARK);
      }
    }
    const ribs = k === 1 ? { gap: 4.5, a: -0.1, b: 0.1, w: 1.05 } : k === 3 ? { gap: 0.75, a: -0.05, b: 0.05, w: 0.44 } : k === 5 ? { gap: 3, a: 0, b: 0.62, w: 0.5 } : null, top = from + count * FLOOR;
    if (ribs) for (let u = 0; u < 18.01; u += ribs.gap) {
      const a = Math.max(0, u + ribs.a), b = Math.min(18, u + ribs.b), m = U(k, (a + b) / 2), v = [V(1), V(1 + Math.min(34, count * FLOOR))]; if (b - a < 0.02) continue;
      wall.quad([f(a, from, ribs.w), f(b, from, ribs.w), f(b, top, ribs.w), f(a, top, ribs.w)], [[U(k, a), v[0]], [U(k, b), v[0]], [U(k, b), v[1]], [U(k, a), v[1]]], tint, 0, 1, 5);
      const line = [[m, v[0]], [m, v[0]], [m, v[1]], [m, v[1]]]; wall.quad([f(a, from, 0), f(a, from, ribs.w), f(a, top, ribs.w), f(a, top, 0)], line, tint, 0, 1, 5); wall.quad([f(b, from, ribs.w), f(b, from, 0), f(b, top, 0), f(b, top, ribs.w)], line, tint, 0, 1, 5);
    }
  };
  /** The ground floor: windows set back between piers, a lit band of signs, awnings. */
  const shopfront = (f: Face) => {
    const k = Math.floor(random() * 6), v = (y: number) => y / SHEET.h, put = (p: P3[], a: number, b: number, c: number, d: number) => wall.quad(p, [[U(k, a), v(c)], [U(k, b), v(c)], [U(k, b), v(d)], [U(k, a), v(d)]], FULL, 0, 2);
    put([f(0, 4.2, 0.14), f(18, 4.2, 0.14), f(18, 5, 0.14), f(0, 5, 0.14)], 0, 18, 4.22, 4.98); box(f, 0, 18, 4.98, 5.1, 0, 0.3, STEEL); wall.quad([f(0, 4.2, -0.8), f(18, 4.2, -0.8), f(18, 4.2, 0.14), f(0, 4.2, 0.14)], [[U(k, 1), v(4)], [U(k, 1), v(4)], [U(k, 1), v(4)], [U(k, 1), v(4)]], [0.5, 0.5, 0.5]);
    for (const [u, w] of shops[k]) {
      const a = u + 0.15, b = u + w - 0.15; put([f(a, 0, -0.8), f(b, 0, -0.8), f(b, 4.2, -0.8), f(a, 4.2, -0.8)], a, b, 0.02, 4.2);
      box(f, u - 0.15, u + 0.15, 0, 4.2, -0.8, 0.14, [0.12, 0.115, 0.11]);
      if (w > 2 && random() < 0.55) { const c = pick(AWNINGS), out = 1.5; plain.quad([f(a, 3.25, out), f(b, 3.25, out), f(b, 4.15, 0.1), f(a, 4.15, 0.1)], null, c, 0, 2); plain.quad([f(a, 3.0, out), f(b, 3.0, out), f(b, 3.25, out), f(a, 3.25, out)], null, c.map((q) => q * 1.4), 0, 2); plain.quad([f(b, 3.25, out - 0.02), f(a, 3.25, out - 0.02), f(a, 4.1, 0.1), f(b, 4.1, 0.1)], null, c.map((q) => q * 0.8)); }
    }
    const m = f(9, 2.4, 0.2), o = f(9, 2.4, 1.2); lights.push({ p: m, n: [o[0] - m[0], o[1] - m[1], o[2] - m[2]], c: [1, 0.8, 0.62].map((q) => q * range(0.35, 0.7)), a: 50 });
  };
  /** 18 x 18 m of house; `count` floors above the shops. side 1 is on the right. */
  const house = (side: number, s: number, near: number, count: number, k: number, how: "near" | "far" = "near") => {
    const shop = how === "near", base = shop ? 5 : 0, h = base + count * FLOOR, tint = FULL.map(() => range(0.8, 1.1)), x0 = side > 0 ? near : -near - 18;
    const faces: Face[] = [(u, y, w) => place(x0 + u, y, s - w), side > 0 ? (u, y, w) => place(near - w, y, s + 18 - u) : (u, y, w) => place(-near + w, y, s + u)];
    for (const f of faces) { if (shop) shopfront(f); floors(f, k, base, count, tint, !shop); box(f, -0.15, 18.1, h, h + 0.45, -0.3, 0.3, CONCRETE); if (shop) box(f, 0, 18, h + 0.45, h + 1.3, -0.3, 0, CONCRETE); }
    plain.quad([place(x0, h, s), place(x0 + 18, h, s), place(x0 + 18, h, s + 18), place(x0, h, s + 18)], null, [0.06, 0.06, 0.07]);
    const x = side * (near + range(6, 12)), z = s + range(4, 10);
    if (random() < 0.55) { for (const dx of [-1.4, 1.4]) for (const dz of [-1.4, 1.4]) B(x + dx - 0.1, x + dx + 0.1, h, h + 3, z + dz - 0.1, z + dz + 0.1, STEEL); drum(x, h + 3, h + 7, z, 2.1, 2.1, WOOD); drum(x, h + 7, h + 8.5, z, 2.35, 0.05, DARK); }
    else { B(x - 2.5, x + 2.5, h, h + 3.2, z - 2, z + 3, CONCRETE); B(x - 0.05, x + 0.05, h + 3.2, h + 11, z, z + 0.1, STEEL); if (h > 50) B(x - 0.14, x + 0.14, h + 11, h + 11.28, z - 0.09, z + 0.19, [1, 0.06, 0.04], 6); }
  };
  /** Frame, catwalk and lamps around a screen. */
  const frame = (f: Face, w: number, h: number, big: boolean) => {
    const W = w / 2, H = h / 2, t = 0.02 * w + 0.1; box(f, -W - t, W + t, -H - t, H + t, -1, -0.04, DARK, 0, true);
    box(f, -W - t, W + t, H, H + t, -0.04, 0.18, DARK); box(f, -W - t, W + t, -H - t, -H, -0.04, 0.18, DARK); box(f, -W - t, -W, -H, H, -0.04, 0.18, DARK); box(f, W, W + t, -H, H, -0.04, 0.18, DARK);
    if (!big) return;
    box(f, -W - t, W + t, -H - 1.25, -H - 1.15, -0.6, 1.1, STEEL); for (const y of [-0.2, -0.65]) box(f, -W - t, W + t, -H + y, -H + y + 0.05, 1.05, 1.1, STEEL);
    for (let i = 0; i <= 15; i++) { const u = -W + (i * w) / 15; box(f, u - 0.02, u + 0.02, -H - 1.15, -H - 0.2, 1.05, 1.09, STEEL); }
    for (let i = 0; i < 5; i++) { const u = -W + (w * (i + 0.5)) / 5; box(f, u - 0.04, u + 0.04, -H - 1.1, -H - 1.05, 0.9, 2, STEEL); box(f, u - 0.2, u + 0.2, -H - 1.1, -H - 0.95, 1.9, 2.2, [1, 0.9, 0.75], 2.2); }
  };
  const shine = (f: Face, w: number, h: number, c: number[], gain: number) => { const a = f(0, 0, 0.3), b = f(0, 0, 1.3); lights.push({ p: a, n: [b[0] - a[0], b[1] - a[1], b[2] - a[2]], c: c.map((q) => (q + 0.05) * gain), a: w * h }); };
  /** An upright sign on two arms. It hangs clear of the balconies and above the street lamps, so nothing cuts through its letters. */
  const neon = (sign: number, word: string, side: number, s: number) => {
    const n = rows(word), step = Math.min(1.3, 11.5 / n), h = n * step, w = step * 1.18, x = side * (KERB - 1.35 - w / 2), y = 10.4 + h / 2, c = new Color(signs[sign % signs.length].tone);
    for (const q of [-0.32, 0.32]) B(Math.min(x, side * KERB), Math.max(x, side * KERB), y + q * h - 0.06, y + q * h + 0.06, s + 0.1, s + 0.22, STEEL);
    B(x - w / 2 - 0.05, x + w / 2 + 0.05, y - h / 2 - 0.05, y + h / 2 + 0.05, s + 0.02, s + 0.3, DARK);
    neons.push({ sign, corners: [place(x - w / 2, y - h / 2, s), place(x + w / 2, y - h / 2, s), place(x + w / 2, y + h / 2, s), place(x - w / 2, y + h / 2, s)] });
    const a = place(x, y, s - 0.2), b = place(x, y, s - 1.2); lights.push({ p: a, n: [b[0] - a[0], b[1] - a[1], b[2] - a[2]], c: [c.r, c.g, c.b].map((q) => q * 2.2), a: 9 });
  };

  // ---- one block: 36 m of houses on both sides, then a side street
  const block = (s: number, own: number, next: number, k: number, sides = [-1, 1]) => {
    open();
    for (const side of sides) {
      const mine = own === side; house(side, s, KERB, mine ? pick([1, 2]) * 2 : pick([5, 9, 10, 14]), [2, 1, 3, 4, 0][(k * 2 + (side > 0 ? 1 : 0)) % 5]);
      house(side, s + 18.2, KERB + (next === side ? 12 : 0), mine ? pick([13, 15, 18]) : pick([9, 13, 18]), [0, 3, 4, 1, 2][(k * 3 + (side > 0 ? 1 : 0)) % 5]);
      house(side, s + range(0, 3), KERB + 20, pick([18, 22, 27]), pick([0, 3, 4]), "far"); house(side, s + 20, KERB + 20, pick([15, 20, 25]), pick([0, 5, 4]), "far"); house(side, s + range(4, 12), KERB + 42, pick([30, 36, 42]), pick([0, 3, 5]), "far");
    }
  };
  const furniture = (s: number, next: number) => {
    for (const side of [-1, 1]) {
      const q = (x: number) => side * x, span = (a: number, b: number) => [Math.min(q(a), q(b)), Math.max(q(a), q(b))] as const;
      { const [a, b] = span(ROAD + 0.15, KERB + 2); plain.quad([place(a, 0.16, s - 3.4), place(b, 0.16, s - 3.4), place(b, 0.16, s + 39.6), place(a, 0.16, s + 39.6)], null, [0.21, 0.205, 0.2], 0, 3, 14); }
      { const [a, b] = span(KERB + 2, 40); plain.quad([place(a, 0.16, s - 3.4), place(b, 0.16, s - 3.4), place(b, 0.16, s), place(a, 0.16, s)], null, [0.21, 0.205, 0.2], 0, 9, 1); plain.quad([place(a, 0, s - 3.4), place(b, 0, s - 3.4), place(b, 0.16, s - 3.4), place(a, 0.16, s - 3.4)], null, [0.24, 0.24, 0.24], 0, 9, 1); }
      { const [a, b] = span(ROAD - 0.15, ROAD + 0.15); B(a, b, 0, 0.17, s - 3.5, s + 39.7, [0.34, 0.34, 0.34]); }
      for (const at of [s + 6, s + 30]) {
        if (at > s + 20 && next === side) continue;
        B(q(7.8) - 0.09, q(7.8) + 0.09, 0, 8.2, at, at + 0.18, STEEL); { const [a, b] = span(5.2, 7.8); B(a, b, 8.1, 8.2, at + 0.04, at + 0.14, STEEL); } B(q(5.5) - 0.55, q(5.5) + 0.55, 8.0, 8.1, at - 0.12, at + 0.3, [1, 0.74, 0.46], 5); lights.push({ p: place(q(5.5), 7.9, at), n: null, c: [1, 0.72, 0.42], a: 16 });
      }
      B(q(8.4) - 0.35, q(8.4) + 0.35, 0.16, 1.1, s + 12, s + 12.7, [0.03, 0.2, 0.1]); drum(q(8), 0.16, 0.85, s + 24, 0.17, 0.15, [0.5, 0.05, 0.03], 0, 8); drum(q(8), 0.85, 1.0, s + 24, 0.2, 0.02, [0.5, 0.05, 0.03], 0, 8);
      const z = s - 2.6; B(q(7.7) - 0.1, q(7.7) + 0.1, 0, 6.2, z, z + 0.2, STEEL); { const [a, b] = span(2.4, 7.7); B(a, b, 6, 6.15, z, z + 0.15, STEEL); }
      for (const h of [2.8, 4.6]) { B(q(h) - 0.22, q(h) + 0.22, 5, 6.3, z - 0.3, z, DARK); B(q(h) - 0.13, q(h) + 0.13, 5.1, 5.36, z - 0.34, z - 0.3, [0.04, 1, 0.42], 5); }
    }
    if (random() < 0.6) steam.push(place(range(-4, 4), 0, s + range(-6, 34)));
  };
  /** The block's own screen, its name in neon and, across the street, what it is built with. */
  const project = (i: number, s: number) => {
    const { side, x, y, s: at, w, h, turn } = spot(i), f = turned(x, y, at, turn); frame(f, w, h, true); shine(f, w, h, signs[i].light, 1.7);
    // Which of its pictures is on: a light for each, under the catwalk.
    { const a = PICTURES * 1.35, top = -h / 2 - 1.5, low = top - 0.95; box(f, -a - 0.1, a + 0.1, low - 0.1, top + 0.1, 0.7, 1.06, DARK); for (const u of [-a * 0.6, a * 0.6]) box(f, u - 0.05, u + 0.05, top, -h / 2 - 1.2, 0.85, 0.95, STEEL); counters.push({ sign: i, corners: [f(-a, low, 1.1), f(a, low, 1.1), f(a, top, 1.1), f(-a, top, 1.1)] }); }
    for (const [q, d] of [[3, 3.2], [9, 6.6]]) for (const v of [11.4, 18.6]) B(side * (KERB + q) - 0.14, side * (KERB + q) + 0.14, v, v + 0.28, s - d, s + 0.6, STEEL);
    neon(i, signs[i].name, side, s + 33); neon(i + signs.length, signs[i].built, -side, s + 1);
  };
  const sideOf = (i: number) => (i % 2 ? -1 : 1);

  place = first;
  for (let k = -2; k < PER; k++) { const own = k >= 0 ? sideOf(k) : 0, next = k + 1 >= 0 && k + 1 < PER ? sideOf(k + 1) : 0; block(k * BLOCK, own, next, k + 2); furniture(k * BLOCK, next); if (k >= 0) project(k, k * BLOCK); }
  // The second avenue. Its far side also closes the view down the first one, with the companies on a screen.
  place = second;
  open(); for (let s = -94; s < 0; s += 18.2) { house(-1, s, KERB, pick([10, 14, 18, 22]), pick([0, 1, 3, 4, 5])); house(-1, s, KERB + 24, pick([30, 36]), pick([0, 5]), "far"); }
  { const f: Face = (u, y, w) => place(-KERB + 1.2 + w, 15 + y, u); frame(f, 22, 22 / 2.048, true); shine(f, 22, 10.7, [0.8, 0.76, 0.7], 1.1); }
  for (let k = -1; k < PER + 3; k++) { const s = SECOND + BLOCK * (k + 1), i = k + PER, real = k >= 0 && k < PER, own = real ? sideOf(i) : 0, next = k + 1 < PER ? sideOf(i + 1) : 0; block(k < 0 ? SECOND : s, own, next, k + 4); furniture(k < 0 ? SECOND : s, next); if (real) project(i, s); }

  // ---- the Empire State Building, a little over half its height, at the end of the second avenue
  open(); empire();
  function empire() {
    const LIME = [0.52, 0.48, 0.41], z = EMPIRE, S = 0.5; // half-size floors: it stands for something twice as tall
    /** One storey block of the tower: piers and windows on the front and both sides. */
    const tier = (w: number, d: number, y0: number, y1: number, out: number, lit = 0) => {
      const back = z + 30, sides: [Face, number][] = [[(u, y, o) => place(u - w / 2, y, z - out - o), w], [(u, y, o) => place(-w / 2 - o, y, z - out + d - u), d], [(u, y, o) => place(w / 2 + o, y, z - out + u), d]]; void back;
      for (const [f, wide] of sides) for (let u = 0; u < wide - 0.01; u += 9) for (let y = y0, i = Math.floor(random() * 5) * 2; y < y1 - 0.01; ) {
        const v = (i % 20) * 1.8, h = Math.min(y1 - y, 36 * S - v), W = Math.min(9, wide - u), t = (q: number) => { const g = lit * Math.max(0.25, 1 - (q - y0) / Math.max(14, y1 - y0)); return [1 + g, 1 + g * 0.93, 1 + g * 0.8]; };
        const m = t(y + h / 2); wall.quad([f(u, y, 0), f(u + W, y, 0), f(u + W, y + h, 0), f(u, y + h, 0)], [[U(5, 0), V(v / S)], [U(5, W / S), V(v / S)], [U(5, W / S), V((v + h) / S)], [U(5, 0), V((v + h) / S)]], m, 0, 1, 3); y += h; i = 0;
        for (let q = 0; q < W - 0.2; q += 1.5) box(f, u + q, u + q + 0.32, y - h, y, 0, 0.3, LIME.map((c, j) => c * m[j]));
      }
      for (const [f, wide] of sides) box(f, -0.2, wide + 0.2, y1, y1 + 0.9, -0.5, 0.45, LIME.map((c) => c * (1 + lit)));
      plain.quad([place(-w / 2, y1, z - out), place(w / 2, y1, z - out), place(w / 2, y1, z - out + d), place(-w / 2, y1, z - out + d)], null, LIME);
    };
    // Floodlights stand on the setbacks and wash the stone above them.
    for (const [y, x, out, a] of [[13, 0, 18, 120], [40, 0, 13, 120], [54, 0, 10, 160], [54, 14, 9, 90], [54, -14, 9, 90], [139, 0, 8, 260], [151, 0, 6, 240], [160, 0, 5, 200]] as const) lights.push({ p: place(x, y - 4, z - out - 7), n: null, c: [1, 0.86, 0.66].map((q) => q * (y > 100 ? 2.6 : 0.9)), a: -0 + a });
    tier(54, 40, 5, 13, 16); { const f: Face = (u, y, w) => place(u - 27, y, z - 16 - w); for (const u of [0, 18, 36]) shopfront((a, y, w) => f(a + u, y, w)); }
    tier(45, 36, 13, 40, 11); tier(36, 32, 40, 54, 8, 0.4); tier(27, 26, 54, 139, 4, 0.25); tier(13.5, 3, 54, 139, 5.4, 0.35); tier(22.5, 22, 139, 151, 2, 1.6); tier(18, 18, 151, 160, 0, 2.2);
    { const f = 3.2; // the entrance: a tall bronze window with the light behind it
      const g: Face = (u, y, w) => place(u, y, z - 16.1 - w); box(g, -4.4, 4.4, 0, 13.4, 0, 0.7, LIME.map((c) => c * 1.2)); for (const u of [-2.3, 0, 2.3]) box(g, u - 0.95, u + 0.95, 0.4, 11.6, 0.7, 0.75, [1, 0.72, 0.4], 1.5); void f; }
    // The mast: lit fins, a drum and the needle.
    const W = (g: number) => [1, 0.93, 0.8].map((c) => c * g); B(-5.4, 5.4, 160, 166, z + 3.6, z + 14.4, W(0.62), 1); for (const u of [-3.9, -1.3, 1.3, 3.9]) B(u - 0.45, u + 0.45, 160.6, 166, z + 3.4, z + 3.6, W(1.5), 1);
    for (const q of [-1, 1]) { B(q * 3.6 - 0.35, q * 3.6 + 0.35, 166, 178, z + 6, z + 12, W(0.75), 1); }
    drum(0, 166, 181, z + 9, 3.1, 2.7, W(1.15), 1, 20); for (let i = 0; i < 10; i++) { const a = -1.4 + (i / 9) * 2.8; drum(Math.sin(a) * 3.05, 167, 180.5, z + 9 - Math.cos(a) * 3.05, 0.12, 0.12, W(0.28), 1, 4); }
    drum(0, 181, 182.4, z + 9, 3.3, 3.3, W(1.7), 1, 20); drum(0, 182.4, 186, z + 9, 2.5, 0.9, W(1.3), 1, 20); drum(0, 186, 192, z + 9, 0.7, 0.45, W(0.8), 1, 10); drum(0, 192, 212, z + 9, 0.28, 0.08, W(0.7), 1, 8); B(-0.35, 0.35, 212, 212.7, z + 8.65, z + 9.35, [1, 0.05, 0.03], 9);
    for (const side of [-1, 1]) { house(side, EMPIRE - 14, 34, 9, side > 0 ? 2 : 1); house(side, EMPIRE + 8, 34, 14, 3); house(side, EMPIRE + 40, 12, 30, 0, "far"); house(side, EMPIRE + 60, 40, 38, 5, "far"); }
  }

  /** The ground, with what the shader needs to paint lanes on it: which street, and where across and along it. */
  const ground = () => {
    const m = new Mesher(), at: number[] = [], sheet = (x0: number, x1: number, s0: number, s1: number, two: boolean) => {
      const nx = Math.ceil((x1 - x0) / 3.4), ns = Math.ceil((s1 - s0) / 3.4), before = m.pos.length / 3, q = two ? second : first;
      m.quad([q(x0, 0, s0), q(x1, 0, s0), q(x1, 0, s1), q(x0, 0, s1)], null, FULL, 0, nx, ns);
      for (let i = before; i < m.pos.length / 3; i++) { const [x, , z] = m.pos.slice(i * 3, i * 3 + 3); two ? at.push(z + JOIN, x, 1) : at.push(x, -z, 0); }
    };
    sheet(-70, 70, -130, JOIN - KERB, false); sheet(-70, KERB, -100, EMPIRE + 60, true); sheet(KERB, 70, 70, EMPIRE + 60, true);
    const g = m.finish(lights); g.setAttribute("street", new BufferAttribute(new Float32Array(at), 3)); return g;
  };
  return { chunks, lights, counters, neons, steam, ground };
}
