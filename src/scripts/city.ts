import {
  AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, ConeGeometry, DirectionalLight, DoubleSide, Group,
  HemisphereLight, InstancedMesh, LatheGeometry, LoadingManager, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, MirroredRepeatWrapping, PerspectiveCamera, PlaneGeometry, Points,
  PointsMaterial, Raycaster, Scene, ShaderMaterial, Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, TextureLoader, Vector2, Vector3, WebGLRenderer, type Material, type Texture,
} from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

interface Flat { building: number; floor: number; icon: string }
interface Options { canvas: HTMLCanvasElement; street: number[]; flats: Flat[]; textures: Record<string, string>; still: boolean; onEmpty: () => void }

// One unit is 100 pixels of the façade render.
const W = 4.64, FLOOR = 2.92, BASE = 2.52, WIN_W = 4.08, WIN_H = 1.76, WIN_Y = 1.12, DEPTH = 0.95;
const PALETTES = ["red", "char", "buff"];
const PALETTE = [1, 2, 0, 1, 0, 2, 0, 1, 2, 0, 1];
const VIEW = 2 * Math.tan(MathUtils.degToRad(20));
const { lerp, clamp, damp, smootherstep } = MathUtils;

export function createCity({ canvas, street, flats, textures, still, onEmpty }: Options) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.1, 1200);
  let loaded = false, shown = false;
  const loader = new TextureLoader(new LoadingManager(() => (loaded = true)));
  const load = (url: string) => { const t = loader.load(url); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };
  const basic = (o: object) => new MeshBasicMaterial({ toneMapped: false, ...o });
  let seed = 11;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // ---- where every building stands
  const middle = (street.length - 1) / 2;
  let cursor = 0;
  const lots = street.map((floors, i) => {
    const x = cursor; cursor += W + 0.75 + random() * 0.7;
    return { x, z: i === 4 ? 0 : -random() * 1.7, floors, top: BASE + floors * FLOOR, palette: PALETTE[i % PALETTE.length] };
  });
  const centre = (lots[0].x + lots.at(-1)!.x) / 2;
  lots.forEach((l) => (l.x -= centre));
  const at = (b: number, f: number) => new Vector3(lots[b].x, BASE + f * FLOOR, lots[b].z);
  const homes = flats.map((f) => at(f.building, f.floor));
  const isLit = (b: number, f: number) => flats.some((a) => a.building === b && a.floor === f);
  const dark: { at: Vector3; palette: number; look: number }[] = [];
  lots.forEach((l, b) => { for (let f = 0; f < l.floors; f++) if (!isLit(b, f)) dark.push({ at: at(b, f), palette: l.palette, look: Math.floor(random() * 4) }); });

  // ---- shared shapes
  const shift = (v: Vector3, x: number, y: number, z: number) => new Matrix4().makeTranslation(v.x + x, v.y + y, v.z + z);
  const many = (geometry: BufferGeometry, material: Material, matrices: Matrix4[]) => {
    const mesh = new InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.computeBoundingSphere(); scene.add(mesh);
    return mesh;
  };
  const add = (geometry: BufferGeometry, material: Material, x = 0, y = 0, z = 0) => { const m = new Mesh(geometry, material); m.position.set(x, y, z); scene.add(m); return m; };
  /** Box with a fixed shade per side, since nothing here is lit in real time. */
  const shaded = (w: number, h: number, d: number) => {
    const g = new BoxGeometry(w, h, d), c = [];
    for (const s of [0.55, 0.45, 1.25, 0.22, 1, 0.3]) for (let i = 0; i < 4; i++) c.push(s, s, s);
    g.setAttribute("color", new BufferAttribute(new Float32Array(c), 3));
    return g;
  };
  const wall = new Shape();
  wall.moveTo(-W / 2, 0); wall.lineTo(W / 2, 0); wall.lineTo(W / 2, FLOOR); wall.lineTo(-W / 2, FLOOR);
  const hole = new Shape(), l = -WIN_W / 2, b0 = WIN_Y - WIN_H / 2;
  hole.moveTo(l, b0); hole.lineTo(l, b0 + WIN_H); hole.lineTo(-l, b0 + WIN_H); hole.lineTo(-l, b0);
  wall.holes.push(hole);
  const wallShape = new ShapeGeometry(wall);
  const p = wallShape.attributes.position, uv = wallShape.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + 0.5, p.getY(i) / FLOOR);
  const pane = new PlaneGeometry(WIN_W, WIN_H);
  // The four inner sides of a window, one unit deep, brighter towards the room.
  const reveal = (() => {
    const g = new BufferGeometry(), v: number[] = [], c: number[] = [], x = WIN_W / 2, y = WIN_H / 2;
    const side = (a: number[], b: number[], s: number) => {
      const q = [[...a, 0], [...b, 0], [...b, -1], [...a, 0], [...b, -1], [...a, -1]];
      q.forEach((k) => { v.push(...k); const t = s * (k[2] ? 1 : 0.35); c.push(t, t, t); });
    };
    side([-x, -y], [-x, y], 0.8); side([x, y], [x, -y], 0.8); side([-x, y], [x, y], 1); side([x, -y], [-x, -y], 0.65);
    g.setAttribute("position", new BufferAttribute(new Float32Array(v), 3)); g.setAttribute("color", new BufferAttribute(new Float32Array(c), 3));
    return g;
  })();

  // ---- façades
  PALETTES.forEach((name, i) => {
    const d = dark.filter((f) => f.palette === i), k = homes.filter((_, n) => lots[flats[n].building].palette === i);
    many(wallShape, basic({ map: load(textures[`${name}Dark`]) }), d.map((f) => shift(f.at, 0, 0, 0)));
    if (k.length) many(wallShape, basic({ map: load(textures[`${name}Lit`]) }), k.map((v) => shift(v, 0, 0, 0)));
    const roof = load(textures[`${name}Roof`]), tile = load(textures[`${name}Tile`]), door = load(textures[`${name}Door`]);
    tile.wrapS = tile.wrapT = MirroredRepeatWrapping;
    lots.forEach((lot, b) => {
      if (lot.palette !== i) return;
      const sides = new BoxGeometry(W, lot.top + 0.32, 6), suv = sides.attributes.uv;
      for (let n = 0; n < 8; n++) suv.setXY(n, (suv.getX(n) * 6) / 2.32, (suv.getY(n) * lot.top) / 1.92);
      const brick = basic({ map: tile, color: "#8088a8" }), slab = basic({ color: "#1b1d2b" }), none = basic({ visible: false });
      const body = new Mesh(sides, [brick, brick, slab, none, none, slab]);
      body.position.set(lot.x, lot.top / 2, lot.z - 3.001); scene.add(body);
      const r = add(new PlaneGeometry(4.8, 1.9), basic({ map: roof, transparent: true, alphaTest: 0.25 }), lot.x, lot.top + 0.95, lot.z + 0.01);
      if (random() > 0.5) r.scale.x = -1, ((r.material as MeshBasicMaterial).side = DoubleSide);
      add(new PlaneGeometry(W, BASE), basic({ map: b === flats[0].building ? load(textures.redDoorLit) : door }), lot.x, BASE / 2, lot.z);
      add(shaded(1.9, 0.09, 0.6), basic({ color: "#6b6f82", vertexColors: true }), lot.x, BASE - 0.4, lot.z + 0.3);
    });
  });
  const everywhere = [...dark.map((f) => f.at), ...homes];
  const concrete = basic({ color: "#5d6177", vertexColors: true });
  many(shaded(W + 0.12, 0.125, 0.34), concrete, [...everywhere.map((v) => shift(v, 0, FLOOR - 0.06, 0.02)), ...lots.map((k) => new Matrix4().makeTranslation(k.x, BASE - 0.06, k.z + 0.02))]);
  many(shaded(WIN_W + 0.14, 0.08, 0.2), concrete, everywhere.map((v) => shift(v, 0, 0.2, 0.06)));
  const deep = (v: Vector3, d: number) => shift(v, 0, WIN_Y, 0).multiply(new Matrix4().makeScale(1, 1, d));
  many(reveal, basic({ color: "#191b28", vertexColors: true, side: DoubleSide }), dark.map((f) => deep(f.at, 0.32)));
  many(reveal, basic({ color: "#e2b27a", vertexColors: true, side: DoubleSide }), homes.map((v) => deep(v, DEPTH)));
  many(new PlaneGeometry(4.5, 0.022), basic({ color: "#ffdca6" }), homes.map((v) => shift(v, 0, FLOOR - 0.135, 0.1)));

  // ---- empty flats: glass, curtains, blinds or closed screens
  const drawn = (paint: (c: CanvasRenderingContext2D) => void) => {
    const c = document.createElement("canvas"); c.width = 512; c.height = 220;
    const x = c.getContext("2d")!, g = x.createLinearGradient(0, 0, 420, 220);
    g.addColorStop(0, "#22305c"); g.addColorStop(0.45, "#0f1733"); g.addColorStop(1, "#080b1b");
    x.fillStyle = g; x.fillRect(0, 0, 512, 220); paint(x);
    x.fillStyle = "rgb(150 175 240 / 0.07)"; x.beginPath(); x.moveTo(60, 0); x.lineTo(170, 0); x.lineTo(70, 220); x.lineTo(-40, 220); x.fill();
    x.fillStyle = "#07080e"; for (const m of [168, 340]) x.fillRect(m, 0, 5, 220);
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
  };
  const screens = load(textures.screen);
  screens.wrapS = MirroredRepeatWrapping; screens.repeat.x = 2;
  const looks: [Texture, string][] = [
    [drawn(() => {}), "#fff"],
    [drawn((x) => { for (let i = 0; i < 512; i += 9) { if (i > 150 && i < 352) continue; x.fillStyle = `rgb(${44 + 16 * Math.sin(i)} ${50 + 16 * Math.sin(i)} ${84 + 18 * Math.sin(i)})`; x.fillRect(i, 0, 9, 220); } }), "#fff"],
    [drawn((x) => { for (let i = 0; i < 118; i += 8) { x.fillStyle = i % 16 ? "#30385c" : "#262d4c"; x.fillRect(0, i, 512, 7); } }), "#fff"],
    [screens, "#5a628c"],
  ];
  const empties = looks.map(([map, color], i) => many(pane, basic({ map, color }), dark.filter((f) => f.look === i).map((f) => shift(f.at, 0, WIN_Y, -0.3))));
  // A lamp for each of them, switched off until somebody knocks.
  const lamps = empties.map((_, i) => {
    const m = many(pane, basic({ color: "#fff", transparent: true, blending: AdditiveBlending, depthWrite: false }), dark.filter((f) => f.look === i).map((f) => shift(f.at, 0, WIN_Y, -0.29)));
    for (let n = 0; n < m.count; n++) m.setColorAt(n, new Color(0));
    return m;
  });
  const knocks = new Map<string, { mesh: number; id: number; t: number }>();

  // ---- the eleven homes
  const halo = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const x = c.getContext("2d")!, g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, "rgb(255 180 95 / 0.8)"); g.addColorStop(0.4, "rgb(255 150 70 / 0.24)"); g.addColorStop(1, "rgb(255 140 60 / 0)");
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new CanvasTexture(c);
  })();
  const room = basic({ map: load(textures.room) }), leaf = new PlaneGeometry(WIN_W / 2, WIN_H).translate(WIN_W / 4, 0, 0), slats = basic({ map: load(textures.screen), side: DoubleSide });
  const lit = homes.map((v, i) => {
    add(pane, room, v.x, v.y + WIN_Y, v.z - DEPTH);
    const icon = add(new PlaneGeometry(1.12, 1.12), basic({ map: load(flats[i].icon) }), v.x, v.y + WIN_Y + 0.06, v.z - DEPTH + 0.12);
    add(new PlaneGeometry(1.2, 1.2), basic({ color: "#1c0d06", transparent: true, opacity: 0.35 }), v.x + 0.05, v.y + WIN_Y, v.z - DEPTH + 0.03);
    const left = add(leaf, slats, v.x - WIN_W / 2, v.y + WIN_Y, v.z - 0.03), right = add(leaf, slats, v.x + WIN_W / 2, v.y + WIN_Y, v.z - 0.03);
    const glow = add(new PlaneGeometry(9.5, 6.5), basic({ map: halo, transparent: true, blending: AdditiveBlending, depthWrite: false }), v.x, v.y + WIN_Y, v.z + 0.3);
    left.userData.home = right.userData.home = icon.userData.home = i;
    return { left, right, icon, glow, open: 0, flipped: false };
  });

  // ---- night around it
  const sky = add(new SphereGeometry(900, 24, 16), new ShaderMaterial({
    side: BackSide, depthWrite: false,
    vertexShader: "varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec3 v; void main(){
      vec3 c = mix(vec3(.105,.075,.17), vec3(.020,.030,.095), smoothstep(-.02,.30,v.y)); c = mix(c, vec3(.004,.006,.025), smoothstep(.25,.85,v.y));
      c += vec3(.16,.055,.07) * exp(-abs(v.y) * 14.); gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`,
  }));
  const dots = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) { const a = -Math.PI * random(), y = 0.05 + 0.95 * random() ** 1.4, r = Math.sqrt(1 - y * y); dots.set([Math.cos(a) * r * 800, y * 800, Math.sin(a) * r * 800], i * 3); }
  const starShape = new BufferGeometry(); starShape.setAttribute("position", new BufferAttribute(dots, 3));
  scene.add(new Points(starShape, new PointsMaterial({ size: 1.7, sizeAttenuation: false, color: "#dfe6ff", transparent: true, opacity: 0.75, depthWrite: false })));
  const moon = add(new CircleGeometry(6, 48), basic({ color: "#fff3dc" }), 0, 80, -150);
  const moonlight = add(new PlaneGeometry(75, 75), basic({ map: halo, color: "#8fa0d8", transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false }), 0, 80, -151);
  const far: [Matrix4, Color][] = [];
  for (const [z, tall, tone] of [[-85, 40, "#1d1b3b"], [-55, 31, "#151631"], [-30, 23, "#0f1127"]] as const)
    for (let x = -130; x < 130; ) { const w = 5 + random() * 9, h = tall * (0.45 + random() * 0.55); far.push([new Matrix4().makeTranslation(x + w / 2, h / 2, z).multiply(new Matrix4().makeScale(w - 0.4, h, 5)), new Color(tone)]); x += w; }
  const skyline = many(new BoxGeometry(1, 1, 1), basic({}), far.map((f) => f[0]));
  far.forEach((f, i) => skyline.setColorAt(i, f[1]));
  add(new PlaneGeometry(700, 160).rotateX(-Math.PI / 2), basic({ color: "#0b0c1d" }), 0, -0.03, -88);
  add(shaded(400, 0.7, 12), basic({ color: "#2b2d42", vertexColors: true }), 0, -0.35, -3.4);
  add(new PlaneGeometry(9, 3.4).rotateX(-Math.PI / 2), basic({ map: halo, transparent: true, opacity: 0.6, blending: AdditiveBlending, depthWrite: false }), lots[flats[0].building].x, 0.01, 1);
  const water = new Reflector(new PlaneGeometry(900, 500), {
    textureWidth: 1024, textureHeight: 1024, clipBias: 0.003,
    shader: {
      name: "Water",
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, time: { value: 0 } },
      vertexShader: "uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vUv = textureMatrix * vec4(position,1.); vW = (modelMatrix * vec4(position,1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
      fragmentShader: `uniform sampler2D tDiffuse; uniform float time; varying vec4 vUv; varying vec3 vW; void main(){
        float a = sin(vW.z*2.1+time*.9)*.5 + sin(vW.z*5.3-time*1.4+vW.x*.4)*.3 + sin(vW.x*1.7+vW.z*.9+time*.6)*.2;
        vec4 q = vUv; q.x += a*.006*q.w; q.y += a*.011*q.w;
        vec3 c = texture2DProj(tDiffuse, q).rgb; gl_FragColor = vec4(c*vec3(.50,.54,.68) + vec3(.003,.005,.016), 1.);
        #include <colorspace_fragment>
      }`,
    },
  });
  water.rotation.x = -Math.PI / 2; water.position.set(0, -0.7, 252.6); scene.add(water);

  // ---- the bird
  scene.add(new HemisphereLight("#cfd8ff", "#ffb46b", 2.2));
  const sun = new DirectionalLight("#ffe3bd", 2.4); sun.position.set(-3, 5, 8); scene.add(sun);
  const bird = new Group(), feathers = new MeshStandardMaterial({ color: "#f6f2ea", roughness: 0.8, side: DoubleSide }), tips = new MeshStandardMaterial({ color: "#5f6f9e", roughness: 0.8, side: DoubleSide });
  const outline = [[0, -0.42], [0.045, -0.36], [0.1, -0.2], [0.135, 0], [0.12, 0.16], [0.08, 0.27], [0, 0.32]].map(([x, y]) => new Vector2(x, y));
  bird.add(new Mesh(new LatheGeometry(outline, 18).rotateX(Math.PI / 2), feathers));
  const head = new Mesh(new SphereGeometry(0.098, 18, 14), feathers); head.position.set(0, 0.085, 0.3); bird.add(head);
  const beak = new Mesh(new ConeGeometry(0.028, 0.1, 10).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: "#ff9d3c" })); beak.position.set(0, 0.07, 0.42); bird.add(beak);
  for (const s of [-1, 1]) { const eye = new Mesh(new SphereGeometry(0.016, 8, 8), basic({ color: "#0b0b12" })); eye.position.set(s * 0.07, 0.115, 0.36); bird.add(eye); }
  const sheet = (points: number[][]) => { const s = new Shape(points.map(([x, y]) => new Vector2(x, y))); return new ShapeGeometry(s).rotateX(Math.PI / 2); };
  const tail = new Mesh(sheet([[-0.04, -0.3], [0.04, -0.3], [0.15, -0.68], [0.04, -0.6], [0, -0.64], [-0.04, -0.6], [-0.15, -0.68]]), tips); tail.position.y = 0.01; bird.add(tail);
  const wings = [-1, 1].map((s) => {
    const inner = new Group(), outer = new Group();
    inner.add(new Mesh(sheet([[0, 0.17], [s * 0.42, 0.2], [s * 0.42, -0.12], [0, -0.17]]), feathers));
    outer.add(new Mesh(sheet([[0, 0.2], [s * 0.3, 0.1], [s * 0.6, -0.16], [s * 0.34, -0.15], [0, -0.12]]), tips));
    inner.position.set(s * 0.07, 0.05, 0.03); outer.position.x = s * 0.42; inner.add(outer); bird.add(inner);
    return { s, inner, outer };
  });
  scene.add(bird);

  // ---- flight plan: the door, eleven windows, then the whole street
  let width = 0, height = 0, stops: { pos: Vector3; look: Vector3; perch: Vector3; lift: number }[] = [];
  const last = flats.length + 1, first = lots[flats[0].building];
  function plan() {
    const aspect = width / height, fit = (w: number, h: number) => Math.max(w / (aspect * VIEW), h / VIEW);
    const near = fit(5, 6.6), wide = fit(lots.at(-1)!.x - lots[0].x + 9, 72);
    moon.position.x = moonlight.position.x = 0.31 * VIEW * aspect * (wide + 150);
    stops = [{ pos: new Vector3(first.x + 1.4, 1.5, fit(6.2, 8.5)), look: new Vector3(first.x, 3.4, 0), perch: new Vector3(first.x + 1.05, 0.12, 1.5), lift: 0.09 }];
    homes.forEach((v, i) => {
      const s = i % 2 ? -1 : 1, look = new Vector3(v.x, v.y + WIN_Y, v.z);
      stops.push({ look, pos: look.clone().add(new Vector3(s * near * 0.27, near * (i % 3 ? -0.07 : 0.06), near * 0.96)), perch: new Vector3(v.x - s * 1.45, v.y + 0.36, v.z + 0.12), lift: 0.13 });
    });
    const pos = new Vector3(0, 17, wide), look = new Vector3(0, 16, 0);
    stops.push({ pos, look, perch: pos.clone().add(new Vector3(Math.min(2.6, 1.7 * aspect), -1.1, -9)), lift: -0.12 });
  }
  function resize() {
    width = canvas.clientWidth; height = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, width < 700 ? 1.75 : 2)); renderer.setSize(width, height, false);
    const res = Math.min(1400, Math.round(Math.max(width, height) * 1.1)); water.getRenderTarget().setSize(res, res);
    camera.aspect = width / height; plan();
  }

  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  const eye = new Vector3(), look = new Vector3(), where = new Vector3(), before = new Vector3(), speed = new Vector3(), aim = new Vector3();
  let target = 0, cam = 0, wing = 0, flight = 0, beat = 0, clock = 0, lastTime = 0, running = true;
  const between = (u: number, from: number, to: number) => { const i = Math.min(last - 1, Math.floor(u)); return { a: stops[i], b: stops[i + 1], e: smootherstep(u - i, from, to) }; };

  function frame(ms: number) {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (ms - lastTime) / 1000 || 0.016); lastTime = ms; clock += dt;
    cam = damp(cam, target, 3.4, dt); wing = damp(wing, target, 4.6, dt);

    // Bird: leaves early, lands early.
    const g = between(wing, 0.08, 0.78), arc = Math.sin(Math.PI * g.e);
    where.lerpVectors(g.a.perch, g.b.perch, g.e);
    where.z += arc * 2.6; where.y += Math.sin(Math.PI * Math.min(1, g.e * 1.6)) * 0.5;
    const over = wing > last - 0.6 ? smootherstep(wing, last - 0.6, last) : 0;
    flight = damp(flight, Math.max(arc > 0.03 ? 1 : 0, over), 7, dt);
    if (over) where.add(new Vector3(Math.sin(clock * 0.7) * 0.5, Math.sin(clock * 1.1) * 0.22, 0).multiplyScalar(over));
    speed.lerp(where.clone().sub(before).divideScalar(dt), 0.2); before.copy(where);
    bird.position.copy(where); bird.position.y += Math.sin(beat) * 0.05 * flight;
    aim.copy(speed).setZ(speed.z + 0.4);
    if (over) aim.lerp(new Vector3(-1, 0.25, -0.9), over);
    const yaw = flight > 0.3 ? Math.atan2(aim.x, aim.z) : Math.sin(clock * 0.6) * 0.5 + (g.b.perch.x < g.b.look.x ? 0.7 : -0.7);
    const turn = Math.atan2(Math.sin(yaw - bird.rotation.y), Math.cos(yaw - bird.rotation.y));
    bird.rotation.order = "YXZ"; bird.rotation.y += turn * Math.min(1, dt * 7);
    bird.rotation.x = damp(bird.rotation.x, -clamp(speed.y * 0.09, -0.7, 0.85) * flight - 0.25 * (1 - flight), 6, dt);
    bird.rotation.z = damp(bird.rotation.z, clamp(turn, -0.6, 0.6) * flight, 5, dt);
    beat += dt * (9 + clamp(speed.y, 0, 9) * 0.8) * (0.15 + flight);
    for (const { s, inner, outer } of wings) {
      inner.rotation.z = s * (Math.sin(beat) * 0.75 * flight - 0.95 * (1 - flight)); inner.rotation.y = s * 1.25 * (1 - flight);
      outer.rotation.z = s * (Math.sin(beat - 0.9) * 0.6 * flight); outer.rotation.y = s * 0.25 * (1 - flight);
    }

    // Camera: holds still at a window, swings out over the street in between.
    const c = between(cam, 0.2, 0.86), swing = Math.sin(Math.PI * c.e) * (cam < last - 1 ? Math.min(13, c.a.look.distanceTo(c.b.look) * 0.42) : 0);
    mouse.sx = damp(mouse.sx, mouse.x, 3, dt); mouse.sy = damp(mouse.sy, mouse.y, 3, dt);
    eye.lerpVectors(c.a.pos, c.b.pos, c.e); look.lerpVectors(c.a.look, c.b.look, c.e);
    // In flight the bird stays in the middle of the picture.
    const follow = Math.sin(Math.PI * c.e) * (cam < last - 1 ? 0.8 : 0), dx = (where.x - look.x) * follow, dy = (where.y - look.y) * follow;
    eye.x += dx; look.x += dx; eye.y += dy; look.y += dy;
    const reach = eye.distanceTo(look) * 0.09;
    camera.position.set(eye.x + mouse.sx * reach, Math.max(0.3, eye.y - mouse.sy * reach * 0.7), eye.z + swing);
    camera.lookAt(look);
    camera.setViewOffset(width, height, 0, height * lerp(c.a.lift, c.b.lift, c.e), width, height);
    sky.position.copy(camera.position);

    lit.forEach((h, i) => {
      const want = (wing > i + 1 - 0.42) !== h.flipped ? 1 : 0;
      h.open = damp(h.open, want, 4.2, dt);
      h.left.scale.x = 1 - 0.93 * h.open; h.right.scale.x = -h.left.scale.x;
      (h.glow.material as MeshBasicMaterial).opacity = 0.16 + 0.22 * h.open;
    });
    for (const [key, k] of knocks) {
      k.t += dt;
      const on = k.t < 0.5 ? (Math.sin(k.t * 47) > 0.1 ? 0.8 : 0.08) : Math.max(0, Math.min(1, (3.6 - k.t) / 1.1));
      lamps[k.mesh].setColorAt(k.id, new Color("#e39a4c").multiplyScalar(on * 0.9)); lamps[k.mesh].instanceColor!.needsUpdate = true;
      if (k.t > 3.6) knocks.delete(key);
    }
    (water.material as ShaderMaterial).uniforms.time.value = still ? 0 : clock;
    renderer.render(scene, camera);
    if (loaded && !shown) { shown = true; canvas.classList.add("ready"); }
  }

  const ray = new Raycaster(), spot = new Vector2();
  return {
    /** 0 is the door, 1 to 11 the homes, 12 the whole street. */
    fly(u: number) { target = clamp(u, 0, last); },
    jump(u: number) { target = cam = wing = clamp(u, 0, last); },
    resize,
    point(x: number, y: number) { if (!still) { mouse.x = (x / width) * 2 - 1; mouse.y = (y / height) * 2 - 1; } },
    knock(x: number, y: number) {
      ray.setFromCamera(spot.set((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
      const hit = ray.intersectObjects([...empties, ...lit.flatMap((h) => [h.left, h.right, h.icon])], false)[0];
      if (!hit) return;
      const home = hit.object.userData.home as number | undefined;
      if (home !== undefined) { lit[home].flipped = !lit[home].flipped; return; }
      const mesh = empties.indexOf(hit.object as InstancedMesh);
      knocks.set(`${mesh}-${hit.instanceId}`, { mesh, id: hit.instanceId!, t: 0 }); onEmpty();
    },
    start() { resize(); const p0 = stops[0].perch; before.copy(p0); requestAnimationFrame(frame); },
    pause(off: boolean) { if (running === !off) return; running = !off; if (running) requestAnimationFrame(frame); },
    info: () => ({ calls: renderer.info.render.calls, dark: dark.length, lit: homes.length, u: cam }),
  };
}
