
    // ============================================================================
    // ROZVRH, MODALY A UTILITY
    // ============================================================================
    // ============================================================================
    // PŘEPÍNÁNÍ TŘÍD A SKUPIN
    // ============================================================================
    function renderClassTabs() {
      const bar = document.getElementById("classTabBar");
      if (!bar) return;
      bar.innerHTML = CLASSES.map(cls => {
        const isActive = cls.code === activeClass;
        return `
          <button type="button" role="tab" class="class-tab${isActive ? " is-active" : ""}"
            aria-selected="${isActive}" data-class-code="${cls.code}"
            title="${escapeHtml(cls.field)} · ${cls.year}. ročník"
            onclick="window.setActiveClass('${cls.code}')">
            <span class="class-tab-code">${cls.code}</span>
            <span class="class-tab-field">${escapeHtml(cls.field)}</span>
          </button>
        `;
      }).join("");
    }

    function renderClassSelect() {
      const select = document.getElementById("regClass");
      const list = document.getElementById("regClassList");
      if (!select) return;
      select.innerHTML = CLASSES.map(cls => `<option value="${cls.code}">${cls.code} — ${escapeHtml(cls.field)} (${cls.year}. ročník)</option>`).join("");
      select.value = activeClass;
      if (list) {
        list.innerHTML = CLASSES.map(cls => `
          <button type="button" class="class-picker-option" role="option" aria-selected="${cls.code === activeClass}" data-class-code="${cls.code}">
            <span class="class-picker-option-code">${cls.code}</span>
            <span class="class-picker-option-text">
              <strong>${escapeHtml(cls.field)}</strong>
              <small>${cls.year}. ročník</small>
            </span>
            <i class="icon-check ui-icon class-picker-option-check" aria-hidden="true"></i>
          </button>
        `).join("");
        list.querySelectorAll(".class-picker-option").forEach(option => {
          option.addEventListener("click", () => window.chooseRegClass(option.dataset.classCode));
        });
      }
      syncRegClassPicker();
    }

    function syncRegClassPicker() {
      const select = document.getElementById("regClass");
      if (!select) return;
      const info = CLASSES.find(cls => cls.code === select.value) || CLASSES[0];
      if (!info) return;
      const codeEl = document.getElementById("regClassTriggerCode");
      const fieldEl = document.getElementById("regClassTriggerField");
      const yearEl = document.getElementById("regClassTriggerYear");
      if (codeEl) codeEl.textContent = info.code;
      if (fieldEl) fieldEl.textContent = info.field;
      if (yearEl) yearEl.textContent = `${info.year}. ročník`;
      document.querySelectorAll("#regClassList .class-picker-option").forEach(option => {
        option.setAttribute("aria-selected", String(option.dataset.classCode === info.code));
      });
    }

    function closeRegClassPicker(refocus) {
      const picker = document.getElementById("regClassPicker");
      const panel = document.getElementById("regClassPanel");
      const backdrop = document.getElementById("regClassBackdrop");
      const trigger = document.getElementById("regClassTrigger");
      if (!picker || !panel) return;
      picker.dataset.open = "false";
      panel.classList.add("hidden");
      delete panel.dataset.place;
      if (backdrop) backdrop.classList.add("hidden");
      if (trigger) {
        trigger.setAttribute("aria-expanded", "false");
        if (refocus) trigger.focus({ preventScroll: true });
      }
    }

    function openRegClassPicker() {
      const picker = document.getElementById("regClassPicker");
      const panel = document.getElementById("regClassPanel");
      const backdrop = document.getElementById("regClassBackdrop");
      const trigger = document.getElementById("regClassTrigger");
      if (!picker || !panel || !trigger) return;
      picker.dataset.open = "true";
      panel.classList.remove("hidden");
      if (backdrop) backdrop.classList.remove("hidden");
      trigger.setAttribute("aria-expanded", "true");
      const isDesktop = window.matchMedia("(min-width: 641px)").matches;
      const triggerBox = trigger.getBoundingClientRect();
      if (isDesktop && triggerBox.top > window.innerHeight / 2) panel.dataset.place = "above";
      const selected = panel.querySelector('.class-picker-option[aria-selected="true"]') || panel.querySelector(".class-picker-option");
      if (selected) {
        selected.scrollIntoView({ block: "nearest" });
        if (isDesktop) selected.focus({ preventScroll: true });
      }
    }

    window.chooseRegClass = function(code) {
      const select = document.getElementById("regClass");
      if (!select || !CLASS_CODES.includes(code)) {
        closeRegClassPicker(true);
        return;
      }
      select.value = code;
      select.dispatchEvent(new Event("change", { bubbles: true }));
      syncRegClassPicker();
      closeRegClassPicker(true);
    };

    (function initRegClassPicker() {
      const trigger = document.getElementById("regClassTrigger");
      const panel = document.getElementById("regClassPanel");
      const backdrop = document.getElementById("regClassBackdrop");
      if (!trigger || !panel) return;
      trigger.addEventListener("click", () => {
        if (panel.classList.contains("hidden")) openRegClassPicker();
        else closeRegClassPicker(true);
      });
      if (backdrop) backdrop.addEventListener("click", () => closeRegClassPicker(true));
      panel.addEventListener("keydown", event => {
        const options = Array.from(panel.querySelectorAll(".class-picker-option"));
        if (!options.length) return;
        const index = options.indexOf(document.activeElement);
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          const step = event.key === "ArrowDown" ? 1 : -1;
          options[(index + step + options.length) % options.length].focus();
        } else if (event.key === "Home" || event.key === "End") {
          event.preventDefault();
          options[event.key === "Home" ? 0 : options.length - 1].focus();
        }
      });
      document.addEventListener("keydown", event => {
        if (event.key === "Escape" && !panel.classList.contains("hidden")) closeRegClassPicker(true);
      });
      document.addEventListener("pointerdown", event => {
        if (panel.classList.contains("hidden")) return;
        const inner = event.target instanceof Element && event.target.closest("#regClassPicker");
        if (!inner) closeRegClassPicker(false);
      });
    })();

    function updateClassLabels() {
      const info = getClassInfo(activeClass);
      ["topbarClassMark", "authClassMark"].forEach(id => {
        const element = document.getElementById(id);
        if (element) element.textContent = activeClass;
      });
      const chatTitle = document.getElementById("chatPanelTitle");
      if (chatTitle) chatTitle.textContent = `Chat ${activeClass}`;
      const mobileLabel = document.getElementById("mobileChatLabel");
      if (mobileLabel) mobileLabel.textContent = `Chat ${activeClass}`;
      const heroEyebrow = document.getElementById("heroEyebrow");
      if (heroEyebrow) heroEyebrow.textContent = activeClass;
      const lessonEyebrow = document.getElementById("lessonOverviewEyebrow");
      if (lessonEyebrow) lessonEyebrow.textContent = `ROZVRH ${activeClass} · ${activeGroup}`;
      const timetableTitle = document.getElementById("timetableModalTitle");
      if (timetableTitle) timetableTitle.textContent = `Rozvrh ${activeClass} · ${activeGroup}`;
      const timetableSubtitle = document.getElementById("timetableModalSubtitle");
      if (timetableSubtitle) timetableSubtitle.textContent = `${info.field} · skupina ${activeGroup} · klikni na hodinu pro přechod do předmětu`;
      document.querySelectorAll("#classTabBar .class-tab").forEach(tab => {
        const isActive = tab.dataset.classCode === activeClass;
        tab.classList.toggle("is-active", isActive);
        tab.setAttribute("aria-selected", String(isActive));
      });
      renderAppClassMenu();
    }

    window.setActiveClass = function(code, options = {}) {
      const next = String(code || "").toUpperCase();
      if (!CLASS_CODES.includes(next)) return;
      const changed = next !== activeClass;
      activeClass = next;
      // Seznam předmětů se přepočítá ze stálého rozvrhu nové třídy.
      syncClassSubjects();
      // Předmět, který v nové třídě není, by jinak zůstal viset – přesune se na první.
      if (!classSubjectCodes.includes(activeSubject)) activeSubject = classSubjectCodes[0] || SUBJECTS[0].code;
      // Skupiny se mezi třídami liší (dvě nebo čtyři), takže se výběr musí vejít.
      const availableGroups = groupsForClass(next);
      if (!availableGroups.includes(activeGroup)) {
        activeGroup = availableGroups[0];
        try { localStorage.setItem("studyhub_group_v1", activeGroup); } catch (e) {}
      }
      try { localStorage.setItem("studyhub_class_v1", next); } catch (e) {}
      syncClassToUrl(next);
      renderClassTabs();
      updateClassLabels();
      renderAll();
      renderTimetable();
      renderGlobalChat();
      renderGlobalSearch();
      if (changed && currentUser) initRealtimeChannel();
      // Když se třída přepne na stránce předmětu, adresa musí odpovídat.
      if (activeAppView === "subject") pushRoute({ view: "subject", subject: activeSubject }, { replace: true });
    };

    window.setActiveGroup = function(group) {
      const next = String(group || "").toUpperCase();
      if (!groupsForClass(activeClass).includes(next)) return;
      activeGroup = next;
      try { localStorage.setItem("studyhub_group_v1", next); } catch (e) {}
      updateClassLabels();
      renderTimetable();
      renderLessonOverview();
    };

    function applyProfileClass() {
      if (!currentUser) return;
      const profile = state.profiles[String(currentUser.email).toLowerCase()];
      const profileClass = String((profile && profile.class_code) || "").toUpperCase();
      if (CLASS_CODES.includes(profileClass) && profileClass !== activeClass) {
        activeClass = profileClass;
        try { localStorage.setItem("studyhub_class_v1", profileClass); } catch (e) {}
        syncClassToUrl(profileClass);
        syncClassSubjects();
        activeSubject = classSubjectCodes[0] || SUBJECTS[0].code;
        renderClassTabs();
        updateClassLabels();
      }
    }
