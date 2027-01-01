
    // ============================================================================
    // ZMĚNY ROZVRHU & KOMPAKTNÍ QUICK DASHBOARD
    // ============================================================================
    function getExamUrgency(dateStr) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const target = new Date(dateStr + "T00:00:00");
      return Math.round((target - today) / (1000 * 60 * 60 * 24));
    }

    function formatDaysDiffLabel(diffDays) {
      if (diffDays === 0) return "dnes";
      if (diffDays === 1) return "zítra";
      if (diffDays >= 2 && diffDays <= 4) return "za " + diffDays + " dny";
      return "za " + diffDays + " dní";
    }

    function renderBakalariAlerts() {
      const box = document.getElementById("bakalariAlertsList");
      if (!box) return;

      const kinds = { suplovani: "Suplování", odpadlo: "Odpadá", zmena_mistnosti: "Změna učebny", volno: "Volno" };
      const dayLabel = date => date
        ? new Intl.DateTimeFormat("cs-CZ", { weekday: "short", day: "numeric", month: "numeric" }).format(date)
        : "";

      // Změny rozvrhu uložené ve snapshoutu pro tento týden (suplování / odpadá / změna učebny).
      const weekDates = getWeekDayDates();
      const todayStr = isoDateString(new Date());
      const schoolItems = collectWeekChanges(activeClass, activeGroup)
        .map(change => {
          const date = weekDates[change.day] || null;
          return {
            type: change.kind,
            day: change.day,
            subject: change.to || change.from || "",
            info: change.info,
            period: change.slot,
            date,
            dateStr: date ? isoDateString(date) : "",
            sortKey: date ? date.getTime() : Number.MAX_SAFE_INTEGER,
            school: true
          };
        })
        .filter(item => !item.dateStr || item.dateStr >= todayStr);

      // Ručně nahlášená upozornění přes Supabase (zůstávají jako doplněk).
      const alertItems = state.alerts
        .filter(alert => isInActiveClass(alert) && getExamUrgency(alert.alert_date) >= 0)
        .map(alert => {
          const date = new Date(alert.alert_date + "T00:00:00");
          return {
            type: alert.alert_type,
            subject: alert.subject,
            info: alert.lesson_info,
            period: 0,
            date,
            dateStr: alert.alert_date,
            sortKey: date.getTime(),
            school: false,
            alert
          };
        });

      const items = schoolItems
        .concat(alertItems)
        .sort((a, b) => a.sortKey - b.sortKey || Number(!a.school) - Number(!b.school));

      if (!items.length) {
        box.innerHTML = `<p class="empty">Tento týden nejsou v Bakalářích žádné suplování, odpadlé hodiny ani změny učeben.</p>`;
        return;
      }

      box.innerHTML = items.map(item => {
        const diff = getExamUrgency(item.dateStr);
        const relative = Number.isFinite(diff) ? ` (${formatDaysDiffLabel(diff)})` : "";
        return `
          <div${item.alert ? ` data-key="change-${item.alert.id}"` : ""} class="change-item is-${kinds[item.type] ? item.type : "suplovani"}">
            <strong>${item.subject ? `<button type="button" class="change-open" aria-label="${escapeHtml(item.subject)}. Otevřít předmět." onclick="window.selectSubject(${jsArg(item.subject)})">${escapeHtml(item.subject)}</button>` : item.day || ""}</strong>
            <div>
              <b>${kinds[item.type] || kinds.suplovani}</b>
              <span>${escapeHtml(dayLabel(item.date))}${relative}${item.period ? `, ${item.period}. hodina` : ""}</span>
              <p>${escapeHtml(item.info || "")}</p>
              <small>${item.school ? "Z Bakalářů" : "Nahlásil student"}${!item.school && item.alert && canManageItem(item.alert.author_email) ? ` <button type="button" onclick="window.deleteAlert(${item.alert.id})">Smazat</button>` : ""}</small>
            </div>
          </div>
        `;
      }).join("");
    }

    // Kdy se test píše: začátek hodiny toho předmětu, bez ní začátek vyučování.
    function examStart(exam) {
      const day = new Date(exam.date + "T00:00:00");
      const lessons = getScheduledLessons(day).filter(lesson => !lesson.cancelled);
      const lesson = lessons.find(item => openableSubject(item.code) === openableSubject(exam.subject)) || null;
      return { lesson, at: day.getTime() + (lesson || lessons[0] || { start: 480 }).start * 60000 };
    }

    function countdownHtml(until) {
      const seconds = Math.max(0, Math.floor((until - Date.now()) / 1000));
      return [[Math.floor(seconds / 3600), "h"], [Math.floor(seconds / 60) % 60, "min"], [seconds % 60, "s"]]
        .map(([value, unit]) => `<b>${String(value).padStart(2, "0")}</b><small>${unit}</small>`).join("");
    }

    setInterval(() => document.querySelectorAll("[data-until]").forEach(clock => {
      clock.innerHTML = countdownHtml(Number(clock.dataset.until));
    }), 1000);

    // Řádek s testem. Na stránce Dnes otevírá předmět, v předmětu se dá smazat nebo nahlásit.
    function examRowHtml(exam, inSubject) {
      const diff = getExamUrgency(exam.date);
      const when = diff < 0 ? "Bylo" : diff === 0 ? "Dnes" : diff === 1 ? "Zítra" : `${diff}<small>${diff <= 4 ? "dny" : "dní"}</small>`;
      const day = new Date(exam.date + "T00:00:00").toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "long" });
      const start = !inSubject && diff <= 1 ? examStart(exam) : null;
      const text = `
        <span class="exam-when">${when}</span>
        <span class="exam-what"><strong>${escapeHtml(inSubject ? exam.topic : exam.subject)}</strong><span>${inSubject ? day : `${escapeHtml(exam.topic)}<br>${day}${start && start.lesson ? `, ${start.lesson.period}. hodina od ${formatLessonTime(start.lesson.start)}` : ""}`}</span></span>
        ${start && start.at > Date.now() ? `<span class="exam-left" aria-hidden="true"><span data-until="${start.at}">${countdownHtml(start.at)}</span><em>${start.lesson ? "do testu" : "do začátku vyučování"}</em></span>` : ""}`;
      return `
        <article${inSubject ? ` id="exam-${Number(exam.id)}"` : ` data-key="exam-${Number(exam.id)}"`} class="exam${diff === 0 || diff === 1 ? " is-soon" : ""}${diff < 0 ? " is-past" : ""}">
          ${inSubject ? `<div class="exam-open">${text}</div>` : `<button type="button" class="exam-open" onclick="window.selectSubject(${jsArg(exam.subject)}); window.showSubjectTab('exams')">${text}</button>`}
          ${!inSubject && diff <= 1 ? `<button type="button" class="btn exam-crib" onclick="window.jumpToSubjectAndCheatSheet(${jsArg(exam.subject)})">Tahák</button>` : ""}
          ${inSubject ? `<div class="row-tools">
            <span class="by">Přidal ${renderUserInlineBadge(exam.author)}</span>
            ${canManageItem(exam.author) ? `<button type="button" class="icon-btn" aria-label="Smazat test" title="Smazat" onclick="window.deleteExam(${Number(exam.id)})">${window.moveIcon("trash")}</button>` : ""}
            <button type="button" class="icon-btn" aria-label="Nahlásit tento test" title="Nahlásit" onclick="window.reportContent('exam', ${Number(exam.id)}, ${jsArg(exam.classCode)}, ${jsArg(exam.subject)}, ${jsArg(exam.topic)})">${window.moveIcon("flag")}</button>
          </div>` : ""}
        </article>`;
    }

    function renderQuickDashboard() {
      const exams = state.exams
        .filter(exam => isInActiveClass(exam) && getExamUrgency(exam.date) >= 0 && getExamUrgency(exam.date) <= 7)
        .sort((a, b) => getExamUrgency(a.date) - getExamUrgency(b.date));
      document.getElementById("quickDashboardGrid").innerHTML = firstLoad ? window.skeletonHtml("exam", 3) : exams.map(exam => examRowHtml(exam, false)).join("")
        || `<p class="empty">Příštích 7 dní žádný nahlášený test.</p>`;
    }

    // ============================================================================
    // HLAVNÍ VYKRESLENÍ STRÁNKY
    // ============================================================================
    function getScheduledLessons(date) {
      const dayCodes = ["", "Po", "Út", "St", "Čt", "Pá", "", ""];
      const day = dayCodes[date.getDay()];
      const week = actualWeekOf(date);
      const slots = (day && getTimetable(activeClass, activeGroup, week)[day]) || [];
      return slots.flatMap((code, index) => {
        // Změna z Bakalářů platí i pro odpadlou hodinu, která v aktuálním rozvrhu chybí.
        const change = day ? getActualChange(activeClass, activeGroup, day, index, week) : null;
        const detail = day ? getActualDetail(activeClass, activeGroup, day, index, week) : null;
        const lessonCode = code || (change && change.kind === "odpadlo" ? String(change.from || "") : "");
        if (!lessonCode) return [];
        const match = PERIOD_TIMES[index]?.match(/\((\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})\)/);
        if (!match) return [];
        return [{
          code: lessonCode,
          period: index + 1,
          start: Number(match[1]) * 60 + Number(match[2]),
          end: Number(match[3]) * 60 + Number(match[4]),
          date: new Date(date),
          change,
          cancelled: Boolean(change && change.kind === "odpadlo"),
          teacher: detail && detail[0] ? detail[0] : "",
          room: detail && detail[1] ? detail[1] : ""
        }];
      });
    }

    function formatLessonTime(minutes) {
      return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
    }

    function formatLessonDate(date, today) {
      const dateNumber = value => Date.UTC(value.getFullYear(), value.getMonth(), value.getDate());
      const offset = Math.round((dateNumber(date) - dateNumber(today)) / 86400000);
      if (offset === 0) return "Dnes";
      if (offset === 1) return "Zítra";
      return new Intl.DateTimeFormat("cs-CZ", { weekday: "long", day: "numeric", month: "long" }).format(date);
    }

    function renderDayRail(lessons, nowMinutes) {
      const rail = document.getElementById("dayRail");
      if (!rail) return;
      const { segments, now } = dayRailSegments(lessons, nowMinutes);
      const html = segments.map(({ lesson, left, width, state }) => {
        const subject = getSubjectInfo(lesson.code);
        const place = [lesson.room || subject.room, lesson.teacher || subject.teacher].map(value => String(value || "").trim()).filter(Boolean).join(", ");
        const change = lesson.change ? TIMETABLE_CELL_LABELS[lesson.change.kind] || "Změna" : "";
        return `
        <button type="button" class="day-lesson is-${state}${lesson.cancelled ? " is-cancelled" : ""}" style="--at:${left}%;--len:${width}%"
          onclick="window.selectSubject(${jsArg(lesson.code)})"
          aria-label="${escapeHtml(`${lesson.period}. hodina, ${formatLessonTime(lesson.start)} až ${formatLessonTime(lesson.end)}, ${subject.name}${place ? ", " + place : ""}${change ? ", " + change : ""}. Otevřít předmět.`)}">
          <span class="day-time">${formatLessonTime(lesson.start)}</span>
          <span class="day-box"><b>${escapeHtml(lesson.code)}</b><span class="day-name">${escapeHtml(subject.name)}<small>${escapeHtml(place)}</small></span>${change ? `<em>${escapeHtml(change)}</em>` : ""}</span>
        </button>`;
      }).join("") + (now === null ? "" : `<span class="day-now" aria-hidden="true"></span>`);
      rail.hidden = !segments.length;
      document.getElementById("dayEmpty").hidden = Boolean(segments.length);
      // Beze změny nepřekreslovat, jinak by se animace pouštěla každou minutu znovu.
      if (rail.dataset.html !== html) {
        rail.dataset.html = html;
        rail.innerHTML = html;
      }
      if (segments.length) rail.style.setProperty("--minutes", lessons[lessons.length - 1].end - lessons[0].start);
      if (now !== null) rail.style.setProperty("--now", now + "%");
    }

    function renderLessonOverview() {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const nowMinutes = now.getHours() * 60 + now.getMinutes();
      const todayLessons = getScheduledLessons(today);
      const dayOff = todayLessons.length > 0 && todayLessons.every(lesson => lesson.cancelled);
      const currentLesson = !dayOff && todayLessons.find(lesson => nowMinutes >= lesson.start && nowMinutes < lesson.end) || null;
      // Odpadlé hodiny se zobrazí jen v kartě „Teď“ – „Následuje“ hledá první hodinu, která opravdu proběhne.
      const runningLessons = todayLessons.filter(lesson => !lesson.cancelled);
      const nextToday = runningLessons.find(lesson => lesson.start > nowMinutes) || null;
      let nextLesson = nextToday;

      if (currentLesson) {
        nextLesson = runningLessons.find(lesson => lesson.start > currentLesson.start) || null;
      }

      if (!nextLesson) {
        for (let offset = 1; offset <= 7; offset += 1) {
          const date = new Date(today);
          date.setDate(date.getDate() + offset);
          const lessons = getScheduledLessons(date).filter(lesson => !lesson.cancelled);
          if (lessons.length) {
            nextLesson = lessons[0];
            break;
          }
        }
      }

      const byId = id => document.getElementById(id);
      // Po skončení výuky (a o víkendu) ukazuje osa nejbližší školní den.
      const showToday = !dayOff && todayLessons.some(lesson => lesson.end > nowMinutes);
      renderDayRail(showToday || !nextLesson ? todayLessons : getScheduledLessons(nextLesson.date), showToday ? nowMinutes : null);

      const shownDay = showToday || !nextLesson ? now : nextLesson.date;
      const dayLabel = formatLessonDate(shownDay, today);
      const longDate = new Intl.DateTimeFormat("cs-CZ", { weekday: "long", day: "numeric", month: "long" }).format(shownDay);
      byId("dayHeading").textContent = dayLabel.charAt(0).toUpperCase() + dayLabel.slice(1);
      byId("lessonOverviewDate").textContent = longDate === dayLabel ? "" : longDate;
      const currentStatus = byId("currentLessonStatus");

      if (dayOff) {
        currentStatus.textContent = nextLesson ? "Dnes je volno. Příště" : "Dnes je volno.";
      } else if (currentLesson && currentLesson.cancelled) {
        currentStatus.textContent = `Teď měla být ${currentLesson.period}. hodina, ale odpadá`;
      } else if (currentLesson) {
        currentStatus.textContent = `Teď do ${formatLessonTime(currentLesson.end)}, zbývá ${currentLesson.end - nowMinutes} min`;
      } else if (nextToday && todayLessons.some(lesson => lesson.end <= nowMinutes)) {
        currentStatus.textContent = `Přestávka, v ${formatLessonTime(nextToday.start)} začíná`;
      } else if (nextToday) {
        currentStatus.textContent = `Dnes v ${formatLessonTime(nextToday.start)} začíná`;
      } else if (todayLessons.length) {
        currentStatus.textContent = "Dnešní vyučování už skončilo. Příště";
      } else {
        currentStatus.textContent = nextLesson ? "Dnes není žádná výuka. Příště" : "Dnes není v rozvrhu žádná výuka.";
      }

      // Velký nadpis je hodina, která běží, jinak ta nejbližší další.
      const lead = currentLesson || nextLesson;
      const place = lesson => {
        // Učitel i učebna jdou z aktuálního rozvrhu, aby se změna projevila i tady.
        const subject = getSubjectInfo(lesson.code);
        const room = String(lesson.room || subject.room || "").trim();
        const change = lesson.change ? TIMETABLE_CELL_LABELS[lesson.change.kind] || "Změna" : "";
        const info = lesson.change ? String(lesson.change.info || "").trim() : "";
        return [`${lesson.period}. hodina`, room && `učebna ${room}`, change && change.toLowerCase(), info].filter(Boolean).join(", ");
      };
      const inDay = lesson => {
        const day = formatLessonDate(lesson.date, today);
        return `${day === "Dnes" ? "V" : day.charAt(0).toUpperCase() + day.slice(1) + " v"} ${formatLessonTime(lesson.start)}`;
      };
      const setButton = (button, lesson, html, label) => {
        button.hidden = !lesson;
        button.innerHTML = lesson ? html : "";
        button.classList.toggle("is-cancelled", Boolean(lesson && lesson.cancelled));
        if (lesson) button.setAttribute("aria-label", label);
        button.onclick = lesson ? () => window.selectSubject(lesson.code) : null;
      };
      const nameOf = lesson => escapeHtml(getSubjectInfo(lesson.code).name);
      setButton(byId("currentLessonButton"), lead, lead && nameOf(lead), lead && `${getSubjectInfo(lead.code).name}. Otevřít předmět.`);
      byId("homeHeadingFallback").hidden = Boolean(lead);
      byId("currentLessonDetails").textContent = !lead ? "" : currentLesson ? place(lead) : `${inDay(lead)}, ${place(lead)}`;

      const progress = byId("lessonProgress");
      progress.hidden = !currentLesson || currentLesson.cancelled;
      if (currentLesson) progress.style.setProperty("--done", (nowMinutes - currentLesson.start) / (currentLesson.end - currentLesson.start));

      // Druhý řádek má smysl jen tehdy, když nahoře není už sama následující hodina.
      const after = currentLesson ? nextLesson : null;
      setButton(byId("nextLessonButton"), after, after && `<span>Pak</span> <strong>${nameOf(after)}</strong> <small>${inDay(after).replace(/^./, first => first.toLowerCase())}</small>`, after && `Pak ${getSubjectInfo(after.code).name}, ${inDay(after)}. Otevřít předmět.`);
      const nextWhen = byId("nextLessonWhen");
      nextWhen.hidden = Boolean(nextLesson);
      nextWhen.textContent = nextLesson ? "" : "V rozvrhu nejsou naplánované další hodiny.";
      homeLetters = lead ? lead.code : "";
      updateStageLetters();

      const currentSubject = currentLesson && getSubjectInfo(currentLesson.code);
      const nextSubject = nextLesson && getSubjectInfo(nextLesson.code);
      const announcement = [
        currentSubject
          ? `Právě probíhá ${currentSubject.name}, ${currentLesson.period}. hodina.`
          : currentStatus.textContent,
        nextSubject
          ? `${currentSubject ? "Následuje " : ""}${nextSubject.name}, ${formatLessonDate(nextLesson.date, today)} v ${formatLessonTime(nextLesson.start)}.`
          : nextWhen.textContent
      ].join(" ");
      const liveRegion = document.getElementById("lessonStatusAnnouncement");
      if (liveRegion && announcement !== lastLessonAnnouncement) {
        liveRegion.textContent = announcement;
        lastLessonAnnouncement = announcement;
      }
    }
