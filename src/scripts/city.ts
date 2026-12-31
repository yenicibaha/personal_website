import {
  AdditiveBlending, AnimationMixer, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, DirectionalLight, DoubleSide, Group, HemisphereLight, InstancedMesh,
  LoadingManager, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, MirroredRepeatWrapping, PerspectiveCamera, PlaneGeometry, Points, PointsMaterial, Raycaster, Scene, ShaderMaterial,
  SphereGeometry, SRGBColorSpace, TextureLoader, Vector2, Vector3, WebGLRenderer, type Material, type Texture,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BASE, FLOOR, GABLE, W, front, outline, panes, portal, reveals, rounded, sides, sign } from "./house";
import { createPace } from "./pace";

interface Flat { building: number; floor: number; icon: string; glow: string }
interface Options {
  canvas: HTMLCanvasElement; street: number[]; flats: Flat[]; textures: Record<string, string>; bird: { model: string; skins: Record<string, string> };
  name: string[]; still: boolean; onEmpty: () => void;
}

const PALETTES = ["coal", "rust", "sand"], PALETTE = [1, 0, 2, 1, 0, 2, 0, 1, 0, 2, 1];
const VIEW = 2 * Math.tan(MathUtils.degToRad(20)), WATER = -0.7;
const { lerp, clamp, damp, smootherstep } = MathUtils;

