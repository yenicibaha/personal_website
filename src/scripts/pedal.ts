// Driving by keyboard: W or the up arrow is the gas, S or the down arrow goes back. The car gathers speed while the key
// is held, rolls out when it is let go and brakes when the other one is pressed. Space and Page Down scroll as always.
interface Options { /** Pixels a second at full speed, at a place on the page. */ top: (y: number) => number; /** Called when a key takes over. */ onStart?: () => void }
const KEYS: Record<string, number> = { w: 1, arrowup: 1, s: -1, arrowdown: -1 };

export function createPedal({ top, onStart }: Options) {
  // With both keys down the one pressed last counts, so that changing direction never stalls.
  const held = new Map<string, number>(); let speed = 0, at = 0, last = 0, alive = false;
  const end = () => document.documentElement.scrollHeight - innerHeight;
  function tick(now: number) {
    if (!alive) return; const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now;
    if (Math.abs(scrollY - at) > 3) at = scrollY; // somebody else moved the page
    const way = [...held.values()].at(-1) ?? 0, most = top(at), want = way * most, brakes = way * speed < 0;
    speed += (want - speed) * (1 - Math.exp(-dt / (brakes ? 0.16 : way ? 0.65 : 0.4))); speed = Math.max(-most, Math.min(most, speed));
    at = Math.max(0, Math.min(end(), at + speed * dt)); if ((at <= 0 && speed < 0) || (at >= end() && speed > 0)) speed = 0;
    window.scrollTo({ top: at, behavior: "instant" });
    if (!way && Math.abs(speed) < 12) { alive = false; speed = 0; } else requestAnimationFrame(tick);
  }
  addEventListener("keydown", (e) => {
    const way = KEYS[e.key.toLowerCase()], on = e.target as HTMLElement; if (!way || e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented || on.closest?.("input, textarea, select, [contenteditable]")) return;
    e.preventDefault(); if (e.repeat && held.has(e.code)) return; held.set(e.code, way); onStart?.();
    if (!alive) { alive = true; at = scrollY; speed = 0; last = performance.now(); requestAnimationFrame(tick); }
  });
  addEventListener("keyup", (e) => { held.delete(e.code); });
  const release = () => held.clear(), stop = () => { release(); alive = false; speed = 0; };
  addEventListener("blur", release); document.addEventListener("visibilitychange", release);
  for (const type of ["wheel", "touchstart"]) addEventListener(type, stop, { passive: true }); // the hand on the page wins
  return { stop };
}
