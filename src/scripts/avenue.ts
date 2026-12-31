import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, DirectionalLight, Group, HemisphereLight, MathUtils, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, SRGBColorSpace,
  Texture, TextureLoader, Vector3, Vector4, WebGLRenderer, type Material,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createCar, type CarFiles } from "./car";
import { createPace } from "./pace";

// An avenue between Shibuya and Times Square, in metres. The page's scroll drives the Beetle down it, and every project
// has the big screen on one of its corners. The street is modelled straight; a shader bends it, so nothing else has to.
export interface Sign { key: string; name: string; tone: string; cover: string; inside: string }
export interface AvenueFiles { walls: string; atlas: string; car: CarFiles }
export interface Stage { top: number; step: number; count: number; bottom: number }

const GAP = 58, FIRST = 74, ROAD = 6.6, KERB = 10.4, WALK = 7.5; // one block, where the first big screen is, half the road, the building line, how far off a screen the car stops
const ATLAS = { w: 90, h: 42, floor: 36 }, FAR = 330;
const BEND = `uniform vec2 bend; vec4 bent(vec4 v){ float d = -v.z; v.x += bend.x*d*d; v.y += bend.y*d*d; return v; }`;
const HAZE = `vec3 haze(vec3 c, float d){ return mix(vec3(.030,.022,.066), c, exp(-d*d/26000.)); }`;

const quad = (p: number[][], uv: number[][], shade: number[][]) => {
  const g = new BufferGeometry(), pick = [0, 1, 2, 0, 2, 3];
  g.setAttribute("position", new BufferAttribute(new Float32Array(pick.flatMap((i) => p[i])), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(pick.flatMap((i) => uv[i])), 2));
  g.setAttribute("color", new BufferAttribute(new Float32Array(pick.flatMap((i) => shade[i])), 3));
  return g;
};
const SQUARE = [[0, 0], [1, 0], [1, 1], [0, 1]];