export function createCity({ canvas, street, flats, textures, bird: model, name, still, onEmpty }: Options) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  const scene = new Scene(), camera = new PerspectiveCamera(40, 1, 0.1, 1200);
  let loaded = false, shown = false;
  const loader = new TextureLoader(new LoadingManager(() => (loaded = true)));
  const load = (url: string) => { const t = loader.load(url, (k) => renderer.initTexture(k)); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t; };
  const basic = (o: object) => new MeshBasicMaterial({ toneMapped: false, ...o });
  const light = (o: object) => basic({ transparent: true, blending: AdditiveBlending, depthWrite: false, ...o });
  const add = (g: BufferGeometry, m: Material, x = 0, y = 0, z = 0) => { const o = new Mesh(g, m); o.position.set(x, y, z); scene.add(o); return o; };
  let seed = 11;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // ---- where every building stands
  let cursor = 0;
  const lots = street.map((floors, i) => {
    const x = cursor; cursor += W + 0.75 + random() * 0.7;
    return { x, z: i === flats[0].building ? 0 : -random() * 1.7, floors, palette: PALETTE[i % PALETTE.length] };
  });
  const centre = (lots[0].x + lots.at(-1)!.x) / 2;
  lots.forEach((l) => (l.x -= centre));
  const homes = flats.map((f) => new Vector3(lots[f.building].x, BASE + f.floor * FLOOR, lots[f.building].z));
  const first = lots[flats[0].building];

  // ---- façades: one mesh per kind of brick, and the same upside down for the water
  const mirror = (g: BufferGeometry, m: MeshBasicMaterial, shade: string) => { const k = m.clone(); k.color.multiply(new Color(shade)); const o = add(g, k, 0, 2 * WATER, 0); o.scale.y = -1; return o; };
  const fronts = PALETTES.map((kind, i) => {
    const own = lots.map((l, b) => ({ l, b })).filter(({ l }) => l.palette === i);
    const at = (make: (floors: number, open: number[], b: number) => BufferGeometry) => mergeGeometries(own.map(({ l, b }) => make(l.floors, flats.filter((f) => f.building === b).map((f) => f.floor), b).translate(l.x, 0, l.z)));
    const tile = load(textures[`${kind}Tile`]); tile.wrapS = tile.wrapT = MirroredRepeatWrapping;
    const face = basic({ map: load(textures[kind]), alphaTest: 0.5 }), flank = basic({ map: tile, color: "#7c84a6" });
    const f = at((n, open, b) => front(n, open, b)), s = at((n) => sides(n));
    add(f, face); add(s, flank); mirror(f, face, "#5d6688"); mirror(s, flank, "#5d6688");
    return f;
  });
  add(mergeGeometries(lots.map((l) => { const top = BASE + l.floors * FLOOR + 0.9; return new PlaneGeometry(W, top).translate(l.x, top / 2, l.z - 1.4); })), basic({ color: "#07080f" })); // nothing shines through an open window
  const letters = add(new PlaneGeometry(3.7, 0.4), basic({ map: sign(name), transparent: true, depthWrite: false }), first.x, 2.49, first.z + 0.2);
  document.fonts?.load("700 92px 'Chakra Petch'").then(() => { const m = letters.material as MeshBasicMaterial; m.map?.dispose(); m.map = sign(name); });

  const halo = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const x = c.getContext("2d")!, g = x.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, "rgb(255 255 255 / 0.8)"); g.addColorStop(0.4, "rgb(255 255 255 / 0.22)"); g.addColorStop(1, "rgb(255 255 255 / 0)");
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new CanvasTexture(c);
  })();
  add(portal(), light({ color: "#c98a4a", opacity: 0.55 }), first.x, 0, first.z + 0.02);
  add(new PlaneGeometry(5, 4.6), light({ map: halo, color: "#ff9d4d", opacity: 0.5 }), first.x, 1.1, first.z + 0.1);

  // ---- the lit homes: black glass that turns clear when the stork arrives, and the app's sign in the room behind it
  const room = load(textures.room), glassShape = panes(), rim = outline(), square = new PlaneGeometry(1, 1), tileShape = rounded(0.22);
  const lines = flats.map((f, i) => { const g = rim.clone().translate(homes[i].x, homes[i].y, homes[i].z + 0.03), c = new Color(f.glow), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let k = 0; k < n; k++) c.toArray(a, k * 3); return g.setAttribute("color", new BufferAttribute(a, 3)); });
  const rims = mergeGeometries(lines), rimPaint = basic({ vertexColors: true }); add(rims, rimPaint); mirror(rims, rimPaint, "#8890b0");
  add(mergeGeometries(homes.map((v) => reveals(0.5).translate(v.x, v.y, v.z))), basic({ vertexColors: true, side: DoubleSide }));
  const lit = homes.map((v, i) => {
    const tone = new Color(flats[i].glow), kind = PALETTES[lots[flats[i].building].palette];
    add(new PlaneGeometry(W * 0.98, FLOOR), basic({ map: room, color: tone.clone().lerp(new Color("#fff"), 0.5).multiplyScalar(0.72) }), v.x, v.y + FLOOR / 2, v.z - 0.75);
    const aura = add(square, light({ map: halo, color: tone, opacity: 0 }), v.x, v.y + 1.3, v.z - 0.6);
    const logo = add(tileShape, basic({ map: load(flats[i].icon), transparent: true, alphaTest: 0.02 }), v.x, v.y + 1.28, v.z - 0.3);
    const glass = add(glassShape, basic({ map: load(textures[kind]), transparent: true, depthWrite: false }), v.x, v.y, v.z + 0.004); glass.renderOrder = 2; glass.userData.home = i;
    const glow = add(square, light({ map: halo, color: tone }), v.x, v.y + 1.4, v.z + 0.06); glow.scale.set(8, 6, 1); glow.renderOrder = 3;
    return { glass, logo, aura, glow, open: 0, flipped: false };
  });

  // ---- a lamp for whoever knocks at a dark window
  const lamps = [0, 1, 2, 3].map(() => { const o = add(glassShape, light({ color: "#000" })); o.visible = false; return { o, t: 9 }; });

  // ---- night around it
  const sky = add(new SphereGeometry(900, 24, 16), new ShaderMaterial({
    side: BackSide, depthWrite: false,
    vertexShader: "varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec3 v; void main(){ float y = abs(v.y);
      vec3 c = mix(vec3(.105,.075,.17), vec3(.020,.030,.095), smoothstep(-.02,.30,y)); c = mix(c, vec3(.004,.006,.025), smoothstep(.25,.85,y));
      c += vec3(.16,.055,.07) * exp(-y * 14.); gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`,
  }));
  const dots = new Float32Array(700 * 3);
  for (let i = 0; i < 700; i++) { const a = -Math.PI * random(), y = 0.05 + 0.95 * random() ** 1.4, r = Math.sqrt(1 - y * y); dots.set([Math.cos(a) * r * 800, y * 800, Math.sin(a) * r * 800], i * 3); }
  const starShape = new BufferGeometry(); starShape.setAttribute("position", new BufferAttribute(dots, 3));
  scene.add(new Points(starShape, new PointsMaterial({ size: 1.7, sizeAttenuation: false, color: "#dfe6ff", transparent: true, opacity: 0.75, depthWrite: false })));
  const moon = add(new CircleGeometry(6, 40), basic({ color: "#fff3dc" }), 0, 86, -150);
  const moonlight = add(new PlaneGeometry(75, 75), light({ map: halo, color: "#8fa0d8", opacity: 0.4 }), 0, 86, -151);
  const far: [Matrix4, Color][] = [];
  for (const [z, tall, tone] of [[-85, 40, "#1d1b3b"], [-55, 31, "#151631"], [-30, 23, "#0f1127"]] as const)
    for (let x = -130; x < 130; ) { const w = 5 + random() * 9, h = tall * (0.45 + random() * 0.55); far.push([new Matrix4().makeTranslation(x + w / 2, h / 2, z).multiply(new Matrix4().makeScale(w - 0.4, h, 5)), new Color(tone)]); x += w; }
  const skyline = new InstancedMesh(new BoxGeometry(1, 1, 1), basic({}), far.length);
  far.forEach(([m, c], i) => { skyline.setMatrixAt(i, m); skyline.setColorAt(i, c); }); skyline.computeBoundingSphere(); scene.add(skyline);
  add(new PlaneGeometry(700, 160).rotateX(-Math.PI / 2), basic({ color: "#0b0c1d" }), 0, -0.03, -88);
  add(new PlaneGeometry(400, 12).rotateX(-Math.PI / 2), basic({ color: "#2b2d42" }), 0, 0, -3.4);
  add(new PlaneGeometry(400, -WATER), basic({ color: "#191a2a" }), 0, WATER / 2, 2.6);
  add(new PlaneGeometry(400, -WATER), basic({ color: "#10111d" }), 0, 1.5 * WATER, 2.59);
  add(new PlaneGeometry(9, 3.4).rotateX(-Math.PI / 2), light({ map: halo, color: "#ffb060", opacity: 0.6 }), first.x, 0.01, 1);
  // The canal only darkens and ripples what stands upside down below it, so nothing is drawn twice for it.
  const canal = add(new PlaneGeometry(900, 500).rotateX(-Math.PI / 2), new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time: { value: 0 } },
    vertexShader: "varying vec3 w; void main(){ w = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }",
    fragmentShader: `uniform float time; varying vec3 w; void main(){
      float a = sin(w.z*2.1 + time*.9 + sin(w.x*.7)*.8)*.5 + sin(w.z*5.3 - time*1.4 + w.x*.4)*.5;
      gl_FragColor = vec4(mix(vec3(.004,.007,.022), vec3(.016,.022,.055), smoothstep(-.6, 1., a)), .58 + a*.16);
      #include <colorspace_fragment>
    }`,
  }), 0, WATER, 252.6);

  // ---- the stork
  scene.add(new HemisphereLight("#e8edff", "#cfc4c4", 2.7));
  const sun = new DirectionalLight("#fff3e2", 1.5); sun.position.set(-3, 5, 8); scene.add(sun);
  const bird = new Group(); scene.add(bird); bird.rotation.order = "YXZ";
  let mixer: AnimationMixer | undefined;
  new GLTFLoader().load(model.model, ({ scene: stork, animations }) => {
    stork.traverse((o) => {
      const m = o as Mesh; if (!m.isMesh) return;
      if (/pCube1/.test(m.name) || /pCube1/.test(m.parent?.name ?? "")) m.visible = false; // the bundle in its beak
      const skin = loader.load(model.skins[(m.material as Material).name.at(-1)!]); skin.flipY = false; skin.colorSpace = SRGBColorSpace;
      m.material = new MeshLambertMaterial({ map: skin, side: DoubleSide }); m.frustumCulled = false;
    });
    // The model looks along -z, off centre; here birds look along +z.
    const turned = new Group(); stork.position.set(1.26, 0.2, 0); turned.add(stork); turned.rotation.y = Math.PI; turned.scale.setScalar(0.42); bird.add(turned);
    if (animations[0]) { mixer = new AnimationMixer(stork); mixer.clipAction(animations[0]).play(); mixer.update(0.3); }
  });

  // ---- flight plan: the door, eleven windows, then the whole street
  let width = 0, height = 0, stops: { pos: Vector3; look: Vector3; perch: Vector3; lift: number }[] = [];
  const last = flats.length + 1;
  function plan() {
    const aspect = width / height, fit = (w: number, h: number) => Math.max(w / (aspect * VIEW), h / VIEW);
    const near = fit(4.9, 6.2), wide = fit(lots.at(-1)!.x - lots[0].x + 9, 76);
    moon.position.x = moonlight.position.x = 0.31 * VIEW * aspect * (wide + 150);
    stops = [{ pos: new Vector3(first.x + 1.4, 1.5, fit(6.2, 8.5)), look: new Vector3(first.x, 3.4, 0), perch: new Vector3(first.x + 1.35, 1.9, 2), lift: 0.09 }];
    homes.forEach((v, i) => {
      const s = i % 2 ? -1 : 1, look = new Vector3(v.x, v.y + 1.4, v.z);
      stops.push({ look, pos: look.clone().add(new Vector3(s * near * 0.24, near * (i % 3 ? -0.06 : 0.05), near * 0.97)), perch: new Vector3(v.x - s * 1.55, v.y + 2.5, v.z + 1), lift: 0.12 });
    });
    const pos = new Vector3(0, 19, wide), look = new Vector3(0, 18, 0);
    stops.push({ pos, look, perch: pos.clone().add(new Vector3(Math.min(2.8, 1.35 * aspect), -1.35, -11)), lift: -0.17 });
  }
  function resize() { width = canvas.clientWidth; height = canvas.clientHeight; renderer.setSize(width, height, false); camera.aspect = width / height; plan(); }
  const pace = createPace(renderer, 1.5, () => renderer.setSize(width, height, false));

  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  const eye = new Vector3(), look = new Vector3(), where = new Vector3(), before = new Vector3(), speed = new Vector3(), aim = new Vector3(), step = new Vector3();
  let target = 0, cam = 0, wing = 0, flight = 0, clock = 0, lastTime = 0, lastTick = 0, odd = false, running = true;
  const between = (u: number, from: number, to: number) => { const i = Math.min(last - 1, Math.floor(u)); return { a: stops[i], b: stops[i + 1], e: smootherstep(u - i, from, to) }; };

  function frame(ms: number) {
    if (!running) return;
    requestAnimationFrame(frame);
    pace.tick(ms - lastTick); lastTick = ms;
    // At a window only the wings move: every other picture is enough.
    const calm = shown && Math.abs(cam - target) < 0.004 && Math.abs(wing - target) < 0.004 && lamps.every((l) => l.t > 3.6);
    odd = !odd; if (calm && odd) return;
    const dt = Math.min(0.05, (ms - lastTime) / 1000 || 0.016); lastTime = ms; clock += dt;
    cam = damp(cam, target, 3.4, dt); wing = damp(wing, target, 4.6, dt);

    // Stork: leaves early, arrives early, then hovers beside the window.
    const g = between(wing, 0.08, 0.78), arc = Math.sin(Math.PI * g.e);
    where.lerpVectors(g.a.perch, g.b.perch, g.e); where.z += arc * 2.6;
    const over = wing > last - 0.6 ? smootherstep(wing, last - 0.6, last) : 0;
    flight = damp(flight, Math.max(arc > 0.05 ? 1 : 0, over), 5, dt);
    if (over) where.add(step.set(Math.sin(clock * 0.7) * 0.5, Math.sin(clock * 1.1) * 0.22, 0).multiplyScalar(over));
    speed.lerp(step.copy(where).sub(before).divideScalar(dt), 0.2); before.copy(where);
    bird.position.copy(where); if (!still) bird.position.y += Math.sin(clock * 2.1) * 0.05;
    aim.copy(speed).setZ(speed.z + 0.4); if (over) aim.lerp(step.set(-1, 0.25, -0.9), over);
    const yaw = flight > 0.3 ? Math.atan2(aim.x, aim.z) : g.b.perch.x < g.b.look.x ? 0.95 : -0.95;
    const turn = Math.atan2(Math.sin(yaw - bird.rotation.y), Math.cos(yaw - bird.rotation.y));
    bird.rotation.y += turn * Math.min(1, dt * 6);
    bird.rotation.x = damp(bird.rotation.x, -clamp(speed.y * 0.09, -0.6, 0.75) * flight - 0.5 * (1 - flight), 5, dt);
    bird.rotation.z = damp(bird.rotation.z, clamp(turn, -0.5, 0.5) * flight, 5, dt);
    if (!still) mixer?.update(dt * lerp(1.1, 1.5, flight));

    // Camera: holds still at a window, swings out over the street in between.
    const c = between(cam, 0.2, 0.86), swing = Math.sin(Math.PI * c.e) * (cam < last - 1 ? Math.min(13, c.a.look.distanceTo(c.b.look) * 0.42) : 0);
    mouse.sx = damp(mouse.sx, mouse.x, 3, dt); mouse.sy = damp(mouse.sy, mouse.y, 3, dt);
    eye.lerpVectors(c.a.pos, c.b.pos, c.e); look.lerpVectors(c.a.look, c.b.look, c.e);
    const follow = Math.sin(Math.PI * c.e) * (cam < last - 1 ? 0.8 : 0), dx = (where.x - look.x) * follow, dy = (where.y - look.y) * follow;
    eye.x += dx; look.x += dx; eye.y += dy; look.y += dy;
    const reach = eye.distanceTo(look) * 0.09;
    camera.position.set(eye.x + mouse.sx * reach, Math.max(0.3, eye.y - mouse.sy * reach * 0.7), eye.z + swing);
    camera.lookAt(look);
    camera.setViewOffset(width, height, 0, height * lerp(c.a.lift, c.b.lift, c.e), width, height);
    sky.position.copy(camera.position);

    lit.forEach((h, i) => {
      h.open = damp(h.open, wing > i + 1 - 0.42 !== h.flipped ? 1 : 0, 3.6, dt);
      const o = h.open, size = 1.18 * lerp(0.72, 1, smootherstep(o, 0.15, 1));
      (h.glass.material as MeshBasicMaterial).opacity = lerp(0.93, 0, o);
      h.logo.scale.set(size, size, 1); h.aura.scale.setScalar(3.4);
      (h.aura.material as MeshBasicMaterial).opacity = 0.75 * o; (h.glow.material as MeshBasicMaterial).opacity = 0.2 + 0.05 * o;
    });
    for (const l of lamps) {
      if (l.t > 3.6) { l.o.visible = false; continue; }
      l.t += dt; l.o.visible = true;
      const on = l.t < 0.5 ? (Math.sin(l.t * 47) > 0.1 ? 0.8 : 0.08) : clamp((3.6 - l.t) / 1.1, 0, 1);
      (l.o.material as MeshBasicMaterial).color.set("#c9833a").multiplyScalar(on * 0.8);
    }
    (canal.material as ShaderMaterial).uniforms.time.value = still ? 0 : clock;
    renderer.render(scene, camera);
    if (loaded && !shown) { shown = true; canvas.classList.add("ready"); }
  }

  const ray = new Raycaster(), spot = new Vector2(), solid = fronts.map((f) => new Mesh(f, basic({})));
  return {
    /** 0 is the door, 1 to 11 the homes, 12 the whole street. */
    fly(u: number) { target = clamp(u, 0, last); },
    jump(u: number) { target = cam = wing = clamp(u, 0, last); },
    resize,
    point(x: number, y: number) { if (!still) { mouse.x = (x / width) * 2 - 1; mouse.y = (y / height) * 2 - 1; } },
    knock(x: number, y: number) {
      ray.setFromCamera(spot.set((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
      const hit = ray.intersectObjects([...lit.map((h) => h.glass), ...solid], false)[0];
      if (!hit) return;
      const home = hit.object.userData.home as number | undefined;
      if (home !== undefined) { lit[home].flipped = !lit[home].flipped; return; }
      const lot = lots.find((l) => Math.abs(hit.point.x - l.x) < W / 2 - 0.02), floor = Math.floor((hit.point.y - BASE) / FLOOR);
      if (!lot || floor < 0 || floor >= lot.floors || flats.some((f) => lots[f.building] === lot && f.floor === floor)) return;
      const l = lamps.reduce((a, b) => (b.t > a.t ? b : a)); l.t = 0; l.o.position.set(lot.x, BASE + floor * FLOOR, lot.z + 0.02); onEmpty();
    },
    start() { resize(); before.copy(stops[0].perch); requestAnimationFrame(frame); },
    pause(off: boolean) { if (running === !off) return; running = !off; if (running) requestAnimationFrame(frame); },
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ratio: pace.ratio, u: cam, open: lit.map((h) => +h.open.toFixed(2)), top: Math.max(...lots.map((l) => BASE + l.floors * FLOOR + GABLE)) }),
  };
}
