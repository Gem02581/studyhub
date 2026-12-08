
    renderClassTabs();
    renderClassSelect();
    updateClassLabels();
    renderTimetable();
    renderAll();
    initAuthSession();
    registerSiteVisit();

    // Čerstvé rozvrhy ze školy hned po načtení, dál každých 15 minut a po návratu online.
    refreshSchoolTimetables();
    timetableRefreshTimer = setInterval(refreshSchoolTimetables, 15 * 60 * 1000);
    window.addEventListener("online", refreshSchoolTimetables);
