// Timetable: one day is open, a click on another day opens that one. The shared script draws a plain table, this dresses it
// and keeps an eye on the clock: which lesson is on, how much of it is left, what comes next.
document.addEventListener("DOMContentLoaded", () => {
  const grid = document.getElementById("timetableGrid"), names = { Po: "Pondělí", "Út": "Úterý", St: "Středa", "Čt": "Čtvrtek", "Pá": "Pátek" }; let open = -1, drawn = "";
  const box = document.createElement("section"); box.id = "timetableNow"; box.className = "right-now"; box.setAttribute("aria-label", "Právě teď"); grid.before(box);
  const line = document.createElement("i"); line.className = "now-line"; line.setAttribute("aria-hidden", "true");

  function clock() {
    const now = new Date(), minutes = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60, today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const lessons = getScheduledLessons(today).filter(lesson => !lesson.cancelled), current = lessons.find(lesson => minutes >= lesson.start && minutes < lesson.end); let next = lessons.find(lesson => lesson.start > minutes);
    for (let n = 1; !next && n < 8; n += 1) next = getScheduledLessons(new Date(today.getFullYear(), today.getMonth(), today.getDate() + n)).find(lesson => !lesson.cancelled);
    return { minutes, today, lessons, current, next };
  }
  const open_ = lesson => `<button type="button" onclick="window.selectSubject(${jsArg(lesson.code)})">${escapeHtml(getSubjectInfo(lesson.code).name)}</button>`, room = lesson => String(lesson.room || getSubjectInfo(lesson.code).room || "").trim();
  const left = minutes => { const n = Math.max(1, Math.ceil(minutes)); return n < 60 ? `<b>${n}</b> min` : `<b>${Math.floor(n / 60)}</b> h${n % 60 ? ` <b>${n % 60}</b> min` : ""}`; };

  function tell() {
    const { minutes, today, lessons, current, next } = clock(), when = next && formatLessonDate(next.date, today), started = lessons.some(lesson => lesson.end <= minutes);
    // A break between two lessons counts down to the next one.
    const pause = !current && next && when === "Dnes", shown = current || next, before = pause && [...lessons].reverse().find(lesson => lesson.end <= minutes);
    const done = current ? (minutes - current.start) / (current.end - current.start) : before ? (minutes - before.end) / (next.start - before.end) : 0;
    const html = !shown ? "" : `<p class="right-now-what"><span>${current ? "Teď" : pause ? started ? "Přestávka, pak" : "Začíná se" : `${started ? "Dnes už nic. " : ""}${when}`}</span>${open_(shown)}<small>${[`${shown.period}. hodina`, room(shown), current ? `do ${formatLessonTime(shown.end)}` : `od ${formatLessonTime(shown.start)}`].filter(Boolean).map(escapeHtml).join(", ")}</small></p>
      ${current || pause ? `<p class="right-now-left">${left((current ? current.end : next.start) - minutes)}<small>${current ? "do konce" : "do začátku"}</small></p>` : ""}
      ${current && next ? `<p class="right-now-next"><span>Pak</span>${open_(next)}<small>${when === "Dnes" ? "" : when.toLowerCase() + " "}v ${formatLessonTime(next.start)}${room(next) ? ", " + escapeHtml(room(next)) : ""}</small></p>` : ""}`;
    if (box.dataset.html !== html) { box.dataset.html = html; box.innerHTML = html; }
    box.hidden = !shown; box.classList.toggle("is-on", Boolean(current)); box.classList.toggle("has-bar", Boolean(current || before)); box.style.setProperty("--done", done.toFixed(4));

    // The lesson that is on fills up; when another one starts, the table is drawn again.
    const key = `${isoDateString(today)} ${current ? current.period : 0}`; if (drawn && drawn !== key) { drawn = key; return renderTimetable(); } drawn = key;
    const cell = grid.querySelector(".timetable-cell.is-now"); if (cell && current) { cell.style.setProperty("--done", done.toFixed(4)); let small = cell.querySelector(".cell-left"); if (!small) { small = document.createElement("em"); small.className = "cell-left"; small.setAttribute("aria-hidden", "true"); cell.append(small); } const text = `ještě ${Math.max(1, Math.ceil(current.end - minutes))} min`; if (small.textContent !== text) small.textContent = text; }
    // The line at this minute, across the whole week.
    const heads = [...grid.querySelectorAll("thead th")], times = PERIOD_TIMES.map(period => period.match(/(\d+):(\d+)-(\d+):(\d+)/).slice(1).map(Number)).map(([a, b, c, d]) => [a * 60 + b, c * 60 + d]), i = times.findLastIndex(([from]) => minutes >= from), head = heads[i + 1];
    line.hidden = !lessons.length || i < 0 || !head || head.hidden || (minutes > times[i][1] && (!heads[i + 2] || heads[i + 2].hidden)); if (!line.hidden) line.style.left = head.offsetLeft + head.offsetWidth * Math.min(1, (minutes - times[i][0]) / (times[i][1] - times[i][0])) + "px";
    heads.forEach((el, k) => el.classList.toggle("is-now", Boolean(current) && k === current.period));
  }

  const show = (at, moved) => {
    open = at; const table = grid.querySelector("table");
    table.querySelectorAll("tbody tr").forEach((row, i) => { row.classList.toggle("is-open", i === at); row.querySelector("th button").setAttribute("aria-pressed", String(i === at)); table.style.setProperty(`--w${i + 1}`, i === at ? "var(--big)" : "1fr"); });
    table.classList.toggle("has-moved", Boolean(moved));
  };
  function dress() {
    const table = grid.querySelector("table"); if (!table) return tell();
    const rows = [...table.querySelectorAll("tbody tr")], used = Math.max(...rows.flatMap(row => [...row.cells].map((cell, i) => cell.matches("td:not(.is-free)") ? i : 0)));
    table.style.setProperty("--rows", used);
    [table.tHead.rows[0], ...rows].forEach((row, r) => { row.style.setProperty("--c", r + 1); [...row.cells].forEach((cell, i) => { cell.style.setProperty("--r", i + 1); cell.style.setProperty("--n", i); cell.hidden = i > used; }); });
    rows.forEach((row, i) => {
      const head = row.cells[0], button = document.createElement("button"), day = head.querySelector("b"); button.type = "button"; button.append(...head.childNodes); head.append(button);
      const long = document.createElement("b"); long.className = "day-long"; long.textContent = names[day.textContent] || day.textContent; day.className = "day-short"; day.setAttribute("aria-hidden", "true"); day.after(long);
      button.addEventListener("click", () => show(i, true));
      // Two or three lessons of one subject in a row read as one block.
      const cells = [...row.cells].map(cell => cell.querySelector(".timetable-cell")), code = cell => cell?.querySelector("b").textContent;
      cells.forEach((cell, n) => { if (!cell) return; cell.classList.toggle("joins-next", code(cell) === code(cells[n + 1])); cell.classList.toggle("joins-prev", n > 1 && code(cell) === code(cells[n - 1])); });
    });
    table.tHead.append(line);
    const today = rows.findIndex(row => row.classList.contains("is-today")); show(open < 0 ? Math.max(0, today) : Math.min(open, rows.length - 1)); tell();
  }
  new MutationObserver(dress).observe(grid, { childList: true }); new ResizeObserver(() => tell()).observe(grid); setInterval(tell, 5000); dress();
});