/** A lit sign with a name on it; `tall` stacks the letters, as Tokyo does. */
function neon(text: string, tone: string, tall: boolean) {
  const c = document.createElement("canvas"), k = c.getContext("2d")!, all = [...text.toUpperCase()];
  c.width = tall ? 128 : 1024; c.height = tall ? 1024 : 160;
  k.fillStyle = "#07070d"; k.fillRect(0, 0, c.width, c.height); k.strokeStyle = tone; k.lineWidth = 7; k.strokeRect(10, 10, c.width - 20, c.height - 20);
  k.textAlign = "center"; k.textBaseline = "middle"; k.fillStyle = "#fff"; k.shadowColor = tone;
  const step = Math.min(96, 960 / all.length);
  k.font = `700 ${tall ? step * 0.86 : 100}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
  for (const blur of [26, 8]) { k.shadowBlur = blur; if (tall) all.forEach((ch, i) => k.fillText(ch, 64, 512 + (i - (all.length - 1) / 2) * step)); else k.fillText(text.toUpperCase(), 512, 86, 960); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

export function createAvenue(canvas: HTMLCanvasElement, still: boolean, signs: Sign[], files: AvenueFiles, words: { name: string; role: string }, onDraw: (corners: { x: number; y: number }[] | null, sign: number) => void) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setClearColor("#0a0816");
  const scene = new Scene(), camera = new PerspectiveCamera(50, 1, 0.3, 900), loader = new TextureLoader();
  const load = (url: string) => { const t = loader.load(url, () => wake()); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };
  const bend = { value: [0, 0] as number[] }, time = { value: 0 };
  const end = FIRST + (signs.length - 1) * GAP + 120; // the tower that closes the view
  let seed = 5; const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), pickOf = <T,>(a: T[]) => a[Math.floor(random() * a.length)];

  const city = new Group(), screens = new Group(); scene.add(city, screens);
  const add = (g: BufferGeometry, m: Material, to: Group = city) => { const o = new Mesh(g, m); o.frustumCulled = false; to.add(o); return o; };

  // ---- walls: every façade is cut from one rendered sheet, ten floors at a time
  const walls: BufferGeometry[] = [], plain: BufferGeometry[] = [];
  const cut = (kind: number, u0: number, u1: number, v0: number, v1: number) => { const e = 0.03, a = (kind * 18 + Math.max(e, u0)) / ATLAS.w, b = (kind * 18 + Math.min(18 - e, u1)) / ATLAS.w; return [[a, v0 / ATLAS.h], [b, v0 / ATLAS.h], [b, v1 / ATLAS.h], [a, v1 / ATLAS.h]]; };
  /** A wall from a to b on the ground, seen from the side where a is on the left. */
  const wall = (a: number[], b: number[], from: number, to: number, kind: number, light: number, shop: boolean) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]), parts = Math.max(1, Math.round(length / 18)), at = (t: number) => [MathUtils.lerp(a[0], b[0], t), MathUtils.lerp(a[1], b[1], t)];
    for (let i = 0; i < parts; i++) {
      const p = at(i / parts), q = at((i + 1) / parts), span = Math.min(18, length / parts);
      const put = (y0: number, y1: number, v0: number, v1: number, k: number, light_ = light) => walls.push(quad([[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], cut(k, 0, span, v0, v1), [y0, y0, y1, y1].map((y) => { const g = light_ * (0.62 + 0.55 * Math.exp(-y / 14)); return [g, g * 0.97, g * 1.05]; })));
      let y = from;
      if (shop) { put(0, 5, 0.06, 5, Math.floor(random() * 5), light * (0.16 + 0.42 * random())); y = 5; }
      const base = Math.floor(random() * 6) * 3.6;
      for (let v = 6 + base; y < to - 0.05; ) { const h = Math.min(to - y, 42 - v); put(y, y + h, v, v + h, kind); y += h; v = 6; }
    }
  };
  const block = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, tone: number[], top = 1.5) => { // a plain box, its top a little lighter
    const c = (k: number) => [0, 0, 0, 0].map(() => tone.map((v) => v * k)), P = (x: number, y: number, z: number) => [x, y, -z];
    plain.push(quad([P(x0, y0, z0), P(x1, y0, z0), P(x1, y1, z0), P(x0, y1, z0)], SQUARE, c(1)), quad([P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], SQUARE, c(top)),
      quad([P(x0, y0, z1), P(x0, y0, z0), P(x0, y1, z0), P(x0, y1, z1)], SQUARE, c(0.7)), quad([P(x1, y0, z0), P(x1, y0, z1), P(x1, y1, z1), P(x1, y1, z0)], SQUARE, c(0.7)), quad([P(x0, y0, z1), P(x1, y0, z1), P(x1, y0, z0), P(x0, y0, z0)], SQUARE, c(0.5)));
  };
  /** side: 1 right, -1 left; z grows down the street here and is turned round when drawn. */
  const building = (side: number, z0: number, z1: number, near: number, deep: number, tall: number, kind: number, light = 1, shop = true, from = 0) => {
    const x0 = side * near, x1 = side * (near + deep);
    side > 0 ? wall([x0, -z1], [x0, -z0], from, tall, kind, light, shop) : wall([x0, -z0], [x0, -z1], from, tall, kind, light, shop);
    side > 0 ? wall([x0, -z0], [x1, -z0], from, tall, kind, light * 0.72, shop) : wall([x1, -z0], [x0, -z0], from, tall, kind, light * 0.72, shop);
    const a = Math.min(x0, x1), b = Math.max(x0, x1);
    block(a - 0.15, b + 0.15, z0 - 0.15, z1 + 0.15, tall, tall + 0.9, [0.03, 0.03, 0.05]);
    if (random() < 0.75) { const w = 3 + random() * 3, x = side * (near + 3 + random() * 3), z = z0 + 2 + random() * Math.max(0, z1 - z0 - 8); block(x - w / 2, x + w / 2, z, z + w, tall + 0.9, tall + 3.5 + random() * 2, [0.025, 0.025, 0.045]); }
  };

  // ---- screens
  const atlas = load(files.atlas), glows: BufferGeometry[] = [];
  const cell = (i: number) => new Vector4((i % 4) / 4, 1 - (Math.floor(i / 4) + 1) / 3, 1 / 4, 1 / 3);
  const paint = (i: number, w: number, h: number) => new ShaderMaterial({
    uniforms: { a: { value: atlas as Texture }, b: { value: atlas as Texture }, ra: { value: cell(i) }, rb: { value: cell(i) }, turn: { value: 0 }, power: { value: 1 }, size: { value: [w, h] }, bend, time },
    vertexShader: `${BEND} varying vec2 u; varying float d; void main(){ u = uv; vec4 v = modelViewMatrix * vec4(position, 1.); d = length(v.xyz); gl_Position = projectionMatrix * bent(v); }`,
    fragmentShader: `uniform sampler2D a, b; uniform vec4 ra, rb; uniform float turn, power, time; uniform vec2 size; varying vec2 u; varying float d; ${HAZE}
      void main(){
        // Tiles of the screen turn over from one side to the other between the cover and the app itself.
        vec2 tile = floor(u*vec2(16., 8.)); float o = smoothstep(0., .25, turn*1.5 - tile.x/16. - .12*fract(sin(dot(tile, vec2(12.9, 78.2)))*43758.5));
        vec2 v = clamp(u, .003, .997); vec3 c = mix(texture2D(a, ra.xy + v*ra.zw).rgb, texture2D(b, rb.xy + v*rb.zw).rgb, o); c += .5*o*(1. - o)*vec3(.5,.7,1.);
        vec2 dots = u*size/.075, f = fwidth(dots); float led = smoothstep(.2, .5, length(fract(dots) - .5)); c *= 1. - .35*led*(1. - smoothstep(.12, .4, max(f.x, f.y)));
        c = c*1.12*power + .006; gl_FragColor = vec4(haze(c, d*.55), 1.);
        #include <colorspace_fragment>
      }`,
  });
  const place = (o: Mesh, x: number, y: number, z: number, turn: number) => { o.position.set(x, y, -z); o.rotation.y = turn; };
  /** Frame, legs and light of a screen standing at x, y, z (its middle), turned towards the traffic. */
  const dress = (w: number, h: number, x: number, y: number, z: number, turn: number, tone: string, legs = 0) => {
    const c = Math.cos(turn), s = Math.sin(turn), P = (u: number, v: number, n: number) => [x + u * c + n * s, y + v, -z - u * s + n * c];
    const slab = (u0: number, u1: number, v0: number, v1: number, n0: number, n1: number, k: number[]) => {
      const f = (p: number[][], l: number) => plain.push(quad(p, SQUARE, [0, 0, 0, 0].map(() => k.map((q) => q * l))));
      f([P(u0, v0, n1), P(u1, v0, n1), P(u1, v1, n1), P(u0, v1, n1)], 1); f([P(u0, v0, n0), P(u0, v0, n1), P(u0, v1, n1), P(u0, v1, n0)], 0.6); f([P(u1, v0, n1), P(u1, v0, n0), P(u1, v1, n0), P(u1, v1, n1)], 0.6);
      f([P(u0, v1, n1), P(u1, v1, n1), P(u1, v1, n0), P(u0, v1, n0)], 1.4); f([P(u0, v0, n0), P(u1, v0, n0), P(u1, v0, n1), P(u0, v0, n1)], 0.5);
    };
    const W = w / 2, H = h / 2, dark = [0.022, 0.022, 0.034], steel = [0.05, 0.052, 0.07];
    slab(-W - 0.35, W + 0.35, -H - 0.35, H + 0.35, -1.1, -0.06, dark);
    slab(-W - 0.35, W + 0.35, H, H + 0.35, -0.06, 0.12, dark); slab(-W - 0.35, W + 0.35, -H - 0.35, -H, -0.06, 0.12, dark); slab(-W - 0.35, -W, -H, H, -0.06, 0.12, dark); slab(W, W + 0.35, -H, H, -0.06, 0.12, dark);
    slab(-W - 0.35, W + 0.35, -H - 1.1, -H - 1.0, -0.4, 0.95, steel); slab(-W - 0.35, W + 0.35, -H - 0.12, -H - 0.06, 0.9, 0.94, steel); // the catwalk
    for (let u = -W; u <= W + 0.01; u += w / Math.round(w / 1.6)) slab(u - 0.02, u + 0.02, -H - 1.0, -H - 0.1, 0.9, 0.94, steel);
    if (legs) for (let u = -W + 1; u <= W - 0.9; u += (w - 2) / 4) { slab(u - 0.14, u + 0.14, -H - legs, -H - 1.0, -0.9, -0.6, steel); slab(u - 0.1, u + 0.1, -H - legs, -H - legs + 0.15, -2.2, -0.6, steel); }
    const t = new Color(tone), far = 1.35, g = [t.r, t.g, t.b].map((v) => 0.05 + v * 0.42); // the light it throws around itself
    glows.push(quad([P(-w * far, -h * far, -1.25), P(w * far, -h * far, -1.25), P(w * far, h * far, -1.25), P(-w * far, h * far, -1.25)], SQUARE, [g, g, g, g]));
  };

  // ---- the blocks. Each corner that belongs to a project is kept low enough to be seen from the car.
  const big = signs.map((sign, i) => {
    const side = i % 2 ? -1 : 1, z = FIRST + i * GAP, w = 23, h = w / 2.048, turn = -side * 0.62, x = side * (KERB + 8.6), roof = i % 3 === 1, y = roof ? 19.4 : 14.2;
    // The house it hangs on, cut off at the corner by the screen, with a taller neighbour right behind.
    building(side, z + (roof ? 1 : 9.5), z + 25, KERB + (roof ? 1 : 0.6), 26, roof ? 11.6 : 24 + random() * 8, [1, 2, 3, 4, 0][i % 5]);
    building(side, z + 26, z + 43, KERB, 24, 34 + random() * 26, [3, 0, 4, 2, 1][i % 5]);
    dress(w, h, x, y, z, turn, sign.tone, roof ? 2.2 : 0);
    if (!roof) for (const u of [-0.32, 0.32]) block(x + u * w - 0.35, x + u * w + 0.35, z + 0.5, z + 1.2, 0, y - h / 2 - 0.4, [0.03, 0.03, 0.045]);
    const mat = paint(i, w, h), face = add(new PlaneGeometry(w, h, 12, 1), mat, screens); place(face, x, y, z, turn);
    // Across the road: older houses with upright names and a second, smaller screen.
    building(-side, z - 14, z + 3, KERB, 22, 22 + random() * 24, pickOf([1, 2, 3, 4]));
    building(-side, z + 3.4, z + 14.6, KERB, 20, 16 + random() * 12, pickOf([1, 2]));
    const other = (i + 5) % signs.length, w2 = 9.5, h2 = w2 / 2.048, y2 = 11.5 + random() * 3;
    dress(w2, h2, -side * (KERB - 0.6), y2, z + 9, side * 1.02, signs[other].tone); place(add(new PlaneGeometry(w2, h2, 6, 1), paint(other, w2, h2), screens), -side * (KERB - 0.6), y2, z + 9, side * 1.02);
    // Neon names standing out from the walls.
    const tone = sign.tone, tall = 9, tex = neon(sign.name, tone, true);
    for (const [sx, sz, sy] of [[side, z + 27, 12.5], [-side, z - 13, 11]] as const) {
      const o = add(new PlaneGeometry(tall / 8, tall), flat({ map: tex }), screens); place(o, sx * (KERB - 0.75), sy, sz, 0);
      block(sx * (KERB - 0.75) - 0.62, sx * (KERB - 0.75) + 0.62, sz + 0.05, sz + 0.3, sy - 4.6, sy + 4.6, [0.02, 0.02, 0.03]);
      const g = new Color(tone).multiplyScalar(0.4), k = [g.r, g.g, g.b], X = sx * (KERB - 0.75);
      glows.push(quad([[X - 3, sy - 7, -sz + 0.02], [X + 3, sy - 7, -sz + 0.02], [X + 3, sy + 7, -sz + 0.02], [X - 3, sy + 7, -sz + 0.02]], SQUARE, [k, k, k, k]));
    }
    return { mat, face, w, h, x, y, z, turn, side };
  });
  // Towers behind, for the skyline, and the first houses before any project.
  for (let z = -30; z < end + 90; z += 27) for (const side of [-1, 1]) building(side, z, z + 20, KERB + 28 + random() * 14, 22, 46 + random() * 62, pickOf([0, 0, 3, 4]), 0.62, false);
  for (const side of [-1, 1]) for (let z = -34; z < (side > 0 ? 8 : FIRST - 22); z += 19) building(side, z, z + 18, KERB, 24, 20 + random() * 26, pickOf([1, 2, 3, 4, 0]));

  // Screens over the first houses, so that the page opens in the middle of it.
  for (const [i, side, z, y, w] of [[1, -1, 34, 15, 15], [2, 1, 22, 13.5, 13], [4, -1, 14, 20, 11], [3, 1, 40, 21, 14], [6, -1, 52, 9.6, 9]] as const) {
    const h = w / 2.048, x = side * (KERB + w * 0.2), turn = -side * 0.95; dress(w, h, x - side * w * 0.42, y, z, turn, signs[i].tone); place(add(new PlaneGeometry(w, h, 8, 1), paint(i, w, h), screens), x - side * w * 0.42, y, z, turn);
  }

  // ---- the tower that ends the avenue: a narrow stack of screens, with the name on top
  const last = { z: end, w: 17 };
  building(1, end, end + 30, -8.5, 17, 64, 3, 0.8, true);
  for (const side of [-1, 1]) { building(side, end - 6, end + 24, KERB + 7, 30, 30 + random() * 14, side > 0 ? 0 : 4); building(side, end - 60, end - 34, KERB, 24, 26, side > 0 ? 2 : 1); }
  const title = (() => {
    const c = document.createElement("canvas"); c.width = 1536; c.height = 750; const k = c.getContext("2d")!, g = k.createLinearGradient(0, 0, 1536, 750);
    g.addColorStop(0, "#3417b8"); g.addColorStop(0.55, "#b3207f"); g.addColorStop(1, "#ff7a3c"); k.fillStyle = g; k.fillRect(0, 0, 1536, 750);
    k.fillStyle = "#fff"; k.textBaseline = "alphabetic"; k.font = '800 250px "Inter", "Helvetica Neue", Arial, sans-serif'; words.name.split(" ").forEach((w, i) => k.fillText(w, 84, 300 + i * 232, 1370));
    k.font = '600 58px "Inter", "Helvetica Neue", Arial, sans-serif'; k.fillText(words.role, 92, 660, 1350);
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
  })();
  const top = paint(0, 16, 7.8); top.uniforms.a.value = top.uniforms.b.value = title; top.uniforms.ra.value = top.uniforms.rb.value = new Vector4(0, 0, 1, 1);
  dress(16, 7.8, 0, 27, end - 0.8, 0, "#ff5a8a"); place(add(new PlaneGeometry(16, 7.8, 8, 1), top, screens), 0, 27, end - 0.8, 0);
  signs.forEach((sign, i) => { const wide = 5.1, h = wide / 2.048, x = ((i % 3) - 1) * 5.55, y = 20.2 - Math.floor(i / 3) * 3.5; dress(wide, h, x, y, end - 0.6, 0, "#30304a"); place(add(new PlaneGeometry(wide, h, 4, 1), paint(i, wide, h), screens), x, y, end - 0.6, 0); });

  // ---- pavements, lamps and crossings' poles
  for (const side of [-1, 1]) for (let z = -40; z < end + 40; z += 20) block(side > 0 ? ROAD : -KERB - 6, side > 0 ? KERB + 6 : -ROAD, z, z + 20, 0, 0.16, [0.022, 0.022, 0.036], 1.7);
  for (let z = 4, i = 0; z < end - 8; z += 29, i++) { const k = (z + 12 - FIRST) / GAP, s = Number.isInteger(k) ? (k % 2 ? 1 : -1) : i % 4 === 1 ? 1 : -1; block(s * 7.3 - 0.07, s * 7.3 + 0.07, z, z + 0.14, 0, 7.4, [0.03, 0.032, 0.045]); block(Math.min(s * 7.3, s * 5.2), Math.max(s * 7.3, s * 5.2), z, z + 0.12, 7.4, 7.5, [0.03, 0.032, 0.045]); block(s * 5.6 - 0.5, s * 5.6 + 0.5, z - 0.1, z + 0.2, 7.3, 7.4, [1, 0.86, 0.62]); }

  function flat(o: { map: Texture }) {
    return new ShaderMaterial({ uniforms: { map: { value: o.map }, bend }, vertexShader: `${BEND} varying vec2 u; varying float d; void main(){ u = uv; vec4 v = modelViewMatrix * vec4(position, 1.); d = length(v.xyz); gl_Position = projectionMatrix * bent(v); }`, fragmentShader: `uniform sampler2D map; varying vec2 u; varying float d; ${HAZE} void main(){ gl_FragColor = vec4(haze(texture2D(map, u).rgb, d*.6), 1.);
      #include <colorspace_fragment>
    }` });
  }
  const surface = (map: Texture | null) => new ShaderMaterial({
    vertexColors: true, uniforms: { map: { value: map }, bend },
    vertexShader: `${BEND} varying vec2 u; varying vec3 c; varying float d; void main(){ u = uv; c = color; vec4 v = modelViewMatrix * vec4(position, 1.); d = length(v.xyz); gl_Position = projectionMatrix * bent(v); }`,
    fragmentShader: `uniform sampler2D map; varying vec2 u; varying vec3 c; varying float d; ${HAZE} void main(){ gl_FragColor = vec4(haze(${map ? "pow(texture2D(map, u).rgb, vec3(1.35))*c*.74" : "c"}, d), 1.);
      #include <colorspace_fragment>
    }`,
  });
  add(mergeGeometries(walls), surface(load(files.walls))); add(mergeGeometries(plain), surface(null));
  const halo = new ShaderMaterial({
    vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { bend },
    vertexShader: `${BEND} varying vec2 u; varying vec3 c; varying float d; void main(){ u = uv - .5; c = color; vec4 v = modelViewMatrix * vec4(position, 1.); d = length(v.xyz); gl_Position = projectionMatrix * bent(v); }`,
    fragmentShader: `varying vec2 u; varying vec3 c; varying float d; void main(){ float r = max(0., 1. - length(u)*2.); gl_FragColor = vec4(c*r*r*.55*exp(-d*d/40000.), 1.);
      #include <colorspace_fragment>
    }`,
  });
  add(mergeGeometries(glows), halo, screens).renderOrder = 3;

  // ---- the wet road: the street stands upside down below it and shines through, broken up by puddles
  const mirror = new Group(); for (const g of [city, screens]) { const m = g.clone(); mirror.add(m); } mirror.scale.y = -1; scene.add(mirror);
  const ground = add(new PlaneGeometry(130, end + 160, 1, 120).rotateX(-Math.PI / 2).translate(0, 0, -(end + 160) / 2 + 50), new ShaderMaterial({
    transparent: true, uniforms: { bend, first: { value: FIRST }, end: { value: end } },
    vertexShader: `${BEND} varying vec3 w; varying float d; void main(){ w = position; vec4 v = modelViewMatrix * vec4(position, 1.); d = length(v.xyz); gl_Position = projectionMatrix * bent(v); }`,
    fragmentShader: `uniform float first, end; varying vec3 w; varying float d; ${HAZE}
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1.,0.)), f.x), mix(hash(i + vec2(0.,1.)), hash(i + 1.), f.x), f.y); }
      float band(float v, float half_){ float f = fwidth(v); return 1. - smoothstep(half_ - f*.5, half_ + f, abs(v)); }
      void main(){
        float z = -w.z, wet = smoothstep(.32, .72, noise(w.xz*vec2(.32,.12))*.65 + noise(w.xz*vec2(1.3,.5))*.35), grain = hash(floor(w.xz*28.));
        vec3 c = vec3(.016,.016,.026)*(.8 + .4*grain); float road = step(abs(w.x), ${ROAD.toFixed(1)}), before = step(z, end - 9.);
        float line = band(abs(w.x) - ${(ROAD - 0.35).toFixed(2)}, .07) + band(w.x, .08)*step(.5, fract(z/7.))*before;
        float c0 = mod(z - first + 9., ${GAP}.), zebra = step(c0, 4.2)*step(.5, fract(w.x/1.15 + .25))*step(abs(w.x), 5.9)*step(first - 10., z)*before; // a crossing before every corner
        float paint = clamp(line*step(4.6, c0) + zebra, 0., 1.)*road*(.72 + .28*grain); c = mix(c, vec3(.36,.36,.42), paint*.8);
        float a = mix(.93, .66, wet)*mix(1., .985, paint); a = mix(a, .55, smoothstep(30., 140., d)*.6); // grazing light reflects more
        gl_FragColor = vec4(haze(c, d), a);
        #include <colorspace_fragment>
      }`,
  }), scene as unknown as Group); ground.renderOrder = 1;

  // ---- a night sky lit from below
  const sky = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ depthWrite: false, depthTest: false, vertexShader: "varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 1., 1.); }", fragmentShader: `varying vec2 u; void main(){ gl_FragColor = vec4(mix(vec3(.050,.028,.088), vec3(.006,.010,.034), smoothstep(.45, 1., u.y)), 1.);
      #include <colorspace_fragment>
    }` })); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

  scene.add(new HemisphereLight("#cfd6ff", "#6a5a80", 1.9)); const key = new DirectionalLight("#ffd9ec", 1.5); key.position.set(-4, 6, 4); scene.add(key);
  const car = createCar(files.car, () => wake()); car.scale.setScalar(1.7); scene.add(car);

  // ---- sharp pictures arrive just before the car does, and leave behind it
  const asked = new Map<number, Texture[]>();
  const fetchFor = (i: number) => {
    if (asked.has(i) || !signs[i]) return; asked.set(i, []);
    const get = (url: string) => loader.loadAsync(url).then((t) => { t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; });
    Promise.all([get(signs[i].cover), get(signs[i].inside)]).then((both) => {
      if (!asked.has(i)) return both.forEach((t) => t.dispose());
      asked.set(i, both); const u = big[i].mat.uniforms; u.a.value = both[0]; u.b.value = both[1]; u.ra.value = u.rb.value = new Vector4(0, 0, 1, 1); wake();
    }).catch(() => asked.delete(i));
  };
  const drop = (i: number) => { const both = asked.get(i); if (!both?.length) return; const u = big[i].mat.uniforms; u.a.value = u.b.value = atlas; u.ra.value = u.rb.value = cell(i); both.forEach((t) => t.dispose()); asked.delete(i); };

  // ---- the drive
  let width = 1, height = 1, stage: Stage = { top: 1, step: 1, count: signs.length, bottom: 2 }, target = scrollY, now = scrollY, pending = false, seen = -1, since = 0, before = 0, tilt = 0;
  const pace = createPace(renderer, 1.5, () => renderer.setSize(width, height, false));
  const eye = new Vector3(), look = new Vector3(), v = new Vector3(), stops = (i: number) => big[i].z - WALK - reach();
  const reach = () => (width / height > 1.05 ? 20 : 37);
  /** Where the car is for a scroll position; it lingers in front of each screen. */
  function where(y: number) {
    const u = (y - stage.top) / stage.step, n = stage.count;
    if (u <= 0) return { s: MathUtils.mapLinear(Math.max(0, y), 0, Math.max(1, stage.top), 0, stops(0)), u };
    if (u >= n - 1) return { s: MathUtils.mapLinear(y, stage.top + (n - 1) * stage.step, stage.bottom, stops(n - 1), end - (width / height > 1.05 ? 46 : 62)), u };
    const i = Math.floor(u), f = u - i, slow = MathUtils.lerp(f, MathUtils.smootherstep(f, 0.12, 0.88), 0.88); return { s: MathUtils.lerp(stops(i), stops(i + 1), slow), u };
  }
  function draw(dt: number) {
    const wide = width / height > 1.05, { s, u } = where(now), i = MathUtils.clamp(Math.round(u), 0, signs.length - 1), near = MathUtils.clamp(1 - Math.abs(u - i) * 2.1, 0, 1), b = big[i], hold = u < -0.5 || u > signs.length - 0.5 ? 0 : MathUtils.smootherstep(near, 0, 1);
    const curve = 1 - MathUtils.smoothstep(s, end - 150, end - 80);
    bend.value = [Math.sin(s * 0.0125) * 0.00042 * (1 - hold * 0.8) * curve, -0.00006 * curve];
    eye.set(MathUtils.lerp(0, -b.side * (wide ? 2.6 : 1.4), hold), MathUtils.lerp(3.4, wide ? 3.1 : 3.4, hold), -s);
    // Straight on between the corners, up at the screen in front of one.
    look.set(0, MathUtils.lerp(5.2, 6, MathUtils.smoothstep(s, end - 160, end - 60)), -s - 40);
    v.set(b.x * (wide ? 0.66 : 0.92), b.y - (wide ? 2.6 : 5.4), -b.z); look.lerp(v, hold * (wide ? 0.8 : 0.88));
    if (s > end - 110) look.lerp(v.set(0, wide ? 15 : 17, -end), MathUtils.smoothstep(s, end - 110, end - 50));
    camera.position.copy(eye); camera.up.set(0, 1, 0); camera.lookAt(look);
    const speed = (now - before) / Math.max(dt, 0.004); before = now; tilt = MathUtils.damp(tilt, MathUtils.clamp(speed / 40000, -0.03, 0.03), 5, dt);
    const lane = wide ? 2.5 : 1.9, ahead = wide ? 10.5 : 13; car.position.set(MathUtils.lerp(lane, b.side * (wide ? 4.3 : 2.6), hold) + bend.value[0] * ahead * ahead, 0.02, -s - ahead); car.rotation.set(tilt, -Math.cos(s * 0.0125) * 0.02, 0);
    for (const [k, q] of big.entries()) { const d = Math.abs(k - u); q.mat.uniforms.power.value = d < 1.6 ? 1 : 0.8; if (d < 1.3) fetchFor(k); else if (d > 3) drop(k); }
    renderer.render(scene, camera);
    // Where the big screen stands in the picture, so that it can be clicked.
    if (hold > 0.6) onDraw([[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, c]) => { v.set((a * b.w) / 2, (c * b.h) / 2, 0); b.face.localToWorld(v).applyMatrix4(camera.matrixWorldInverse); const d = v.z; v.x += bend.value[0] * d * d; v.y += bend.value[1] * d * d; v.applyMatrix4(camera.projectionMatrix); return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height }; }), i); else onDraw(null, i);
    return hold > 0.6 ? i : -1;
  }
  let lastMs = 0, lit = false;
  function frame(ms: number) {
    const dt = Math.min(0.05, (ms - lastMs) / 1000 || 0.016); if (lit) pace.tick(ms - lastMs); lit = true; lastMs = ms; time.value += dt;
    now = still ? target : MathUtils.damp(now, target, 5.5, dt); if (Math.abs(now - target) < 0.3) now = target;
    const at = draw(dt); let busy = now !== target;
    if (at !== seen) { if (seen >= 0) big[seen].mat.uniforms.turn.value = 0; seen = at; since = 0; }
    if (at >= 0 && !still) { // cover first, then a look inside, and back again
      since += dt; const t = since % 9, k = MathUtils.clamp((t - 2.6) / 0.9, 0, 1) - MathUtils.clamp((t - 7.6) / 0.9, 0, 1); big[at].mat.uniforms.turn.value = k * 1.1; busy = true;
    }
    pending = busy && !document.hidden; if (pending) requestAnimationFrame(frame); else lit = false;
  }
  function wake() { if (!pending) { pending = true; lastMs = performance.now(); requestAnimationFrame(frame); } }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });
  function resize() {
    width = canvas.clientWidth; height = canvas.clientHeight; camera.aspect = width / height; camera.fov = width / height > 1.05 ? 46 : 62; camera.updateProjectionMatrix(); renderer.setSize(width, height, false); wake();
  }
  resize();
  return { drive(y: number) { target = Math.max(0, y); wake(); }, resize, stage(s: Stage) { stage = s; wake(); }, info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ratio: pace.ratio, sign: seen }) };
}
