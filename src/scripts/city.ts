import {
  AnimationMixer, DirectionalLight, DoubleSide, Group, HemisphereLight, MathUtils, Mesh, MeshLambertMaterial, PerspectiveCamera, Raycaster, Scene, SRGBColorSpace, TextureLoader, Vector2, Vector3, WebGLRenderer, type Material, type Texture,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { createCar, type CarFiles } from "./car";
import { createPace } from "./pace";
import { PARKED, VIEW, aimAt, box, createTower, hero, type TowerFiles } from "./tower";

interface Options {
  canvas: HTMLCanvasElement; files: TowerFiles; flats: { key: string; cover: string; inside: string }[];
  bird: { model: string; skins: Record<string, string> }; car: CarFiles; name: string; still: boolean; onReady: () => void;
}
interface Stop { pos: Vector3; look: Vector3; perch: Vector3; shift: Vector2; size: number }
const { lerp, clamp, damp, smootherstep } = MathUtils;

export function createCity({ canvas, files, flats, bird: model, car: carFiles, name, still, onReady }: Options) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  const scene = new Scene(), camera = new PerspectiveCamera(40, 1, 0.5, 1500), loader = new TextureLoader();
  let shown = false;
  const tower = createTower(files, flats.map((f) => f.key), name, () => {}); scene.add(tower.root);
  const homes = flats.map((f) => box(f.key)), last = flats.length + 1;

  scene.add(new HemisphereLight("#e8edff", "#cfc4c4", 2.7));
  const sun = new DirectionalLight("#ffe9d6", 1.6); sun.position.set(-3, 5, 6); scene.add(sun);
  const car = createCar(carFiles, () => {}); car.scale.setScalar(1.7); car.position.set(PARKED.x, 0.02, PARKED.z); car.rotation.y = PARKED.turn; scene.add(car);

  // ---- sharp pictures arrive just before their window does
  const asked = new Set<number>();
  function sharpen(i: number) {
    if (i < 0 || i >= flats.length || asked.has(i)) return;
    asked.add(i);
    const get = (url: string) => loader.loadAsync(url).then((t) => { t.colorSpace = SRGBColorSpace; t.anisotropy = 8; renderer.initTexture(t); return t as Texture; });
    Promise.all([get(flats[i].cover), get(flats[i].inside)]).then(([a, b]) => tower.pictures(i, a, b)).catch(() => asked.delete(i));
  }

  // ---- the stork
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

  // ---- flight plan: the forecourt, eleven windows from the smallest up to the largest, then the whole building
  let width = 0, height = 0, stops: Stop[] = [];
  function plan() {
    const aspect = width / height, wide = aspect > 1.05, h = hero(aspect);
    stops = [{ ...h, perch: new Vector3(wide ? 3 : -2, wide ? 8 : 9, 16), size: 2.6 }];
    homes.forEach((b, i) => {
      // Large windows also look larger: they fill more of the picture.
      const part = MathUtils.mapLinear(b.w, 8.6, 17.6, 0, 1), s = i % 2 ? 1 : -1;
      const d = Math.max(b.w / ((wide ? lerp(0.46, 0.6, part) : lerp(0.8, 0.97, part)) * aspect * VIEW), b.h / (0.62 * VIEW));
      const look = new Vector3(b.cx, b.cy, b.z);
      stops.push({
        look, pos: look.clone().add(new Vector3(s * d * 0.3, -d * 0.1, d * 0.95)), shift: new Vector2(wide ? -0.13 : 0, wide ? 0.03 : 0.12),
        perch: new Vector3(b.cx + s * b.w * 0.46, b.cy + b.h * 0.5 + d * 0.035, b.z + d * 0.1), size: d / 10.5,
      });
    });
    const d = wide ? 116 : 172, pos = new Vector3(0.5 * d, 22, 0.84 * d), look = new Vector3(0, 33, -4);
    stops.push({ pos, look, shift: new Vector2(wide ? -0.2 : 0, wide ? 0.035 : -0.14), perch: new Vector3(wide ? 22 : 10, wide ? 40 : 30, 30), size: wide ? 3 : 3.6 });
  }
  function resize() { width = canvas.clientWidth; height = canvas.clientHeight; renderer.setSize(width, height, false); camera.aspect = width / height; plan(); }
  const pace = createPace(renderer, 1.5, () => renderer.setSize(width, height, false));

  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  const eye = new Vector3(), look = new Vector3(), shift = new Vector2(), where = new Vector3(), before = new Vector3(), speed = new Vector3(), aim = new Vector3(), step = new Vector3();
  const glass = flats.map(() => ({ open: 0, flipped: false, since: 0 }));
  let target = 0, cam = 0, wing = 0, flight = 0, clock = 0, lastTime = 0, lastTick = 0, odd = false, running = true;
  const between = (u: number, from: number, to: number) => { const i = Math.min(last - 1, Math.floor(u)); return { a: stops[i], b: stops[i + 1], e: smootherstep(u - i, from, to) }; };

  function frame(ms: number) {
    if (!running) return;
    requestAnimationFrame(frame);
    pace.tick(ms - lastTick); lastTick = ms;
    // At rest only the wings move: every other picture is enough.
    const calm = shown && Math.abs(cam - target) < 0.004 && Math.abs(wing - target) < 0.004;
    odd = !odd; if (calm && odd) return;
    const dt = Math.min(0.05, (ms - lastTime) / 1000 || 0.016); lastTime = ms; clock += dt;
    cam = damp(cam, target, 3.4, dt); wing = damp(wing, target, 4.6, dt);

    // Stork: leaves early, arrives early, then hovers at the corner of the window.
    const g = between(wing, 0.08, 0.78), arc = Math.sin(Math.PI * g.e), big = lerp(g.a.size, g.b.size, g.e);
    where.lerpVectors(g.a.perch, g.b.perch, g.e); where.z += arc * 6;
    flight = damp(flight, arc > 0.05 ? 1 : 0, 5, dt);
    speed.lerp(step.copy(where).sub(before).divideScalar(dt * big), 0.2); before.copy(where);
    bird.position.copy(where); bird.scale.setScalar(big); if (!still) bird.position.y += Math.sin(clock * 2.1) * 0.05 * big;
    aim.copy(speed).setZ(speed.z + 0.4);
    const rest = g.e > 0.5 ? g.b : g.a, yaw = flight > 0.3 ? Math.atan2(aim.x, aim.z) : rest.perch.x < rest.look.x ? 0.95 : -0.95;
    const turn = Math.atan2(Math.sin(yaw - bird.rotation.y), Math.cos(yaw - bird.rotation.y));
    bird.rotation.y += turn * Math.min(1, dt * 6);
    bird.rotation.x = damp(bird.rotation.x, -clamp(speed.y * 0.09, -0.6, 0.75) * flight - 0.5 * (1 - flight), 5, dt);
    bird.rotation.z = damp(bird.rotation.z, clamp(turn, -0.5, 0.5) * flight, 5, dt);
    if (!still) mixer?.update(dt * lerp(1.1, 1.5, flight));

    // Camera: holds still at a window, swings out in between so that the whole façade passes by.
    const c = between(cam, 0.14, 0.9), hop = c.a.look.distanceTo(c.b.look), swing = Math.sin(Math.PI * c.e) * (cam > 1 && cam < last - 1 ? 6 + hop * 0.6 : 0);
    mouse.sx = damp(mouse.sx, mouse.x, 3, dt); mouse.sy = damp(mouse.sy, mouse.y, 3, dt);
    eye.lerpVectors(c.a.pos, c.b.pos, c.e); look.lerpVectors(c.a.look, c.b.look, c.e); shift.lerpVectors(c.a.shift, c.b.shift, c.e);
    const reach = eye.distanceTo(look) * 0.05;
    camera.position.set(eye.x + mouse.sx * reach, Math.max(1.6, eye.y - mouse.sy * reach * 0.7), eye.z + swing);
    aimAt(camera, look, shift, width, height);
    tower.sky.position.copy(camera.position);

    sharpen(Math.round(target) - 1); sharpen(Math.round(target)); if (cam > last - 0.5) flats.forEach((_, i) => sharpen(i));
    glass.forEach((h, i) => {
      const at = wing > i + 1 - 0.36; h.open = damp(h.open, at !== h.flipped ? 1 : 0, 1.9, dt); if (h.open > 0.998) h.open = 1;
      const u = tower.windows[i].uniforms; u.open.value = h.open;
      // Cover first, then a look inside the app, and back.
      if (Math.abs(target - i - 1) < 0.5 && h.open > 0.96 && !still) h.since += dt; else if (Math.abs(target - i - 1) >= 0.5) h.since = 0;
      u.turn.value = damp(u.turn.value, h.since % 6 > 2.4 ? 1 : 0, 3.2, dt);
    });
    renderer.render(scene, camera);
    if (tower.ready && !shown) { shown = true; canvas.classList.add("ready"); onReady(); }
  }

  const ray = new Raycaster(), spot = new Vector2();
  return {
    /** 0 is the forecourt, 1 to 11 the windows, 12 the whole building. */
    fly(u: number) { target = clamp(u, 0, last); },
    jump(u: number) { target = cam = wing = clamp(u, 0, last); },
    resize,
    point(x: number, y: number) { if (!still) { mouse.x = (x / width) * 2 - 1; mouse.y = (y / height) * 2 - 1; } },
    /** Switches the glass under the pointer between black and clear. */
    knock(x: number, y: number) {
      ray.setFromCamera(spot.set((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
      const hit = ray.intersectObjects(tower.windows.map((w) => w.glass), false)[0];
      if (hit) { const h = glass[hit.object.userData.home as number]; h.flipped = !h.flipped; }
    },
    start() { resize(); before.copy(stops[0].perch); requestAnimationFrame(frame); },
    pause(off: boolean) { if (running === !off) return; running = !off; if (running) requestAnimationFrame(frame); },
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ratio: pace.ratio, u: cam, open: glass.map((h) => +h.open.toFixed(2)) }),
  };
}
