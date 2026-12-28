
    // ============================================================================
    // NAČÍTÁNÍ DAT ZE SUPABASE
    // ============================================================================
    // Každou tabulku jde načíst samostatně. Po smazání nebo vložení se dotahuje
    // jen ta jedna – dřív se po každé akci stahovalo všech osm tabulek, včetně
    // base64 fotek u zápisů a avatarů u profilů, což se počítá do kvóty přenosu.
    // Limity jsou tu kvůli egress kvótě Supabase: dřív se tahaly celé tabulky.
    const tableLoaders = {
      notes: async () => {
        const res = await sb.from("notes").select("*").order("created_at", { ascending: false }).limit(300);
        if (!res.error && res.data) {
          await signPhotoRefs(res.data.map(n => n.image_data));
          state.notes = res.data.filter(n => n.subject !== "__CONFIG__" && !n.deleted_at).map(n => ({
            id: n.id, classCode: safeCode(rowClass(n)), subject: safeCode(n.subject), type: n.type, title: n.title, content: n.content || "",
            imageData: n.image_data || "", images: parseNoteImages(n.image_data), fileName: n.file_name || "",
            ocrText: n.ocr_text || "", author: n.author_email, createdAt: n.created_at
          }));
        }
        return res;
      },
      exams: async () => {
        const res = await sb.from("exams").select("*").order("exam_date", { ascending: true }).limit(200);
        if (!res.error && res.data) {
          state.exams = res.data.filter(e => !e.deleted_at).map(e => ({ id: e.id, classCode: safeCode(rowClass(e)), subject: safeCode(e.subject), topic: e.topic, date: e.exam_date, author: e.author_email }));
        }
        return res;
      },
      qa: async () => {
        const res = await sb.from("qa").select("*").neq("subject", "__GLOBAL_CHAT__").order("created_at", { ascending: false }).limit(300);
        if (!res.error && res.data) {
          state.qa = res.data.filter(q => !q.deleted_at).map(q => ({
            id: q.id, classCode: safeCode(rowClass(q)), subject: safeCode(q.subject), question: q.question, replies: Array.isArray(q.replies) ? q.replies : [], author: q.author_email
          }));
        }
        return res;
      },
      // Chat se načítá bez sloupce replies (u zpráv se nepoužívá) a rovnou si
      // poznamená id poslední zprávy, aby se dál dotahovaly jen nové přírůstky.
      chat: async () => {
        const res = await sb.from("qa")
          .select("id, class_code, question, author_email, created_at, deleted_at")
          .eq("subject", "__GLOBAL_CHAT__")
          .order("created_at", { ascending: false })
          .limit(80);
        if (!res.error && res.data) {
          state.globalChat = res.data.filter(q => !q.deleted_at).map(q => ({
            id: q.id, classCode: safeCode(rowClass(q)), message: q.question, author: q.author_email, createdAt: q.created_at
          })).reverse();
          chatSyncCursor = state.globalChat.reduce((max, m) => Math.max(max, Number(m.id) || 0), 0);
          chatLastFullSync = Date.now();
        }
        return res;
      },
      profiles: async () => {
        const res = await sb.from("profiles").select("*").limit(500);
        if (!res.error && res.data) {
          const map = {};
          res.data.forEach(p => { map[String(p.email).toLowerCase()] = p; });
          state.profiles = map;
        }
        return res;
      },
      likes: async () => {
        const res = await sb.from("note_likes").select("*").limit(2000);
        if (!res.error && res.data) state.likes = res.data;
        return res;
      },
      suggestions: async () => {
        const res = await sb.from("suggestions").select("*").order("created_at", { ascending: false }).limit(200);
        if (!res.error && res.data) state.suggestions = res.data;
        return res;
      },
      alerts: async () => {
        const res = await sb.from("schedule_alerts").select("*").order("alert_date", { ascending: true }).limit(200);
        if (!res.error && res.data) state.alerts = res.data;
        return res;
      }
    };

    // Názvy tabulek z databáze → klíče loaderů (jedna tabulka se může jmenovat jinak).
    const TABLE_LOADER_ALIASES = { notes: "notes", exams: "exams", qa: "qa", profiles: "profiles", note_likes: "likes", suggestions: "suggestions", schedule_alerts: "alerts" };

    function reloadViews() {
      updateTopbarProfileButton();
      updateAdminTargetDropdowns();
      updateAiKeyButtonBadge();
      renderAll();
      renderGlobalChat();
    }

    async function loadAdmins() {
      const { data, error } = await sb.from("admins").select("email");
      if (error || !data || !data.length) return;
      ADMIN_EMAILS = data.map(row => String(row.email).toLowerCase());
      document.getElementById("adminNavBtn")?.classList.toggle("hidden", !isAdmin());
    }

    // Než poprvé dorazí data, ukazují seznamy šedé obrysy místo „zatím nic“.
    let firstLoad = false, loadedOnce = false;

    window.loadAllFromSupabase = async function() {
      if (!sb || !currentUser) return;
      const lists = ["quickDashboardGrid", "examList", "notesList", "qaList"].map(id => document.getElementById(id));
      if (!loadedOnce) {
        firstLoad = true;
        lists.forEach(list => list.classList.add("is-loading"));
        renderAll();
      }
      try {
        await loadAdmins();
        await Promise.all(Object.values(tableLoaders).map(load => load()));
      } catch (e) { console.warn("Chyba načítání dat:", e); }
      if (!firstLoad) return reloadViews();
      window.revealLoaded(lists, () => {
        firstLoad = false;
        loadedOnce = true;
        lists.forEach(list => list.classList.remove("is-loading"));
        reloadViews();
      });
    };

    // Dotáhne jen vyjmenované tabulky (např. po smazání zápisu jen "notes").
    async function refreshTables(tables) {
      if (!sb || !currentUser) return;
      const names = [...new Set([].concat(tables).map(name => TABLE_LOADER_ALIASES[name] || name))]
        .filter(name => Object.prototype.hasOwnProperty.call(tableLoaders, name));
      if (!names.length) return;
      try {
        await Promise.all(names.map(name => tableLoaders[name]()));
        reloadViews();
      } catch (e) { console.warn("Chyba načítání dat:", e); }
    }

    // Vloží řádek a při chybějícím sloupci class_code (nerozběhnutý supabase/classes.sql)
    // to zkusí znovu bez něj, aby web studentům nepadal.
    // Volitelné sloupce, které nemusí být v databázi, dokud se nespustí migrace.
    const OPTIONAL_COLUMNS = ["class_code", "ocr_text"];
    async function insertRow(table, payload) {
      if (!sb) return { error: { message: "Supabase klient není načten." } };
      const body = { ...payload };
      let result = await sb.from(table).insert([body]);
      for (let attempt = 0; attempt < OPTIONAL_COLUMNS.length && result.error; attempt += 1) {
        const message = result.error.message || "";
        const missing = OPTIONAL_COLUMNS.find(col => col in body && new RegExp(col, "i").test(message));
        if (!missing) break;
        console.warn(`Sloupec ${missing} v databázi chybí – spusť migraci v supabase/. Ukládám bez něj.`);
        delete body[missing];
        result = await sb.from(table).insert([body]);
      }
      if (result.error && isNetworkFailure(result.error)) queueOfflineWrite(table, body);
      return result;
    }

    // --- Offline fronta: zápis, který neprošel kvůli výpadku sítě, se pošle, až se připojení vrátí.
    const OFFLINE_QUEUE_KEY = "studyhub_offline_writes_v1";
    const OFFLINE_QUEUE_LIMIT_BYTES = 1800000;

    function isNetworkFailure(error) {
      const message = String((error && (error.message || error.error_description)) || error || "");
      return !navigator.onLine || /failed to fetch|networkerror|load failed|network request failed|timeout/i.test(message);
    }

    function readOfflineQueue() {
      try {
        const list = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || "[]");
        return Array.isArray(list) ? list : [];
      } catch (e) { return []; }
    }

    function writeOfflineQueue(list) {
      try { localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(list.slice(-40))); } catch (e) {}
    }

    function queueOfflineWrite(table, payload) {
      let size = 0;
      try { size = JSON.stringify(payload).length; } catch (e) { size = 0; }
      if (size > OFFLINE_QUEUE_LIMIT_BYTES) {
        window.studyhubToast?.("Jsi offline a příloha je moc velká na uložení do fronty. Zkus to, až budeš online.", { type: "error", timeout: 6000 });
        return false;
      }
      const list = readOfflineQueue();
      list.push({ table, payload, at: new Date().toISOString() });
      writeOfflineQueue(list);
      window.studyhubToast?.("Jsi offline. Uložil jsem to u sebe a pošlu, až se připojení vrátí.", { type: "info", timeout: 5000 });
      return true;
    }

    let offlineFlushRunning = false;
    window.flushOfflineQueue = async function() {
      if (!sb || !navigator.onLine || offlineFlushRunning) return;
      const list = readOfflineQueue();
      if (!list.length) return;
      offlineFlushRunning = true;
      const remaining = [];
      let sent = 0;
      for (const item of list) {
        const { error } = await sb.from(item.table).insert([item.payload]);
        if (!error) { sent += 1; continue; }
        if (String(error.code || "") === "23505") continue; // už tam je, neposílat znovu
        if (isNetworkFailure(error)) { remaining.push(item); continue; }
        console.warn("Položku z offline fronty nešlo uložit:", error.message);
      }
      writeOfflineQueue(remaining);
      offlineFlushRunning = false;
      if (sent) {
        window.studyhubToast?.(`Offline fronta odeslána (${sent}).`, { type: "success" });
        if (typeof window.loadAllFromSupabase === "function") await window.loadAllFromSupabase();
      }
    };

    window.addEventListener("online", () => window.flushOfflineQueue());
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") window.flushOfflineQueue();
    });

    function updateTopbarProfileButton() {
      if (!currentUser) return;
      const u = getDisplayUser(currentUser.email);
      const profileButton = document.getElementById("profileNavButton");
      if (!profileButton) return;
      profileButton.title = u.name;
      document.getElementById("appMoreAvatar").innerHTML = renderAvatarCircle(u, "w-11 h-11 text-lg");
    }

    function updateAdminTargetDropdowns() {
      if (!isAdmin()) return;
      const sortedEmails = getAllKnownStudentEmails();

      const impSel = document.getElementById("impersonateSelect");
      if (impSel) {
        const prev = impSel.value;
        impSel.innerHTML = `<option value="">Já (Normálně)</option>` + sortedEmails.map(em => {
          const u = getDisplayUser(em);
          return `<option value="${escapeHtml(em)}">${escapeHtml(u.name)} (${escapeHtml(em)})</option>`;
        }).join("");
        impSel.value = prev;
      }

      const prankSel = document.getElementById("prankTargetSelect");
      const onlineCountEl = document.getElementById("adminOnlineListCount");
      if (onlineCountEl) onlineCountEl.textContent = String(onlineUsers.length);
      if (prankSel) {
        const prev = prankSel.value || "ALL";
        prankSel.innerHTML = `<option value="ALL">VŠICHNI ONLINE (${onlineUsers.length})</option>` + onlineUsers.map(em => {
          const u = getDisplayUser(em);
          return `<option value="${escapeHtml(em)}">${escapeHtml(u.name)} (${escapeHtml(em)})</option>`;
        }).join("");
        prankSel.value = prev;
      }
    }

    // Chat se dotahuje přírůstkově – stahuje se jen to, co přibylo od minulé
    // kontroly (běžně nula řádků). Jednou za 5 minut se udělá plná
    // synchronizace, aby zmizely i zprávy smazané někým jiným.
    let chatSyncCursor = 0;
    let chatLastFullSync = 0;
    const CHAT_FULL_RESYNC_MS = 5 * 60 * 1000;

    async function refreshGlobalChatOnly(forceFull = false) {
      if (!sb || !currentUser) return;
      try {
        const wantsFull = forceFull || !chatSyncCursor || (Date.now() - chatLastFullSync) > CHAT_FULL_RESYNC_MS;
        if (wantsFull) {
          const { error } = await tableLoaders.chat();
          if (!error) renderGlobalChat();
          return;
        }
        const { data, error } = await sb.from("qa")
          .select("id, class_code, question, author_email, created_at, deleted_at")
          .eq("subject", "__GLOBAL_CHAT__")
          .gt("id", chatSyncCursor)
          .order("id", { ascending: true })
          .limit(50);
        if (error || !data || !data.length) return;
        chatSyncCursor = data.reduce((max, q) => Math.max(max, Number(q.id) || 0), chatSyncCursor);
        const known = new Set(state.globalChat.map(m => Number(m.id)));
        const added = data.filter(q => !q.deleted_at).map(q => ({
          id: q.id, classCode: safeCode(rowClass(q)), message: q.question, author: q.author_email, createdAt: q.created_at
        })).filter(m => !known.has(Number(m.id)));
        if (!added.length) return;
        state.globalChat = state.globalChat.concat(added);
        renderGlobalChat();
      } catch (e) {}
    }

    // Tlačítko „Obnovit zprávy“ v hlavičce chatu – obnoví jen chat, ne celou appku.
    window.refreshChatNow = function() { return refreshGlobalChatOnly(true); };

    // Kontrola chatu se přeskočí, když je tab na pozadí – nestahuje se zbytečně.
    function chatPollTick() {
      if (!sb || !currentUser) return;
      if (document.visibilityState !== "visible") return;
      refreshGlobalChatOnly();
    }

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && sb && currentUser) refreshGlobalChatOnly();
    });

    function getActiveGeminiKey() { return localStorage.getItem("t2a_gemini_key") || ""; }

    function updateAiKeyButtonBadge() {
      const btn = document.getElementById("aiKeyBtn");
      if (!btn) return;
      btn.textContent = getActiveGeminiKey() ? "AI klíč je nastavený" : "Nastavit AI klíč";
    }
