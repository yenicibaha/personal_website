import {
  BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Points, PointsMaterial,
  ShaderMaterial, SphereGeometry, SRGBColorSpace, TextureLoader, Vector2, Vector3, Vector4, type Material, type PerspectiveCamera, type Texture,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import plan from "../data/tower.json";

// App Artman, in metres: five shifted blocks with eleven glass boxes pushed through them, one per app and as large as
// the app is. The blocks wear pictures rendered from the full model; the glass is live. Road and flight share all of it.
export interface TowerFiles { front: string; left: string; right: string; ground: string; atlas: string }
type Key = keyof typeof plan.boxes;
const [SX0, SX1, , SH] = plan.sheet, LIP = 0.3;
export const VIEW = 2 * Math.tan(MathUtils.degToRad(20));
export const box = (key: string) => { const b = plan.boxes[key as Key], h = (b.w - 0.7) / 2.048 + 0.7; return { ...b, h, cx: b.x, cy: b.y + h / 2 }; };
/** Where the Beetle parks. */
export const PARKED = { x: 8.5, z: 11, turn: -0.95 };

/** The first look at the building, also the last picture of the drive. `shift` moves the picture, as parts of the screen. */
export function hero(aspect: number) {
  const wide = aspect > 1.05, d = wide ? 116 : 172;
  return { pos: new Vector3(-0.5 * d, 5, 0.86 * d), look: new Vector3(0, 33, -4), shift: new Vector2(wide ? -0.2 : 0, wide ? 0.035 : -0.14) };
}
export function aimAt(camera: PerspectiveCamera, look: Vector3, shift: { x: number; y: number }, w: number, h: number) { camera.lookAt(look); camera.setViewOffset(w, h, shift.x * w, shift.y * h, w, h); }

const DUSK = `vec3 dusk(float y){ vec3 c = mix(vec3(.300,.130,.125), vec3(.125,.080,.165), smoothstep(-.01,.13,y)); c = mix(c, vec3(.030,.048,.135), smoothstep(.08,.42,y)); return mix(c, vec3(.008,.017,.060), smoothstep(.35,.95,y)); }`;

function quad(p: number[][], uv: number[][], shade?: string[]) {
  const g = new BufferGeometry(), pick = [0, 1, 2, 0, 2, 3];
  g.setAttribute("position", new BufferAttribute(new Float32Array(pick.flatMap((i) => p[i])), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(pick.flatMap((i) => uv[i])), 2));
  if (shade) g.setAttribute("color", new BufferAttribute(new Float32Array(pick.flatMap((i) => new Color(shade[i]).toArray())), 3));
  return g;
}
const SQUARE = [[0, 0], [1, 0], [1, 1], [0, 1]];

function letters(lines: [string, string][], w: number, h: number) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const k = c.getContext("2d")!, size = (h / lines.length) * 0.74; k.font = `700 ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`; k.textBaseline = "middle";
  lines.forEach(([text, tone], i) => { for (const blur of [size * 0.28, 0]) { k.shadowBlur = blur; k.shadowColor = tone; k.fillStyle = blur ? tone : "#fff"; k.fillText(text, size * 0.3, (h * (i + 0.53)) / lines.length, w - size * 0.6); } });
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

export function createTower(files: TowerFiles, keys: string[], name: string, onLoad: () => void) {
  const loader = new TextureLoader(), root = new Group();
  let waiting = 5;
  const load = (url: string) => { const t = loader.load(url, () => { waiting--; onLoad(); }, undefined, () => { waiting--; onLoad(); }); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };
  const body = new Group(); root.add(body);
  const put = (g: BufferGeometry, m: Material, to: Group = body) => { const o = new Mesh(g, m); to.add(o); return o; };
  const plain = (o: object) => new MeshBasicMaterial({ toneMapped: false, ...o });

  // ---- the blocks
  const fronts: BufferGeometry[] = [], lefts: BufferGeometry[] = [], rights: BufferGeometry[] = [], dark: BufferGeometry[] = [];
  const U = (x: number) => (x - SX0) / (SX1 - SX0), V = (y: number) => y / SH;
  plan.masses.forEach((m, i) => {
    const [x0, x1] = m.x, [y0, y1] = m.y, z = m.z, b = m.back, top = y1 + (i === 3 ? 5 : i === 5 ? 5 : 0); // room for the roof gardens
    fronts.push(quad([[x0, y0, z], [x1, y0, z], [x1, top, z], [x0, top, z]], [[U(x0), V(y0)], [U(x1), V(y0)], [U(x1), V(top)], [U(x0), V(top)]]));
    const L = (v: number) => (v + 23) / 26, Q = (v: number) => (3 - v) / 26;
    lefts.push(quad([[x0, y0, b], [x0, y0, z], [x0, y1, z], [x0, y1, b]], [[L(b), V(y0)], [L(z), V(y0)], [L(z), V(y1)], [L(b), V(y1)]]));
    rights.push(quad([[x1, y0, z], [x1, y0, b], [x1, y1, b], [x1, y1, z]], [[Q(z), V(y0)], [Q(b), V(y0)], [Q(b), V(y1)], [Q(z), V(y1)]]));
    const under = i === 1 ? "#8a5a36" : "#23242e";
    dark.push(quad([[x0, y0, b], [x1, y0, b], [x1, y0, z], [x0, y0, z]], SQUARE, ["#0b0c12", "#0b0c12", under, under]));
    dark.push(quad([[x0, y1, z], [x1, y1, z], [x1, y1, b], [x0, y1, b]], SQUARE, ["#2a2f42", "#2a2f42", "#1b2033", "#1b2033"]));
  });
  put(mergeGeometries(fronts), plain({ map: load(files.front), alphaTest: 0.45 }));
  put(mergeGeometries(lefts), plain({ map: load(files.left), alphaTest: 0.45 }));
  put(mergeGeometries(rights), plain({ map: load(files.right), alphaTest: 0.45 }));

  // ---- the shells of the glass boxes, and the line of light under each
  const leds: BufferGeometry[] = [];
  for (const key of keys) {
    const { cx, y, w, h, z } = box(key), x0 = cx - w / 2, x1 = cx + w / 2, y1 = y + h, b = -2.6, a = LIP;
    dark.push(
      quad([[x0, y, b], [x0, y, z], [x0, y1, z], [x0, y1, b]], SQUARE, ["#0d0f18", "#232738", "#39415c", "#141826"]),
      quad([[x1, y, z], [x1, y, b], [x1, y1, b], [x1, y1, z]], SQUARE, ["#1b1e2c", "#0b0d15", "#111420", "#2b3148"]),
      quad([[x0, y1, z], [x1, y1, z], [x1, y1, b], [x0, y1, b]], SQUARE, ["#3b4562", "#3b4562", "#20263a", "#20263a"]),
      quad([[x0, y, b], [x1, y, b], [x1, y, z], [x0, y, z]], SQUARE, ["#08090e", "#08090e", "#6b4a30", "#6b4a30"]),
      quad([[x0, y, z], [x1, y, z], [x1, y + a, z], [x0, y + a, z]], SQUARE, ["#14161f", "#14161f", "#1c1f2b", "#1c1f2b"]),
      quad([[x0, y1 - a, z], [x1, y1 - a, z], [x1, y1, z], [x0, y1, z]], SQUARE, ["#1c1f2b", "#1c1f2b", "#363c52", "#363c52"]),
      quad([[x0, y + a, z], [x0 + a, y + a, z], [x0 + a, y1 - a, z], [x0, y1 - a, z]], SQUARE, ["#171a24", "#171a24", "#272b3b", "#272b3b"]),
      quad([[x1 - a, y + a, z], [x1, y + a, z], [x1, y1 - a, z], [x1 - a, y1 - a, z]], SQUARE, ["#171a24", "#171a24", "#272b3b", "#272b3b"]),
    );
    leds.push(quad([[x0 + 0.3, y - 0.02, z - 0.55], [x1 - 0.3, y - 0.02, z - 0.55], [x1 - 0.3, y - 0.02, z - 0.3], [x0 + 0.3, y - 0.02, z - 0.3]], SQUARE), quad([[x0 + 0.3, y - 0.05, z - 0.3], [x1 - 0.3, y - 0.05, z - 0.3], [x1 - 0.3, y + 0.02, z - 0.3], [x0 + 0.3, y + 0.02, z - 0.3]], SQUARE));
  }
  put(mergeGeometries(dark), plain({ vertexColors: true })); put(mergeGeometries(leds), plain({ color: "#ffdcae" }));

  // ---- the glass: black panes that clear one after another, a room behind them and the evening sky on them
  const atlas = load(files.atlas), time = { value: 0 };
  const windows = keys.map((key, i) => {
    const { cx, cy, w, h, z } = box(key), W = w - 2 * LIP, H = h - 2 * LIP;
    const cell = new Vector4((i % 4) / 4, 1 - (Math.floor(i / 4) + 1) / 3, 1 / 4, 1 / 3);
    const uniforms = { a: { value: atlas as Texture }, b: { value: atlas as Texture }, ra: { value: cell }, rb: { value: cell }, turn: { value: 0 }, open: { value: 0 }, seed: { value: i * 7.3 }, size: { value: new Vector2(W, H) }, time };
    const glass = put(new PlaneGeometry(W, H).translate(W / 2, H / 2, 0), new ShaderMaterial({
      uniforms,
      vertexShader: "varying vec3 p, eye; void main(){ p = position; eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `uniform sampler2D a, b; uniform vec4 ra, rb; uniform float turn, open, seed, time; uniform vec2 size; varying vec3 p, eye;
        ${DUSK}
        float hash(float n){ return fract(sin(n*12.9898)*43758.5453); }
        vec3 screen(vec2 u, float blur){ u = clamp(u, .004, .996);
          vec2 dx = dFdx(u), dy = dFdy(u); // slow drift, as in a shop window
          vec3 A = textureGrad(a, ra.xy + u*ra.zw, dx*ra.zw*blur, dy*ra.zw*blur).rgb, B = textureGrad(b, rb.xy + u*rb.zw, dx*rb.zw*blur, dy*rb.zw*blur).rgb;
          return mix(A, B, smoothstep(0., .12, turn*1.12 - u.x)); }
        void main(){
          vec3 d = normalize(p - eye); float deep = .85;
          vec2 q = p.xy + d.xy*(deep/max(-d.z, .08)), u = q/size, in_ = clamp(u, 0., 1.);
          float off = length((u - in_)*size), wall = step(1e-4, off);
          vec3 room = screen(in_, 1.); room = mix(room*1.04, room*.34 + vec3(.05,.034,.02), wall);
          float n = max(3., floor(size.x/2.1 + .5)), pw = size.x/n, i = floor(p.x/pw), at = fract(p.x/pw)*pw, joint = min(at, pw - at);
          float o = smoothstep(0., 1., open*(1. + .85) - (abs(i - (n - 1.)*.5)/n)*1.7);
          vec3 tilt = normalize(vec3((hash(i + seed) - .5)*.035, (hash(i*3.1 + seed) - .5)*.03, 1.)), r = reflect(d, tilt);
          float f = .045 + .95*pow(1. - clamp(-d.z, 0., 1.), 5.);
          vec3 sky = dusk(abs(r.y)); if (r.y < 0.) sky *= .3;
          float city = step(r.y, .05 + .05*hash(floor(r.x*26.) + 3.)); sky = mix(sky, vec3(.02,.022,.045), city*.8);
          vec3 black = vec3(.0022,.003,.0052) + room*.012 + sky*(.10 + f*1.1);
          vec3 c = mix(black, room*(1. - f) + sky*f*.8, o);
          c = mix(c, vec3(.004,.005,.008), (1. - smoothstep(.018, .018 + fwidth(p.x)*1.2 + .004, joint))*mix(.9, .16, o));
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }));
    glass.position.set(cx - W / 2, cy - H / 2, z - 0.1); glass.userData.home = i;
    return { glass, uniforms };
  });

  // ---- the name
  const big = put(new PlaneGeometry(9.2, 3.5), plain({ map: letters([["11 APPS", "#ffb469"], ["ONE BUILDING", "#ffb469"]], 1472, 560), transparent: true, depthWrite: false })); big.position.set(-0.9, 8.1, 0.75);
  const small = put(new PlaneGeometry(9.6, 1.05), plain({ map: letters([[name, "#7fd0ff"]], 1170, 128), transparent: true, depthWrite: false })); small.position.set(0.6, 4.35, -2.3);

  // ---- the evening around it; `scene` fades it in at the end of the drive
  const world = new Group(); root.add(world);
  const show = { value: 1 }, fades: Material[] = [];
  const sky = put(new SphereGeometry(900, 32, 20), new ShaderMaterial({
    side: BackSide, depthWrite: false, transparent: true, uniforms: { show },
    vertexShader: "varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `uniform float show; varying vec3 v; ${DUSK} void main(){ gl_FragColor = vec4(dusk(normalize(v).y), show);
      #include <colorspace_fragment>
    }`,
  }), world); sky.renderOrder = -10; sky.frustumCulled = false;
  const fade = (o: object) => { const m = plain({ transparent: true, ...o }); fades.push(m); m.userData.full = m.opacity; return m; };
  let seed = 11; const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const dots = new Float32Array(260 * 3);
  for (let i = 0; i < 260; i++) { const a = random() * 6.283, y = 0.3 + 0.7 * random(), r = Math.sqrt(1 - y * y); dots.set([Math.cos(a) * r * 800, y * 800, Math.sin(a) * r * 800], i * 3); }
  const starShape = new BufferGeometry(); starShape.setAttribute("position", new BufferAttribute(dots, 3));
  const starPaint = new PointsMaterial({ size: 1.6, sizeAttenuation: false, color: "#dfe6ff", transparent: true, opacity: 0.5, depthWrite: false }); starPaint.userData.full = 0.5; fades.push(starPaint);
  const stars = new Points(starShape, starPaint); stars.renderOrder = -9; world.add(stars);
  const moon = put(new CircleGeometry(7, 40), fade({ color: "#ffeeda", depthWrite: false }), world); moon.position.set(300, 190, -480); moon.lookAt(0, 20, 0); moon.renderOrder = -8;
  // Low Copenhagen: roofs, a few spires, small lights.
  const blocks: [Matrix4, Color][] = [], bits: [Matrix4, Color][] = [];
  for (const [far, tall, tone] of [[330, 24, "#4b3a50"], [250, 15, "#33304a"], [180, 9, "#1f2238"]] as const)
    for (let a = 0.1; a < 3.04; ) {
      const w = 9 + random() * 17, h = tall * (0.45 + random() * 0.55), x = -Math.cos(a) * far * 1.6, z = -Math.sin(a) * far, spire = random() < 0.07;
      blocks.push([new Matrix4().makeTranslation(x, h / 2, z).multiply(new Matrix4().makeScale(w, h, 9)), new Color(tone)]);
      if (spire) blocks.push([new Matrix4().makeTranslation(x, h * 1.35, z).multiply(new Matrix4().makeScale(3, h * 0.8, 3)), new Color(tone)], [new Matrix4().makeTranslation(x, h * 1.95, z).multiply(new Matrix4().makeScale(0.8, h * 0.6, 0.8)), new Color(tone)]);
      for (let i = 0; i < 5; i++) if (random() < 0.6) bits.push([new Matrix4().makeTranslation(x + (random() - 0.5) * w * 0.8, h * (0.15 + random() * 0.7), z + 5).multiply(new Matrix4().makeScale(0.8, 1.1, 0.1)), new Color("#ffc27d").multiplyScalar(0.35 + random() * 0.5)]);
      a += (w * 0.98) / (far * 1.3);
    }
  for (const [list, order] of [[blocks, -7], [bits, -6]] as const) {
    const o = new InstancedMesh(new BoxGeometry(1, 1, 1), fade({}), list.length);
    list.forEach(([m, c], i) => { o.setMatrixAt(i, m); o.setColorAt(i, c); }); o.computeBoundingSphere(); o.renderOrder = order; world.add(o);
  }

  // ---- wet paving: the building stands upside down below it and shines through
  const mirror = body.clone(); mirror.scale.y = -1; world.add(mirror);
  const full = { value: 1 };
  const floor = put(new PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { map: { value: load(files.ground) }, full },
    vertexShader: "varying vec3 w; varying float dist; void main(){ w = position; vec4 v = modelViewMatrix * vec4(position, 1.); dist = length(v.xyz)/length(modelMatrix[0].xyz); gl_Position = projectionMatrix * v; }",
    fragmentShader: `uniform sampler2D map; uniform float full; varying vec3 w; varying float dist;
      void main(){ vec2 u = vec2((w.x + 40.)/80., (40. - w.z)/50.), e = smoothstep(vec2(0.), vec2(.22), u)*smoothstep(vec2(0.), vec2(.22), 1. - u);
        float in_ = e.x*e.y*mix(1. - smoothstep(11., 19., w.z), 1., full); vec3 tex = texture2D(map, clamp(u, 0., 1.)).rgb;
        vec3 c = mix(vec3(.030,.030,.052), tex*.72, in_); c = mix(c, vec3(.075,.050,.085), smoothstep(90., 520., dist)*full);
        float a = mix(.84, 1., smoothstep(200., 420., dist)); gl_FragColor = vec4(c, mix(in_*.96, a, full));
        #include <colorspace_fragment>
      }`,
  }), root); floor.renderOrder = 1; floor.position.y = 0.01;

  return {
    root, sky, windows, body,
    get ready() { return waiting <= 0; },
    /** 0: only the building and its forecourt. 1: the whole evening. */
    evening(v: number) { show.value = full.value = v; world.visible = v > 0; for (const m of fades) m.opacity = m.userData.full * v; },
    /** Sharp pictures for a window: its cover and a look inside the app. */
    pictures(i: number, cover: Texture, inside: Texture) { const u = windows[i].uniforms, all = new Vector4(0, 0, 1, 1); u.a.value = cover; u.b.value = inside; u.ra.value = u.rb.value = all; },

  };
}
