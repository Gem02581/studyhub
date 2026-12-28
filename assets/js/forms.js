
    // ============================================================================
    // NAHRÁVÁNÍ ZÁPISŮ, TESTŮ A DOTAZŮ + OCHRANA PROTI CANVAS FINGERPRINTINGU
    // ============================================================================
    window.toggleForm = function(id) { document.getElementById(id).classList.toggle("hidden"); };

    function isCanvasPoisoned() {
      try {
        const c = document.createElement("canvas");
        c.width = 2; c.height = 2;
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#ff0000";
        ctx.fillRect(0, 0, 2, 2);
        const d = ctx.getImageData(0, 0, 1, 1).data;
        return d[0] !== 255 || d[1] !== 0 || d[2] !== 0;
      } catch (e) {
        return true;
      }
    }

    function compressImageFile(file, maxDim = 1280, quality = 0.80) {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (event) => {
          if (file.size <= 450 * 1024 || isCanvasPoisoned()) {
            resolve(event.target.result);
            return;
          }
          const img = new Image();
          img.onload = () => {
            let w = img.width, h = img.height;
            if (w > maxDim || h > maxDim) {
              if (w > h) { h = Math.round(h * (maxDim / w)); w = maxDim; }
              else { w = Math.round(w * (maxDim / h)); h = maxDim; }
            }
            const canvas = document.createElement("canvas");
            canvas.width = w; canvas.height = h;
            canvas.getContext("2d").drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL("image/jpeg", quality));
          };
          img.onerror = () => resolve(event.target.result);
          img.src = event.target.result;
        };
        reader.readAsDataURL(file);
      });
    }

    document.getElementById("noteForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!currentUser || !sb) return;
      const title = document.getElementById("noteTitle").value.trim();
      const type = document.getElementById("noteType").value;
      const content = document.getElementById("noteContent").value.trim();
      const files = window.getPendingNoteFiles();
      const errEl = document.getElementById("uploadError");
      const btn = document.getElementById("uploadSubmitBtn");

      if (!content && files.length === 0) {
        errEl.textContent = "Napiš text zápisu, nebo vyber alespoň jednu fotku.";
        errEl.classList.remove("hidden");
        return;
      }
      errEl.classList.add("hidden");
      const imageFiles = files.filter(f => f.type.startsWith("image/"));
      // Tlačítko se samo změní v ukazatel: každá fotka má tři kroky (zmenšit, přečíst, nahrát) a nakonec se uloží zápis.
      const steps = imageFiles.length * 3 + 1;
      let stepsDone = 0;
      const progress = (label, done = 0) => {
        stepsDone += done;
        if (label) btn.textContent = label;
        btn.style.setProperty("--done", stepsDone / steps);
      };
      progress(imageFiles.length ? "Zmenšuji fotky…" : "Ukládám…");
      btn.disabled = true;
      btn.classList.add("is-working");

      const compressedImages = [];
      for (const imgFile of imageFiles) {
        compressedImages.push(await compressImageFile(imgFile));
        progress("", 1);
      }

      // Fotky se hned přečtou (OCR) a text se uloží k zápisu – hledání pak
      // nemusí znovu načítat obrázky a najde i to, co je jen na fotce.
      let ocrText = "";
      if (compressedImages.length) {
        try {
          const pieces = [];
          for (let i = 0; i < compressedImages.length; i += 1) {
            progress(`Čtu text z fotky ${i + 1}/${compressedImages.length}…`);
            pieces.push(await runOcrOnImage(compressedImages[i]));
            progress("", 1);
          }
          ocrText = pieces.filter(Boolean).join(" ").replace(/\s+/g, " ").trim().slice(0, 12000);
        } catch (err) {
          console.warn("OCR při nahrávání selhal, fotky se uloží bez textu:", err);
        }
      }

      stepsDone = compressedImages.length * 2;
      progress(compressedImages.length ? "Nahrávám fotky…" : "Ukládám…");
      const storedImages = await uploadNotePhotos(compressedImages, () => progress("", 1));
      let serializedImageData = "";
      if (storedImages.length === 1) serializedImageData = storedImages[0];
      else if (storedImages.length > 1) serializedImageData = JSON.stringify(storedImages);

      const finalType = imageFiles.length > 0 && !content ? "Fotka" : type;
      await ensureMyProfileAndCheckTimeBadges(finalType === "Test");

      const { error } = await insertRow("notes", {
        subject: activeSubject, class_code: activeClass, type: finalType, title, content,
        file_name: files.map(f => f.name).join(", "), image_data: serializedImageData, ocr_text: ocrText || null,
        author_email: currentUser.email
      });

      if (!error) {
        progress("Hotovo", 1);
        await new Promise(resolve => setTimeout(resolve, 450));
      }
      btn.classList.remove("is-working");
      btn.style.removeProperty("--done");
      btn.textContent = "Nahrát do předmětu";
      btn.disabled = false;
      if (error) {
        await removeNotePhotos(serializedImageData);
        window.studyhubToast("Nahrání se nepovedlo: " + error.message, { type: "error" });
        return;
      }

      e.target.reset();
      window.clearPendingNoteFiles();
      window.toggleForm("noteForm");
      await refreshTables(["notes"]);
      window.studyhubToast(`Zápis „${title}“ je nahraný v ${activeSubject}.`, { type: "success" });
    });

    document.getElementById("examForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!currentUser || !sb) return;
      const { error } = await insertRow("exams", {
        subject: activeSubject, class_code: activeClass, topic: document.getElementById("examTopic").value.trim(),
        exam_date: document.getElementById("examDate").value, author_email: currentUser.email
      });
      if (error) {
        window.studyhubToast("Termín se nepovedlo uložit: " + error.message, { type: "error" });
        return;
      }
      e.target.reset();
      window.toggleForm("examForm");
      await refreshTables(["exams"]);
      window.studyhubToast("Termín testu je zapsaný.", { type: "success" });
    });

    document.getElementById("qaForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!currentUser || !sb) return;
      const { error } = await insertRow("qa", {
        subject: activeSubject, class_code: activeClass, question: document.getElementById("qaQuestion").value.trim(),
        replies: [], author_email: currentUser.email
      });
      if (error) {
        window.studyhubToast("Dotaz se nepovedlo uložit: " + error.message, { type: "error" });
        return;
      }
      e.target.reset();
      await refreshTables(["qa"]);
      window.studyhubToast("Dotaz je přidaný.", { type: "success" });
    });

    window.addReply = async function(qaId) {
      if (!currentUser || !sb) return;
      const targetQa = state.qa.find(q => q.id === qaId);
      const input = document.getElementById("reply-" + qaId);
      if (!targetQa || !input.value.trim()) return;
      const myDisplay = getDisplayUser(currentUser.email).name;
      const reply = input.value.trim() + " (" + myDisplay + ")";
      let { error } = await sb.rpc("add_reply", { p_qa_id: qaId, p_reply: reply });
      // Until supabase/hardening.sql has run the function does not exist yet.
      if (error && error.code === "PGRST202") ({ error } = await sb.from("qa").update({ replies: [...targetQa.replies, reply] }).eq("id", qaId));
      if (error) return window.studyhubToast("Odpověď se nepovedlo uložit: " + error.message, { type: "error" });
      await refreshTables(["qa"]);
    };

    // ============================================================================
    // NÁVŠTĚVNOST (bez cookies, bez osobních údajů)
    // ============================================================================
    // Počítá se jen jedno anonymní číslo na den. Neukládá se IP, e-mail ani prohlížeč.
    function registerSiteVisit() {
      try {
        if (sessionStorage.getItem("studyhub_visit_session")) return;
      } catch (e) { return; }
      const send = () => {
        if (!sb) return;
        try { sessionStorage.setItem("studyhub_visit_session", "1"); } catch (e) {}
        try { sb.rpc("register_visit").then(() => {}, () => {}); } catch (e) {}
      };
      if (sb) send();
      else setTimeout(send, 2000);
    }

    // ============================================================================
    // NAHLÁŠENÍ OBSAHU A MODERACE
    // ============================================================================
    let pendingReport = null;

    const REPORT_REASONS = {
      spam: "Spam nebo reklama",
      nevhodne: "Nevhodný obsah",
      spatna_trida: "Nepatří do této třídy",
      chyba: "Chybná informace",
      jine: "Jiné"
    };

    window.reportContent = function(kind, id, classCode, subject, title) {
      if (!currentUser) {
        window.openAuthModal?.("login");
        return;
      }
      pendingReport = {
        kind,
        id: Number(id),
        classCode: classCode || activeClass,
        subject: subject || activeSubject,
        title: String(title || "")
      };
      document.getElementById("reportTargetLabel").textContent =
        `${pendingReport.classCode} · ${pendingReport.subject} · ${pendingReport.title}`;
      document.getElementById("reportNote").value = "";
      const button = document.getElementById("reportSubmitBtn");
      button.disabled = false;
      button.textContent = "Odeslat nahlášení";
      const modal = document.getElementById("reportModal");
      modal.classList.remove("hidden");
      modal.classList.add("flex");
      document.getElementById("reportReason").focus();
    };

    window.closeReportModal = function() {
      const modal = document.getElementById("reportModal");
      modal.classList.add("hidden");
      modal.classList.remove("flex");
      pendingReport = null;
    };

    window.submitReport = async function() {
      if (!pendingReport) return;
      const button = document.getElementById("reportSubmitBtn");
      if (!sb) {
        window.studyhubToast?.("Nahlášení se teď nepodařilo odeslat, zkus to za chvíli.", { type: "error" });
        return;
      }
      button.disabled = true;
      const { error } = await sb.from("reports").insert([{
        target_kind: pendingReport.kind,
        target_id: pendingReport.id,
        class_code: pendingReport.classCode,
        subject: pendingReport.subject,
        target_title: pendingReport.title.slice(0, 300),
        reason: document.getElementById("reportReason").value,
        note: document.getElementById("reportNote").value.trim(),
        reporter_email: currentUser.email
      }]);
      button.disabled = false;
      if (error) {
        const duplicate = String(error.code || "") === "23505";
        window.studyhubToast?.(
          duplicate ? "Tohle už jsi nahlásil, díky. Podíváme se na to." : "Nahlášení se nepodařilo odeslat: " + error.message,
          { type: duplicate ? "info" : "error", timeout: 4500 }
        );
        return;
      }
      window.closeReportModal();
      window.studyhubToast?.("Nahlášení odesláno. Díky!", { type: "success" });
    };

    async function loadAdminReports() {
      const list = document.getElementById("adminReportsList");
      if (!list || !sb || !isAdmin()) return;
      sb.functions.invoke("delete-account", { body: { action: "sweep" } }).catch(() => {});
      list.innerHTML = `<p class="text-xs text-gray-500">Načítám nahlášení…</p>`;
      const { data, error } = await sb.from("reports").select("*").order("created_at", { ascending: false }).limit(100);
      if (error) {
        list.innerHTML = `<p class="text-xs text-red-400">Nahlášení nejde načíst: ${escapeHtml(error.message)}</p>`;
        return;
      }
      const statsEl = document.getElementById("adminVisitStats");
      if (statsEl) {
        const since = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
        const { data: visits } = await sb.from("visit_stats").select("day, views").gte("day", since).order("day");
        const total = (visits || []).reduce((sum, row) => sum + Number(row.views || 0), 0);
        statsEl.textContent = `Návštěvy za posledních 7 dní: ${total}`;
      }
      if (!data || !data.length) {
        list.innerHTML = `<p class="text-xs text-gray-500">Zatím žádná nahlášení.</p>`;
        return;
      }
      const openCount = data.filter(report => report.status === "open").length;
      list.innerHTML = `<p class="text-[11px] text-gray-400">Otevřených: <strong class="text-amber-300">${openCount}</strong> z ${data.length}</p>`
        + data.map(report => `
        <div class="bg-darkbg border ${report.status === "open" ? "border-amber-500/40" : "border-gray-800"} rounded-xl p-3 space-y-1.5">
          <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span class="font-bold text-amber-300">${escapeHtml(REPORT_REASONS[report.reason] || report.reason || "Nahlášení")}</span>
            <span class="text-gray-500">${escapeHtml(report.class_code)} · ${escapeHtml(report.subject || "")} · ${report.status === "open" ? "otevřené" : report.status === "resolved" ? "vyřešeno" : "zamítnuto"}</span>
          </div>
          <div class="text-xs font-semibold truncate">${escapeHtml(report.target_title || "")}</div>
          ${report.note ? `<div class="text-[11px] text-gray-400 whitespace-pre-wrap">${escapeHtml(report.note)}</div>` : ""}
          <div class="text-[10px] text-gray-500">Nahlásil ${escapeHtml(report.reporter_email || "")} · ${new Date(report.created_at).toLocaleString("cs-CZ")}</div>
          ${report.status === "open" ? `
            <div class="flex flex-wrap gap-1.5 pt-1">
              <button type="button" onclick="window.moderationHide(${jsArg(report.target_kind)}, ${Number(report.target_id)}, ${Number(report.id)})" class="bg-red-600/20 hover:bg-red-600 text-red-300 hover:text-gray-50 px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer">Skrýt obsah</button>
              <button type="button" onclick="window.moderationDismiss(${Number(report.id)})" class="bg-gray-800 hover:bg-gray-700 text-gray-300 px-2.5 py-1 rounded text-[11px] cursor-pointer">Zamítnout</button>
            </div>
          ` : ""}
        </div>
      `).join("");
    }

    async function resolveReport(reportId, payload) {
      if (!sb || !isAdmin()) return false;
      const { error } = await sb.from("reports").update({
        status: payload.status,
        resolved_at: new Date().toISOString(),
        resolved_by: currentUser.email
      }).eq("id", reportId);
      if (error) {
        window.studyhubToast?.("Nahlášení nejde upravit: " + error.message, { type: "error" });
        return false;
      }
      return true;
    }

    window.moderationHide = async function(kind, targetId, reportId) {
      if (!sb || !isAdmin()) return;
      const table = kind === "note" ? "notes" : kind === "exam" ? "exams" : "qa";
      const { error } = await sb.from(table).update({
        deleted_at: new Date().toISOString(),
        deleted_by: currentUser.email
      }).eq("id", targetId);
      if (error) {
        window.studyhubToast?.("Obsah nejde skrýt: " + error.message, { type: "error" });
        return;
      }
      await resolveReport(reportId, { status: "resolved" });
      await window.loadAllFromSupabase();
      await loadAdminReports();
      window.studyhubToast?.("Obsah je skrytý, studentům se už nezobrazí.", { type: "success" });
    };

    window.moderationDismiss = async function(reportId) {
      if (await resolveReport(reportId, { status: "dismissed" })) {
        await loadAdminReports();
        window.studyhubToast?.("Nahlášení zamítnuto.", { type: "info" });
      }
    };

    window.deleteNote = async function(noteId) {
      if (!currentUser || !sb) return;
      const snapshot = state.notes.find(note => Number(note.id) === Number(noteId));
      const doomed = state.notes.find(n => n.id === noteId);
      const { error } = await sb.from("notes").delete().eq("id", noteId);
      if (error) return window.studyhubToast("Smazání se nepovedlo: " + error.message, { type: "error" });
      // Fotky zmizí až po tom, co zmizí nabídka „Vrátit“ (7 s). Když se stránka zavře dřív, uklidí je úklid fotek ve správě (akce sweep).
      const photoCleanup = doomed && setTimeout(() => removeNotePhotos(doomed.imageData), 9000);
      await refreshTables(["notes"]);
      if (!document.getElementById("profileModal").classList.contains("hidden")) window.openProfileModal();
      if (!document.getElementById("adminModal").classList.contains("hidden")) window.openAdminModal();
      window.studyhubToast("Zápis smazán.", { actionLabel: "Vrátit", onAction: () => { clearTimeout(photoCleanup); restoreRow("notes", snapshot); } });
    };

    window.deleteExam = async function(examId) {
      if (!currentUser || !sb) return;
      const snapshot = state.exams.find(exam => Number(exam.id) === Number(examId));
      const { error } = await sb.from("exams").delete().eq("id", examId);
      if (error) return window.studyhubToast("Smazání se nepovedlo: " + error.message, { type: "error" });
      await refreshTables(["exams"]);
      if (!document.getElementById("adminModal").classList.contains("hidden")) window.openAdminModal();
      window.studyhubToast("Termín testu smazán.", { actionLabel: "Vrátit", onAction: () => restoreRow("exams", snapshot) });
    };

    window.deleteQa = async function(qaId) {
      if (!currentUser || !sb) return;
      const snapshot = state.qa.find(item => Number(item.id) === Number(qaId));
      const chatMessage = state.globalChat.find(message => Number(message.id) === Number(qaId));
      const restorePayload = snapshot || (chatMessage ? {
        subject: "__GLOBAL_CHAT__",
        classCode: chatMessage.classCode,
        question: chatMessage.message,
        replies: [],
        author: chatMessage.author
      } : null);
      const { error } = await sb.from("qa").delete().eq("id", qaId);
      if (error) return window.studyhubToast("Smazání se nepovedlo: " + error.message, { type: "error" });
      await refreshTables(["qa", "chat"]);
      window.studyhubToast(chatMessage ? "Zpráva smazána." : "Dotaz smazán.", { actionLabel: "Vrátit", onAction: () => restoreRow("qa", restorePayload) });
    };
