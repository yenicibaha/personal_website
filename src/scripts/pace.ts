import type { WebGLRenderer } from "three";

/** Lowers the sharpness only on devices that really cannot keep up. A few late pictures, as while the page still loads, do not count. */
export function createPace(renderer: WebGLRenderer, most: number, apply: () => void) {
  let ratio = Math.min(devicePixelRatio, most), sum = 0, count = 0, skip = 40, late = 0;
  renderer.setPixelRatio(ratio);
  return {
    /** Call with the time since the last screen refresh, in ms. */
    tick(ms: number) {
      if (skip > 0) { skip--; return; }
      if (ms > 120 || ms <= 0) return; // the page was busy or away, not the graphics card
      sum += ms;
      if (++count < 30) return;
      const mean = sum / count; sum = count = 0; late = mean > 21 ? late + 1 : 0;
      if (late > 1 && ratio > 0.8) { ratio = Math.max(0.8, ratio * (mean > 32 ? 0.7 : 0.85)); renderer.setPixelRatio(ratio); apply(); skip = 20; late = 0; }
    },
    get ratio() { return ratio; },
  };
}
