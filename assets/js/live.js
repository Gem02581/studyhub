// What moves when something changes: lists, search, chat, deleting, dropdowns. The pages only redraw; this compares before and after.
(() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), $ = id => document.getElementById(id);
  const OUT = "cubic-bezier(.16, 1, .3, 1)", SPRING = "cubic-bezier(.3, 1.55, .5, 1)";
  const make = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text) el.textContent = text; return el; };

  // ---------- lists: new things pop in, the rest glides to its new place, removed things shrink away ----------
  const gone = new Set();
  function liveList(box, enter) {
    if (!box) return;
    let old = new Map(), shown = false, first = true, wide = 0;
    const born = new Map(), key = el => el.dataset.key || el.id || el.getAttribute("onclick");
    const items = () => [...box.children].filter(el => !el.dataset.ghost && key(el));
    const measure = () => new Map(items().map(el => [key(el), [el.offsetLeft, el.offsetTop, el.offsetWidth]]));
    const appear = (el, i, age) => {
      el.classList.add("is-new");
      const move = enter ? enter(el) : [{ opacity: 0, transform: "translateY(28px) scale(.94)" }, { opacity: 1, transform: "none" }];
      if (!move) return;
      const run = el.animate(move, { duration: 620, delay: Math.min(i, 9) * 45, easing: OUT, fill: "backwards" });
      run.currentTime = age;
    };
    // A redraw empties the list for a moment. Keeping its height stops the page from jumping up.
    const hold = () => { box.style.minHeight = ""; box.style.minHeight = box.offsetHeight ? box.offsetHeight + "px" : ""; };
    new MutationObserver(records => {
      arrange(box); if (!enter) hold();
      const was = old, now = old = measure(), time = performance.now(), seen = first; first = false;
      if (calm.matches || !box.offsetWidth) return;
      const removed = records.flatMap(r => [...r.removedNodes]).filter(n => n.nodeType === 1 && !n.dataset.ghost);
      if (removed.some(n => n.classList.contains("skel")) || (seen && enter)) return;
      let i = 0;
      for (const el of items()) {
        const k = key(el), from = was.get(k), to = now.get(k);
        if (!from) { born.set(k, time); appear(el, i++, 0); continue; }
        // A redraw in the middle of the entrance carries on where it was.
        const age = time - (born.get(k) || -1e9); if (age < 600) { appear(el, 0, age); continue; }
        const dx = from[0] - to[0], dy = from[1] - to[1];
        if (dx || dy) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 620, easing: OUT });
      }
      const lost = removed.filter(n => key(n) && was.has(key(n)) && !now.has(key(n)) && !gone.has(key(n)));
      if (lost.length > 12 || enter) return;
      for (const el of lost) {
        const [x, y, w] = was.get(key(el)); el.dataset.ghost = "1"; el.inert = true; el.setAttribute("aria-hidden", "true"); el.removeAttribute("id");
        el.querySelectorAll("[id]").forEach(e => e.removeAttribute("id")); el.querySelectorAll(".note-checkbox").forEach(e => e.remove());
        Object.assign(el.style, { position: "absolute", left: x + "px", top: y + "px", width: w + "px", margin: 0 }); box.append(el);
        el.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(.88)" }], { duration: 260, easing: "ease-in" }).finished.then(() => el.remove(), () => el.remove());
      }
    }).observe(box, { childList: true });
    // Opening a tab or a page counts as an entrance too.
    new ResizeObserver(() => {
      arrange(box); if (!enter && box.offsetWidth !== wide) { wide = box.offsetWidth; hold(); } old = measure();
      if (box.offsetWidth && !shown && !enter && !calm.matches) items().forEach((el, i) => appear(el, i, 0));
      shown = Boolean(box.offsetWidth);
    }).observe(box);
  }

  // Notes are as tall as what is in them and fill the columns like bricks. Long ones are folded.
  const opened = new Set(), sizes = new ResizeObserver(entries => new Set(entries.map(e => e.target.parentElement)).forEach(box => box && bricks(box)));
  const bricks = box => {
    const css = getComputedStyle(box); if (css.gridAutoRows !== "4px") return;
    const gap = parseFloat(css.columnGap) || 0; for (const el of box.children) if (!el.dataset.ghost) el.style.gridRowEnd = `span ${Math.ceil((el.offsetHeight + gap) / 4)}`;
  };
  function arrange(box) {
    if (!box.classList.contains("notes")) return;
    for (const el of box.children) {
      if (el.dataset.ghost || el.dataset.laid) continue;
      const text = el.querySelector(".note-text");
      if (text && !text.offsetWidth) continue;
      el.dataset.laid = "1"; sizes.observe(el);
      if (!text) continue;
      if (text.scrollHeight > 420) fold(el, text);
    }
    bricks(box);
  }
  function fold(el, text) {
    const id = el.id, more = make("button", "note-more link"); more.type = "button"; text.after(more);
    const set = open => { el.classList.toggle("is-folded", !open); more.textContent = open ? "Sbalit" : "Zobrazit celé"; more.setAttribute("aria-expanded", String(open)); };
    set(opened.has(id));
    more.addEventListener("click", () => {
      const open = !opened.has(id), from = text.offsetHeight; open ? opened.add(id) : opened.delete(id); set(open);
      if (!calm.matches) text.animate([{ height: from + "px" }, { height: text.offsetHeight + "px" }], { duration: 520, easing: OUT });
    });
  }
  for (const id of ["notesList", "examList", "qaList", "globalSearchResults", "searchStart", "quickDashboardGrid", "bakalariAlertsList"]) liveList($(id));

  // ---------- every delete asks first, right where it was clicked ----------
  const ask = make("div", "ask"); ask.popover = "auto"; ask.setAttribute("role", "alertdialog"); ask.setAttribute("aria-labelledby", "askTitle");
  ask.innerHTML = `<p id="askTitle"></p><div><button type="button" class="ask-no" autofocus>Nechat</button><button type="button" class="ask-yes">${window.moveIcon("trash")} Smazat</button></div>`;
  document.body.append(ask);
  let doomed = null;
  const besides = (pop, anchor, wide) => {
    const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight, up = wide ? innerHeight - r.bottom < h + 16 && r.top > h + 16 : r.top > h + 16;
    const x = Math.max(10, Math.min(innerWidth - w - 10, wide ? r.left : r.left + r.width / 2 - w / 2));
    pop.style.left = x + "px"; pop.style.top = Math.max(10, up ? r.top - h - 10 : Math.min(innerHeight - h - 10, r.bottom + 8)) + "px";
    pop.style.setProperty("--from", `${Math.max(18, Math.min(w - 18, r.left + r.width / 2 - x))}px ${up ? "100%" : "0%"}`); pop.classList.toggle("is-up", up);
  };
  document.addEventListener("click", event => {
    const button = event.target.closest?.('button[onclick*="window.delete"]');
    if (!button || button.dataset.sure || button.id) return;
    event.preventDefault(); event.stopImmediatePropagation();
    doomed = button; button.classList.add("is-asking");
    const what = button.getAttribute("aria-label") || button.title || ""; $("askTitle").textContent = (/^Smazat ./.test(what) ? what : "Opravdu smazat") + "?";
    ask.showPopover(); besides(ask, button);
  }, true);
  ask.addEventListener("toggle", event => { if (event.newState === "closed") document.querySelectorAll(".is-asking").forEach(b => b.classList.remove("is-asking")); });
  ask.querySelector(".ask-no").addEventListener("click", () => ask.hidePopover());
  ask.querySelector(".ask-yes").addEventListener("click", () => {
    const button = doomed, item = button?.closest(".note, .question, .exam, .change-item, [data-key]"); ask.hidePopover();
    if (!button?.isConnected) return;
    const go = () => { button.dataset.sure = "1"; button.click(); delete button.dataset.sure; };
    if (!item || calm.matches) return go();
    // The thing falls into the bin it was deleted with.
    const a = item.getBoundingClientRect(), b = button.getBoundingClientRect(), k = item.dataset.key || item.id; item.style.transformOrigin = `${b.left + b.width / 2 - a.left}px ${b.top + b.height / 2 - a.top}px`; if (k) gone.add(k);
    const fall = item.animate([{ transform: "none", opacity: 1 }, { transform: "scale(.96)", opacity: 1, offset: .25 }, { transform: "scale(.04) rotate(-10deg)", opacity: 0 }], { duration: 420, easing: "cubic-bezier(.5, 0, .75, .3)", fill: "forwards" });
    fall.finished.then(go); setTimeout(() => { fall.cancel(); gone.delete(k); }, 5000);
  });

  // ---------- crib toggle: the sheet flies to the crib button ----------
  const count = () => { const all = document.querySelectorAll(".note-checkbox"), label = document.querySelector(".tools-pick > span"); if (label) label.textContent = all.length ? `V taháku ${document.querySelectorAll(".note-checkbox:checked").length} z ${all.length}` : "Do taháku"; };
  window.unpicked = new Set();
  const picked = box => { box.checked ? window.unpicked.delete(+box.dataset.noteId) : window.unpicked.add(+box.dataset.noteId); };
  document.addEventListener("change", event => {
    const box = event.target; if (!box.matches?.(".note-checkbox")) return; picked(box); count();
    const to = document.querySelector('[onclick*="generateAICheatSheet"]'), a = box.closest("label").getBoundingClientRect(), b = to?.getBoundingClientRect();
    if (!box.checked || calm.matches || !b?.width) return;
    const sheet = make("i", "fly-sheet"), x = b.left + b.width / 2 - a.left - 14, y = Math.max(-60, b.top) + b.height / 2 - a.top - 18; Object.assign(sheet.style, { left: a.left + 14 + "px", top: a.top + "px" }); document.body.append(sheet);
    sheet.animate([{ transform: "scale(.3)", opacity: 0 }, { transform: `translate(${x * .25}px, ${y * .55 - 50}px) rotate(-14deg)`, opacity: 1, offset: .4 }, { transform: `translate(${x}px, ${y}px) rotate(10deg) scale(.35)`, opacity: .3 }], { duration: 720, easing: "cubic-bezier(.45, 0, .3, 1)" }).finished.then(() => { sheet.remove(); to.animate([{ scale: 1 }, { scale: 1.07 }, { scale: 1 }], { duration: 360, easing: "ease-out" }); });
  });
  const all = window.toggleAllNotes; window.toggleAllNotes = on => { all(on); document.querySelectorAll(".note-checkbox").forEach(picked); count(); };
  new MutationObserver(count).observe($("notesList"), { childList: true });

  // ---------- chat: the message rises out of the field it was written in ----------
  const chat = $("globalChatMessages"); let sent = null;
  window.sendBubble = text => {
    const field = $("globalChatInput").getBoundingClientRect(), before = chat.scrollTop, row = make("div", "flex flex-col items-end"); row.dataset.key = "sending";
    row.append(make("div", "max-w-[90%] rounded-2xl px-3 py-2 text-xs leading-relaxed break-words bg-red-600 text-white rounded-br-none is-sending", text));
    chat.querySelector(":scope > p")?.remove(); chat.append(row); chat.scrollTop = chat.scrollHeight; sent = text;
    const button = $("globalChatSendBtn"); button.classList.remove("is-sent"); void button.offsetWidth; button.classList.add("is-sent");
    if (!calm.matches) {
      const by = chat.scrollTop - before, bubble = row.firstChild, r = bubble.getBoundingClientRect();
      if (by) for (const el of chat.children) if (el !== row) el.animate([{ transform: `translateY(${by}px)` }, { transform: "none" }], { duration: 520, easing: OUT });
      bubble.style.transformOrigin = "0 0"; bubble.animate([{ transform: `translate(${field.left - r.left}px, ${field.top - r.top}px) scale(${field.width / r.width}, 1)`, opacity: .4 }, { transform: `translate(${(field.left - r.left) * .12}px, ${(field.top - r.top) * .3}px) scale(1.04, 1)`, opacity: 1, offset: .55 }, { transform: "none", opacity: 1 }], { duration: 520, easing: OUT });
    }
    return row;
  };
  liveList(chat, el => {
    const mine = el.classList.contains("items-end"), text = el.lastElementChild?.textContent.trim();
    if (el.dataset.key === "sending" || (mine && sent !== null && text === sent.trim() && (sent = null, true))) return null;
    el.style.transformOrigin = mine ? "100% 100%" : "0 100%"; return [{ opacity: 0, transform: "translateY(18px) scale(.8)" }, { opacity: 1, transform: "none" }];
  });

  // ---------- search: what you type grows letter by letter in the heading ----------
  const echo = $("searchEcho"), input = $("globalSearchInput");
  if (echo) {
    const idle = echo.textContent; let now = [];
    const spell = () => {
      const typed = input.value.replace(/\s+/g, " ").trimStart(), text = typed || idle, chars = [...text]; echo.classList.toggle("is-idle", !typed); echo.style.setProperty("--n", Math.max(8, chars.length));
      let same = 0; while (same < now.length && same < chars.length && now[same].textContent === chars[same]) same++;
      for (const [i, el] of now.slice(same).entries()) {
        if (calm.matches || now.length - same > 14) { el.remove(); continue; }
        const x = el.offsetLeft, y = el.offsetTop; Object.assign(el.style, { position: "absolute", left: x + "px", top: y + "px" });
        el.animate([{ opacity: 1 }, { opacity: 0, transform: `translateY(${50 + i * 6}px) rotate(${i % 2 ? 18 : -18}deg)` }], { duration: 280, easing: "ease-in" }).finished.then(() => el.remove());
      }
      now = now.slice(0, same);
      chars.slice(same).forEach((ch, i) => { const el = make("span", "", ch); echo.append(el); now.push(el); if (!calm.matches) el.animate([{ opacity: 0, transform: "translateY(-.5em) scale(.4) rotate(-12deg)" }, { opacity: 1, transform: "none" }], { duration: 420, delay: Math.min(i, 12) * 24, easing: SPRING, fill: "backwards" }); });
    };
    echo.textContent = ""; spell(); input.addEventListener("input", spell); const clear = window.clearGlobalSearch; window.clearGlobalSearch = () => { clear(); spell(); };
    // Opened from a link, the words are already in the field.
    new MutationObserver(() => { if ((input.value.trim() || idle) !== now.map(e => e.textContent).join("").trim()) spell(); }).observe($("globalSearchSummary"), { childList: true });
  }

  // ---------- dropdowns: the browser's select stays underneath and holds the value ----------
  document.querySelectorAll("select:not([aria-hidden])").forEach((select, n) => {
    const box = make("span", "pick"), button = make("button", "pick-btn"), label = make("span", "pick-label"), list = make("div", "pick-list"), name = select.labels?.[0], id = select.id || "pick" + n;
    button.type = "button"; button.id = id + "Pick"; button.setAttribute("aria-haspopup", "listbox"); button.setAttribute("aria-expanded", "false"); button.setAttribute("role", "combobox"); button.setAttribute("aria-controls", id + "List");
    label.setAttribute("aria-live", "off"); const arrow = make("i", "icon-chevron-down ui-icon"); arrow.setAttribute("aria-hidden", "true"); button.append(label, arrow);
    list.id = id + "List"; list.popover = "manual"; list.setAttribute("role", "listbox"); const title = select.getAttribute("aria-label") || [...(name?.childNodes || [])].filter(x => x.nodeType === 3 || x.nodeType === 1 && !x.contains(select)).map(x => x.textContent).join(" ").trim(); if (title) { button.setAttribute("aria-label", title); list.setAttribute("aria-label", title); }
    select.before(box); box.append(select, button); (select.closest("dialog") || document.body).append(list); select.tabIndex = -1; select.setAttribute("aria-hidden", "true");
    let at = 0, typed = "", wait = 0; const open = () => list.matches(":popover-open");
    const sync = () => {
      const text = select.selectedOptions[0]?.textContent.trim() || ""; if (text === label.textContent) return;
      const first = !label.textContent; label.textContent = text; if (title) button.setAttribute("aria-label", `${title}: ${text}`); if (!first && !calm.matches && box.offsetWidth) label.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 320, easing: OUT });
    };
    const mark = (i, scroll) => { at = Math.max(0, Math.min(select.options.length - 1, i)); [...list.children].forEach((el, k) => el.classList.toggle("is-at", k === at)); const el = list.children[at]; if (el) { button.setAttribute("aria-activedescendant", el.id); if (scroll) el.scrollIntoView({ block: "nearest" }); } };
    const show = () => {
      if (open() || select.disabled) return; list.replaceChildren(...[...select.options].map((o, i) => { const el = make("div", "pick-option", o.textContent.trim()); el.id = `${list.id}-${i}`; el.setAttribute("role", "option"); el.setAttribute("aria-selected", String(o.selected)); el.style.setProperty("--i", Math.min(i, 10)); return el; }));
      list.style.minWidth = button.offsetWidth + "px"; list.showPopover(); besides(list, button, true); button.setAttribute("aria-expanded", "true"); mark(select.selectedIndex, true);
    };
    const hide = () => { if (open()) list.hidePopover(); button.setAttribute("aria-expanded", "false"); button.removeAttribute("aria-activedescendant"); };
    const choose = i => { hide(); if (i === select.selectedIndex || !select.options[i]) return; select.selectedIndex = i; for (const type of ["input", "change"]) select.dispatchEvent(new Event(type, { bubbles: true })); sync(); };
    button.addEventListener("click", () => open() ? hide() : show());
    button.addEventListener("blur", hide); list.addEventListener("pointerdown", event => event.preventDefault());
    list.addEventListener("click", event => { const i = [...list.children].indexOf(event.target.closest(".pick-option")); if (i >= 0) choose(i); });
    list.addEventListener("pointermove", event => { const i = [...list.children].indexOf(event.target.closest(".pick-option")); if (i >= 0 && i !== at) mark(i); });
    button.addEventListener("keydown", event => {
      const step = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: 1e4 }[event.key];
      if (event.key === "Escape" && open()) { event.preventDefault(); event.stopPropagation(); hide(); }
      else if (step !== undefined) { event.preventDefault(); open() ? mark(step, true) : show(); }
      else if ((event.key === "Enter" || event.key === " ") && open()) { event.preventDefault(); choose(at); }
      else if (event.key.length === 1 && event.key !== " ") { typed += event.key.toLowerCase(); clearTimeout(wait); wait = setTimeout(() => typed = "", 700); const i = [...select.options].findIndex(o => o.textContent.trim().toLowerCase().startsWith(typed)); if (i >= 0) { show(); mark(i, true); } }
    });
    // The app sets values itself too: keep the label in step.
    select.addEventListener("focus", () => button.focus()); select.addEventListener("change", sync); select.form?.addEventListener("reset", () => setTimeout(sync));
    for (const prop of ["value", "selectedIndex"]) { const own = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, prop); Object.defineProperty(select, prop, { configurable: true, get() { return own.get.call(this); }, set(v) { own.set.call(this, v); sync(); } }); }
    new MutationObserver(sync).observe(select, { childList: true, subtree: true }); for (const type of ["scroll", "resize"]) addEventListener(type, event => { if (event.target !== list) hide(); }, { capture: true, passive: true }); sync();
  });

  // ---------- dates: our own calendar, the browser's field stays underneath and holds the value ----------
  document.querySelectorAll('input[type="date"]').forEach(input => {
    const box = make("span", "pick pick-date"), button = make("button", "pick-btn"), label = make("span", "pick-label"), icon = make("i", "icon-calendar-days ui-icon"), cal = make("div", "cal"), title = input.labels?.[0]?.textContent.trim() || "Datum";
    const subject = () => String(input.id === "alertDate" ? $("alertSubject").value : activeSubject || ""), say = (date, options) => new Intl.DateTimeFormat("cs-CZ", options).format(date), at = text => new Date(text + "T12:00"), plus = (date, n) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + n, 12);
    const taught = date => { const code = openableSubject(subject()); return Boolean(code) && getScheduledLessons(date).some(lesson => openableSubject(lesson.code) === code); };
    button.type = "button"; button.id = input.id + "Pick"; button.setAttribute("aria-haspopup", "dialog"); button.setAttribute("aria-expanded", "false"); icon.setAttribute("aria-hidden", "true"); button.append(label, icon);
    cal.popover = "manual"; cal.setAttribute("role", "dialog"); cal.setAttribute("aria-label", title + ", kalendář");
    cal.innerHTML = `<div class="cal-head"><b aria-live="polite"></b><button type="button" data-by="-1" aria-label="Předchozí měsíc"><i class="icon-chevron-left ui-icon" aria-hidden="true"></i></button><button type="button" data-by="1" aria-label="Další měsíc"><i class="icon-chevron-right ui-icon" aria-hidden="true"></i></button></div><div class="cal-week" aria-hidden="true">${["po", "út", "st", "čt", "pá", "so", "ne"].map(day => `<span>${day}</span>`).join("")}</div><div class="cal-view"></div><div class="cal-quick"></div><p class="cal-note"></p>`;
    input.before(box); box.append(input, button); (input.closest("dialog") || document.body).append(cal); input.tabIndex = -1; input.setAttribute("aria-hidden", "true");
    const [head, , view, quick, note] = cal.children; let shown = new Date(), focus = new Date(); const open = () => cal.matches(":popover-open");
    const sync = () => {
      const text = input.value ? say(at(input.value), { weekday: "long", day: "numeric", month: "long" }) : "Vyber den"; if (text === label.textContent) return;
      const first = !label.textContent; label.textContent = text; label.classList.toggle("is-empty", !input.value); button.setAttribute("aria-label", `${title}: ${text}`);
      if (!first && !calm.matches && box.offsetWidth) label.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 320, easing: OUT });
    };
    const draw = way => {
      const start = new Date(shown.getFullYear(), shown.getMonth(), 1, 12), monday = plus(start, -((start.getDay() + 6) % 7)), today = isoDateString(new Date()), page = make("div", "cal-days"), old = view.lastElementChild;
      head.firstChild.textContent = say(start, { month: "long", year: "numeric" });
      for (let i = 0; i < 42; i += 1) {
        const date = plus(monday, i), key = isoDateString(date), day = make("button", "", String(date.getDate())), tests = state.exams.filter(exam => isInActiveClass(exam) && exam.date === key), lesson = taught(date); day.type = "button"; day.dataset.day = key; day.style.setProperty("--x", i % 7); day.style.setProperty("--y", Math.floor(i / 7));
        for (const [name, on] of [["is-out", date.getMonth() !== start.getMonth()], ["is-past", key < today], ["is-today", key === today], ["has-lesson", lesson], ["has-test", tests.length > 0]]) day.classList.toggle(name, on);
        day.setAttribute("aria-pressed", String(key === input.value)); day.tabIndex = key === isoDateString(focus) ? 0 : -1;
        day.setAttribute("aria-label", [say(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" }), lesson && `máš ${subject()}`, tests.length && `test ${tests.map(exam => exam.subject).join(", ")}`].filter(Boolean).join(", ")); page.append(day);
      }
      view.append(page); if (!old) return;
      if (!way || calm.matches) return old.remove();
      old.inert = true; old.animate([{ transform: "none", opacity: 1 }, { transform: `translateX(${way * -100}%)`, opacity: 0 }], { duration: 420, easing: OUT, fill: "forwards" }).finished.then(() => old.remove());
      page.animate([{ transform: `translateX(${way * 100}%)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, easing: OUT });
      head.firstChild.animate([{ transform: `translateX(${way * 24}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, easing: OUT });
    };
    const go = (date, take) => { const way = Math.sign((date.getFullYear() - shown.getFullYear()) * 12 + date.getMonth() - shown.getMonth()); focus = date; shown = date; draw(way); if (take) view.lastElementChild.querySelector('[tabindex="0"]')?.focus({ preventScroll: true }); };
    const show = () => {
      if (open()) return; const today = new Date(); focus = shown = input.value ? at(input.value) : plus(today, 0); view.replaceChildren(); draw(0);
      const days = [["Dnes", today], ["Zítra", plus(today, 1)]], next = Array.from({ length: 28 }, (_, i) => plus(today, i + 1)).filter(taught).slice(0, 2); for (const date of next) days.push([`${subject()} ${say(date, { weekday: "short", day: "numeric", month: "numeric" })}`, date]);
      quick.replaceChildren(...days.map(([text, date]) => { const chip = make("button", "", text); chip.type = "button"; chip.dataset.day = isoDateString(date); return chip; })); note.textContent = next.length ? `Podtržené dny mají v rozvrhu ${subject()}. Tečka znamená, že už je ten den test.` : "Tečka znamená, že už je ten den test.";
      cal.showPopover(); besides(cal, button, true); button.setAttribute("aria-expanded", "true"); view.querySelector('[tabindex="0"]')?.focus({ preventScroll: true });
    };
    const hide = back => { if (!open()) return; cal.hidePopover(); button.setAttribute("aria-expanded", "false"); if (back) button.focus({ preventScroll: true }); };
    button.addEventListener("click", () => open() ? hide() : show());
    cal.addEventListener("click", event => {
      const step = event.target.closest("[data-by]"), day = event.target.closest("[data-day]");
      if (step) go(new Date(shown.getFullYear(), shown.getMonth() + Number(step.dataset.by), 1, 12));
      if (!day) return; input.value = day.dataset.day; for (const type of ["input", "change"]) input.dispatchEvent(new Event(type, { bubbles: true }));
      if (at(day.dataset.day).getMonth() !== shown.getMonth()) go(at(day.dataset.day)); else view.querySelectorAll("[data-day]").forEach(el => el.setAttribute("aria-pressed", String(el.dataset.day === input.value)));
      setTimeout(() => hide(true), calm.matches ? 0 : 260);
    });
    cal.addEventListener("keydown", event => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); return hide(true); }
      if (!event.target.closest(".cal-days")) return; const week = (focus.getDay() + 6) % 7, days = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -week, End: 6 - week }[event.key], months = { PageUp: -1, PageDown: 1 }[event.key]; if (days === undefined && !months) return;
      event.preventDefault(); go(months ? new Date(focus.getFullYear(), focus.getMonth() + months, Math.min(focus.getDate(), 28), 12) : plus(focus, days), true);
    });
    addEventListener("pointerdown", event => { if (!cal.contains(event.target) && !box.contains(event.target)) hide(); }, true);
    cal.addEventListener("focusout", event => { if (event.relatedTarget && !cal.contains(event.relatedTarget) && !box.contains(event.relatedTarget)) hide(); });
    // While the page moves, the calendar stays with its field; it closes when the field leaves the window.
    for (const type of ["scroll", "resize"]) addEventListener(type, event => { if (!open() || cal.contains(event.target)) return; const at = button.getBoundingClientRect(); if (at.bottom < 0 || at.top > innerHeight) hide(); else besides(cal, button, true); }, { capture: true, passive: true });
    input.addEventListener("focus", () => button.focus()); input.addEventListener("change", sync); input.form?.addEventListener("reset", () => setTimeout(sync));
    input.addEventListener("invalid", event => { if (input.form?.querySelector(":invalid") === input) { event.preventDefault(); button.scrollIntoView({ block: "nearest" }); show(); } });
    const own = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value"); Object.defineProperty(input, "value", { configurable: true, get() { return own.get.call(this); }, set(v) { own.set.call(this, v); sync(); } }); sync();
  });

  // ---------- hover: buttons fill from the point where the pointer came in, big tiles are lit where it is ----------
  const aim = (el, event) => { const r = el.getBoundingClientRect(), x = event.clientX - r.left, y = event.clientY - r.top; el.style.setProperty("--mx", x + "px"); el.style.setProperty("--my", y + "px"); el.style.setProperty("--px", (x / r.width - .5).toFixed(3)); el.style.setProperty("--py", (y / r.height - .5).toFixed(3)); };
  document.addEventListener("pointerover", event => { const el = event.target.closest?.(".btn"); if (el && !el.contains(event.relatedTarget)) aim(el, event); });
  document.addEventListener("pointermove", event => { if (event.pointerType === "touch" || event.buttons) return; const el = event.target.closest?.(".lit, .note"); if (el) aim(el, event); }, { passive: true });
})();
