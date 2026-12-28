// Shared by the homepage drafts. Each [data-p] section gets --p: 0 when it reaches the top, 1 when it is scrolled through.
window.Scroll = (() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, list = [], subs = [];
  let y = scrollY, last = 0;
  const clamp = x => Math.min(1, Math.max(0, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  function measure() {
    list.length = 0;
    for (const el of document.querySelectorAll("[data-p]")) { const r = el.getBoundingClientRect(); list.push({ el, top: r.top + scrollY, span: Math.max(1, r.height - innerHeight), p: -1 }); }
  }
  function tick(ms) {
    const dt = Math.min(.1, (ms - last) / 1000 || .016); last = ms;
    y = calm || Math.abs(scrollY - y) > innerHeight * 4 ? scrollY : y + (scrollY - y) * (1 - Math.exp(-dt * 9));
    if (Math.abs(scrollY - y) < .2) y = scrollY;
    for (const s of list) { const p = clamp((y - s.top) / s.span); if (p !== s.p) { s.p = p; s.el.style.setProperty("--p", p.toFixed(4)); } }
    for (const f of subs) f(y, ms, dt);
    requestAnimationFrame(tick);
  }
  const start = () => { measure(); new ResizeObserver(measure).observe(document.body); document.addEventListener("animationend", measure); /* sizes read while the page zooms in are wrong */ requestAnimationFrame(tick); };
  document.readyState === "loading" ? addEventListener("DOMContentLoaded", start) : start();
  // When the reader lets go between two scenes, the page carries on by itself to the next finished one.
  // stops(f): f returns page positions; a pair [from, to] is a part that scrolls freely.
  let stopsOf = null, prevY = scrollY, dir = 1, moved = 0, touching = false, tabbed = 0, glide = 0;
  const halt = () => { cancelAnimationFrame(glide); glide = 0; };
  function settle() {
    if (!stopsOf || touching || glide || window.noGlide || performance.now() - tabbed < 900) return;
    const list = stopsOf(); if (!list) return;
    const at = scrollY, end = document.documentElement.scrollHeight - innerHeight; let from = 0, to = end;
    for (const s of list) { const [a, b] = Array.isArray(s) ? s : [s, s]; if (at >= a - 3 && at <= b + 3) return; if (b < at) from = Math.max(from, b); if (a > at) to = Math.min(to, a); }
    const goal = dir > 0 ? to : from, way = goal - at; if (Math.abs(way) < 3) return;
    if (calm) return scrollTo({ top: goal, behavior: "instant" });
    const w = 6.4 / (1 + .16 * Math.abs(way) / innerHeight), t0 = performance.now();
    (function step(ms) { if (!stopsOf()) return halt(); const t = Math.max(0, ms - t0) / 1000, left = (1 + w * t) * Math.exp(-w * t), done = Math.abs(way * left) < 1; prevY = done ? goal : goal - way * left; scrollTo({ top: prevY, behavior: "instant" }); glide = done ? 0 : requestAnimationFrame(step); })(t0);
  }
  addEventListener("scroll", () => { if (glide) return; if (Math.abs(scrollY - prevY) > .5) dir = scrollY > prevY ? 1 : -1; prevY = scrollY; clearTimeout(moved); moved = setTimeout(settle, 90); }, { passive: true });
  for (const e of ["wheel", "pointerdown", "keydown"]) addEventListener(e, k => { if (k.key === "Tab") tabbed = performance.now(); halt(); clearTimeout(moved); moved = setTimeout(settle, 160); }, { passive: true });
  addEventListener("touchstart", () => { touching = true; halt(); }, { passive: true });
  for (const e of ["touchend", "touchcancel"]) addEventListener(e, () => { touching = false; clearTimeout(moved); moved = setTimeout(settle, 120); }, { passive: true });
  // Position inside a section: k = 0 when it reaches the top, 1 when it is scrolled through.
  const within = (el, k) => { const r = el.getBoundingClientRect(); return r.top + scrollY + Math.max(0, r.height - innerHeight) * k; };
  return { calm, within, stops: f => { const before = stopsOf; stopsOf = before ? () => before() || f() : f; }, clamp, smooth, on: f => subs.push(f), progress: el => list.find(s => s.el === el)?.p ?? 0, get y() { return y; } };
})();
