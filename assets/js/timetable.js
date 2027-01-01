
    // ============================================================================
    // ROZVRH SE ZMĚNAMI (suplování, odpadlé hodiny, změny učeben)
    // ============================================================================
    function isoDateString(date) {
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    }

    function getWeekDayDates() {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const monday = new Date(today);
      // V sobotu a v neděli už zajímá každého příští týden.
      monday.setDate(today.getDate() - ((today.getDay() + 6) % 7) + (today.getDay() % 6 ? 0 : 7));
      const dates = {};
      ["Po", "Út", "St", "Čt", "Pá"].forEach((day, index) => {
        const date = new Date(monday);
        date.setDate(monday.getDate() + index);
        dates[day] = date;
      });
      return dates;
    }

    function getDayAlerts(dayDate, subjectCode) {
      const dateStr = isoDateString(dayDate);
      const alerts = state.alerts.filter(alert =>
        isInActiveClass(alert) && alert.alert_date === dateStr && String(alert.subject || "") === subjectCode
      );
      return {
        cancelled: alerts.find(alert => alert.alert_type === "odpadlo") || null,
        room: alerts.find(alert => alert.alert_type === "zmena_mistnosti") || null,
        substitute: alerts.find(alert => alert.alert_type === "suplovani") || null
      };
    }

    function syncGroupSelect() {
      const select = document.getElementById("activeGroupSelect");
      if (!select) return;
      const available = groupsForClass(activeClass);
      const wanted = available.includes(activeGroup) ? activeGroup : available[0];
      const signature = available.join(",");
      if (select.dataset.groups !== signature) {
        select.innerHTML = available.map(group => `<option value="${group}">${group}</option>`).join("");
        select.dataset.groups = signature;
      }
      select.value = wanted;
    }

    const TIMETABLE_CHANGE_LABELS = {
      suplovani: "Suplování",
      odpadlo: "Odpadá",
      zmena_mistnosti: "Změna učebny",
      volno: "Volno"
    };
    const TIMETABLE_CELL_LABELS = {
      suplovani: "Suplování",
      odpadlo: "Odpadá",
      zmena_mistnosti: "Změna učebny"
    };

    function collectWeekChanges(classCode, group) {
      const week = shownActualWeek();
      const byGroup = week && actualByGroup(week.changes, classCode, group);
      if (!byGroup) return [];
      const items = [];
      Object.entries(byGroup).forEach(([day, slots]) => {
        // Prázdniny a svátky jsou jeden řádek, ne sedm odpadlých hodin.
        const changes = Object.values(slots || {}), lessons = (getTimetable(classCode, group, null)[day] || []).filter(Boolean).length;
        if (changes.length > 1 && changes.length === lessons && changes.every(change => change.kind === "odpadlo")) {
          const reason = changes.map(change => change.info).find(info => info && !info.startsWith("Odpadá"));
          items.push({ day, slot: 0, kind: "volno", from: "", to: "", info: reason || "Celý den odpadá." });
          return;
        }
        Object.entries(slots || {}).forEach(([index, change]) => {
          items.push({ day, slot: Number(index) + 1, ...change });
        });
      });
      return items;
    }

    function renderTimetableChanges(alerts, weekChanges) {
      const box = document.getElementById("timetableChangesList");
      if (!box) return;
      const school = weekChanges || [];
      if (!alerts.length && !school.length) {
        box.innerHTML = `<p class="timetable-changes-empty">Tento týden nejsou nahlášené žádné změny rozvrhu.</p>`;
        return;
      }
      const week = shownActualWeek(), weekLabel = week && week.weekLabel ? ` · ${week.weekLabel}` : "";
      const schoolHtml = school.map(change => `
        <div class="timetable-change ${["odpadlo", "volno"].includes(change.kind) ? "is-cancelled" : change.kind === "zmena_mistnosti" ? "is-room" : "is-sub"}">
          <strong>${TIMETABLE_CHANGE_LABELS[change.kind] || "Změna"}</strong>
          ${change.kind === "volno" ? "" : `<span class="font-semibold">${escapeHtml(change.to ? `${change.from} → ${change.to}` : change.from)}</span>`}
          <span class="opacity-70">${escapeHtml(change.day)}${change.slot ? ` · ${change.slot}. hodina` : ""}</span>
          <span class="timetable-change-info">${escapeHtml(change.info)}</span>
        </div>
      `).join("");
      box.innerHTML = `<div class="timetable-changes-title">Změny tento týden · ${escapeHtml(activeClass)}${escapeHtml(weekLabel)}</div>` + schoolHtml + alerts.map(alert => `
        <div class="timetable-change ${alert.alert_type === "odpadlo" ? "is-cancelled" : alert.alert_type === "zmena_mistnosti" ? "is-room" : "is-sub"}">
          <strong>${TIMETABLE_CHANGE_LABELS[alert.alert_type] || "Změna"}</strong>
          <span class="font-semibold">${escapeHtml(alert.subject)}</span>
          <span class="opacity-70">${escapeHtml(new Date(alert.alert_date + "T12:00").toLocaleDateString("cs-CZ", { weekday: "short", day: "numeric", month: "numeric" }))}</span>
          <span class="timetable-change-info">${escapeHtml(alert.lesson_info)}</span>
        </div>
      `).join("");
    }

    // Rozvrh jako soubor .ics – jde vložit do Google/Apple/Outlook kalendáře.
    const ICS_DAY_CODES = { "Po": "MO", "Út": "TU", "St": "WE", "Čt": "TH", "Pá": "FR" };
    const ICS_DAY_OFFSET = { "Po": 0, "Út": 1, "St": 2, "Čt": 3, "Pá": 4 };
    const ICS_TIMEZONE = [
      "BEGIN:VTIMEZONE",
      "TZID:Europe/Prague",
      "BEGIN:DAYLIGHT",
      "TZOFFSETFROM:+0100",
      "TZOFFSETTO:+0200",
      "TZNAME:CEST",
      "DTSTART:19700329T020000",
      "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
      "END:DAYLIGHT",
      "BEGIN:STANDARD",
      "TZOFFSETFROM:+0200",
      "TZOFFSETTO:+0100",
      "TZNAME:CET",
      "DTSTART:19701025T030000",
      "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
      "END:STANDARD",
      "END:VTIMEZONE"
    ];

    function icsEscape(value) {
      return String(value || "").replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
    }

    function icsDate(date) {
      const pad = n => String(n).padStart(2, "0");
      return String(date.getFullYear()) + pad(date.getMonth() + 1) + pad(date.getDate());
    }

    window.exportTimetableIcs = function() {
      const timetable = getTimetable(activeClass, activeGroup);
      const lessons = [];
      Object.entries(timetable).forEach(([day, slots]) => {
        if (!ICS_DAY_CODES[day] || !Array.isArray(slots)) return;
        slots.forEach((code, index) => {
          if (!code) return;
          const match = PERIOD_TIMES[index]?.match(/\((\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})\)/);
          if (!match) return;
          const subj = getSubjectInfo(code);
          lessons.push({ day, code, index, match, subj });
        });
      });
      if (!lessons.length) { alert("Rozvrh pro " + activeClass + " · " + activeGroup + " zatím není vyplněný."); return; }

      // Nejbližší pondělí jako začátek opakování.
      const monday = new Date();
      monday.setHours(0, 0, 0, 0);
      const offsetToMonday = (8 - monday.getDay()) % 7;
      monday.setDate(monday.getDate() + offsetToMonday);

      const pad = n => String(n).padStart(2, "0");
      const lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//StudyHub//Rozvrh//CS",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "X-WR-CALNAME:" + icsEscape("StudyHub " + activeClass + " · " + activeGroup),
        "X-WR-TIMEZONE:Europe/Prague",
        ...ICS_TIMEZONE
      ];

      lessons.forEach(lesson => {
        const [sh, sm, eh, em] = [lesson.match[1], lesson.match[2], lesson.match[3], lesson.match[4]].map(v => parseInt(v, 10));
        const dayDate = new Date(monday.getTime() + ICS_DAY_OFFSET[lesson.day] * 86400000);
        const start = icsDate(dayDate) + "T" + pad(sh) + pad(sm) + "00";
        const end = icsDate(dayDate) + "T" + pad(eh) + pad(em) + "00";
        const name = lesson.subj ? lesson.subj.name : lesson.code;
        const details = [];
        if (lesson.subj && lesson.subj.teacher) details.push("Vyučující: " + lesson.subj.teacher);
        details.push("Změny rozvrhu najdeš v aplikaci StudyHub.");
        lines.push(
          "BEGIN:VEVENT",
          "UID:studyhub-" + activeClass + "-" + activeGroup + "-" + lesson.day + "-" + (lesson.index + 1) + "@studyhub.work",
          "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z",
          "DTSTART;TZID=Europe/Prague:" + start,
          "DTEND;TZID=Europe/Prague:" + end,
          "RRULE:FREQ=WEEKLY;BYDAY=" + ICS_DAY_CODES[lesson.day] + ";UNTIL=20270630T215959Z",
          "SUMMARY:" + icsEscape(lesson.code + " · " + name),
          lesson.subj && lesson.subj.room ? "LOCATION:" + icsEscape(lesson.subj.room) : "",
          "DESCRIPTION:" + icsEscape(details.join(" · ")),
          "END:VEVENT"
        );
      });
      lines.push("END:VCALENDAR");

      const blob = new Blob([lines.filter(Boolean).join("\r\n") + "\r\n"], { type: "text/calendar;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "rozvrh-" + activeClass + "-" + activeGroup + ".ics";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    // Rozvrhy se stahují ze serveru (/api/rozvrhy), protože Bakaláři nedovolují
    // přímé načtení z prohlížeče. Statický snapshot v assets/timetables.js
    // zůstává jako záloha pro offline režim.
    let timetableRefreshTimer = null;
    let timetableRefreshedAt = 0;
    async function refreshSchoolTimetables() {
      if (!navigator.onLine) return;
      timetableRefreshedAt = Date.now();
      try {
        const response = await fetch("/api/rozvrhy", { cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json();
        if (!data || !data.ok || !data.schedules) return;
        Object.keys(data.schedules).forEach(code => { SCHEDULES[code] = data.schedules[code]; });
        if (data.subjectNames) Object.assign(SUBJECT_NAMES, data.subjectNames);
        if (data.actual && (data.actual.weekStart || (data.actual.next && data.actual.next.weekStart))) ACTUAL_TIMETABLES = data.actual;
        renderTimetable();
        renderAll();
      } catch (error) {
        // Offline nebo výpadek Bakalářů – zůstává poslední známý rozvrh.
      }
    }

    function renderTimetable() {
      const grid = document.getElementById("timetableGrid");
      if (!grid) return;
      const timetable = getTimetable(activeClass, activeGroup);
      const weekDates = getWeekDayDates();
      const weekChanges = collectWeekChanges(activeClass, activeGroup);
      const hasAnyLesson = Object.values(timetable).some(slots => Array.isArray(slots) && slots.some(Boolean));

      syncGroupSelect();

      if (!hasAnyLesson) {
        const emptyHint = `Rozvrh pro ${escapeHtml(activeClass)} · ${activeGroup} zatím není vyplněný.`;
        grid.innerHTML = `<p class="timetable-empty">${emptyHint}</p>`;
        renderTimetableChanges([], weekChanges);
        return;
      }

      let html = `<table><caption class="sr-only">Týdenní rozvrh třídy ${escapeHtml(activeClass)}, skupina ${activeGroup}</caption><thead><tr><th scope="col"><span class="sr-only">Den</span></th>`;
      const now = new Date();
      const nowMinutes = now.getHours() * 60 + now.getMinutes();
      const times = PERIOD_TIMES.map(period => period.match(/\((.+)-(.+)\)/).slice(1));
      const minutes = time => Number(time.split(":")[0]) * 60 + Number(time.split(":")[1]);
      PERIOD_TIMES.forEach(period => { html += `<th scope="col"><b>${parseInt(period, 10)}</b> <span>${period.match(/\((.+)\)/)[1].replace("-", "–")}</span></th>`; });
      html += `</tr></thead><tbody>`;
      Object.entries(timetable).forEach(([day, slots]) => {
        const dayDate = weekDates[day];
        const isToday = Boolean(dayDate) && isoDateString(dayDate) === isoDateString(now);
        html += `<tr${isToday ? ' class="is-today"' : ""}><th scope="row"><b>${day}</b>${dayDate ? ` <span>${dayDate.getDate()}. ${dayDate.getMonth() + 1}.</span>` : ""}</th>`;
        slots.forEach((code, index) => {
          // Změna rozvrhu pro aktuální týden (suplování / odpadá / změna učebny).
          const weekChange = getActualChange(activeClass, activeGroup, day, index);
          const cancelledCode = weekChange && weekChange.kind === "odpadlo" ? String(weekChange.from || "") : "";
          const cellCode = code || cancelledCode;
          if (!cellCode) {
            html += `<td class="is-free"></td>`;
            return;
          }
          const detail = getActualDetail(activeClass, activeGroup, day, index);
          const subj = getSubjectInfo(cellCode);
          const subjectName = subj ? subj.name : cellCode;
          const baseRoom = detail && detail[1] ? detail[1] : subj ? subj.room : "";
          const changes = dayDate ? getDayAlerts(dayDate, cellCode) : { cancelled: null, room: null, substitute: null };
          const room = changes.room ? changes.room.lesson_info : baseRoom;
          const teacher = detail && detail[0] ? detail[0] : subj ? subj.teacher : "";
          const changeLabel = weekChange ? TIMETABLE_CELL_LABELS[weekChange.kind] || "Změna" : "";
          const weekFlag = weekChange
            ? `<span class="timetable-flag ${weekChange.kind === "odpadlo" ? "is-cancelled" : weekChange.kind === "zmena_mistnosti" ? "is-room" : "is-sub"}">${escapeHtml(changeLabel)}</span>`
            : "";
          const flags = [
            weekFlag,
            changes.cancelled ? `<span class="timetable-flag is-cancelled">${escapeHtml(changes.cancelled.lesson_info)}</span>` : "",
            changes.room ? `<span class="timetable-flag is-room">${escapeHtml(changes.room.lesson_info)}</span>` : "",
            changes.substitute ? `<span class="timetable-flag is-sub">${escapeHtml(changes.substitute.lesson_info)}</span>` : ""
          ].filter(Boolean).join("");
          const isCancelled = (weekChange && weekChange.kind === "odpadlo") || changes.cancelled;
          const cellClasses = ["timetable-cell", isCancelled ? "is-cancelled" : "", flags ? "has-change" : "", isToday && nowMinutes >= minutes(times[index][0]) && nowMinutes < minutes(times[index][1]) ? "is-now" : ""].filter(Boolean).join(" ");
          const tooltip = weekChange ? weekChange.info : changes.cancelled ? changes.cancelled.lesson_info : changes.room ? changes.room.lesson_info : changes.substitute ? changes.substitute.lesson_info : `${subjectName}${room ? " · učebna " + room : ""}`;
          html += `<td data-time="${times[index][0]}"><button type="button" class="${cellClasses}" title="${escapeHtml(tooltip)}" aria-label="${escapeHtml(day)}, ${index + 1}. hodina, ${escapeHtml(subjectName)}${room ? ", učebna " + escapeHtml(room) : ""}${changeLabel ? ", " + escapeHtml(changeLabel) : ""}. Otevřít předmět." onclick="window.selectSubject('${escapeHtml(cellCode)}')"><b>${escapeHtml(cellCode)}</b><i class="timetable-name">${escapeHtml(subjectName)}</i><span>${escapeHtml(teacher)}${teacher && room ? ", " : ""}${room ? escapeHtml(String(room).slice(0, 22)) : ""}</span>${flags}</button></td>`;
        });
        html += `</tr>`;
      });
      html += `</tbody></table>`;
      grid.innerHTML = html;

      const weekAlertDates = new Set(Object.values(weekDates).map(isoDateString));
      renderTimetableChanges(state.alerts.filter(alert => isInActiveClass(alert) && weekAlertDates.has(alert.alert_date)), weekChanges);
    }
