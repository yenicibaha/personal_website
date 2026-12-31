import type { WebGLRenderer } from "three";

/** Starts at a modest sharpness and lowers it on devices that cannot keep up. */
export function createPace(renderer: WebGLRenderer, most: number, apply: () => void) {
  let ratio = Math.min(devicePixelRatio, most), sum = 0, count = 0, skip = 20;
  renderer.setPixelRatio(ratio);
  return {
    /** Call with the time since the last screen refresh, in ms. */
    tick(ms: number) {
      if (skip > 0) { skip--; return; }
      if (ms > 250) return; // tab was away
      sum += ms;
      if (++count < 30) return;
      const mean = sum / count; sum = count = 0;
      if (mean > 21 && ratio > 0.6) { ratio = Math.max(0.6, ratio * (mean > 32 ? 0.65 : 0.8)); renderer.setPixelRatio(ratio); apply(); skip = 20; }
    },
    get ratio() { return ratio; },
  };
}
