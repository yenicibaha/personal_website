import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, DataTexture, DirectionalLight, Group, HemisphereLight, LinearFilter, LinearMipmapLinearFilter, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PerspectiveCamera, PlaneGeometry, PMREMGenerator, RedFormat, RepeatWrapping, Scene, ShaderMaterial, SRGBColorSpace, Texture, Vector3, WebGLRenderer, type Material,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { createLook, createPace } from "./look";
import { createParty } from "./party";
import { BLOCK, buildCity, EMPIRE, first, JOIN, KERB, second, SECOND, spot, rows, upright, type Sign } from "./street";

// The drive: down one avenue, right at the crossing, down the next one to the Empire State Building. Everything is drawn
// live, so the car moves exactly as far as the page does.
export interface Files { day: string; night: string; model: string; skin: string; partners: string[]; covers: string[][]; insides: string[][] }
interface Options { canvas: HTMLCanvasElement; signs: Sign[]; files: Files; still: boolean; onDraw: (u: number) => void; onDrive: (speed: number, dt: number) => void }

const BEND = 13, CURVE = (Math.PI * BEND) / 2, TURN = JOIN - BEND; // the right turn: its radius, its length, where it starts
const HAZE = `vec3 haze(vec3 c, float d){ float k = smoothstep(30., 620., d)*.9; return mix(c, vec3(.088,.050,.135), k); }`;
const VARY = "varying vec3 w; varying float d;", WORLD = "vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; vec4 e = viewMatrix * q; d = length(e.xyz); gl_Position = projectionMatrix * e;";
/** Even noise, made once. Reading it costs a fraction of working it out for every pixel. */
const dust = (() => { let seed = 7; const t = new DataTexture(Uint8Array.from({ length: 65536 }, () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 256), 256, 256, RedFormat); t.wrapS = t.wrapT = RepeatWrapping; t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true; return { value: t }; })();
const NOISE = `uniform sampler2D dust; float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return texture2D(dust, (i + f + .5)/256.).r; }`;

/** Where the road is after `s` metres, `off` to the right of its middle. */
function road(s: number, off = 0) {
  if (s < TURN) return { x: off, z: -s, turn: 0 };
  if (s > TURN + CURVE) return { x: BEND + s - TURN - CURVE, z: off - JOIN, turn: Math.PI / 2 };
  const a = (s - TURN) / BEND, r = BEND - off; return { x: BEND - Math.cos(a) * r, z: -TURN - Math.sin(a) * r, turn: a };
}
const along = (i: number) => { const p = spot(i); return p.two ? TURN + CURVE + p.s - BEND : p.s; };
const quads = (list: { sign: number; corners: number[][] }[], cell: (i: number) => number[]) => {
  const pos: number[] = [], uv: number[] = [], index: number[] = [];
  list.forEach(({ sign, corners }, k) => { const [x, y, w, h] = cell(sign); corners.forEach((c) => pos.push(...c)); uv.push(x, y, x + w, y, x + w, y + h, x, y + h); index.push(...[0, 1, 2, 0, 2, 3].map((q) => q + k * 4)); });
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(index); return g;
};

