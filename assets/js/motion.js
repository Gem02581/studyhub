// Small movements that show what changed: gliding tabs, hold to confirm, loading that turns into content.
(() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  // The highlight behind the chosen tab. The front edge leaves first, the back one catches up (app.css, .has-glide).
  const glides = new WeakMap();
  function place(box, animate) {
    const it = glides.get(box), on = it.on;
    box.classList.toggle("has-glide", Boolean(on));
    if (!on || !on.offsetWidth) { it.left = null; return; }
    const left = on.offsetLeft, right = box.clientWidth - left - on.offsetWidth;
    if (left === it.left && right === it.right) return;
    box.classList.toggle("glide-still", !animate || it.left === null);
    box.dataset.glide = left > it.left ? "right" : "left";
    box.style.setProperty("--l", left + "px"); box.style.setProperty("--r", right + "px");
    it.left = left; it.right = right;
  }
  window.glideTo = (box, on) => {
    let it = glides.get(box);
    if (!it) {
      glides.set(box, it = { on: null, left: null, right: null });
      it.watch = new ResizeObserver(() => place(box, false)); it.watch.observe(box);
    }
    if (it.on !== on) { if (it.on) it.watch.unobserve(it.on); if (on) it.watch.observe(on); it.on = on; }
    place(box, true);
  };

  // Hold to confirm. Letting go early drains it. Keyboards and screen readers click without a pointer, so they get a question.
  window.holdToConfirm = (button, ms, onHeld, onClick) => {
    let timer = 0;
    const stop = () => { clearTimeout(timer); timer = 0; button.classList.remove("is-held"); };
    button.style.setProperty("--hold", ms + "ms");
    button.classList.add("btn-hold");
    button.addEventListener("pointerdown", event => {
      if (event.button || button.disabled) return;
      stop(); button.classList.add("is-held");
      timer = setTimeout(() => { stop(); onHeld(); }, ms);
    });
    for (const name of ["pointerup", "pointerleave", "pointercancel", "blur"]) button.addEventListener(name, stop);
    button.addEventListener("contextmenu", event => event.preventDefault());
    button.addEventListener("click", event => { if (!event.detail) onClick(); });
  };

  // Icons with moving parts: the bin's lid, the flag's cloth, the bookmark's filling (live.css).
  const parts = {
    trash: '<g class="lid"><path d="M3 6h18"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></g><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M10 11v6M14 11v6"/>',
    flag: '<path d="M4 22V3"/><path class="cloth" d="M4 3.2A6 6 0 0 1 8 2c3 0 5 2 7.3 2q2 0 3.1-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.5"/>',
    mark: '<path class="ink" d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>'
  };
  window.moveIcon = name => `<svg class="mi mi-${name}" viewBox="0 0 24 24" aria-hidden="true">${parts[name]}</svg>`;

  // While the first data load runs, lists show grey shapes. The same shimmer then wipes them away and uncovers the content.
  window.skeletonHtml = (kind, count) => `<span class="sr-only">Načítám…</span>` + `<div class="skel skel-${kind}" aria-hidden="true"><i></i><i></i><i></i></div>`.repeat(count);
  window.revealLoaded = (boxes, render) => {
    const covers = calm.matches ? [] : boxes.filter(box => box.offsetWidth).map(box => {
      const cover = box.cloneNode(true);
      cover.removeAttribute("id"); cover.setAttribute("aria-hidden", "true"); cover.classList.add("skel-cover");
      Object.assign(cover.style, { left: box.offsetLeft + "px", top: box.offsetTop + "px", width: box.offsetWidth + "px" });
      return [box, cover];
    });
    render();
    for (const [box, cover] of covers) {
      box.after(cover); box.classList.add("is-uncovered");
      cover.addEventListener("animationend", event => { if (event.target === cover) { cover.remove(); box.classList.remove("is-uncovered"); } });
    }
  };
})();
