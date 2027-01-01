    const ALLOWED_SCHOOL_DOMAIN = "@spselit.cz";
    // Source of truth is public.admins (supabase/hardening.sql); this is the fallback.
    let ADMIN_EMAILS = ["palickr1@spselit.cz", "siftaja1@spselit.cz"];

    const SUPABASE_URL = "https://rtbhjckvepkmxwlwrsld.supabase.co";
    const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ0YmhqY2t2ZXBrbXh3bHdyc2xkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIwMDcxODIsImV4cCI6MjEwNzU4MzE4Mn0.7jSEYV_e-jFoWgPI9_VGrNSyjTXKtf89s111KK0EbPc";

    let sb = null;
    try {
      if (window.supabase && typeof window.supabase.createClient === "function") {
        sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        document.getElementById("connStatusText").textContent = "Připojeno";
      }
    } catch (e) {
      console.error("Supabase init error:", e);
    }
    const SUBJECTS = [
      { code: "MAT", name: "Matematika", teacher: "Tl", room: "U31" },
      { code: "FYZ", name: "Fyzika", teacher: "Hl", room: "U31" },
      { code: "ETR", name: "Elektrotechnika", teacher: "Da", room: "U31" },
      { code: "TPS", name: "Technika počítačů a sítí", teacher: "Li", room: "U31" },
      { code: "EKO", name: "Ekonomika", teacher: "Pk", room: "U31" },
      { code: "PRG", name: "Programování a vývoj aplikací", teacher: "Sv", room: "VT1" },
      { code: "PVY", name: "Programové vybavení", teacher: "Ma", room: "VT4" },
      { code: "PGM", name: "Počítačová grafika a multimédia", teacher: "Mc", room: "VT2" },
      { code: "KSB", name: "Kybernetická bezpečnost", teacher: "Mh", room: "VT1" },
      { code: "EMD", name: "Elektrické měření", teacher: "Fp", room: "U31" },
      { code: "PRA", name: "Praxe", teacher: "Jc", room: "LABv" },
      { code: "ANJ", name: "Anglický jazyk", teacher: "La", room: "JAZ2 / U31 / U11" },
      { code: "CJL", name: "Český jazyk a literatura", teacher: "Čv", room: "U31" },
      { code: "OBN", name: "Občanská nauka", teacher: "Ph", room: "U31" },
      { code: "TEV", name: "Tělesná výchova", teacher: "Sk", room: "TEV" }
    ];

    // ============================================================================
    // TŘÍDY, SKUPINY (P1/P2) A ROZVRHY
    // ============================================================================
    // Seznam tříd. Novou třídu stačí přidat sem a do SCHEDULES níže.
    // Třídy seřazené po oborech: nejdřív sítě a programování (A) od prvního
    // do čtvrtého ročníku, pak grafika (B), nakonec elektrotechnika (S).
    // Pořadí v poli je i pořadím v menu a v pickeru.
    const CLASSES = [
      { code: "T1A", field: "Počítačové sítě a programování", year: 1 },
      { code: "T2A", field: "Počítačové sítě a programování", year: 2 },
      { code: "T3A", field: "Počítačové sítě a programování", year: 3 },
      { code: "T4A", field: "Počítačové sítě a programování", year: 4 },
      { code: "T1B", field: "Digitální grafická tvorba", year: 1 },
      { code: "T2B", field: "Digitální grafická tvorba", year: 2 },
      { code: "T3B", field: "Digitální grafická tvorba", year: 3 },
      { code: "T4B", field: "Digitální grafická tvorba", year: 4 },
      { code: "S1E", field: "Elektrotechnika", year: 1 },
      { code: "S2E", field: "Elektrotechnika", year: 2 },
      { code: "S3E", field: "Elektrotechnika", year: 3 },
      { code: "S4E", field: "Elektrotechnika", year: 4 }
    ];
    const DEFAULT_CLASS = "T2A";
    const CLASS_CODES = CLASSES.map(cls => cls.code);
    // Třída se dělí na dvě nebo čtyři skupiny – u některých předmětů je ve třídě
    // málo vybavení, takže se část žáků učí jinou věc v jiné učebně. Kolik skupin
    // třída má, se bere přímo z rozvrhu školy; tady je jen výchozí hodnota.
    const GROUPS = ["P1", "P2"];

    function groupsForClass(classCode) {
      const entry = (typeof SCHEDULES !== "undefined" && SCHEDULES && SCHEDULES[classCode]) || null;
      const names = entry ? Object.keys(entry).filter(key => /^P\d+$/.test(key)) : [];
      if (!names.length) return GROUPS;
      return names.sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
    }

    // Rozvrh T2A · P1 (podle rozvrhu v Bakalářích).
    const T2A_P1_TIMETABLE = {
      "Po": ["CJL", "MAT", "ETR", "FYZ", "ANJ", "EKO", "", "", ""],
      "Út": ["CJL", "EKO", "PVY", "PVY", "FYZ", "", "TPS", "MAT", ""],
      "St": ["PRA", "PRA", "PRA", "ANJ", "TPS", "MAT", "", "", ""],
      "Čt": ["PGM", "PGM", "ANJ", "ETR", "EMD", "", "KSB", "CJL", "OBN"],
      "Pá": ["PRG", "PRG", "EMD", "MAT", "TEV", "TEV", "", "", ""]
    };

    // Rozvrh T2A · P2.
    const T2A_P2_TIMETABLE = {
      "Po": ["ANJ", "MAT", "ETR", "FYZ", "CJL", "EKO", "", "", ""],
      "Út": ["CJL", "EKO", "ANJ", "ETR", "FYZ", "", "TPS", "MAT", ""],
      "St": ["PRA", "PRA", "PRA", "MAT", "TPS", "ANJ", "", "", ""],
      "Čt": ["PVY", "PVY", "PRG", "PRG", "EMD", "", "KSB", "CJL", "OBN"],
      "Pá": ["PGM", "PGM", "EMD", "MAT", "TEV", "TEV", "", "", ""]
    };

    // Rozvrhy tříd a skupin (den → 9 kódů předmětů), přepsané z Bakalářů.

    const T1A_P1_TIMETABLE = {
      "Po": ["MAT", "TEV", "PGM", "PGM", "ANJ", "CJL", "", "TVY", "TED"],
      "Út": ["ANJ", "FYZ", "TEV", "TEV", "CHK", "MAT", "", "", ""],
      "St": ["MAT", "CHK", "FYZ", "TVY", "ANJ", "DEJ", "", "", ""],
      "Čt": ["MAT", "FYZ", "PVY", "PVY", "KSB", "CJL", "", "", ""],
      "Pá": ["MAT", "FYZ", "DEJ", "CJL", "TED", "ANJ", "", "", ""]
    };
    const T1A_P2_TIMETABLE = {
      "Po": ["MAT", "TEV", "PVY", "PVY", "ANJ", "CJL", "", "TED", "TVY"],
      "Út": ["ANJ", "FYZ", "TEV", "TEV", "CHK", "MAT", "", "", ""],
      "St": ["MAT", "CHK", "FYZ", "TVY", "ANJ", "DEJ", "", "", ""],
      "Čt": ["MAT", "FYZ", "PGM", "PGM", "CJL", "KSB", "", "", ""],
      "Pá": ["ANJ", "FYZ", "DEJ", "CJL", "MAT", "TED", "", "", ""]
    };
    const S1E_P1_TIMETABLE = {
      "Po": ["MAT", "FYZ", "CJL", "TEV", "CHK", "MAT", "", "", ""],
      "Út": ["MAT", "ANJ", "FYZ", "ZAE", "TEV", "TEV", "", "", ""],
      "St": ["CHK", "DEJ", "FYZ", "CJL", "ANJ", "ZAE", "", "", ""],
      "Čt": ["TED", "ANJ", "ZAE", "MAT", "IKT", "IKT", "", "TED", "TED"],
      "Pá": ["CJL", "MAT", "ANJ", "FYZ", "DEJ", "IKT", "", "", ""]
    };
    const S1E_P2_TIMETABLE = {
      "Po": ["MAT", "FYZ", "CJL", "TEV", "CHK", "MAT", "", "", ""],
      "Út": ["MAT", "ANJ", "FYZ", "ZAE", "TEV", "TEV", "", "", ""],
      "St": ["CHK", "DEJ", "FYZ", "ANJ", "CJL", "ZAE", "", "", ""],
      "Čt": ["MAT", "TED", "ANJ", "ZAE", "TED", "TED", "", "IKT", "IKT"],
      "Pá": ["CJL", "MAT", "IKT", "FYZ", "DEJ", "ANJ", "", "", ""]
    };
    const S2E_P1_TIMETABLE = {
      "Po": ["PRA", "PRA", "PRA", "MAT", "FYZ", "STR", "", "TEV", "TEV"],
      "Út": ["ZAE", "ZAE", "ELE", "ANJ", "CJL", "FYZ", "", "MAT", ""],
      "St": ["ANJ", "MAT", "ZAE", "ELT", "IKT", "IKT", "", "", ""],
      "Čt": ["CIT", "CJL", "ELT", "STR", "MAT", "OBN", "", "", ""],
      "Pá": ["KSB", "ELE", "CJL", "ANJ", "CIT", "ELT", "", "", ""]
    };
    const S2E_P2_TIMETABLE = {
      "Po": ["PRA", "PRA", "PRA", "MAT", "FYZ", "STR", "", "TEV", "TEV"],
      "Út": ["ZAE", "ANJ", "ELE", "CJL", "ZAE", "FYZ", "", "MAT", ""],
      "St": ["IKT", "IKT", "ZAE", "ELT", "MAT", "ANJ", "", "", ""],
      "Čt": ["CIT", "CJL", "ELT", "STR", "MAT", "OBN", "", "", ""],
      "Pá": ["KSB", "ANJ", "ELE", "CJL", "CIT", "ELT", "", "", ""]
    };
    // Záloha pro případ, že se nenačte assets/timetables.js ani nepůjde /api/rozvrhy.
    const FALLBACK_SCHEDULES = {
      T1A: { P1: T1A_P1_TIMETABLE, P2: T1A_P2_TIMETABLE },
      T2A: { P1: T2A_P1_TIMETABLE, P2: T2A_P2_TIMETABLE },
      S1E: { P1: S1E_P1_TIMETABLE, P2: S1E_P2_TIMETABLE },
      S2E: { P1: S2E_P1_TIMETABLE, P2: S2E_P2_TIMETABLE }
    };

    // Živé rozvrhy tahá server z Bakalářů (/api/rozvrhy, viz _worker.js).
    // Tady je jen záloha, aby rozvrh fungoval i offline a při výpadku školy.
    const GENERATED_SCHEDULES = window.STUDYHUB_SCHEDULES;
    const SCHEDULES = GENERATED_SCHEDULES && Object.keys(GENERATED_SCHEDULES).length
      ? GENERATED_SCHEDULES
      : FALLBACK_SCHEDULES;
    const SUBJECT_NAMES = window.STUDYHUB_SUBJECT_NAMES || {};

    // Aktuální týden ze školy (suplování, odpadá, změna učebny).
    // Použije se jen když vygenerovaný týden odpovídá týdnu v prohlížeči,
    // aby se příští týden neukazovaly staré změny.
    let ACTUAL_TIMETABLES = window.STUDYHUB_ACTUAL || null;

    // Tento nebo příští týden ze školy, podle toho, do kterého patří datum. Jinak platí stálý rozvrh.
    function actualWeekOf(date) {
      const monday = new Date(date);
      monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
      const start = isoDateString(monday);
      return [ACTUAL_TIMETABLES, ACTUAL_TIMETABLES && ACTUAL_TIMETABLES.next].find(week => week && week.weekStart === start) || null;
    }

    const shownActualWeek = () => actualWeekOf(getWeekDayDates()["Po"]);

    function actualByGroup(map, classCode, group) {
      if (!map) return null;
      const byClass = map[classCode];
      if (!byClass) return null;
      return byClass[group] || byClass[groupsForClass(classCode)[0]] || null;
    }

    function getActualChange(classCode, group, day, index, week = shownActualWeek()) {
      const byDay = week && actualByGroup(week.changes, classCode, group);
      const slots = byDay && byDay[day];
      return (slots && slots[index]) || null;
    }

    function getActualDetail(classCode, group, day, index, week = shownActualWeek()) {
      const byDay = week && actualByGroup(week.details, classCode, group);
      const slots = byDay && byDay[day];
      return (slots && slots[index]) || null;
    }

    function emptyTimetable() {
      return { "Po": [], "Út": [], "St": [], "Čt": [], "Pá": [] };
    }

    function getTimetable(classCode, group, week = shownActualWeek()) {
      const actualGroup = week ? actualByGroup(week.schedules, classCode, group) : null;
      const actualHasLessons = actualGroup && Object.values(actualGroup).some(slots => Array.isArray(slots) && slots.some(Boolean));
      const source = actualHasLessons ? week.schedules : SCHEDULES;
      const byGroup = source[classCode];
      if (!byGroup) return emptyTimetable();
      return byGroup[group] || byGroup[groupsForClass(classCode)[0]] || emptyTimetable();
    }

    // Předmět, který v katalogu není (např. kód z rozvrhu jiné třídy),
    // zobrazí název z rozvrhu školy, jinak aspoň svůj kód.
    function getSubjectInfo(code) {
      return SUBJECTS.find(item => item.code === code)
        || { code, name: SUBJECT_NAMES[code] || SUBJECT_NAMES[Object.keys(SUBJECT_NAMES).find(key => key.toUpperCase() === String(code).toUpperCase())] || code, teacher: "", room: "" };
    }

    function getClassInfo(code) {
      return CLASSES.find(cls => cls.code === code) || CLASSES.find(cls => cls.code === DEFAULT_CLASS) || CLASSES[0];
    }

    // Předměty se liší podle třídy – berou se přímo z rozvrhu dané třídy.
    // Pořadí drží katalog SUBJECTS, kódy, které v něm nejsou, se přidají na konec
    // s názvem ze školy (SUBJECT_NAMES) nebo aspoň se svým kódem.
    let classSubjectCodes = [];

    function subjectsForClass(classCode) {
      // Jen stálý rozvrh – změny na místě (suplování) mají sám svou tabulku
      // a nemají do seznamu předmětů vést kratší kody typu „CJ“, které je
      // v rozvrhu jen zkratkou za předmět, který už v katalogu je.
      const seen = new Set();
      const byGroup = SCHEDULES[classCode] || {};
      Object.values(byGroup).forEach(days => {
        Object.values(days || {}).forEach(slots => {
          (Array.isArray(slots) ? slots : []).forEach(code => {
            if (typeof code === "string" && code.trim()) seen.add(code.trim().toUpperCase());
          });
        });
      });
      if (!seen.size) return SUBJECTS.map(subject => subject.code);
      const known = SUBJECTS.filter(subject => seen.has(subject.code)).map(subject => subject.code);
      const extra = [...seen].filter(code => !known.includes(code)).sort();
      return known.concat(extra);
    }

    function syncClassSubjects() {
      classSubjectCodes = subjectsForClass(activeClass);
      if (!classSubjectCodes.length) classSubjectCodes = SUBJECTS.map(subject => subject.code);
      return classSubjectCodes;
    }

    // Testy a změny rozvrhu mívají zkratku (CJ, AJ) nebo předmět, který třída ve stálém rozvrhu nemá. I ten se musí dát otevřít.
    const SHORT_CODES = { AJ: "ANJ", CJ: "CJL", TV: "TEV" };
    function openableSubject(code) {
      const next = String(code || "").trim().toUpperCase();
      const own = syncClassSubjects();
      if (!next || own.includes(next)) return next;
      const used = [state.notes, state.exams, state.qa].some(rows => rows.some(row => isInActiveClass(row) && String(row.subject).toUpperCase() === next));
      if (!used && own.includes(SHORT_CODES[next])) return SHORT_CODES[next];
      const planned = Object.values(getTimetable(activeClass, activeGroup)).some(slots => (slots || []).some(slot => String(slot || "").toUpperCase() === next));
      const changed = state.alerts.some(row => isInActiveClass(row) && String(row.subject).toUpperCase() === next) || collectWeekChanges(activeClass, activeGroup).some(change => [change.from, change.to].some(value => String(value || "").toUpperCase() === next));
      return used || planned || changed || getSubjectInfo(next).name !== next ? next : "";
    }

    window.classSubjects = () => classSubjectCodes.slice();

    function readClassFromUrl() {
      try {
        const fromUrl = String(new URLSearchParams(location.search).get("trida") || "").toUpperCase();
        return CLASS_CODES.includes(fromUrl) ? fromUrl : "";
      } catch (e) { return ""; }
    }

    function syncClassToUrl(code) {
      try {
        const url = new URL(location.href);
        if (url.searchParams.get("trida") === code) return;
        url.searchParams.set("trida", code);
        history.replaceState({ trida: code }, "", url);
      } catch (e) {}
    }

    function readSavedClass() {
      const fromUrl = readClassFromUrl();
      if (fromUrl) return fromUrl;
      try {
        const saved = String(localStorage.getItem("studyhub_class_v1") || "").toUpperCase();
        return CLASS_CODES.includes(saved) ? saved : DEFAULT_CLASS;
      } catch (e) { return DEFAULT_CLASS; }
    }

    window.addEventListener("popstate", () => {
      const fromUrl = readClassFromUrl();
      if (fromUrl && fromUrl !== activeClass) window.setActiveClass(fromUrl, { keepSubject: true });
    });

    function readSavedGroup() {
      try {
        const saved = String(localStorage.getItem("studyhub_group_v1") || "").toUpperCase();
        const available = groupsForClass(activeClass);
        return available.includes(saved) ? saved : available[0];
      } catch (e) { return groupsForClass(activeClass)[0]; }
    }

    function rowClass(row) {
      const raw = String((row && (row.classCode || row.class_code)) || DEFAULT_CLASS).toUpperCase();
      return CLASS_CODES.includes(raw) ? raw : DEFAULT_CLASS;
    }

    function isInActiveClass(row) {
      return rowClass(row) === activeClass;
    }

    const PERIOD_TIMES = [
      "1 (7:45-8:30)", "2 (8:35-9:20)", "3 (9:25-10:10)",
      "4 (10:30-11:15)", "5 (11:25-12:10)", "6 (12:20-13:05)",
      "7 (13:15-14:00)", "8 (14:10-14:55)", "9 (15:00-15:45)"
    ];

    let state = {
      notes: [],
      exams: [],
      qa: [],
      globalChat: [],
      profiles: {},
      likes: [],
      suggestions: [],
      alerts: []
    };
    let activeSubject = "TPS";
    let activeClass = readSavedClass();
    let activeGroup = readSavedGroup();
    let activeAppView = "home";
    let currentUser = null;
    let chatPollingTimer = null;
    let lessonStatusTimer = null;
    let lastLessonAnnouncement = null;
    let timetableModalTrigger = null;
    let timetableReturnUrl = "/";
    let realtimeChannel = null;
    let onlineUsers = [];
