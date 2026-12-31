import { AdditiveBlending, CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace, TextureLoader, type Material } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export interface CarFiles { model: string; skin: string }

export function glow(r: number, g: number, b: number) {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const k = c.getContext("2d")!, f = k.createRadialGradient(32, 32, 0, 32, 32, 32);
  f.addColorStop(0, `rgb(${r} ${g} ${b} / 1)`); f.addColorStop(0.3, `rgb(${r} ${g} ${b} / 0.35)`); f.addColorStop(1, `rgb(${r} ${g} ${b} / 0)`);
  k.fillStyle = f; k.fillRect(0, 0, 64, 64);
  return new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, blending: AdditiveBlending, depthWrite: false });
}

/** The 1963 Beetle, one unit wide, nose towards -z. */
export function createCar(files: CarFiles, onLoad: () => void) {
  const car = new Group();
  const put = (g: PlaneGeometry, m: Material, x: number, y: number, z: number) => { const o = new Mesh(g, m); o.position.set(x, y, z); o.renderOrder = 2; car.add(o); return o; };
  new GLTFLoader().load(files.model, ({ scene: beetle }) => {
    const paint = new TextureLoader().load(files.skin, onLoad); paint.flipY = false; paint.colorSpace = SRGBColorSpace; paint.anisotropy = 4;
    beetle.traverse((o) => { const m = o as Mesh; if (m.isMesh) m.material = (m.material as Material).name.startsWith("lambert1") ? new MeshLambertMaterial({ map: paint }) : new MeshLambertMaterial({ color: "#0b1226" }); });
    beetle.rotation.y = Math.PI; car.add(beetle); onLoad();
  });
  for (const s of [-1, 1]) {
    put(new PlaneGeometry(0.42, 0.4), glow(255, 60, 40), s * 0.37, 0.42, 1.18);
    const beam = put(new PlaneGeometry(1.5, 4.6).rotateX(-Math.PI / 2), glow(255, 214, 150), s * 0.3, 0.05, -3.4); (beam.material as MeshBasicMaterial).opacity = 0.2;
  }
  const c = document.createElement("canvas"); c.width = 512; c.height = 128;
  const k = c.getContext("2d")!; k.fillStyle = "#f6f6f2"; k.fillRect(0, 0, 512, 128); k.fillStyle = "#1d3fb8"; k.fillRect(0, 0, 48, 128); k.fillStyle = "#fff"; k.font = "700 26px sans-serif"; k.textAlign = "center"; k.fillText("TR", 24, 114);
  k.fillStyle = "#0c0c0c"; k.font = "700 92px Arial, sans-serif"; k.fillText("35 YNC 45", 280, 97, 446);
  const plate = new CanvasTexture(c); plate.colorSpace = SRGBColorSpace; plate.anisotropy = 4;
  put(new PlaneGeometry(0.46, 0.115).rotateX(-0.3), new MeshBasicMaterial({ map: plate }), 0, 0.45, 1.165);
  return car;
}