export async function createAvenue({ canvas, signs, files, still, onDraw, onDrive }: Options) {
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" }); renderer.setPixelRatio(1); renderer.info.autoReset = false;
  const phone = Math.min(screen.width, screen.height) < 700, look = createLook(renderer), scene = new Scene(), camera = new PerspectiveCamera(46, 1, 0.3, 1400), city = new Group(); scene.add(city);
  const rest = () => new Promise<void>((done) => setTimeout(done)), time = { value: 0 };
  // Pictures are decoded away from the page's own thread, so that none of them can hold up a frame.
  const fetchPicture = async (url: string, width?: number) => {
    const blob = await (await fetch(url)).blob(), o: ImageBitmapOptions = { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none", ...(width && { resizeWidth: width, resizeQuality: "high" }) };
    const t = new Texture(await createImageBitmap(blob, o)); t.flipY = false; t.colorSpace = SRGBColorSpace; t.anisotropy = 8; t.minFilter = LinearMipmapLinearFilter; t.needsUpdate = true; return t;
  };
  const wide = Math.min(renderer.capabilities.maxTextureSize, phone ? 2700 : 5400);
  const [day, night, skin, beetle] = await Promise.all([fetchPicture(files.day, wide), fetchPicture(files.night, wide), fetchPicture(files.skin), new GLTFLoader().loadAsync(files.model)]);
  await rest(); const { chunks, counters, neons, steam, ground, lights } = buildCity(signs);

  // ---- houses
  const wall = new ShaderMaterial({ uniforms: { day: { value: day }, night: { value: night } }, vertexColors: true,
    vertexShader: `varying vec2 u; varying vec3 c; ${VARY} void main(){ u = uv; c = color; ${WORLD} }`,
    fragmentShader: `uniform sampler2D day, night; varying vec2 u; varying vec3 c; ${VARY} ${HAZE} void main(){ vec3 lit = texture2D(night, u).rgb; gl_FragColor = vec4(haze(texture2D(day, u).rgb*c + lit*.72 + lit*lit*.55, d), 1.); }` });
  const plain = new ShaderMaterial({ uniforms: { dust }, vertexColors: true, vertexShader: `varying vec3 c; ${VARY} void main(){ c = color; ${WORLD} }`,
    fragmentShader: `varying vec3 c; ${VARY} ${HAZE} ${NOISE} void main(){ vec3 k = c*(.84 + .32*noise(w.xz*1.7 + w.y*2.3));
      if (w.y > .155 && w.y < .165) { vec2 g = w.xz/1.5, f = fwidth(g), q = abs(fract(g) - .5)/max(f, vec2(1e-4)); float joint = min(1., min(abs(.5/f.x - q.x), abs(.5/f.y - q.y))); vec2 tile = floor(g + .0); k *= (.78 + .4*hash(tile))*mix(1., .55 + .45*joint, 1. - smoothstep(.15, .6, max(f.x, f.y))); } // paving
      gl_FragColor = vec4(haze(k, d), 1.); }` });
  for (const { wall: a, plain: b } of chunks) { if (a.index.length) city.add(new Mesh(a.finish(lights), wall)); city.add(new Mesh(b.finish(lights), plain)); await rest(); }

  // ---- screens. Far away they share one picture; near the car each has its own two.
  const board = document.createElement("canvas"); board.width = 2048; board.height = 750; const ink = board.getContext("2d")!; ink.fillStyle = "#10101c"; ink.fillRect(0, 0, 2048, 750);
  const shared = new CanvasTexture(board); shared.colorSpace = SRGBColorSpace; shared.anisotropy = 8; const cell = (i: number) => [(i % 4) / 4, 1 - (Math.floor(i / 4) + 1) / 3, 1 / 4, 1 / 3];
  const SCREEN = `vec3 led(vec3 c, vec2 at, float d){ vec2 f = fwidth(at); float dots = smoothstep(.22, .5, length(fract(at) - .5)); return c*(1. - .1*dots*(1. - smoothstep(.12, .4, max(f.x, f.y)))); }`;
  const big = signs.map((_, i) => {
    const p = spot(i), [x, y, w, h] = cell(i), uniforms = { a: { value: shared as Texture }, b: { value: shared as Texture }, ra: { value: [x, y, w, h] }, rb: { value: [x, y, w, h] }, turn: { value: 0 } };
    const face = new Mesh(new PlaneGeometry(p.w, p.h), new ShaderMaterial({ uniforms, vertexShader: `varying vec2 u; ${VARY} void main(){ u = uv; ${WORLD} }`,
      fragmentShader: `uniform sampler2D a, b; uniform vec4 ra, rb; uniform float turn; varying vec2 u; ${VARY} ${HAZE} ${SCREEN}
        void main(){ vec2 tile = floor(u*vec2(24., 12.)); float o = smoothstep(0., .22, turn*1.5 - tile.x/24. - .14*fract(sin(dot(tile, vec2(12.9, 78.2)))*43758.5)); vec2 v = clamp(u, .002, .998);
          vec3 c = mix(texture2D(a, ra.xy + v*ra.zw).rgb, texture2D(b, rb.xy + v*rb.zw).rgb, o) + o*(1. - o)*vec3(.3,.5,.9);
          gl_FragColor = vec4(haze(led(c, u*vec2(280., 136.7), d)*1.05 + .004, d*.5), 1.); }` }));
    const at = (p.two ? second : first)(p.x, p.y, p.s); face.position.set(...at); face.rotation.y = -p.turn - (p.two ? Math.PI / 2 : 0); city.add(face); return { ...p, face, uniforms };
  });
  const paper = (w: number, h: number, paint: (k: CanvasRenderingContext2D) => void) => { const c = document.createElement("canvas"); c.width = w; c.height = h; paint(c.getContext("2d")!); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };
  const lamp = (map: Texture, gain: number, more = {}) => new ShaderMaterial({ uniforms: { map: { value: map } }, vertexShader: `varying vec2 u; ${VARY} void main(){ u = uv; ${WORLD} }`, fragmentShader: `uniform sampler2D map; varying vec2 u; ${VARY} ${HAZE} void main(){ vec3 c = texture2D(map, u).rgb; gl_FragColor = vec4(haze(c*${gain.toFixed(2)} + c*c*${(gain * 1.6).toFixed(2)}, d*.6), 1.); }`, ...more });
  // One strip for every upright sign: first the names, then what each project is built with.
  const words = [...signs.map((q) => q.name), ...signs.map((q) => q.built)], row = phone ? 74 : 148, strip = Math.round(row * 1.18), high = Math.ceil(Math.max(...words.map(rows)) * row);
  const names = paper(strip * words.length, high, (k) => words.forEach((word, i) => {
    const h = rows(word) * row, q = row / 100, tone = signs[i % signs.length].tone; k.save(); k.translate(i * strip, high - h); k.beginPath(); k.rect(0, 0, strip, h); k.clip(); k.fillStyle = "#040407"; k.fillRect(0, 0, strip, h); k.strokeStyle = k.shadowColor = tone; k.shadowBlur = 11 * q; k.lineWidth = 5 * q; k.strokeRect(8 * q, 8 * q, strip - 16 * q, h - 16 * q);
    k.textAlign = "center"; k.textBaseline = "middle"; k.font = `700 ${80 * q}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
    for (const white of [false, true]) { k.fillStyle = white ? "#fff" : tone; k.globalAlpha = white ? 0.55 : 1; if (white) k.shadowBlur = 0; let y = 0.25 * row; for (const c of upright(word)) { if (c !== " ") k.fillText(c, strip / 2, y + row * 0.54, strip * 0.72); y += (c === " " ? 0.5 : 1) * row; } } k.restore();
  }));
  city.add(new Mesh(quads(neons, (i) => [i / words.length, 0, 1 / words.length, (rows(words[i]) * row) / high]), lamp(names, 0.8)));
  // The row of lights under every screen: the third is lit under the third one, and the number stands next to it.
  const passing = { value: new Vector3(-1, 0, 0) }, total = signs.length, tape = phone ? 1024 : 2048, line_ = tape / 14;
  const marks = paper(tape, line_ * total, (k) => signs.forEach((q, i) => {
    const e = line_ / 100, room = tape - 330 * e, step = room / total; k.save(); k.translate(0, i * line_); k.beginPath(); k.rect(0, 0, tape, line_); k.clip(); k.fillStyle = "#050509"; k.fillRect(0, 0, tape, line_);
    for (let j = 0; j < total; j++) { const lit = i === j; k.beginPath(); k.roundRect(24 * e + j * step, 32 * e, step - 26 * e, 36 * e, 18 * e); k.fillStyle = lit ? q.tone : "#4a4c60"; k.shadowColor = q.tone; k.shadowBlur = lit ? 26 * e : 0; k.fill(); if (lit) { k.shadowBlur = 0; k.globalAlpha = 0.6; k.fillStyle = "#fff"; k.beginPath(); k.roundRect(38 * e + j * step, 42 * e, step - 54 * e, 16 * e, 8 * e); k.fill(); k.globalAlpha = 1; } }
    k.textBaseline = "middle"; k.textAlign = "right"; k.font = `700 ${84 * e}px "Helvetica Neue", Helvetica, Arial, sans-serif`; const of = `/${total}`; k.fillStyle = "#8d8fa6"; k.fillText(of, tape - 22 * e, 54 * e); const wide = k.measureText(of).width; k.fillStyle = "#fff"; k.fillText(String(i + 1), tape - 30 * e - wide, 54 * e); k.restore();
  }));
  // The light comes on as the car pulls up: dim from afar, a flicker, then bright.
  city.add(new Mesh(quads(counters, (i) => [0, 1 - (i + 1) / total, 1, 1 / total]), new ShaderMaterial({ uniforms: { map: { value: marks }, passing }, vertexShader: `varying vec2 u; ${VARY} void main(){ u = uv; ${WORLD} }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 passing; varying vec2 u; ${VARY} ${HAZE} void main(){ vec3 c = texture2D(map, u).rgb; float here = step(abs(floor((1. - u.y)*${total.toFixed(1)}) - passing.x), .5)*passing.y; gl_FragColor = vec4(haze(c*mix(.5, 1., here) + c*c*mix(.2, 2., here), d*.5), 1.); }` })));
  // The companies, on the screen that faces the first avenue.
  { const map = await fetchPicture(files.partners[phone ? 1 : 0]), m = new Mesh(new PlaneGeometry(22, 22 / 2.048), new ShaderMaterial({ uniforms: { map: { value: map } }, vertexShader: `varying vec2 u; ${VARY} void main(){ u = uv; ${WORLD} }`, fragmentShader: `uniform sampler2D map; varying vec2 u; ${VARY} ${HAZE} ${SCREEN} void main(){ gl_FragColor = vec4(haze(led(texture2D(map, u).rgb, u*vec2(280., 136.7), d)*.86, d*.5), 1.); }` })); m.position.set(...second(-KERB + 1.2, 15, 0)); city.add(m); }

  // ---- steam from the manholes
  const puff = new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time, dust }, vertexShader: `varying vec2 u; varying float n; ${VARY} void main(){ u = uv; vec4 q = modelMatrix*vec4(0., 0., 0., 1.); n = q.x + q.z; w = q.xyz; vec4 e = viewMatrix*q; e.xy += position.xy; d = length(e.xyz); gl_Position = projectionMatrix*e; }`,
    fragmentShader: `uniform float time; varying vec2 u; varying float n; ${VARY} ${NOISE} void main(){ vec2 p = vec2(u.x*3., u.y*3.6 - time*.55) + n; float f = noise(p + noise(p*1.7)*.8)*.6 + noise(p*2.6)*.4, wide = .10 + .36*u.y; float a = smoothstep(.3, .85, f)*smoothstep(wide, wide*.2, abs(u.x - .5))*smoothstep(0., .08, u.y)*smoothstep(1., .35, u.y); gl_FragColor = vec4(.40,.33,.42, a*.42*smoothstep(4., 14., d)); }` });
  for (const p of steam) { const m = new Mesh(new PlaneGeometry(5, 7).translate(0, 3.5, 0), puff); m.position.set(p[0], 0, p[2]); m.renderOrder = 4; m.layers.set(1); scene.add(m); } camera.layers.enable(1);

  // ---- the wet road. The city is drawn once more from below it; puddles show that picture sharply, the rough asphalt blurs it.
  const wheels = { car: { value: new Vector3() }, ahead: { value: new Vector3(0, 0, -1) } }, project = { value: new Matrix4() };
  const floor = new Mesh(ground(), new ShaderMaterial({ vertexColors: true, uniforms: { dust, wet: { value: look.wet.texture }, project, ...wheels },
    vertexShader: `attribute vec3 street; uniform mat4 project; varying vec3 c, at; varying vec4 r; ${VARY} void main(){ c = color; at = street; ${WORLD} r = project*q; }`,
    fragmentShader: `uniform sampler2D wet; uniform vec3 car, ahead; varying vec3 c, at; varying vec4 r; ${VARY} ${HAZE} ${NOISE}
      float band(float v, float half_){ float f = fwidth(v) + 1e-4; return 1. - smoothstep(half_ - f*.5, half_ + f*.5, abs(v)); }
      void main(){
        float soft = noise(w.xz*vec2(.17))*.55 + noise(w.xz*.43 + 7.)*.3 + noise(w.xz*1.3)*.15, pool = smoothstep(.42, .56, soft), near = 1. - smoothstep(20., 60., d);
        float grain = mix(.5, noise(w.xz*34.), near); vec2 bump = (vec2(noise(w.xz*5.), noise(w.xz*5. + 31.)) - .5)*mix(1., .10, pool);
        float z = mod(at.y - at.z*${SECOND.toFixed(1)}, ${BLOCK.toFixed(1)}), x = at.x, cross_ = at.z > .5 ? step(12., at.y) : step(at.y, ${(JOIN - 14).toFixed(1)}), on = cross_*step(at.y, ${(EMPIRE - 40).toFixed(1)});
        float zebra = band(z - ${(BLOCK - 5.8).toFixed(1)}, 1.6)*step(.48, fract((x + 6.6)/1.15 + .5))*step(abs(x), 6.8), stop_ = band(z - ${(BLOCK - 8.7).toFixed(1)}, .2)*step(abs(x), 6.9);
        float dash = (band(x - 2.35, .07) + band(x + 2.35, .07))*band(mod(z, 7.) - 3.5, 1.5)*step(2., z)*step(z, 42.), edge = band(abs(x) - 6.75, .06)*step(z, 40.);
        float paint = clamp(zebra + stop_ + dash + edge, 0., 1.)*on*(.62 + .38*grain)*(.75 + .25*noise(w.xz*3.));
        vec3 base = mix(vec3(.030)*(.55 + .9*grain), vec3(.010), pool*.8); base = mix(base, vec3(.42,.42,.40), paint*(1. - pool*.35));
        vec2 to = w.xz - car.xz; float f = dot(to, ahead.xz), s = dot(to, vec2(-ahead.z, ahead.x)), away = max(f - 1.6, 0.);
        vec3 beam = vec3(1.,.84,.62)*smoothstep(.0, 2.2, away)*exp(-away*.13)*smoothstep(1.15 + away*.42, .1, abs(s))*2.6;
        float under = smoothstep(1.35, .55, length(vec2(s*1.25, f*.52)));
        vec3 body = base*(c + beam)*(1. - under*.92);
        float slope = 1. - clamp(normalize(cameraPosition - w).y, 0., 1.), fres = .035 + .965*pow(slope, 5.);
        vec2 v = r.xy/r.w + bump*vec2(.035, .16)*min(1., 9./d + .12); float lod = mix(4.4, .4, pool)*mix(.55, 1., near);
        vec3 seen = textureLod(wet, v, lod).rgb; if (pool < .98) seen = mix(seen, (textureLod(wet, v + vec2(0., .03), lod).rgb + textureLod(wet, v - vec2(0., .03), lod).rgb + textureLod(wet, v + vec2(0., .075), lod + .4).rgb + textureLod(wet, v - vec2(0., .075), lod + .4).rgb)*.25, .75*(1. - pool)); // rough asphalt draws lights out
        float give = mix(.5, 1., pool)*mix(fres, min(1., fres*1.5 + .05), .7)*(1. - paint*.55);
        gl_FragColor = vec4(haze(body + min(seen, 6.)*give*(1. - under*.6), d*.8), 1.);
      }` })); floor.layers.set(1); floor.renderOrder = 5; scene.add(floor); // after what stands on it, so that nothing is worked out twice

  const sky = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ depthWrite: false, uniforms: { dust, back: { value: new Matrix4() } }, vertexShader: "uniform mat4 back; varying vec3 v; void main(){ vec4 q = back*vec4(position.xy, 1., 1.); v = q.xyz/q.w; gl_Position = vec4(position.xy, 1., 1.); }",
    fragmentShader: `varying vec3 v; ${NOISE} void main(){ vec3 n = normalize(v); float y = abs(n.y); vec3 c = mix(vec3(.105,.058,.150), vec3(.040,.032,.125), smoothstep(0., .22, y)); c = mix(c, vec3(.006,.011,.045), smoothstep(.2, .8, y));
      vec2 p = n.xz/(y + .25)*3.; c += vec3(.05,.03,.06)*smoothstep(.45, .85, noise(p)*.6 + noise(p*2.3)*.4)*smoothstep(.05, .4, y)*(1. - y); gl_FragColor = vec4(c, 1.); }` })); sky.renderOrder = 9; // behind everything, so drawn last
  sky.frustumCulled = false; scene.add(sky);

  // ---- the Beetle, with the street mirrored in its paint
  const car = new Group(); scene.add(car); car.scale.setScalar(1.75); beetle.scene.rotation.y = Math.PI; car.add(beetle.scene); skin.flipY = false;
  const mirrorRoom = () => { const room = new Scene(), add = (c: string, g: number, x: number, y: number, z: number, w: number, h: number, q: number) => { const m = new Mesh(new BoxGeometry(w, h, q), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(g) })); m.position.set(x, y, z); room.add(m); }; room.background = new Color(0.03, 0.024, 0.08);
    for (let i = -3; i < 4; i++) { add("#ffd9a8", 2.6, 6, 8, i * 9, 1.6, 0.3, 0.6); add("#ffd9a8", 2.6, -6, 8, i * 9, 1.6, 0.3, 0.6); add(["#ffe0b0", "#ff5a8a", "#7fd0ff"][(i + 3) % 3], 1.6, 11, 2.5, i * 9, 0.5, 4, 7); add(["#7dff9a", "#ffd0a0", "#c77dff"][(i + 3) % 3], 1.4, -11, 2.5, i * 9, 0.5, 4, 7); } add("#ffffff", 1.4, 12, 14, -12, 1, 9, 18); add("#08080c", 1, 0, -2, 0, 60, 0.1, 80); const g = new PMREMGenerator(renderer), t = g.fromScene(room, 0.02).texture; g.dispose(); return t; };
  const env = mirrorRoom(); { const c = document.createElement("canvas"), i = skin.image as ImageBitmap; c.width = i.width; c.height = i.height; const k = c.getContext("2d")!; k.scale(1, -1); k.drawImage(i, 0, -i.height); const t = new CanvasTexture(c); t.flipY = false; t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
    const paint = new MeshStandardMaterial({ map: t, roughness: 0.24, metalness: 0.12, envMap: env, envMapIntensity: 1.25 }), glass = new MeshStandardMaterial({ color: "#05070d", roughness: 0.05, metalness: 0.4, envMap: env, envMapIntensity: 1.6 });
    beetle.scene.traverse((o) => { const m = o as Mesh; if (m.isMesh) m.material = (m.material as Material).name.startsWith("lambert1") ? paint : glass; }); }
  const part = (w: number, h: number, q: number, x: number, y: number, z: number, m: Material) => { const o = new Mesh(new BoxGeometry(w, h, q), m); o.position.set(x, y, z); car.add(o); return o; }, tail = new MeshBasicMaterial({ color: new Color(1, 0.035, 0.015).multiplyScalar(5) }), front = new MeshBasicMaterial({ color: new Color(1, 0.85, 0.62).multiplyScalar(5) });
  for (const s of [-1, 1]) { part(0.09, 0.09, 0.05, s * 0.37, 0.425, 1.145, tail); part(0.12, 0.12, 0.05, s * 0.36, 0.44, -1.13, front); }
  // A Turkish plate of 52 by 11 centimetres: thin black edge, blue strip with TR, narrow letters.
  const plate = paper(1040, 220, (k) => { const text = "35 YNC 45"; k.fillStyle = "#0d0d0d"; k.fillRect(0, 0, 1040, 220); k.fillStyle = "#f7f7f3"; k.beginPath(); k.roundRect(7, 7, 1026, 206, 16); k.fill(); k.save(); k.clip(); k.fillStyle = "#123f9c"; k.fillRect(0, 0, 92, 220); k.restore();
    k.fillStyle = "#fff"; k.textAlign = "center"; k.font = "700 50px Arial, sans-serif"; k.fillText("TR", 50, 192, 74); k.fillStyle = "#0b0b0b"; k.textAlign = "left"; k.font = '700 196px "DIN Condensed", "Arial Narrow", "Roboto Condensed", Arial, sans-serif';
    const m = k.measureText(text), sx = Math.min(1.25, 878 / m.width); k.translate(92 + (934 - m.width * sx) / 2, 185); k.scale(sx, 150 / m.actualBoundingBoxAscent); k.fillText(text, 0, 0); });
  for (const [w, h, z, m] of [[0.325, 0.115, 1.196, new MeshBasicMaterial({ color: "#050506" })], [0.31, 0.0656, 1.2, new MeshBasicMaterial({ map: plate, color: new Color(0.62, 0.6, 0.58) })]] as const) { const o = new Mesh(new PlaneGeometry(w, h).rotateX(-0.12), m); o.position.set(0, 0.478, z); car.add(o); } // on its holder
  scene.add(new HemisphereLight("#8f86d8", "#8a5a48", 1.1)); const key = new DirectionalLight("#fff", 1.6); scene.add(key, key.target);

  // ---- pictures for the big screens, at full size for the ones around the car. The rest wait in the shared picture.
  const atlas = async () => { for (const [i, s] of files.covers.entries()) { const t = await fetchPicture(s[2]).catch(() => null); if (t) { ink.save(); ink.translate((i % 4) * 512, (Math.floor(i / 4) + 1) * 250); ink.scale(1, -1); ink.drawImage(t.image as ImageBitmap, 0, 0, 512, 250); ink.restore(); (t.image as ImageBitmap).close(); } } shared.needsUpdate = true; };
  const held = new Map<string, Texture | null>(); let loading = false;
  const pictures = async () => {
    if (loading) return; loading = true;
    for (;;) {
      const at = MathUtils.clamp(Math.round(now), 0, big.length - 1), next = [0, 1, -1, 2, 3, -2].map((q) => at + q).filter((i) => i >= 0 && i < big.length).flatMap((i) => ["a" + i, "b" + i]).find((k) => !held.has(k)); if (!next) break;
      for (const [k, t] of held) { const i = +k.slice(1); if (Math.abs(i - at) < 5) continue; const u = big[i].uniforms; u[k[0] as "a"].value = shared; u[k[0] === "a" ? "ra" : "rb"].value = cell(i); held.delete(k); if (t) { t.dispose(); (t.image as ImageBitmap).close(); } }
      const i = +next.slice(1), a = next[0] === "a", t = await fetchPicture((a ? files.covers : files.insides)[i][phone ? 1 : 0]).catch(() => null); held.set(next, t); if (!t) continue;
      await new Promise(requestAnimationFrame); renderer.initTexture(t); const u = big[i].uniforms; u[a ? "a" : "b"].value = t; u[a ? "ra" : "rb"].value = [0, 0, 1, 1];
    }
    loading = false;
  };
  const party = createParty(still); party.group.position.set(...second(0, 0, EMPIRE)); party.group.rotation.y = -Math.PI / 2; scene.add(party.group);

  // ---- the drive. u: -1 is the opening, 0 to 11 stand in front of a screen, 12 is the end of the road
  const count = signs.length, below = new PerspectiveCamera(), eye = new Vector3(), aim = new Vector3(), v = new Vector3(), v2 = new Vector3(), PER_FIRST = signs.length / 2, TOP = 30, up = new Vector3(0, 1, 0);
  let width = 1, height = 1, tall = false, target = -1, now = -1, speed = 0, lastS = 0, bank = 0, dip = 0, shake = 0, before = 0, alive = false, seen = -1, since = 0, ready = false, odd = false, near = -9, free = false;
  const smooth = MathUtils.smootherstep, back = () => (tall ? 43 : 27), end = TURN + CURVE + EMPIRE - BEND;
  const stop = (i: number) => along(i) - back(), finish = () => end - (tall ? 235 : 178);
  /** The most a second, in steps of u: thirty metres on average. */
  const limit = (u: number) => { const i = Math.floor(MathUtils.clamp(u, -1, count - 0.001)), a = i < 0 ? -92 : stop(i), b = i >= count - 1 ? finish() : stop(i + 1); return TOP / (b - a); };
  const where = (u: number) => { if (u <= 0) return MathUtils.lerp(-92, stop(0), 1 + u); if (u >= count - 1) return MathUtils.lerp(stop(count - 1), finish(), u - count + 1); const i = Math.floor(u), f = u - i; return MathUtils.lerp(stop(i), stop(i + 1), MathUtils.lerp(f, MathUtils.smoothstep(f, 0.04, 0.96), 0.72)); };
  const put = (o: Vector3, s: number, off: number, y: number) => { const p = road(s, off); o.set(p.x, y, p.z); return p.turn; };
  function draw(dt: number) {
    const u = now, s = where(u), i = MathUtils.clamp(Math.round(u), 0, count - 1), b = big[i], hold = smooth(Math.max(0, 1 - Math.abs(u - i) * 2.05), 0, 1), last = MathUtils.smoothstep(u, count - 0.85, count), v0 = (s - lastS) / Math.max(dt, 0.001); lastS = s; onDrive(v0, dt); party.near(u - count); { const k = MathUtils.smoothstep(hold, 0.5, 0.85); passing.value.set(i, still ? k : k * (k < 1 && Math.sin(k * 34) < -0.3 ? 0.35 : 1), 0); }
    put(eye, s, MathUtils.lerp(0, -b.side * (tall ? 1.6 : 2.6), hold), MathUtils.lerp(MathUtils.lerp(3.3, 2.9, hold), 2.5, last));
    put(aim, s + MathUtils.lerp(34, 60, last), 0, MathUtils.lerp(5.0, tall ? 32 : 26.5, last)); { const p = b.face.position; v.set(p.x, b.y - (tall ? 5.6 : 2.7), p.z); if (!b.two) v.x *= tall ? 0.93 : 0.6; else v.z = -JOIN + (p.z + JOIN) * (tall ? 0.93 : 0.6); }
    { const at = PER_FIRST - 1 + 0.36, look_ = MathUtils.smoothstep(u, at - 0.24, at - 0.08) * (1 - MathUtils.smoothstep(u, at + 0.06, at + 0.24)); v2.set(...second(-KERB + 1.2, 13, 0)); aim.lerp(v2, look_ * (1 - hold) * 0.9); } // up at the companies before the turn
    aim.lerp(v, hold * (tall ? 0.9 : 0.82));
    camera.position.copy(eye); if (!still) { camera.position.y += Math.sin(time.value * 0.7) * 0.025; camera.position.x += Math.sin(time.value * 0.43) * 0.03; } camera.up.copy(up); camera.lookAt(aim);
    camera.fov = MathUtils.lerp(tall ? 69 : 46, tall ? 74 : 60, last); camera.updateProjectionMatrix();
    const lead = tall ? 13.5 : MathUtils.lerp(10.8, 17.5, Math.max(hold, last)), lane = MathUtils.lerp(tall ? 1.9 : 2.6, b.side * (tall ? 2.2 : 4), hold), a = put(car.position, s + lead, MathUtils.lerp(lane, 2.4, last), 0.012);
    bank = MathUtils.damp(bank, a > 0.02 && a < 1.55 ? MathUtils.clamp(v0 * 0.0022, -0.045, 0.045) : 0, 6, dt); dip = MathUtils.damp(dip, MathUtils.clamp((v0 - before) * 0.004, -0.02, 0.02), 7, dt); before = v0; car.rotation.set(dip - shake * 0.022, -a, bank + (shake ? Math.sin(time.value * 95) * 0.0022 * shake : 0), "YXZ");
    wheels.car.value.copy(car.position); wheels.ahead.value.set(Math.sin(a), 0, -Math.cos(a));
    // The nearest screen colours the car.
    const c = signs[i].light; key.color.setRGB(c[0] + 0.12, c[1] + 0.1, c[2] + 0.1); key.position.copy(b.face.position); key.target.position.copy(car.position); key.intensity = 0.7 + hold * 2.2;
    camera.updateMatrixWorld(); sky.material.uniforms.back.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse).premultiply(new Matrix4().makeTranslation(-camera.position.x, -camera.position.y, -camera.position.z));
    // Seen from under the road.
    below.copy(camera, false); below.layers.set(0); below.position.set(camera.position.x, -camera.position.y, camera.position.z); aim.y *= -1; below.up.set(0, -1, 0); below.lookAt(aim); aim.y *= -1; below.updateMatrixWorld(); below.projectionMatrix.copy(camera.projectionMatrix);
    project.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(below.projectionMatrix).multiply(below.matrixWorldInverse);
    const keep = sky.material.uniforms.back.value.clone(); sky.material.uniforms.back.value.copy(below.matrixWorld).multiply(camera.projectionMatrixInverse).premultiply(new Matrix4().makeTranslation(-below.position.x, -below.position.y, -below.position.z));
    renderer.info.reset(); renderer.setRenderTarget(look.wet); renderer.render(scene, below); sky.material.uniforms.back.value.copy(keep);
    look.draw(scene, camera, time.value); onDraw(u);
    return hold > 0.55 ? i : -1;
  }
  let DISPLAY = Math.min(devicePixelRatio, phone ? 2.5 : 2); const pace = createPace(0.7, phone ? 1.5 : 1.3, Math.min(DISPLAY, 1.6), () => fit());
  /** Every pixel of the display while the car stands in front of a screen, unless the device needs too long for that. */
  let fine = false, able = true, slow = 0, stood = 0;
  /** A device that is busy or weak gets a smaller canvas too, once and for good. */
  function fit() { if (pace.ratio < 0.95 && DISPLAY > 1.5) { DISPLAY = 1.5; able = fine = false; renderer.setSize(Math.round(width * DISPLAY), Math.round(height * DISPLAY), false); } const k = fine ? DISPLAY : pace.ratio, m = pace.ratio * 0.5; look.size(Math.round(width * k), Math.round(height * k), fine ? "rest" : "drive", Math.ceil(width * m), Math.ceil(height * m)); }
  let clock = 0, timer = 0, beat = 0, went = 0;
  /** Pulls the car towards where the page is, gathering speed and slowing down like something with weight. */
  function follow(dt: number) { if (still) { now = target; return; } const was = now, k = 9, x = now - target, e = Math.exp(-k * dt), t = (speed + k * x) * dt; speed = (speed - k * t) * e; now = target + (x + t) * e; const most = free ? 99 : limit(was) * Math.max(1.1, Math.abs(target - was) / 2.6); if (Math.abs(now - was) > most * dt) { now = was + Math.sign(now - was) * most * dt; speed = Math.sign(now - was) * most; } if (Math.abs(now - target) < 1e-4 && Math.abs(speed) < 1e-3) { now = target; speed = 0; } }
  function frame(ms: number) {
    if (!alive) return; requestAnimationFrame(frame); const dt = Math.min(0.05, (ms - clock) / 1000 || 0.016), idle = now === target && !party.on && !shake; odd = !odd; if (idle && !still && (stood < 200 ? odd : ++beat % 4)) return; // standing still, fewer pictures are enough
    if (still && idle && timer > 3) return; timer = idle ? timer + 1 : 0; stood = idle ? stood + 1 : 0; { const f = able && stood > 9; if (f !== fine) { fine = f; slow = 0; fit(); } else if (fine && stood > 14 && ms - clock < 200) { slow = slow * 0.9 + (ms - clock) * 0.1; if (stood > 50 && stood < 190 && slow > 46) { able = false; } } } if (!idle && ++went > 2) pace.tick(ms - clock); if (idle) went = 0; clock = ms; time.value += dt; follow(dt); party.tick(dt, time.value, height * pace.ratio); const q = Math.round(now); if (q !== near) { near = q; void pictures(); }
    const at = draw(dt); if (at !== seen) { if (seen >= 0) big[seen].uniforms.turn.value = 0; seen = at; since = 0; }
    if (at >= 0 && !still) { since += dt; const t = since % 9; big[at].uniforms.turn.value = (MathUtils.clamp((t - 2.4) / 1.1, 0, 1) - MathUtils.clamp((t - 7.6) / 1.1, 0, 1)) * 1.2; }
  }
  const run = () => { if (alive || document.hidden || !ready) return; alive = true; clock = performance.now(); requestAnimationFrame(frame); }; document.addEventListener("visibilitychange", () => { alive = false; run(); });
  function resize() { width = canvas.clientWidth; height = canvas.clientHeight; renderer.setSize(Math.round(width * DISPLAY), Math.round(height * DISPLAY), false); tall = width / height < 1.05; camera.aspect = width / height; fit(); timer = 0; if (ready) draw(0.016); }
  resize(); await renderer.compileAsync(scene, camera).catch(() => {}); ready = true;
  /** Milliseconds for the quickest of some pictures, waiting for the graphics card each time. */
  const bench = (u: number, ratio: number, n = 12) => { const gl = renderer.getContext(), px = new Uint8Array(4), old = now; now = u; look.size(Math.round(width * ratio), Math.round(height * ratio), "drive", Math.ceil(width * ratio * 0.5), Math.ceil(height * ratio * 0.5)); const one = () => { draw(0.016); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; one(); let ms = 1e3; for (let i = 0; i < n; i++) { const t = performance.now(); one(); ms = Math.min(ms, performance.now() - t); } now = old; fit(); return +ms.toFixed(1); };
  if (!still) pace.guess(bench(0, pace.ratio, 4)); void atlas().then(pictures);
  return {
    /** `now` skips the ride. */
    to(u: number, jump = false) { target = u; if (jump) { now = u; speed = 0; lastS = where(u); } timer = 0; run(); },
    corners(i: number) { const { face, w, h } = big[i]; face.updateMatrixWorld(); return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => { v.set((x * w) / 2, (y * h) / 2, 0).applyMatrix4(face.matrixWorld).project(camera); return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height }; }); },
    /** Where the Empire State Building stands on the page, and its surprise. */
    tower: () => [[-14, 4], [-14, 139], [-4, 165], [-2, 212], [2, 212], [4, 165], [14, 139], [14, 4]].map(([x, y]) => { v.set(...second(x, y, EMPIRE - 5)).project(camera); return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height }; }),
    bench, limit, /** Lifts the speed limit, for winding back. */ free(yes: boolean) { free = yes; },
    /** The car squats and trembles while it is revved, 0 to 1. */
    shake(k: number) { shake = k; if (k) { timer = 0; run(); } },
    /** Whether a point of the window is on the car. */
    onCar(x: number, y: number) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const a of [-1.5, 1.5]) for (const h of [0, 2.7]) for (const q of [-2.2, 2.2]) { v.set(a, h, q).applyQuaternion(car.quaternion).add(car.position).project(camera); const px = ((v.x + 1) / 2) * width, py = ((1 - v.y) / 2) * height; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); } return x > x0 && x < x1 && y > y0 && y < y1; },
    celebrate() { party.start(); timer = 0; run(); },
    resize, info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ratio: pace.ratio, party: party.on, held: [...held.keys()].join(" "), now, target, seen }),
  };
}
