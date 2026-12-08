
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

      const typeStyles = {
        suplovani: { label: "SUPLOVÁNÍ", cls: "bg-amber-500/15 border-amber-500/50 text-amber-300" },
        odpadlo: { label: "ODPADÁ", cls: "bg-red-500/15 border-red-500/50 text-red-300" },
        zmena_mistnosti: { label: "ZMĚNA UČEBNY", cls: "bg-blue-500/15 border-blue-500/50 text-blue-300" }
      };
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
        box.innerHTML = `<p class="text-[11px] text-gray-500 col-span-2">Tento týden nejsou v Bakalářích žádné suplování, odpadlé hodiny ani změny učeben.</p>`;
        return;
      }

      box.innerHTML = items.map(item => {
        const st = typeStyles[item.type] || typeStyles.suplovani;
        const diff = getExamUrgency(item.dateStr);
        const relative = Number.isFinite(diff) ? ` (${formatDaysDiffLabel(diff)})` : "";
        return `
          <div class="border ${st.cls} rounded-xl px-3 py-2 flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold uppercase">
                <span>${st.label}</span>
                <span class="px-1.5 py-0.5 rounded bg-black/40 text-gray-50">${escapeHtml(item.subject || "")}</span>
                <span class="opacity-80">${escapeHtml(dayLabel(item.date))}${relative}</span>
              </div>
              <p class="text-xs text-gray-50 font-medium mt-0.5">${item.period ? `<span class="text-gray-400">${item.period}. hodina · </span>` : ""}${escapeHtml(item.info || "")}</p>
              ${!item.school && item.alert && canManageItem(item.alert.author_email) ? `<button type="button" onclick="window.deleteAlert(${item.alert.id})" class="text-[11px] opacity-70 hover:opacity-100 mt-1">Smazat</button>` : ""}
            </div>
            <span class="text-[9px] uppercase tracking-wider ${item.school ? "text-amber-400/80" : "text-gray-500"} shrink-0">${item.school ? "Bakaláři" : "Ručně"}</span>
          </div>
        `;
      }).join("");
    }

    function renderQuickDashboard() {
      const today = new Date();
      document.getElementById("todayDateLabel").textContent = "Dnes je " + today.toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

      const sortedExams = [...state.exams]
        .map(e => ({ ...e, diffDays: getExamUrgency(e.date) }))
        .filter(e => e.diffDays >= 0 && isInActiveClass(e))
        .sort((a, b) => a.diffDays - b.diffDays);

      const urgentExams = sortedExams.filter(e => e.diffDays === 0 || e.diffDays === 1);
      const weekExams = sortedExams.filter(e => e.diffDays >= 0 && e.diffDays <= 7);

      const grid = document.getElementById("quickDashboardGrid");

      const urgentHtml = `
        <div class="space-y-2">
          ${urgentExams.length ? urgentExams.map(e => `
            <div class="bg-red-500/15 border border-red-500/70 rounded-xl px-3 py-2.5 flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <span class="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-red-600 text-white">
                    ${e.diffDays === 0 ? 'Dnes' : 'Zítra'}
                  </span>
                  <span class="text-xs font-bold text-red-300">${e.subject}</span>
                </div>
                <p class="text-xs font-bold text-gray-50 truncate mt-1">${escapeHtml(e.topic)}</p>
              </div>
              <button type="button" onclick="window.jumpToSubjectAndCheatSheet(${jsArg(e.subject)})" class="bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold px-2.5 py-1.5 rounded-lg transition shrink-0 cursor-pointer">
                Tahák
              </button>
            </div>
          `).join("") : `
            <div class="bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-2.5">
              <span class="text-xs font-bold text-emerald-400">Dnes ani zítra žádný nahlášený test!</span>
            </div>
          `}
        </div>
      `;

      const weekHtml = `
        <div class="bg-gray-900/90 border border-gray-800 rounded-xl p-3">
          <div class="text-xs font-bold text-amber-400 mb-2">Všechny testy v příštích 7 dnech (${weekExams.length})</div>
          <div class="space-y-1.5 max-h-28 overflow-y-auto pr-1">
            ${weekExams.length ? weekExams.map(e => `
              <div onclick="window.selectSubject(${jsArg(e.subject)})" class="flex items-center justify-between text-xs bg-darkbg px-2.5 py-1.5 rounded-lg border ${e.diffDays <= 1 ? 'border-red-500/50' : 'border-gray-800'} cursor-pointer hover:border-amber-500/50">
                <span class="truncate pr-2"><b>${e.subject}:</b> ${escapeHtml(e.topic)}</span>
                <span class="text-[10px] font-bold ${e.diffDays <= 1 ? 'text-red-400' : 'text-amber-300'} shrink-0">${formatDaysDiffLabel(e.diffDays)}</span>
              </div>
            `).join("") : `<p class="text-xs text-gray-500">Žádné testy v následujících 7 dnech.</p>`}
          </div>
        </div>
      `;

      grid.innerHTML = urgentHtml + weekHtml;
    }

    // ============================================================================
    // HLAVNÍ VYKRESLENÍ STRÁNKY
    // ============================================================================
    function getScheduledLessons(date) {
      const dayCodes = ["", "Po", "Út", "St", "Čt", "Pá", "", ""];
      const day = dayCodes[date.getDay()];
      const slots = (day && getTimetable(activeClass, activeGroup)[day]) || [];
      const weekActive = isActualWeekActive();
      return slots.flatMap((code, index) => {
        // Změna z Bakalářů platí i pro odpadlou hodinu, která v aktuálním rozvrhu chybí.
        const change = weekActive && day ? getActualChange(activeClass, activeGroup, day, index) : null;
        const detail = weekActive && day ? getActualDetail(activeClass, activeGroup, day, index) : null;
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
      const html = segments.map(({ lesson, left, width, state }) => `
        <button type="button" class="rail-lesson is-${state}${lesson.cancelled ? " is-cancelled" : ""}" style="left:${left}%;width:${width}%"
          onclick="window.selectSubject(${jsArg(lesson.code)})" title="${escapeHtml(formatLessonTime(lesson.start) + "–" + formatLessonTime(lesson.end))}"
          aria-label="${escapeHtml(`${lesson.period}. hodina ${lesson.code}${lesson.cancelled ? ", odpadá" : ""}`)}">
          <span>${escapeHtml(lesson.code)}</span><small>${formatLessonTime(lesson.start)}</small>
        </button>`).join("") + (now === null ? "" : `<span class="rail-now" style="left:${now}%" aria-hidden="true"></span>`);
      rail.hidden = !segments.length;
      // Beze změny nepřekreslovat, jinak by se animace pouštěla každou minutu znovu.
      if (rail.dataset.html !== html) {
        rail.dataset.html = html;
        rail.innerHTML = html;
      }
    }

    function renderLessonOverview() {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const nowMinutes = now.getHours() * 60 + now.getMinutes();
      const todayLessons = getScheduledLessons(today);
      const currentLesson = todayLessons.find(lesson => nowMinutes >= lesson.start && nowMinutes < lesson.end) || null;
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

      const currentStatus = document.getElementById("currentLessonStatus");
      const nextWhen = document.getElementById("nextLessonWhen");
      const currentButton = document.getElementById("currentLessonButton");
      const nextButton = document.getElementById("nextLessonButton");
      const dateLabel = document.getElementById("lessonOverviewDate");
      if (!currentStatus || !nextWhen || !currentButton || !nextButton || !dateLabel) return;

      // Po skončení výuky (a o víkendu) ukazuje osa nejbližší školní den.
      const showToday = todayLessons.some(lesson => lesson.end > nowMinutes);
      renderDayRail(showToday || !nextLesson ? todayLessons : getScheduledLessons(nextLesson.date), showToday ? nowMinutes : null);

      dateLabel.textContent = new Intl.DateTimeFormat("cs-CZ", {
        weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit"
      }).format(now);

      if (currentLesson && currentLesson.cancelled) {
        currentStatus.textContent = `Právě probíhá ${currentLesson.period}. hodina – odpadá.`;
      } else if (currentLesson) {
        currentStatus.textContent = `Právě probíhá ${currentLesson.period}. hodina (do ${formatLessonTime(currentLesson.end)}).`;
      } else if (nextToday && todayLessons.some(lesson => lesson.end <= nowMinutes)) {
        currentStatus.textContent = `Přestávka. Další hodina začíná v ${formatLessonTime(nextToday.start)}.`;
      } else if (nextToday) {
        currentStatus.textContent = "Dnešní výuka ještě nezačala.";
      } else if (todayLessons.length) {
        currentStatus.textContent = "Dnešní vyučování už skončilo.";
      } else {
        currentStatus.textContent = "Dnes není v rozvrhu žádná výuka.";
      }

      const setLessonButton = (button, lesson, status) => {
        const subject = lesson ? getSubjectInfo(lesson.code) : null;
        if (!subject) {
          button.hidden = true;
          button.classList.remove("is-cancelled");
          button.removeAttribute("aria-current");
          button.removeAttribute("aria-label");
          button.replaceChildren();
          button.onclick = null;
          return;
        }
        const start = formatLessonTime(lesson.start);
        const end = formatLessonTime(lesson.end);
        // Učitel i učebna jdou z aktuálního rozvrhu, aby se změna projevila i tady.
        const room = (lesson.room || subject.room || "").trim();
        const changeLabel = lesson.change ? TIMETABLE_CELL_LABELS[lesson.change.kind] || "Změna" : "";
        const changeInfo = lesson.change ? String(lesson.change.info || "").trim() : "";
        const changeClass = lesson.cancelled ? "is-cancelled" : lesson.change && lesson.change.kind === "zmena_mistnosti" ? "is-room" : "is-sub";
        button.hidden = false;
        button.classList.toggle("is-cancelled", Boolean(lesson.cancelled));
        button.innerHTML = `
          <span class="lesson-subject-code">${escapeHtml(subject.code)}</span>
          <span class="lesson-subject-details">
            <strong>${escapeHtml(subject.name)}</strong>
            <small>${lesson.period}. hodina · ${start}–${end}${room ? " · " + escapeHtml(room) : ""}</small>
            ${changeLabel ? `<em class="lesson-subject-change ${changeClass}">${escapeHtml(changeLabel)}${changeInfo ? " · " + escapeHtml(changeInfo) : ""}</em>` : ""}
          </span>
        `;
        button.setAttribute("aria-label", `${status}: ${subject.name}, ${lesson.period}. hodina, ${start} až ${end}${room ? ", učebna " + room : ""}${changeLabel ? ", " + changeLabel : ""}. Otevřít předmět.`);
        if (status === "Právě probíhá") button.setAttribute("aria-current", "time");
        else button.removeAttribute("aria-current");
        button.onclick = () => window.selectSubject(lesson.code);
      };

      setLessonButton(currentButton, currentLesson, "Právě probíhá");
      setLessonButton(nextButton, nextLesson, "Následuje");
      nextWhen.textContent = nextLesson
        ? `${formatLessonDate(nextLesson.date, today)} · ${formatLessonTime(nextLesson.start)}`
        : "V rozvrhu nejsou naplánované další hodiny.";

      const currentSubject = currentLesson && getSubjectInfo(currentLesson.code);
      const nextSubject = nextLesson && getSubjectInfo(nextLesson.code);
      const announcement = [
        currentSubject
          ? `Právě probíhá ${currentSubject.name}, ${currentLesson.period}. hodina.`
          : currentStatus.textContent,
        nextSubject
          ? `Následuje ${nextSubject.name}, ${formatLessonDate(nextLesson.date, today)} v ${formatLessonTime(nextLesson.start)}.`
          : nextWhen.textContent
      ].join(" ");
      const liveRegion = document.getElementById("lessonStatusAnnouncement");
      if (liveRegion && announcement !== lastLessonAnnouncement) {
        liveRegion.textContent = announcement;
        lastLessonAnnouncement = announcement;
      }
    }
