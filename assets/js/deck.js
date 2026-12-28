// Photo browser: the photos of one note stand behind each other in depth. Drag, swipe, arrows or a click on a photo behind.
(() => {
  const box = document.getElementById("imageLightbox"), deck = box.querySelector(".deck"), count = box.querySelector(".deck-count");
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  let cards = [], at = 0, pos = 0, speed = 0, open = 1, raf = 0, last = 0, drag = null;

  function draw() {
    const step = Math.min(innerWidth * .1, 120);
    cards.forEach((card, i) => {
      const o = i - pos, back = Math.max(0, o), out = Math.max(0, -o), depth = back + (1 - open) * 1.5;
      card.style.transform = `translate(-50%, -50%) translate3d(${back * step - out * innerWidth * .95}px, ${-back * 6}px, ${-depth * 190}px) rotateY(${out * 24 - Math.min(back, 1) * 7}deg)`;
      card.style.opacity = clamp(Math.min(3.6 - back, 1.4 - out), 0, 1) * open;
      card.style.filter = back > .01 ? `brightness(${clamp(1 - back * .24, .3, 1)})` : "";
      card.style.zIndex = 100 - i;
      card.style.visibility = back > 3.6 || out > 1.4 ? "hidden" : "";
    });
  }
  function step(ms) {
    const dt = Math.min(.033, (ms - last) / 1000 || .016); last = ms;
    if (!drag) { speed += ((at - pos) * 150 - speed * 23) * dt; pos += speed * dt; }
    open = Math.min(1, open + dt * 3.2);
    draw();
    raf = drag || open < 1 || Math.abs(at - pos) + Math.abs(speed) > .002 ? requestAnimationFrame(step) : 0;
  }
  function run() {
    if (calm.matches && !drag) { pos = at; open = 1; draw(); return; }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
  }
  function go(to) {
    at = clamp(to, 0, cards.length - 1);
    count.textContent = `${at + 1} z ${cards.length}`;
    cards.forEach((card, i) => card.setAttribute("aria-hidden", String(i !== at)));
    box.querySelector("[data-deck='-1']").setAttribute("aria-disabled", String(at === 0));
    box.querySelector("[data-deck='1']").setAttribute("aria-disabled", String(at === cards.length - 1));
    run();
  }

  // Opens all photos of the note the clicked thumbnail belongs to.
  window.openLightbox = thumb => {
    const thumbs = [...thumb.parentElement.querySelectorAll("img")], title = thumb.closest("article")?.querySelector("h3")?.textContent || "Zápis";
    cards = thumbs.map((img, i) => Object.assign(new Image(), { src: img.src, alt: `${title}, fotka ${i + 1} z ${thumbs.length}`, draggable: false }));
    deck.replaceChildren(...cards);
    box.classList.toggle("is-single", cards.length < 2);
    box.classList.remove("hidden"); box.classList.add("flex");
    openModalFocusTrap(box, "imageLightbox");
    at = Math.max(0, thumbs.indexOf(thumb.querySelector("img"))); pos = at; speed = 0; open = calm.matches ? 1 : 0;
    go(at);
  };
  window.closeLightbox = () => {
    box.classList.add("hidden"); box.classList.remove("flex");
    closeModalFocusTrap(box, "imageLightbox");
    cancelAnimationFrame(raf); raf = 0; drag = null; cards = []; deck.replaceChildren();
  };

  deck.addEventListener("pointerdown", event => {
    if (event.button || !cards.length) return;
    drag = { x: event.clientX, pos, moved: 0, lastX: event.clientX, time: event.timeStamp, speed: 0, card: event.target };
    deck.setPointerCapture(event.pointerId);
    run();
  });
  deck.addEventListener("pointermove", event => {
    if (!drag) return;
    const dx = event.clientX - drag.x, width = Math.min(innerWidth * .7, 620), dt = Math.max(1, event.timeStamp - drag.time);
    drag.moved = Math.max(drag.moved, Math.abs(dx));
    drag.speed = drag.speed * .6 + (drag.lastX - event.clientX) / width / dt * 1000 * .4; drag.lastX = event.clientX; drag.time = event.timeStamp;
    const want = drag.pos - dx / width, end = clamp(want, 0, cards.length - 1);
    pos = end + (want - end) * .3;
  });
  const drop = event => {
    if (!drag) return;
    const { moved, card, speed: flick } = drag; drag = null;
    if (event.type === "pointercancel") return go(Math.round(pos));
    if (moved < 6) {
      const i = cards.indexOf(card);
      return i > at ? go(i) : window.closeLightbox();
    }
    speed = clamp(flick, -6, 6);
    go(clamp(Math.round(pos + flick * .18), Math.floor(at - 1), Math.ceil(at + 1)));
  };
  deck.addEventListener("pointerup", drop); deck.addEventListener("pointercancel", drop);
  box.addEventListener("click", event => {
    const button = event.target.closest("[data-deck]");
    if (button) go(at + Number(button.dataset.deck));
    else if (event.target.closest(".deck-close")) window.closeLightbox();
  });
  box.addEventListener("keydown", event => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (by) { event.preventDefault(); go(at + by); }
  });
  addEventListener("resize", () => { if (cards.length) draw(); });
})();
