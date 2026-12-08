/* =========================================================================
   StudyHub — knihovna materiálů
   Samostatná stránka: hledání, nahrávání, účet, asistent.
   Žádné třídy, žádné rozvrhy.

   Dva režimy:
   - live  = Supabase (tabulka materials + storage)
   - demo  = cvičný režim s ukázkovými daty uloženými v tomto prohlížeči
   ========================================================================= */

(function () {
  "use strict";

  // --- připojení ke stejnému Supabase projektu jako zbytek StudyHubu ---------
  // Anon klíč je veřejný (je součástí každého requestu z prohlížeče),
  // přístup k datům hlídá RLS v databázi.
  const SUPABASE_URL = "https://rtbhjckvepkmxwlwrsld.supabase.co";
  const SUPABASE_ANON_KEY =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ0YmhqY2t2ZXBrbXh3bHdyc2xkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIwMDcxODIsImV4cCI6MjEwNzU4MzE4Mn0.7jSEYV_e-jFoWgPI9_VGrNSyjTXKtf89s111KK0EbPc";
  const BUCKET = "materials";
  const PAGE_SIZE = 12;
  const MAX_FILE_MB = 20;

  const DEMO_EMAIL = "demo@studyhub.cz";
  const DEMO_PASSWORD = "demo1234";
  const DEMO_STORE_KEY = "studyhub.knihovna.demo.v1";
  const DEMO_MODE_KEY = "studyhub.knihovna.demo.on";

  // --- slovník hodnot -------------------------------------------------------
  const SUBJECTS = [
    ["matematika", "Matematika"],
    ["cesky-jazyk", "Český jazyk"],
    ["anglictina", "Angličtina"],
    ["nemcina", "Němčina"],
    ["fyzika", "Fyzika"],
    ["chemie", "Chemie"],
    ["biologie", "Biologie"],
    ["dejepis", "Dějepis"],
    ["zemepis", "Zeměpis"],
    ["informatika", "Informatika"],
    ["ekonomie", "Ekonomie"],
    ["elektrotechnika", "Elektrotechnika"],
    ["technika", "Technika a konstrukce"],
    ["obcanska", "Občanská výchova"],
    ["jiny", "Jiný předmět"],
  ];

  const TYPES = {
    "pracovni-list": "Pracovní list",
    zapis: "Zápis",
    reseni: "Řešení",
    test: "Test",
    jine: "Jiné",
  };

  const GRADES = {
    z6: "6. třída",
    z7: "7. třída",
    z8: "8. třída",
    z9: "9. třída",
    s1: "1. ročník SŠ",
    s2: "2. ročník SŠ",
    s3: "3. ročník SŠ",
    s4: "4. ročník SŠ",
    vs: "Vysoká škola",
    jine: "Jiné",
  };

  const FILE_LABEL = {
    pdf: "PDF",
    doc: "DOC",
    docx: "DOCX",
    ppt: "PPT",
    pptx: "PPTX",
    odt: "ODT",
    txt: "TXT",
    png: "PNG",
    jpg: "JPG",
    jpeg: "JPG",
    webp: "WEBP",
  };

  const subjectLabel = (slug) => (SUBJECTS.find((s) => s[0] === slug) || [])[1] || slug || "—";
  const typeLabel = (slug) => TYPES[slug] || "Jiné";
  const gradeLabel = (slug) => GRADES[slug] || "";

  // --- ukázková data pro cvičný režim --------------------------------------
  const DEMO_SEED = [
    {
      id: "demo-1",
      author_name: "Demo účet",
      title: "Lineární funkce — pracovní list",
      description:
        "Tři strany příkladů od grafu k předpisu, včetně úloh na průsečíky s osami. Vhodné na procvičení před testem.",
      subject: "matematika",
      material_type: "pracovni-list",
      grade: "s2",
      tags: ["lineární funkce", "graf", "rovnice"],
      file_name: "linearni-funkce.pdf",
      file_path: "demo/linearni-funkce.pdf",
      file_size: 1258291,
      downloads: 24,
      created_at: "2026-12-07T09:15:00.000Z",
    },
    {
      id: "demo-2",
      author_name: "Jana N.",
      title: "Lineární funkce — vypracované řešení",
      description: "Postup u každého příkladu z pracovního listu, i s body za jednotlivé kroky.",
      subject: "matematika",
      material_type: "reseni",
      grade: "s2",
      tags: ["lineární funkce", "řešení"],
      file_name: "linearni-funkce-reseni.pdf",
      file_path: "demo/linearni-funkce-reseni.pdf",
      file_size: 987136,
      downloads: 17,
      created_at: "2026-12-06T16:40:00.000Z",
    },
    {
      id: "demo-3",
      author_name: "Petr D.",
      title: "Skladebná stavba věty — zápis z hodiny",
      description:
        "Zápis se zvýrazněnými pojmy (podmět, přísudek, rozvitý člen) a třemi příklady k procvičení.",
      subject: "cesky-jazyk",
      material_type: "zapis",
      grade: "s1",
      tags: ["skladba", "větné členy"],
      file_name: "skladba-zapis.pdf",
      file_path: "demo/skladba-zapis.pdf",
      file_size: 491520,
      downloads: 31,
      created_at: "2026-12-05T18:05:00.000Z",
    },
    {
      id: "demo-4",
      author_name: "Demo účet",
      title: "Procenta — slovní úlohy",
      description: "Dvanáct slovních úloh od slevy v obchodě po úrok. Bez kalkulačky, s mezikroky.",
      subject: "matematika",
      material_type: "pracovni-list",
      grade: "z9",
      tags: ["procenta", "slovní úlohy"],
      file_name: "procenta-ulohy.pdf",
      file_path: "demo/procenta-ulohy.pdf",
      file_size: 734003,
      downloads: 42,
      created_at: "2026-12-04T11:20:00.000Z",
    },
    {
      id: "demo-5",
      author_name: "Martin K.",
      title: "Elektrický proud — test a řešení",
      description: "Krátký test na Ohmův zákon a sériové zapojení, včetně bodování.",
      subject: "fyzika",
      material_type: "test",
      grade: "s2",
      tags: ["elektřina", "ohmův zákon"],
      file_name: "elektricky-proud-test.pdf",
      file_path: "demo/elektricky-proud-test.pdf",
      file_size: 654311,
      downloads: 12,
      created_at: "2026-12-03T08:00:00.000Z",
    },
    {
      id: "demo-6",
      author_name: "Lucie P.",
      title: "Present simple vs. present continuous",
      description: "Přehled rozdílů, tabulka signálních slov a dvacet vět na doplnění.",
      subject: "anglictina",
      material_type: "pracovni-list",
      grade: "z8",
      tags: ["grammar", "tenses"],
      file_name: "present-tenses.pdf",
      file_path: "demo/present-tenses.pdf",
      file_size: 512000,
      downloads: 19,
      created_at: "2026-12-02T14:30:00.000Z",
    },
    {
      id: "demo-7",
      author_name: "Jana N.",
      title: "Fotosyntéza — zápis s obrázkem",
      description: "Zápis z hodiny biologie: průběh fotosyntézy, vstup a výstup, význam pro rostlinu.",
      subject: "biologie",
      material_type: "zapis",
      grade: "z7",
      tags: ["fotosyntéza", "rostliny"],
      file_name: "fotosynteza.jpg",
      file_path: "demo/fotosynteza.jpg",
      file_size: 1887436,
      downloads: 8,
      created_at: "2026-12-01T09:45:00.000Z",
    },
    {
      id: "demo-8",
      author_name: "Demo účet",
      title: "Základy algoritmů — tahák",
      description: "Stručný tahák na cykly a podmínky v pseudokódu, na jednu stránku.",
      subject: "informatika",
      material_type: "jine",
      grade: "s1",
      tags: ["algoritmy", "tahák"],
      file_path: null,
      link_url: "https://cs.wikipedia.org/wiki/Algoritmus",
      downloads: 5,
      created_at: "2026-11-28T15:10:00.000Z",
    },
  ];

  // --- stav -----------------------------------------------------------------
  const state = {
    q: "",
    subject: "",
    type: "",
    grade: "",
    sort: "new",
    page: 0,
    total: 0,
    items: [],
    loading: false,
    dbMissing: false,
    mode: "live",
    session: null,
    authMode: "signin",
    chat: [],
    assistantBusy: false,
  };

  // --- dom ------------------------------------------------------------------
  const $ = (id) => document.getElementById(id);

  const ui = {
    statMaterials: $("statMaterials"),
    statSubjects: $("statSubjects"),
    statAuthors: $("statAuthors"),
    catalogEmpty: $("catalogEmpty"),
    demoRibbon: $("demoRibbon"),
    demoExit: $("demoExit"),
    demoBanner: $("demoBanner"),
    demoBannerStart: $("demoBannerStart"),
    subjectGrid: $("subjectGrid"),
    subjectEmpty: $("subjectEmpty"),
    searchForm: $("searchForm"),
    searchInput: $("searchInput"),
    libSearch: $("libSearch"),
    filterSubject: $("filterSubject"),
    filterType: $("filterType"),
    filterGrade: $("filterGrade"),
    filterSort: $("filterSort"),
    resetFilters: $("resetFilters"),
    resultCount: $("resultCount"),
    results: $("results"),
    resultsEmpty: $("resultsEmpty"),
    resultsEmptyText: $("resultsEmptyText"),
    loadMore: $("loadMore"),
    emptyUpload: $("emptyUpload"),
    uploadOpen: $("uploadOpen"),
    authOpen: $("authOpen"),
    accountBox: $("accountBox"),
    accountName: $("accountName"),
    signOutBtn: $("signOutBtn"),
    assistantToggle: $("assistantToggle"),
    toast: $("toast"),
    year: $("year"),
  };

  // --- pomocné --------------------------------------------------------------
  function norm(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  function fmtCount(n) {
    return new Intl.NumberFormat("cs-CZ").format(Number(n) || 0);
  }

  function fmtDate(value) {
    if (!value) return "";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("cs-CZ", { day: "numeric", month: "numeric", year: "numeric" });
  }

  function fmtSize(bytes) {
    const b = Number(bytes) || 0;
    if (!b) return "";
    if (b < 1024 * 1024) return Math.max(1, Math.round(b / 1024)) + " kB";
    return (b / (1024 * 1024)).toFixed(1).replace(".", ",") + " MB";
  }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  let toastTimer = null;
  function toast(message) {
    if (!ui.toast) return;
    ui.toast.textContent = message;
    ui.toast.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ui.toast.classList.remove("is-on"), 3800);
  }

  function debounce(fn, ms) {
    let t = null;
    return function () {
      clearTimeout(t);
      t = setTimeout(fn, ms);
    };
  }

  function safeLocalGet() {
    try {
      return JSON.parse(localStorage.getItem(DEMO_STORE_KEY) || "null");
    } catch (_) {
      return null;
    }
  }

  function safeLocalSet(value) {
    try {
      localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(value));
      return true;
    } catch (error) {
      console.warn("Do úložiště prohlížeče se nevešlo", error);
      return false;
    }
  }

  // --- Supabase klient ------------------------------------------------------
  let sb = null;
  try {
    if (window.supabase && typeof window.supabase.createClient === "function") {
      sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      });
    }
  } catch (error) {
    console.error("Supabase se nepodařilo inicializovat", error);
  }

  const DB_MISSING_CODES = ["42P01", "PGRST205", "PGRST204"];

  function isMissingDatabase(error) {
    if (!error) return false;
    if (DB_MISSING_CODES.includes(error.code)) return true;
    const msg = String(error.message || "").toLowerCase();
    return msg.includes("does not exist") || msg.includes("could not find the table");
  }

  // =========================================================================
  // LIVE backend (Supabase)
  // =========================================================================
  const live = {
    mode: "live",

    async session() {
      if (!sb) return null;
      const { data } = await sb.auth.getSession();
      return (data && data.session) || null;
    },

    onChange(callback) {
      if (!sb) return;
      sb.auth.onAuthStateChange((_event, session) => callback(session || null));
    },

    async signIn(email, password) {
      if (!sb) throw new Error("Připojení k databázi se nezdařilo.");
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
    },

    async signUp(email, password, name) {
      if (!sb) throw new Error("Připojení k databázi se nezdařilo.");
      const { data, error } = await sb.auth.signUp({
        email,
        password,
        options: { data: { display_name: name || email.split("@")[0] } },
      });
      if (error) throw error;
      return Boolean(data && data.session);
    },

    async signOut() {
      if (sb) await sb.auth.signOut();
    },

    async stats() {
      const { data, error } = await sb.rpc("library_stats");
      if (error) throw error;
      return data;
    },

    async subjects() {
      const { data, error } = await sb.rpc("subject_stats");
      if (error) throw error;
      return data;
    },

    async list({ q, subject, type, grade, sort, from, to }) {
      let query = sb
        .from("materials")
        .select("*", { count: "exact" })
        .order(sort === "popular" ? "downloads" : "created_at", { ascending: false })
        .order("created_at", { ascending: false })
        .range(from, to);

      const needle = norm(q);
      if (needle) query = query.ilike("search_key", "%" + needle + "%");
      if (subject) query = query.eq("subject", subject);
      if (type) query = query.eq("material_type", type);
      if (grade) query = query.eq("grade", grade);

      const { data, error, count } = await query;
      if (error) throw error;
      return { rows: Array.isArray(data) ? data : [], total: typeof count === "number" ? count : 0 };
    },

    async get(id) {
      const { data, error } = await sb.from("materials").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },

    async insert(record, file) {
      const user = state.session && state.session.user;
      if (!user) throw new Error("Nejdřív se přihlas.");

      let uploadedPath = null;
      if (file) {
        const ext = String(file.name).split(".").pop().toLowerCase();
        uploadedPath = user.id + "/" + crypto.randomUUID() + "." + ext;
        const { error: uploadError } = await sb.storage.from(BUCKET).upload(uploadedPath, file, {
          contentType: file.type || undefined,
          upsert: false,
        });
        if (uploadError) {
          console.error(uploadError);
          throw new Error(
            /bucket/i.test(uploadError.message)
              ? "Úložiště souborů zatím není v projektu zapnuté."
              : "Soubor se nepodařilo nahrát: " + uploadError.message
          );
        }
      }

      const { data, error } = await sb
        .from("materials")
        .insert({
          owner_id: user.id,
          author_name: record.author_name,
          title: record.title,
          description: record.description,
          subject: record.subject,
          material_type: record.material_type,
          grade: record.grade,
          tags: record.tags,
          file_path: uploadedPath,
          file_name: file ? file.name : null,
          file_type: file ? file.type : null,
          file_size: file ? file.size : null,
          link_url: record.link_url,
        })
        .select()
        .single();

      if (error) {
        if (uploadedPath) await sb.storage.from(BUCKET).remove([uploadedPath]);
        throw error;
      }
      return data;
    },

    async bump(id) {
      await sb.rpc("bump_download", { mid: id });
    },

    fileUrl(item) {
      if (!item.file_path) return item.link_url || "";
      return (
        SUPABASE_URL +
        "/storage/v1/object/public/" +
        BUCKET +
        "/" +
        item.file_path.split("/").map(encodeURIComponent).join("/")
      );
    },
  };

  // =========================================================================
  // DEMO backend (cvičný režim, data v localStorage)
  // =========================================================================
  function freshDemoStore() {
    return {
      materials: DEMO_SEED.map((item) => Object.assign({ owner_id: "demo-user", demo: true }, item)),
      session: null,
    };
  }

  const demo = {
    mode: "demo",

    store() {
      const saved = safeLocalGet();
      if (saved && Array.isArray(saved.materials)) return saved;
      const store = freshDemoStore();
      safeLocalSet(store);
      return store;
    },

    save(store) {
      if (!safeLocalSet(store)) toast("Do prohlížeče se už nevejde další soubor. Smaž něco v demu.");
    },

    async session() {
      return this.store().session || null;
    },

    onChange() {
      /* demo se mění jen akcemi v této stránce */
    },

    async signIn(email, password) {
      if (String(email).trim().toLowerCase() !== DEMO_EMAIL || password !== DEMO_PASSWORD) {
        throw new Error("V demu použij " + DEMO_EMAIL + " a heslo " + DEMO_PASSWORD + ".");
      }
      const store = this.store();
      store.session = {
        user: {
          id: "demo-user",
          email: DEMO_EMAIL,
          user_metadata: { display_name: "Demo účet" },
        },
      };
      this.save(store);
      return store.session;
    },

    async signUp(email, password, name) {
      if (password.length < 8) throw new Error("Heslo musí mít alespoň 8 znaků.");
      const store = this.store();
      store.session = {
        user: {
          id: "demo-user",
          email: String(email).trim(),
          user_metadata: { display_name: name || String(email).split("@")[0] },
        },
      };
      this.save(store);
      return true;
    },

    async signOut() {
      const store = this.store();
      store.session = null;
      this.save(store);
    },

    async stats() {
      const materials = this.store().materials;
      return {
        materials: materials.length,
        subjects: new Set(materials.map((m) => m.subject)).size,
        authors: new Set(materials.map((m) => m.author_name)).size,
      };
    },

    async subjects() {
      const counts = new Map();
      this.store().materials.forEach((m) => counts.set(m.subject, (counts.get(m.subject) || 0) + 1));
      return [...counts.entries()]
        .map(([subject, total]) => ({ subject, total }))
        .sort((a, b) => b.total - a.total || a.subject.localeCompare(b.subject));
    },

    async list({ q, subject, type, grade, sort, from, to }) {
      const needle = norm(q);
      let rows = this.store().materials.slice();

      if (needle) {
        rows = rows.filter((item) =>
          norm([item.title, item.description, item.subject, (item.tags || []).join(" ")].join(" ")).includes(needle)
        );
      }
      if (subject) rows = rows.filter((item) => item.subject === subject);
      if (type) rows = rows.filter((item) => item.material_type === type);
      if (grade) rows = rows.filter((item) => item.grade === grade);

      rows.sort((a, b) => {
        if (sort === "popular") {
          const diff = (b.downloads || 0) - (a.downloads || 0);
          if (diff) return diff;
        }
        return new Date(b.created_at) - new Date(a.created_at);
      });

      return { rows: rows.slice(from, to + 1), total: rows.length };
    },

    async get(id) {
      return this.store().materials.find((item) => item.id === id) || null;
    },

    async insert(record, file) {
      const user = state.session && state.session.user;
      if (!user) throw new Error("Nejdřív se přihlas.");

      const item = {
        id: "demo-" + crypto.randomUUID(),
        owner_id: user.id,
        author_name: record.author_name,
        title: record.title,
        description: record.description,
        subject: record.subject,
        material_type: record.material_type,
        grade: record.grade,
        tags: record.tags,
        file_path: file ? "demo/" + file.name : null,
        file_name: file ? file.name : null,
        file_type: file ? file.type : null,
        file_size: file ? file.size : null,
        link_url: record.link_url,
        downloads: 0,
        created_at: new Date().toISOString(),
        demo: true,
      };

      if (file && file.size <= 1.5 * 1024 * 1024) {
        item.file_data = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ""));
          reader.onerror = () => resolve("");
          reader.readAsDataURL(file);
        });
      }

      const store = this.store();
      store.materials.unshift(item);
      this.save(store);
      return item;
    },

    async bump(id) {
      const store = this.store();
      const item = store.materials.find((row) => row.id === id);
      if (!item) return;
      item.downloads = (item.downloads || 0) + 1;
      this.save(store);
    },

    fileUrl(item) {
      if (item.link_url) return item.link_url;
      return item.file_data || "";
    },
  };

  let api = live;

  // --- vykreslení -----------------------------------------------------------
  function clearResults() {
    ui.results.replaceChildren();
  }

  function renderSkeletons() {
    clearResults();
    for (let i = 0; i < 3; i += 1) {
      const row = el("li", "skeleton");
      row.setAttribute("aria-hidden", "true");
      row.append(el("div", "sk-line w60"), el("div", "sk-line w40"));
      const col = el("div");
      col.append(el("div", "sk-line tall"), el("div", "sk-line"));
      const side = el("div");
      side.append(el("div", "sk-line w60"), el("div", "sk-line w40"));
      row.append(col, side);
      ui.results.append(row);
    }
  }

  function renderStats(stats) {
    const nodes = [ui.statMaterials, ui.statSubjects, ui.statAuthors];
    const values = stats ? [stats.materials, stats.subjects, stats.authors] : null;
    nodes.forEach((node, i) => {
      node.textContent = values ? fmtCount(values[i]) : "—";
    });
    if (stats) ui.catalogEmpty.classList.toggle("hidden", Number(stats.materials) > 0);
  }

  function renderSubjects(rows) {
    ui.subjectGrid.replaceChildren();
    const list = Array.isArray(rows) ? rows.filter((row) => row && row.total !== null) : [];
    if (!list.length) {
      ui.subjectEmpty.classList.remove("hidden");
      return;
    }
    ui.subjectEmpty.classList.add("hidden");
    list.forEach((row) => {
      const card = el("button", "subject-card");
      card.type = "button";
      card.dataset.subject = row.subject;
      card.append(el("span", null, subjectLabel(row.subject)), el("span", "count", fmtCount(row.total)));
      card.addEventListener("click", () => {
        ui.filterSubject.value = row.subject;
        state.subject = row.subject;
        state.page = 0;
        loadMaterials();
        document.getElementById("knihovna").scrollIntoView({ behavior: "smooth", block: "start" });
      });
      ui.subjectGrid.append(card);
    });
  }

  function metaLine(item) {
    const meta = el("div", "item-meta");
    const parts = [el("span", null, subjectLabel(item.subject))];
    if (item.grade) parts.push(el("span", null, gradeLabel(item.grade)));
    if (item.author_name) parts.push(el("span", null, "od " + item.author_name));
    parts.forEach((part, i) => {
      if (i) meta.append(el("span", "sep", "·"));
      meta.append(part);
    });
    (Array.isArray(item.tags) ? item.tags : []).slice(0, 3).forEach((tag) => {
      meta.append(el("span", "sep", "·"));
      meta.append(el("span", "tag", "#" + tag));
    });
    return meta;
  }

  function fileLine(item) {
    if (item.file_path) {
      const ext = String(item.file_path).split(".").pop().toLowerCase();
      const label = FILE_LABEL[ext] || ext.toUpperCase();
      return [label, fmtSize(item.file_size)].filter(Boolean).join(" · ");
    }
    if (item.link_url) return "odkaz";
    return "";
  }

  function renderItems(items, append) {
    if (!append) clearResults();
    items.forEach((item) => {
      const row = el("li", "item");

      const typeCell = el("div");
      const chip = el("span", "chip", typeLabel(item.material_type));
      chip.dataset.type = item.material_type || "jine";
      typeCell.append(chip);

      const body = el("div", "item-body");
      const title = el("h3", "item-title");
      const openTitle = el("button", null, item.title || "Bez názvu");
      openTitle.type = "button";
      openTitle.addEventListener("click", () => openDetail(item.id));
      title.append(openTitle);
      body.append(title);
      if (item.description) body.append(el("p", "item-desc", item.description));
      body.append(metaLine(item));

      const side = el("div", "item-side");
      const file = fileLine(item);
      if (file) side.append(el("span", "item-file", file));
      side.append(el("span", "item-file", fmtDate(item.created_at)));
      const openBtn = el("button", "btn btn-ghost", "Otevřít");
      openBtn.type = "button";
      openBtn.addEventListener("click", () => openMaterial(item));
      side.append(openBtn);

      row.append(typeCell, body, side);
      ui.results.append(row);
    });
  }

  function updateResultCount() {
    if (state.dbMissing) return;
    const filtering = Boolean(state.q || state.subject || state.type || state.grade);
    if (!state.total) {
      ui.resultCount.textContent = filtering ? "Nic nenalezeno" : "Zatím žádné materiály";
      return;
    }
    const shown = state.items.length;
    const suffix = state.total === 1 ? " materiál" : state.total < 5 ? " materiály" : " materiálů";
    ui.resultCount.textContent =
      state.total === shown
        ? fmtCount(state.total) + suffix
        : "Zobrazeno " + fmtCount(shown) + " z " + fmtCount(state.total) + " materiálů";
  }

  function showDemoUi(on) {
    ui.demoRibbon.classList.toggle("hidden", !on);
    if (!on) ui.demoBanner.classList.add("hidden");
    document.body.classList.toggle("is-demo", on);
  }

  function dbDown() {
    if (state.mode === "demo") return;
    state.dbMissing = true;
    renderStats(null);
    ui.subjectEmpty.classList.remove("hidden");
    ui.resultCount.textContent = "Knihovna se připravuje";
    clearResults();
    ui.demoBanner.classList.remove("hidden");
    ui.resultsEmpty.classList.remove("hidden");
    ui.resultsEmptyText.textContent =
      "Databáze materiálů ještě není založená. Můžeš si ale knihovnu hned vyzkoušet v demu — cvičný účet už je hotový.";
    ui.emptyUpload.classList.add("hidden");
  }

  // --- načítání dat ---------------------------------------------------------
  async function loadStats() {
    try {
      renderStats(await api.stats());
    } catch (error) {
      if (isMissingDatabase(error)) dbDown();
      else console.warn("Statistiky se nepodařilo načíst", error);
    }
  }

  async function loadSubjects() {
    try {
      renderSubjects(await api.subjects());
    } catch (error) {
      if (isMissingDatabase(error)) dbDown();
      else console.warn("Předměty se nepodařilo načíst", error);
    }
  }

  let loadSeq = 0;

  async function loadMaterials(append) {
    const seq = ++loadSeq;
    state.loading = true;
    ui.loadMore.disabled = true;
    if (!append) {
      state.page = 0;
      state.items = [];
      renderSkeletons();
      ui.resultsEmpty.classList.add("hidden");
      ui.loadMore.classList.add("hidden");
    }

    const from = state.page * PAGE_SIZE;
    try {
      const { rows, total } = await api.list({
        q: state.q,
        subject: state.subject,
        type: state.type,
        grade: state.grade,
        sort: state.sort,
        from,
        to: from + PAGE_SIZE - 1,
      });

      if (seq !== loadSeq) return; // mezitím přišel novější dotaz
      state.loading = false;
      ui.loadMore.disabled = false;

      if (append) state.items = state.items.concat(rows);
      else {
        state.items = rows;
        state.total = total;
      }

      renderItems(rows, append);
      updateResultCount();

      const nothing = state.items.length === 0;
      ui.resultsEmpty.classList.toggle("hidden", !nothing);
      if (nothing) {
        const filtering = Boolean(state.q || state.subject || state.type || state.grade);
        ui.resultsEmptyText.textContent = filtering
          ? "Zkus jiné téma, jiný předmět nebo zruš filtry. Nebo materiál nahraj — třeba chybí."
          : "Knihovna je zatím prázdná. Nahraj první materiál a ostatní už ho najdou.";
        ui.emptyUpload.classList.toggle("hidden", state.dbMissing && state.mode !== "demo");
      }

      ui.loadMore.classList.toggle("hidden", !(!nothing && state.items.length < state.total));
      state.page += 1;
    } catch (error) {
      if (seq !== loadSeq) return;
      state.loading = false;
      ui.loadMore.disabled = false;
      if (isMissingDatabase(error)) {
        dbDown();
        return;
      }
      console.error(error);
      clearResults();
      ui.resultCount.textContent = "Načtení selhalo";
      ui.resultsEmpty.classList.remove("hidden");
      ui.resultsEmptyText.textContent = "Materiály se nepodařilo načíst. Zkus to prosím znovu.";
      ui.emptyUpload.classList.add("hidden");
    }
  }

  function reloadAll() {
    loadStats();
    loadSubjects();
    loadMaterials();
  }

  // --- detail ---------------------------------------------------------------
  const detailDialog = $("detailDialog");

  function fact(label, value) {
    const box = el("div");
    box.append(el("span", "mono", label), el("span", null, value));
    return box;
  }

  async function openDetail(id) {
    let item = state.items.find((row) => row.id === id) || null;
    if (!item) {
      try {
        item = await api.get(id);
      } catch (error) {
        console.warn(error);
      }
    }
    if (item) openMaterial(item);
  }

  function openMaterial(item) {
    $("detailTitle").textContent = item.title || "Materiál";
    $("detailKicker").textContent = typeLabel(item.material_type) + " · " + subjectLabel(item.subject);

    const body = $("detailBody");
    body.replaceChildren();

    const meta = el("div", "detail-row");
    meta.append(fact("Předmět", subjectLabel(item.subject)));
    if (item.grade) meta.append(fact("Ročník", gradeLabel(item.grade)));
    meta.append(fact("Nahráno", fmtDate(item.created_at)));
    if (item.author_name) meta.append(fact("Nahrál", item.author_name));
    body.append(meta);

    if (item.description) body.append(el("p", "detail-desc", item.description));

    const tags = Array.isArray(item.tags) ? item.tags : [];
    if (tags.length) {
      const tagRow = el("div", "detail-row");
      tags.forEach((tag) => tagRow.append(el("span", "chip", "#" + tag)));
      body.append(tagRow);
    }

    const file = fileLine(item);
    if (file) {
      body.append(el("p", "detail-file", "Soubor: " + file + (item.file_name ? " · " + item.file_name : "")));
    }

    const actions = el("div", "detail-actions");
    if (item.file_path || item.link_url) {
      const openButton = el("button", "btn btn-ink", item.link_url ? "Otevřít odkaz" : "Otevřít soubor");
      openButton.type = "button";
      openButton.addEventListener("click", () => openMaterialFile(item));
      actions.append(openButton);
    }
    const similar = el("button", "btn btn-ghost", "Podobné materiály");
    similar.type = "button";
    similar.addEventListener("click", () => {
      detailDialog.close();
      ui.searchInput.value = item.title || "";
      ui.libSearch.value = item.title || "";
      state.q = item.title || "";
      state.page = 0;
      loadMaterials();
      document.getElementById("knihovna").scrollIntoView({ behavior: "smooth" });
    });
    actions.append(similar);
    body.append(actions);

    if (!detailDialog.open) detailDialog.showModal();
  }

  async function openMaterialFile(item) {
    const url = api.fileUrl(item);
    if (!url) {
      toast("V ukázkovém režimu se soubor neukládá, takže ho nejde otevřít.");
      return;
    }
    if (item.id) {
      api.bump(item.id).catch((error) => console.warn("Počítadlo se nezvýšilo", error));
    }

    if (url.startsWith("data:")) {
      try {
        const blob = await (await fetch(url)).blob();
        window.open(URL.createObjectURL(blob), "_blank", "noopener");
      } catch (_) {
        toast("Soubor z dema se nepodařilo otevřít.");
      }
      return;
    }
    window.open(url, "_blank", "noopener");
    if (detailDialog.open) detailDialog.close();
  }

  // --- přihlášení -----------------------------------------------------------
  const authDialog = $("authDialog");
  const authForm = $("authForm");
  const authMsg = $("authMsg");

  function setAuthMode(mode) {
    state.authMode = mode;
    const signup = mode === "signup";
    $("tabSignIn").classList.toggle("is-active", !signup);
    $("tabSignUp").classList.toggle("is-active", signup);
    $("tabSignIn").setAttribute("aria-selected", String(!signup));
    $("tabSignUp").setAttribute("aria-selected", String(signup));
    $("authTitle").textContent = signup ? "Vytvořit účet" : "Přihlásit se";
    $("authKicker").textContent = signup ? "Nový účet" : "Účet";
    $("authSubmit").textContent = signup ? "Vytvořit účet" : "Přihlásit se";
    $("nameField").classList.toggle("hidden", !signup);
    $("authHint").textContent = signup
      ? "Stačí běžný e-mail, žádná školní adresa. Účet je pro studenty, učitele i rodiče."
      : "Účet je zdarma. Žádná školní adresa není potřeba.";
    $("authPassword").autocomplete = signup ? "new-password" : "current-password";
    authMsg.textContent = "";
    authMsg.className = "form-msg";
  }

  function openAuth(mode) {
    setAuthMode(mode || "signin");
    if (!authDialog.open) authDialog.showModal();
  }

  function authErrorText(error) {
    const raw = String((error && error.message) || "");
    if (/invalid login credentials/i.test(raw)) return "Nesedí e-mail nebo heslo.";
    if (/email not confirmed/i.test(raw)) return "E-mail ještě není potvrzený. Koukni do schránky (i do spamu).";
    if (/already registered|already been registered|user already exists/i.test(raw)) {
      return "Účet s tímto e-mailem už existuje. Přihlas se.";
    }
    if (/password/i.test(raw) && /(6|8) characters/i.test(raw)) return "Heslo musí mít alespoň 8 znaků.";
    if (/valid email/i.test(raw)) return "Zadej platný e-mail.";
    if (/signups? not allowed|signup is disabled/i.test(raw)) {
      return "Registrace je v projektu vypnutá. Musí ji zapnout správce.";
    }
    return raw || "Něco se pokazilo. Zkus to znovu.";
  }

  function showSession(session) {
    state.session = session;
    const signed = Boolean(session && session.user);
    ui.authOpen.classList.toggle("hidden", signed);
    ui.accountBox.classList.toggle("hidden", !signed);
    if (signed) {
      const meta = session.user.user_metadata || {};
      const name = meta.display_name || meta.full_name || String(session.user.email || "").split("@")[0];
      ui.accountName.textContent = name;
      ui.accountName.title = session.user.email || "";
    }
  }

  authForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = $("authEmail").value.trim();
    const password = $("authPassword").value;
    const name = $("authName").value.trim();
    const submit = $("authSubmit");

    authMsg.textContent = "";
    authMsg.className = "form-msg";

    if (!email || !password) {
      authMsg.textContent = "Vyplň e-mail i heslo.";
      return;
    }
    if (password.length < 8) {
      authMsg.textContent = "Heslo musí mít alespoň 8 znaků.";
      return;
    }

    submit.disabled = true;
    submit.textContent = state.authMode === "signup" ? "Vytvářím…" : "Přihlašuji…";

    try {
      if (state.authMode === "signup") {
        const immediate = await api.signUp(email, password, name);
        if (immediate) {
          const session = await api.session();
          showSession(session);
          authDialog.close();
          toast("Účet je hotový. Vítej v knihovně.");
          afterSignIn();
        } else {
          authMsg.className = "form-msg ok";
          authMsg.textContent = "Účet je vytvořený. Potvrdit ho musíš e-mailem — pak se přihlas.";
        }
      } else {
        await api.signIn(email, password);
        const session = await api.session();
        showSession(session);
        authDialog.close();
        toast("Přihlášeno.");
        afterSignIn();
      }
    } catch (error) {
      authMsg.className = "form-msg";
      authMsg.textContent = authErrorText(error);
    } finally {
      submit.disabled = false;
      submit.textContent = state.authMode === "signup" ? "Vytvořit účet" : "Přihlásit se";
    }
  });

  function afterSignIn() {
    reloadAll();
    if (uploadPending) {
      uploadPending = false;
      openUpload();
    }
  }

  function fillDemoFields(event) {
    if (event) event.preventDefault();
    if (!authDialog.open) openAuth("signin");
    $("authEmail").value = DEMO_EMAIL;
    $("authPassword").value = DEMO_PASSWORD;
    $("authPassword").focus();
  }

  async function enterDemo(event) {
    if (event) event.preventDefault();
    try {
      localStorage.setItem(DEMO_MODE_KEY, "1");
    } catch (_) {
      /* soukromý režim */
    }
    api = demo;
    state.mode = "demo";
    state.dbMissing = false;
    if (authDialog.open) authDialog.close();
    const session = await demo.session();
    if (!session) {
      await demo.signIn(DEMO_EMAIL, DEMO_PASSWORD);
      showSession(await demo.session());
    } else {
      showSession(session);
    }
    showDemoUi(true);
    resetFilters();
    reloadAll();
    toast("Demo režim: ukázková data jen v tomto prohlížeči.");
    document.getElementById("knihovna").scrollIntoView({ behavior: "smooth" });
  }

  async function exitDemo() {
    try {
      localStorage.removeItem(DEMO_MODE_KEY);
    } catch (_) {
      /* soukromý režim */
    }
    api = live;
    state.mode = "live";
    state.dbMissing = false;
    showDemoUi(false);
    const session = sb ? ((await sb.auth.getSession()).data || {}).session : null;
    showSession(session || null);
    reloadAll();
    toast("Demo vypnuto.");
  }

  ui.signOutBtn.addEventListener("click", async () => {
    await api.signOut();
    showSession(null);
    if (state.mode === "demo") {
      state.session = null;
      toast("Odhlášeno z dema. Data v prohlížeči zůstávají.");
      reloadAll();
      return;
    }
    toast("Odhlášeno.");
  });

  $("tabSignIn").addEventListener("click", () => setAuthMode("signin"));
  $("tabSignUp").addEventListener("click", () => setAuthMode("signup"));
  ui.authOpen.addEventListener("click", () => openAuth("signin"));
  $("demoFill").addEventListener("click", fillDemoFields);
  $("demoStart").addEventListener("click", enterDemo);
  ui.demoBannerStart.addEventListener("click", enterDemo);
  ui.demoExit.addEventListener("click", exitDemo);

  // --- nahrání materiálu ----------------------------------------------------
  const uploadDialog = $("uploadDialog");
  const uploadForm = $("uploadForm");
  const uploadMsg = $("uploadMsg");
  let uploadPending = false;

  function fillSubjectSelect(node, placeholder) {
    node.replaceChildren();
    if (placeholder) {
      const first = el("option", null, placeholder);
      first.value = "";
      node.append(first);
    }
    SUBJECTS.forEach(([slug, label]) => {
      const option = el("option", null, label);
      option.value = slug;
      node.append(option);
    });
  }

  function openUpload() {
    if (!state.session) {
      uploadPending = true;
      openAuth("signup");
      toast("Nejdřív se přihlas, ať víme, kdo materiál nahrál.");
      return;
    }
    uploadMsg.textContent = "";
    uploadMsg.className = "form-msg";
    uploadForm.reset();
    uploadDialog.showModal();
  }

  ui.uploadOpen.addEventListener("click", openUpload);
  ui.emptyUpload.addEventListener("click", openUpload);

  function parseTags(value) {
    return String(value || "")
      .split(",")
      .map((tag) => tag.trim().toLowerCase().replace(/\s+/g, " "))
      .filter(Boolean)
      .slice(0, 6)
      .map((tag) => tag.slice(0, 24));
  }

  const ALLOWED_EXT = ["pdf", "doc", "docx", "ppt", "pptx", "odt", "txt", "png", "jpg", "jpeg", "webp"];

  uploadForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!state.session) return;

    const title = $("uploadName").value.trim();
    const subject = $("uploadSubject").value;
    const materialType = $("uploadType").value;
    const grade = $("uploadGrade").value;
    const description = $("uploadDesc").value.trim();
    const tags = parseTags($("uploadTags").value);
    const link = $("uploadLink").value.trim();
    const file = $("uploadFile").files[0];
    const rights = $("uploadRights").checked;
    const submit = $("uploadSubmit");

    uploadMsg.className = "form-msg";
    uploadMsg.textContent = "";

    if (title.length < 3) return (uploadMsg.textContent = "Název musí mít alespoň 3 znaky.");
    if (!subject) return (uploadMsg.textContent = "Vyber předmět.");
    if (!file && !link) return (uploadMsg.textContent = "Přidej soubor nebo odkaz.");
    if (!rights) return (uploadMsg.textContent = "Potvrď, že materiál smíš sdílet.");
    if (link && !/^https?:\/\//i.test(link)) return (uploadMsg.textContent = "Odkaz musí začínat http:// nebo https://.");

    if (file) {
      const ext = String(file.name).split(".").pop().toLowerCase();
      if (!ALLOWED_EXT.includes(ext)) {
        uploadMsg.textContent = "Tento typ souboru nejde nahrát. Použij PDF, obrázek nebo dokument.";
        return;
      }
      if (file.size > MAX_FILE_MB * 1024 * 1024) {
        uploadMsg.textContent = "Soubor je větší než " + MAX_FILE_MB + " MB.";
        return;
      }
    }

    submit.disabled = true;
    submit.textContent = "Nahrávám…";

    try {
      const user = state.session.user;
      const displayName =
        (user.user_metadata && (user.user_metadata.display_name || user.user_metadata.full_name)) ||
        String(user.email || "").split("@")[0];

      const item = await api.insert(
        {
          author_name: displayName,
          title,
          description,
          subject,
          material_type: materialType,
          grade,
          tags,
          link_url: link || null,
        },
        file
      );

      uploadDialog.close();
      toast(state.mode === "demo" ? "Materiál je v demu." : "Materiál je v knihovně.");
      state.q = "";
      ui.searchInput.value = "";
      ui.libSearch.value = "";
      state.page = 0;
      await loadMaterials();
      loadStats();
      loadSubjects();
      if (item && item.id) openMaterial(item);
    } catch (error) {
      console.error(error);
      uploadMsg.textContent = isMissingDatabase(error)
        ? "Tabulka materiálů zatím není v databázi založená. Vyzkoušej to v demu."
        : error.message || "Nahrání se nepodařilo.";
    } finally {
      submit.disabled = false;
      submit.textContent = "Nahrát materiál";
    }
  });

  // --- filtry a hledání -----------------------------------------------------
  function resetFilters() {
    ui.libSearch.value = "";
    ui.searchInput.value = "";
    ui.filterSubject.value = "";
    ui.filterType.value = "";
    ui.filterGrade.value = "";
    ui.filterSort.value = "new";
    state.q = "";
    state.subject = "";
    state.type = "";
    state.grade = "";
    state.sort = "new";
    state.page = 0;
  }

  function applyFiltersFromUi() {
    state.q = ui.libSearch.value.trim();
    state.subject = ui.filterSubject.value;
    state.type = ui.filterType.value;
    state.grade = ui.filterGrade.value;
    state.sort = ui.filterSort.value;
    ui.searchInput.value = state.q;
    state.page = 0;
    loadMaterials();
  }

  ui.searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    ui.libSearch.value = ui.searchInput.value.trim();
    applyFiltersFromUi();
    document.getElementById("knihovna").scrollIntoView({ behavior: "smooth" });
  });

  const liveSearch = debounce(() => {
    state.q = ui.libSearch.value.trim();
    ui.searchInput.value = state.q;
    state.page = 0;
    loadMaterials();
  }, 320);

  ui.libSearch.addEventListener("input", liveSearch);
  [ui.filterSubject, ui.filterType, ui.filterGrade, ui.filterSort].forEach((node) => {
    node.addEventListener("change", applyFiltersFromUi);
  });

  ui.resetFilters.addEventListener("click", () => {
    resetFilters();
    loadMaterials();
  });

  ui.loadMore.addEventListener("click", () => loadMaterials(true));

  document.querySelectorAll("[data-quick-type]").forEach((button) => {
    button.addEventListener("click", () => {
      ui.filterType.value = button.dataset.quickType;
      applyFiltersFromUi();
      document.getElementById("knihovna").scrollIntoView({ behavior: "smooth" });
    });
  });

  // --- asistent -------------------------------------------------------------
  const assistant = $("assistantPanel");
  const assistantLog = $("assistantLog");
  const assistantForm = $("assistantForm");
  const assistantInput = $("assistantInput");
  const assistantStatus = $("assistantStatus");

  function setAssistant(open) {
    assistant.classList.toggle("is-open", open);
    assistant.setAttribute("aria-hidden", String(!open));
    if (open) setTimeout(() => assistantInput.focus(), 180);
  }

  ui.assistantToggle.addEventListener("click", () => setAssistant(!assistant.classList.contains("is-open")));
  $("assistantClose").addEventListener("click", () => setAssistant(false));
  $("assistantFooter").addEventListener("click", () => {
    setAssistant(true);
    assistant.scrollIntoView({ block: "nearest" });
  });

  function addMessage(role, text, sources, note) {
    const wrap = el("div", "msg " + (role === "user" ? "msg-user" : "msg-bot"));
    wrap.append(el("p", null, text));
    if (note) wrap.append(el("p", "msg-note", note));
    if (Array.isArray(sources) && sources.length) {
      const box = el("div", "msg-sources");
      sources.forEach((source) => {
        const link = el("button", null, "→ " + source.title);
        link.type = "button";
        link.addEventListener("click", () => {
          setAssistant(false);
          openDetail(source.id);
        });
        box.append(link);
      });
      wrap.append(box);
    }
    assistantLog.append(wrap);
    assistantLog.scrollTop = assistantLog.scrollHeight;
    return wrap;
  }

  function addTyping() {
    const wrap = el("div", "msg msg-bot");
    const dots = el("span", "typing");
    dots.append(el("i"), el("i"), el("i"));
    wrap.append(dots);
    assistantLog.append(wrap);
    assistantLog.scrollTop = assistantLog.scrollHeight;
    return wrap;
  }

  // slova, která nic nevyhledají (typy materiálů a běžná slovesa)
  const SEARCH_STOP = new Set([
    "pracovni", "list", "listy", "zapis", "zapisy", "reseni", "test", "testy",
    "material", "materialy", "nejaky", "nejaka", "mate", "mate", "prosim", "neco",
    "hledam", "najit", "najdi", "chci", "potrebuju", "pro", "ktery", "ktera", "jaky",
    "knihovna", "knihovne", "knihovny", "vsechno", "vsechny", "vsech", "nebo", "jsou",
  ]);

  async function materialsForQuestion(question) {
    // české koncovky: "fyziky" → "fyzik", aby se našlo i "fyzika"
    const words = norm(question)
      .split(" ")
      .filter((word) => word.length > 3 && !SEARCH_STOP.has(word));
    const stems = [...new Set(words.map((word) => word.slice(0, 5)))];
    const probes = stems.length ? stems.slice(0, 3) : [norm(question)].filter(Boolean);

    const found = new Map();
    for (const probe of probes) {
      try {
        const { rows } = await api.list({
          q: probe,
          subject: "",
          type: "",
          grade: "",
          sort: "new",
          from: 0,
          to: 5,
        });
        rows.forEach((row) => {
          if (!found.has(row.id)) found.set(row.id, row);
        });
      } catch (error) {
        console.warn("Hledání pro asistenta selhalo", error);
      }
      if (found.size >= 4) break;
    }
    return [...found.values()].slice(0, 4);
  }

  function demoAssistantReply(question, context) {
    if (context.length) {
      const lines = context
        .slice(0, 3)
        .map((item) => "• " + item.title + " — " + subjectLabel(item.subject) + ", " + typeLabel(item.material_type))
        .join("\n");
      return (
        "K tomuto dotazu jsou v knihovně tyto materiály:\n\n" +
        lines +
        "\n\nOtevři si je přes odkazy níže. V demu neběží model, takže neumím látku vysvětlit — to umí až nasazená verze s klíčem k AI."
      );
    }
    return (
      "K tématu „" +
      question +
      "“ jsem v knihovně nic nenašel. Zkus jiné slovo, jiný předmět, nebo se podívej na všechny materiály."
    );
  }

  assistantForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (state.assistantBusy) return;
    const text = assistantInput.value.trim();
    if (!text) return;

    assistantInput.value = "";
    addMessage("user", text);
    state.chat.push({ role: "user", content: text });
    state.assistantBusy = true;
    $("assistantSend").disabled = true;
    assistantStatus.textContent = "Hledám v knihovně…";

    const typing = addTyping();

    try {
      const context = await materialsForQuestion(text);
      assistantStatus.textContent = "Přemýšlím…";

      if (state.mode === "demo") {
        typing.remove();
        const reply = demoAssistantReply(text, context);
        addMessage("bot", reply, context.slice(0, 3), "Ukázková odpověď bez modelu (demo).");
        state.chat.push({ role: "assistant", content: reply });
        assistantStatus.textContent = "Zeptej se na materiály i na učivo.";
        return;
      }

      const response = await fetch("/api/asistent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: state.chat.slice(-8),
          materials: context.map((item) => ({
            title: item.title,
            subject: subjectLabel(item.subject),
            type: typeLabel(item.material_type),
            grade: gradeLabel(item.grade),
            description: String(item.description || "").slice(0, 280),
          })),
        }),
      });

      typing.remove();

      if (!response.ok) {
        let detail = "";
        try {
          const body = await response.json();
          detail = body && body.error ? " (" + body.error + ")" : "";
        } catch (_) {
          /* bez detailu */
        }
        addMessage(
          "bot",
          response.status === 404 || response.status === 501
            ? "Asistent zatím není na tomto serveru zapnutý. Po nasazení s klíčem k modelu bude odpovídat tady."
            : "Asistent teď neodpovídá" + detail + ". Zkus to za chvíli znovu."
        );
        assistantStatus.textContent = "Zeptej se na materiály i na učivo.";
        return;
      }

      const body = await response.json();
      const reply = String(body.reply || "").trim() || "Na tohle nemám odpověď.";
      addMessage("bot", reply, context.slice(0, 3));
      state.chat.push({ role: "assistant", content: reply });
      assistantStatus.textContent = "Zeptej se na materiály i na učivo.";
    } catch (error) {
      typing.remove();
      console.error(error);
      addMessage(
        "bot",
        "Spojení s asistentem se nepodařilo. Když stránku otevíráš lokálně, API běží až na nasazeném webu."
      );
      assistantStatus.textContent = "Zeptej se na materiály i na učivo.";
    } finally {
      state.assistantBusy = false;
      $("assistantSend").disabled = false;
      assistantInput.focus();
    }
  });

  assistantInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      assistantForm.requestSubmit();
    }
  });

  document.querySelectorAll("#assistantSuggest button").forEach((button) => {
    button.addEventListener("click", () => {
      assistantInput.value = button.textContent.trim();
      assistantForm.requestSubmit();
    });
  });

  // --- zavírání dialogů -----------------------------------------------------
  document.querySelectorAll("[data-close]").forEach((button) => {
    button.addEventListener("click", () => {
      const dialog = $(button.dataset.close);
      if (dialog && dialog.open) dialog.close();
    });
  });

  [authDialog, uploadDialog, detailDialog].forEach((dialog) => {
    if (!dialog) return;
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
  });

  // --- start ----------------------------------------------------------------
  fillSubjectSelect(ui.filterSubject, "Všechny");
  fillSubjectSelect($("uploadSubject"), null);
  if (ui.year) ui.year.textContent = String(new Date().getFullYear());

  async function start() {
    let demoStored = false;
    try {
      demoStored = localStorage.getItem(DEMO_MODE_KEY) === "1";
    } catch (_) {
      demoStored = false;
    }
    const wantsDemo = new URLSearchParams(location.search).get("demo") === "1" || demoStored;

    if (wantsDemo) {
      api = demo;
      state.mode = "demo";
      showSession(await demo.session());
      showDemoUi(true);
    } else if (sb) {
      api = live;
      showSession(await live.session());
      live.onChange((session) => showSession(session));
    } else {
      api = demo;
      state.mode = "demo";
      showDemoUi(true);
      toast("Bez připojení k databázi běží ukázkový režim.");
    }

    if (!state.session && state.mode === "demo" && wantsDemo) {
      await demo.signIn(DEMO_EMAIL, DEMO_PASSWORD);
      showSession(await demo.session());
    }

    renderSkeletons();
    reloadAll();
  }

  start();
})();
