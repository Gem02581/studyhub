
    renderClassTabs();
    renderClassSelect();
    updateClassLabels();
    renderTimetable();
    renderAll();
    // Kdo má rád chat pořád otevřený, najde ho tak i příště.
    if (window.innerWidth >= 1280 && localStorage.getItem("studyhub_chat_open") === "1") {
      document.getElementById("globalChatSidebar").classList.remove("translate-x-full");
      document.getElementById("mobileChatToggle").setAttribute("aria-expanded", "true");
    }
    initAuthSession();
    registerSiteVisit();

    // Čerstvé rozvrhy ze školy hned po načtení, dál každých 15 minut a po návratu online.
    refreshSchoolTimetables();
    timetableRefreshTimer = setInterval(refreshSchoolTimetables, 15 * 60 * 1000);
    window.addEventListener("online", refreshSchoolTimetables);
    // Telefon časovač na pozadí zastaví, proto se rozvrh obnoví i po návratu do aplikace.
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && Date.now() - timetableRefreshedAt > 5 * 60 * 1000) refreshSchoolTimetables();
    });
