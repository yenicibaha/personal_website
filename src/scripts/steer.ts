// The page may not outrun the car. Past the gate, wheel, finger and keys only say where to go; the page then moves there
// no faster than the road allows, so car and page always cover the same ground.
interface Options { gate: () => number; end: () => number; /** Pixels a second the road allows here. */ limit: (y: number) => number }

export function createSteer({ gate, end, limit }: Options) {
  let want = 0, at = 0, alive = false, last = 0, finger: { y: number; from: number; id: number } | undefined, flick = 0, when = 0, lastY = 0, ride: { from: number; to: number; start: number; long: number; done: () => void } | undefined;
  const go = (y: number) => window.scrollTo({ top: y, behavior: "instant" });
  const run = () => { if (!alive) { alive = true; at = scrollY; last = performance.now(); requestAnimationFrame(tick); } };
  function tick(now: number) {
    if (!alive) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now;
    if (ride) { const k = Math.min(1, (now - ride.start) / ride.long), e = k * k * k * (k * (k * 6 - 15) + 10); at = ride.from + (ride.to - ride.from) * e; go(at); if (k < 1) return void requestAnimationFrame(tick); const { done } = ride; ride = undefined; alive = false; return done(); }
    if (Math.abs(scrollY - at) > 3) { at = scrollY; want = Math.abs(want - at) > innerHeight ? at : want; } // somebody else moved the page
    const top = limit(at) * dt, step = (want - at) * (1 - Math.exp(-dt * 14)); at += Math.max(-top, Math.min(top, step)); if (Math.abs(want - at) < 0.5) at = want; go(at);
    if (at !== want || finger) requestAnimationFrame(tick); else alive = false;
  }
  /** Never further ahead than the car gets in a good half second: when the hand stops, so does the car. */
  const ask = (y: number) => { const lead = limit(scrollY) * 0.6; want = Math.max(0, Math.min(end(), Math.max(scrollY - lead, Math.min(scrollY + lead, y)))); run(); };
  const stop = () => { if (ride) { const { done } = ride; ride = undefined; want = at; done(); } };
  /** Whoever started the movement finishes it, so that the browser's own scrolling never pulls against it. */
  const ours = (by: number) => alive || scrollY > gate() || (scrollY + by > gate() && by > 0);
  addEventListener("wheel", (e) => {
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; stop(); const by = e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? innerHeight : 1); if (!ours(by)) return;
    e.preventDefault(); ask((alive ? want : scrollY) + by);
  }, { passive: false });
  addEventListener("touchstart", (e) => { stop(); finger = undefined; flung = 0; began = scrollY; if (e.touches.length !== 1 || scrollY <= gate()) return; const t = e.touches[0]; finger = { y: t.clientY, from: scrollY, id: t.identifier }; want = scrollY; flick = 0; lastY = t.clientY; when = e.timeStamp; }, { passive: true });
  addEventListener("touchmove", (e) => {
    if (!finger || !e.cancelable) return; const t = [...e.touches].find((q) => q.identifier === finger!.id); if (!t || e.touches.length > 1) { finger = undefined; return; }
    e.preventDefault(); const dt = Math.max(1, e.timeStamp - when); flick = flick * 0.6 + ((lastY - t.clientY) / dt) * 400; when = e.timeStamp; const by = lastY - t.clientY; lastY = t.clientY; ask((alive ? want : scrollY) + by * 1.15);
  }, { passive: false });
  // A swipe that began above the gate belongs to the browser, which lets the page coast for seconds. At the gate the car takes the page over.
  let flung = 0, past = scrollY, began = 0; addEventListener("touchend", (e) => { if (!finger && e.touches.length === 0 && Math.abs(scrollY - began) > 8) flung = performance.now(); }, { passive: true });
  addEventListener("scroll", () => { const y = scrollY, was = past; past = y; if (!flung || alive || ride || y <= was || y <= gate()) return; const late = performance.now() - flung > 4000; flung = 0; if (late || was > gate() + 200) return; const from = Math.max(gate() + 1, was); go(from); ask(end()); }, { passive: true });
  const lift = (e: TouchEvent) => { if (!finger) return; finger = undefined; if (e.timeStamp - when < 90 && Math.abs(flick) > 20) ask(want + flick * 0.8); };
  addEventListener("touchend", lift); addEventListener("touchcancel", lift);
  addEventListener("keydown", (e) => {
    const el = e.target as HTMLElement; if (e.altKey || e.ctrlKey || e.metaKey || el.closest?.("input, textarea, select, [contenteditable]")) return;
    const page = innerHeight * 0.85, by = { PageDown: page, PageUp: -page, " ": el.closest?.("button, a") ? 0 : e.shiftKey ? -page : page }[e.key]; if (!by) return; stop(); if (!ours(by)) return;
    e.preventDefault(); ask((alive ? want : scrollY) + by);
  });
  return { /** Leaves the page where it is, for another way of driving. */ rest() { stop(); alive = false; finger = undefined; at = want = scrollY; },
    /** Winds the page to a place by itself. Any touch, key or wheel takes over. */ glide(to: number, long: number, done: () => void) { stop(); alive = false; ride = { from: scrollY, to, start: performance.now(), long, done }; run(); } };
}
