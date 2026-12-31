// The stork: a small see-through canvas over the film. One unit is one pixel, so it perches on the corner of a screen.
import { AnimationMixer, DirectionalLight, DoubleSide, Group, HemisphereLight, MathUtils, Mesh, MeshLambertMaterial, OrthographicCamera, Scene, SRGBColorSpace, TextureLoader, WebGLRenderer, type Material } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Point } from "./film";
const { lerp, damp, clamp, smootherstep } = MathUtils;

export function createStork(canvas: HTMLCanvasElement, model: string, skins: Record<string, string>, still: boolean, perch: (stop: number) => Point & { size: number; side: number }) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true }), scene = new Scene(), camera = new OrthographicCamera(0, 1, 0, -1, -2000, 2000), loader = new TextureLoader();
  scene.add(new HemisphereLight("#ffe9d2", "#6a5a9a", 2.6)); const sun = new DirectionalLight("#ffd9ae", 1.8); sun.position.set(-3, -2, 6); scene.add(sun);
  const bird = new Group(); bird.rotation.order = "YXZ"; bird.visible = false; scene.add(bird);
  let mixer: AnimationMixer | undefined, W = 1, H = 1, u = 0, goal = 0, wing = 0, x = 0, y = 0, clock = 0, last = 0, flight = 0, off = false, odd = false;
  new GLTFLoader().load(model, ({ scene: stork, animations }) => {
    stork.traverse((o) => {
      const m = o as Mesh; if (!m.isMesh) return;
      if (/pCube1/.test(m.name) || /pCube1/.test(m.parent?.name ?? "")) m.visible = false; // the bundle in its beak
      const skin = loader.load(skins[(m.material as Material).name.at(-1)!]); skin.flipY = false; skin.colorSpace = SRGBColorSpace;
      m.material = new MeshLambertMaterial({ map: skin, side: DoubleSide }); m.frustumCulled = false;
    });
    // The model looks along -z, off centre; here birds look along +z.
    const turned = new Group(); stork.position.set(1.26, 0.2, 0); turned.add(stork); turned.rotation.y = Math.PI; turned.scale.setScalar(0.42); bird.add(turned);
    if (animations[0]) { mixer = new AnimationMixer(stork); mixer.clipAction(animations[0]).play(); mixer.update(0.3); }
    bird.visible = true;
  });
  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(W, H, false);
    camera.right = W; camera.bottom = -H; camera.updateProjectionMatrix();
  }
  function frame(ms: number) {
    if (off) return; requestAnimationFrame(frame); if (!W || !H) return;
    const calm = Math.abs(goal - wing) < 0.004; odd = !odd; if (calm && odd) return; // at rest every other picture is enough
    const dt = Math.min(0.05, (ms - last) / 1000 || 0.016); last = ms; clock += dt; wing = still ? Math.round(goal) : damp(wing, goal, 5, dt);
    const i = Math.floor(wing), a = perch(i), b = perch(i + 1), e = smootherstep(wing - i, 0.12, 0.84), arc = Math.sin(Math.PI * e);
    const nx = lerp(lerp(a.x, b.x, e), W * 0.5, arc * 0.35), ny = lerp(lerp(a.y, b.y, e), H * 0.4, arc * 0.6), dx = (b.x - a.x) * Math.sign(goal - wing || 1);
    flight = damp(flight, arc > 0.06 ? 1 : 0, 6, dt);
    const lean = clamp((nx - x) / (dt * W * 0.8), -1, 1); x = nx; y = ny;
    const side = e > 0.5 ? b.side : a.side, yaw = flight > 0.35 ? (dx < 0 ? -1 : 1) * 1.9 : side * 0.95, turn = Math.atan2(Math.sin(yaw - bird.rotation.y), Math.cos(yaw - bird.rotation.y));
    bird.rotation.y += turn * Math.min(1, dt * 6); bird.rotation.x = damp(bird.rotation.x, lerp(-0.5, -0.15, flight), 5, dt); bird.rotation.z = damp(bird.rotation.z, -lean * 0.3 * flight, 5, dt);
    const s = lerp(a.size, b.size, e) * (1 + arc * 0.55); bird.scale.setScalar(s); bird.position.set(x, -y + (still ? 0 : Math.sin(clock * 2.1) * s * 0.05), 0);
    if (!still) mixer?.update(dt * lerp(1.1, 1.5, flight));
    renderer.render(scene, camera);
  }
  resize(); requestAnimationFrame(frame);
  return { to(v: number) { goal = v; }, jump(v: number) { goal = wing = v; }, resize, pause(v: boolean) { if (off === v) return; off = v; if (!v) requestAnimationFrame(frame); } };
}
