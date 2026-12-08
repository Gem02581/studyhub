
    function renderAppNavigation() {
      const menu = document.getElementById("appSubjectMenu");
      if (!menu) return;
      const classCodes = syncClassSubjects();
      menu.innerHTML = classCodes.map(code => {
        const subject = getSubjectInfo(code);
        const hasUpcomingExam = state.exams.some(exam =>
          isInActiveClass(exam) &&
          exam.subject === subject.code &&
          (getExamUrgency(exam.date) === 0 || getExamUrgency(exam.date) === 1)
        );
        const isActive = activeAppView === "subject" && subject.code === activeSubject;
        return `
          <button type="button" class="app-nav-subject${isActive ? " is-active" : ""}" data-subject-code="${subject.code}"${isActive ? ' aria-current="page"' : ""}>
            <span class="app-nav-subject-code">${subject.code}</span>
            <span class="app-nav-subject-name">${escapeHtml(subject.name)}</span>
            ${hasUpcomingExam ? '<span class="app-nav-subject-alert" aria-hidden="true"></span><span class="app-nav-subject-alert-label">Test</span><span class="sr-only">dnes nebo zítra</span>' : ""}
          </button>
        `;
      }).join("");
      renderAppClassMenu();
    }

    function renderAppClassMenu() {
      const menu = document.getElementById("appClassMenu");
      if (!menu) return;
      menu.innerHTML = CLASSES.map(cls => {
        const isActive = cls.code === activeClass;
        return `
          <button type="button" class="app-nav-subject app-nav-class${isActive ? " is-active" : ""}" data-class-code="${cls.code}" role="option" aria-selected="${isActive}" title="${escapeHtml(cls.field)} · ${cls.year}. ročník">
            <span class="app-nav-subject-code">${cls.code}</span>
            <span class="app-nav-subject-name">${escapeHtml(cls.field)}</span>
            <span class="app-nav-class-year">${cls.year}.</span>
          </button>
        `;
      }).join("");
      const current = document.getElementById("appClassNavCurrent");
      if (current) current.textContent = activeClass;
    }

    function applyAppView() {
      const isHome = activeAppView === "home";
      const isInfo = activeAppView === "info";
      const isSearch = activeAppView === "search";
      const searchView = document.getElementById("globalSearchView");
      if (searchView) searchView.classList.toggle("hidden", !isSearch);
      document.getElementById("homeOverviewHero").classList.toggle("hidden", !isHome);
      document.getElementById("homeAlertsOverview").classList.toggle("hidden", !isHome);
      document.getElementById("homeExamsOverview").classList.toggle("hidden", !isHome);
      document.getElementById("homeLessonOverview").classList.toggle("hidden", !isHome);
      document.getElementById("infoView").classList.toggle("hidden", !isInfo);
      // Materiály předmětu patří jen do pohledu předmětu – na Home se nezobrazují.
      document.getElementById("subjectContentView").classList.toggle("hidden", activeAppView !== "subject");
      const subjectHeading = document.getElementById("subjectViewHeading");
      subjectHeading.textContent = `Předmět ${getSubjectInfo(activeSubject).name}`;
      subjectHeading.classList.toggle("hidden", activeAppView !== "subject");

      const subject = getSubjectInfo(activeSubject);
      document.getElementById("appViewLabel").textContent =
        isSearch ? "Hledání" : isInfo ? "Informace" : activeAppView === "subject" ? subject.name : "Home";
      document.querySelectorAll(".app-nav-link[data-view]").forEach(button => {
        const isCurrent = button.dataset.view === activeAppView;
        button.classList.toggle("is-current", isCurrent);
        if (isCurrent) button.setAttribute("aria-current", "page");
        else button.removeAttribute("aria-current");
      });
    }

    // ============================================================================
    // ADRESY (router) – Home, /informace, /hledat, /predmet/<předmět>, /rozvrh
    // ============================================================================
    // Dřív se pohledy přepínaly jen v paměti a adresa zůstala pořád stejná, takže
    // nešlo poslat odkaz na předmět ani použít tlačítko Zpět. Každý pohled má teď
    // vlastní adresu a při načtení se z ní i obnoví.
    function parseRoute() {
      const path = (String(location.pathname || "/").replace(/\/+$/, "") || "/").toLowerCase();
      if (path === "/" || path === "/home") return { view: "home" };
      if (path === "/informace") return { view: "info" };
      if (path === "/hledat") {
        const params = new URLSearchParams(location.search);
        const kind = ["note", "exam", "qa"].includes(params.get("typ")) ? params.get("typ") : "all";
        return { view: "search", q: params.get("q") || "", kind };
      }
      if (path === "/rozvrh") return { view: "timetable" };
      const subject = path.match(/^\/predmet\/([a-z0-9]{2,8})$/);
      if (subject) return { view: "subject", subject: subject[1].toUpperCase() };
      return null;
    }

    function routeUrl(route) {
      const url = new URL(location.href);
      url.hash = "";
      url.pathname = !route || route.view === "home" ? "/"
        : route.view === "info" ? "/informace"
          : route.view === "search" ? "/hledat"
            : route.view === "timetable" ? "/rozvrh"
              : "/predmet/" + encodeURIComponent(String(route.subject || activeSubject).toLowerCase());
      // Hledaný výraz patří do adresy, aby šel odkaz poslat dál.
      url.searchParams.delete("q");
      url.searchParams.delete("typ");
      if (route && route.view === "search") {
        if (route.q) url.searchParams.set("q", route.q);
        if (route.kind && route.kind !== "all") url.searchParams.set("typ", route.kind);
      }
      return url;
    }

    // Zapíše jen adresu – používá se po akci, která pohled už sama přepnula.
    function pushRoute(route, options = {}) {
      const url = routeUrl(route);
      if (url.href === location.href) return;
      try {
        const state = { ...(history.state || {}), view: route.view };
        if (options.replace) history.replaceState(state, "", url);
        else history.pushState(state, "", url);
      } catch (e) {}
    }

    function applyRoute(route, options = {}) {
      const resolved = route || { view: "home" };
      const timetableModal = document.getElementById("timetableModal");

      if (resolved.view === "timetable") {
        window.closeAppNav();
        if (timetableModal && timetableModal.classList.contains("hidden")) window.toggleModal("timetableModal");
        const label = document.getElementById("appViewLabel");
        if (label) label.textContent = "Rozvrh";
        return;
      }
      // Návrat z /rozvrh (třeba tlačítkem Zpět) modal zavře.
      if (timetableModal && !timetableModal.classList.contains("hidden")) {
        window.toggleModal("timetableModal", { restoreFocus: false });
      }

      if (resolved.view === "home" || resolved.view === "info") {
        activeAppView = resolved.view;
        window.closeAppNav();
        applyAppView();
        return;
      }

      if (resolved.view === "search") {
        const input = document.getElementById("globalSearchInput");
        if (input && resolved.q !== undefined) input.value = resolved.q;
        if (resolved.kind && searchFilters.kind !== resolved.kind) window.setSearchFilter("kind", resolved.kind);
        activeAppView = "search";
        window.closeAppNav();
        applyAppView();
        renderGlobalSearch();
        if (resolved.q) requestServerSearch(resolved.q);
        if (options.focusSearch !== false) input?.focus();
        return;
      }

      if (resolved.view === "subject") {
        const code = String(resolved.subject || "").toUpperCase();
        // Odkaz může být na předmět z jiné třídy – najde se třída, která ho má.
        if (!subjectsForClass(activeClass).includes(code)) {
          const other = CLASSES.map(cls => cls.code).find(classCode => subjectsForClass(classCode).includes(code));
          if (other) window.setActiveClass(other, { keepSubject: true });
        }
        const opened = window.selectSubject(code, {
          skipRoute: true,
          focusHeading: options.focusHeading !== false
        });
        // Neznámý předmět v adrese – adresa se opraví na Home, aby nelhala.
        if (!opened) navigateToRoute({ view: "home" }, { replace: true });
      }
    }

    function navigateToRoute(route, options = {}) {
      pushRoute(route, options);
      applyRoute(route, options);
    }

    function applyRouteFromLocation() {
      const route = parseRoute();
      if (!route) {
        navigateToRoute({ view: "home" }, { replace: true });
        return;
      }
      applyRoute(route, { focusHeading: false, focusSearch: false });
    }

    // Hledaný výraz se propíše do adresy, aby šel poslat odkaz na výsledky.
    function syncSearchUrl() {
      if (activeAppView !== "search") return;
      if ((String(location.pathname || "/").replace(/\/+$/, "") || "/").toLowerCase() !== "/hledat") return;
      const input = document.getElementById("globalSearchInput");
      pushRoute({ view: "search", q: input ? input.value.trim() : "", kind: searchFilters.kind }, { replace: true });
    }

    // Zpět/vpřed v prohlížeči přepne i pohled, ne jen třídu.
    window.addEventListener("popstate", () => {
      const route = parseRoute();
      if (route) applyRoute(route, { focusHeading: false });
      else navigateToRoute({ view: "home" }, { replace: true });
    });

    const APP_NAV_MENUS = [
      { kind: "subjects", dropdown: "appNavDropdown", toggle: "appNavToggle" },
      { kind: "classes", dropdown: "appClassDropdown", toggle: "appClassNavToggle" }
    ];

    // Na mobilu se horní lišta posouvá do strany (overflow-x: auto), a to
    // ořezává dropdowny, které jsou v ní – menu se sice otevřelo, ale nebylo
    // vidět. Otevřené menu se proto na mobilu přesune do body a přilepí se
    // pod lištu, aby ho posuvná lišta neuřízla.
    const MOBILE_NAV_QUERY = "(max-width: 900px)";
    const parkedNavMenus = new Map();

    function isMobileNavLayout() {
      return window.matchMedia(MOBILE_NAV_QUERY).matches;
    }

    function parkNavDropdown(dropdown) {
      const home = parkedNavMenus.get(dropdown.id);
      if (home) {
        if (home.parent) home.parent.insertBefore(dropdown, home.next);
        parkedNavMenus.delete(dropdown.id);
      }
      dropdown.classList.remove("is-parked");
      ["position", "top", "left", "right", "width", "max-height"].forEach(prop => dropdown.style.removeProperty(prop));
    }

    function showNavDropdown(dropdown, toggle) {
      if (isMobileNavLayout()) {
        if (!parkedNavMenus.has(dropdown.id)) {
          parkedNavMenus.set(dropdown.id, { parent: dropdown.parentNode, next: dropdown.nextSibling });
          document.body.appendChild(dropdown);
        }
        const anchor = document.querySelector(".app-topbar") || toggle;
        const bottom = Math.round(anchor.getBoundingClientRect().bottom);
        dropdown.style.position = "fixed";
        dropdown.style.top = (bottom + 4) + "px";
        dropdown.style.left = "8px";
        dropdown.style.right = "8px";
        dropdown.style.width = "auto";
        dropdown.style.maxHeight = Math.max(180, window.innerHeight - bottom - 24) + "px";
        dropdown.classList.add("is-parked");
      }
      dropdown.classList.remove("hidden");
    }

    function hideNavDropdown(dropdown, toggle) {
      if (!dropdown) return;
      dropdown.classList.add("hidden");
      if (toggle) toggle.setAttribute("aria-expanded", "false");
      parkNavDropdown(dropdown);
    }

    window.closeAppNav = function() {
      APP_NAV_MENUS.forEach(({ dropdown, toggle }) => {
        hideNavDropdown(document.getElementById(dropdown), document.getElementById(toggle));
      });
    };

    window.toggleAppNav = function(kind) {
      const current = APP_NAV_MENUS.find(menu => menu.kind === (kind === "classes" ? "classes" : "subjects")) || APP_NAV_MENUS[0];
      APP_NAV_MENUS.forEach(menu => {
        if (menu === current) return;
        hideNavDropdown(document.getElementById(menu.dropdown), document.getElementById(menu.toggle));
      });
      const dropdown = document.getElementById(current.dropdown);
      const toggle = document.getElementById(current.toggle);
      if (!dropdown || !toggle) return;
      const isOpen = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!isOpen));
      if (isOpen) hideNavDropdown(dropdown, toggle);
      else showNavDropdown(dropdown, toggle);
    };

    // Při přechodu na širokou obrazovku se menu vrátí zpátky do lišty.
    window.addEventListener("resize", () => {
      if (!isMobileNavLayout()) window.closeAppNav();
    });

    window.setAppView = function(view) {
      if (view !== "home" && view !== "info") return;
      navigateToRoute({ view });
      const heading = document.querySelector(view === "info" ? "#infoView h1" : "#homeOverviewHero h1");
      heading?.focus();
    };

    window.openNoteFormFromHome = function() {
      window.selectSubject(activeSubject);
      window.toggleForm("noteForm");
      document.getElementById("noteForm").scrollIntoView({ behavior: "smooth", block: "center" });
    };
