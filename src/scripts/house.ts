import { BufferAttribute, BufferGeometry, CanvasTexture, Path, PlaneGeometry, Shape, ShapeGeometry, SRGBColorSpace } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// One building of App Artman: a door, floors of three pointed windows and a stepped gable.
// Each façade picture holds a door, three floors and the gable; the sizes are those of the model it was rendered from.
export const W = 4.64, FLOOR = 2.92, BASE = 2.52, GABLE = 3.7;
const SHEET = BASE + 3 * FLOOR + GABLE;

function arch<T extends Path>(p: T, cx: number, a: number, y0: number, spring: number, rise: number) {
  const R = (a * a + rise * rise) / (2 * a), end = Math.asin(rise / R);
  p.moveTo(cx - a, y0); p.lineTo(cx + a, y0); p.lineTo(cx + a, spring);
  for (let i = 1; i <= 12; i++) { const t = (end * i) / 12; p.lineTo(cx + a - R + R * Math.cos(t), spring + R * Math.sin(t)); }
  for (let i = 11; i >= 0; i--) { const t = (end * i) / 12; p.lineTo(cx - a + R - R * Math.cos(t), spring + R * Math.sin(t)); }
  p.closePath(); return p;
}
const SHAPES = [[0, 0.95, 0.22, 1.5, 1.16], [-1.62, 0.42, 0.22, 1.95, 0.71], [1.62, 0.42, 0.22, 1.95, 0.71]] as const;
const openings = <T extends Path>(make: () => T, grow = 0) => SHAPES.map(([x, a, y, s, r]) => arch(make(), x, a + grow, y - grow, s, r + grow * 1.2));

/** Reads the picture as if the shape stood on its first floor. */
const onFirstFloor = (g: BufferGeometry) => {
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + 0.5, (BASE + p.getY(i)) / SHEET);
  return g;
};
export const panes = () => onFirstFloor(new ShapeGeometry(openings(() => new Shape())));
/** A thin line of light around the three windows. */
export const outline = () => new ShapeGeometry(openings(() => new Shape(), 0.06).map((s, i) => { s.holes.push(openings(() => new Path(), 0.028)[i]); return s; }));
export const portal = () => new ShapeGeometry(arch(new Shape(), 0, 0.76, 0, 1.12, 1.08));

/** The whole front as one shape. Floors in `open` have real holes for windows. */
export function front(floors: number, open: number[] = [], start = 0) {
  const parts: BufferGeometry[] = [];
  const strip = (y: number, h: number, from: number) => {
    const g = new PlaneGeometry(W, h).translate(0, y + h / 2, 0), uv = g.attributes.uv;
    for (let i = 0; i < 4; i++) uv.setY(i, (from + uv.getY(i) * h) / SHEET);
    parts.push(g);
  };
  strip(0, BASE, 0);
  for (let f = 0; f < floors; f++) {
    const y = BASE + f * FLOOR;
    if (!open.includes(f)) { strip(y, FLOOR, BASE + ((f + start) % 3) * FLOOR); continue; }
    const wall = new Shape(); wall.moveTo(-W / 2, 0); wall.lineTo(W / 2, 0); wall.lineTo(W / 2, FLOOR); wall.lineTo(-W / 2, FLOOR); wall.closePath();
    wall.holes.push(...openings(() => new Path()));
    parts.push(onFirstFloor(new ShapeGeometry(wall)).translate(0, y, 0));
  }
  strip(BASE + floors * FLOOR, GABLE, BASE + 3 * FLOOR);
  return mergeGeometries(parts);
}

/** Both side walls, going back from the front. */
export function sides(floors: number, depth = 6) {
  const h = BASE + floors * FLOOR + 0.9;
  return mergeGeometries([-1, 1].map((s) => {
    const g = new PlaneGeometry(depth, h).rotateY((s * Math.PI) / 2).translate((s * W) / 2, h / 2, -depth / 2), uv = g.attributes.uv;
    for (let i = 0; i < 4; i++) uv.setXY(i, (uv.getX(i) * depth) / 2.32, (uv.getY(i) * h) / 1.92);
    return g;
  }));
}

/** The depth of the walls, seen inside an open window. */
export function reveals(depth: number) {
  const v: number[] = [], c: number[] = [];
  for (const s of openings(() => new Shape())) {
    const p = s.getPoints();
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length];
      for (const [q, z] of [[a, 0], [b, 0], [b, 1], [a, 0], [b, 1], [a, 1]] as const) { v.push(q.x, q.y, -z * depth); const t = z ? 0.55 : 0.16; c.push(t, t * 0.8, t * 0.62); }
    });
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(v), 3)); g.setAttribute("color", new BufferAttribute(new Float32Array(c), 3));
  return g;
}

/** Lit letters, "APP" set apart from "ARTMAN". Sits between the door and the first floor, 3.7 by 0.4. */
export function sign([first, rest]: string[]) {
  const c = document.createElement("canvas"); c.width = 1184; c.height = 128;
  const k = c.getContext("2d")!; k.font = "700 92px 'Chakra Petch', Arial, sans-serif"; k.textBaseline = "middle";
  if ("letterSpacing" in k) k.letterSpacing = "14px";
  const gap = 64, a = k.measureText(first).width, b = k.measureText(rest).width, x = (1184 - a - gap - b + 14) / 2;
  for (const blur of [26, 10, 0]) {
    k.shadowBlur = blur; k.shadowColor = k.fillStyle = "#7fd0ff"; k.fillText(first, x, 68);
    k.shadowColor = "#ffcf8a"; k.fillStyle = "#fff1d8"; k.fillText(rest, x + a + gap, 68);
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t;
}

/** A square one unit wide with round corners, for app icons. */
export function rounded(r: number) {
  const s = new Shape(), h = 0.5; s.moveTo(r - h, -h);
  for (const [x, y, a] of [[h - r, r - h, -0.5], [h - r, h - r, 0], [r - h, h - r, 0.5], [r - h, r - h, 1]]) s.absarc(x, y, r, a * Math.PI, (a + 0.5) * Math.PI, false);
  const g = new ShapeGeometry(s, 8), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) + 0.5, p.getY(i) + 0.5);
  return g;
}
