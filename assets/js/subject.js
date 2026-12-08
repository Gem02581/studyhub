
    document.getElementById("appSubjectMenu").addEventListener("click", event => {
      const button = event.target.closest("button[data-subject-code]");
      if (button) window.selectSubject(button.dataset.subjectCode);
    });

    document.getElementById("appClassMenu")?.addEventListener("click", event => {
      const button = event.target.closest("button[data-class-code]");
      if (!button) return;
      window.setActiveClass(button.dataset.classCode);
      window.closeAppNav();
    });

    document.addEventListener("click", event => {
      // Každé menu se zavírá zvlášť, aby kliknutí na Třídy nezavřelo i Předměty a naopak.
      APP_NAV_MENUS.forEach(({ dropdown, toggle }) => {
        const dropdownEl = document.getElementById(dropdown);
        const toggleEl = document.getElementById(toggle);
        if (!dropdownEl || !toggleEl) return;
        if (dropdownEl.contains(event.target) || toggleEl.contains(event.target)) return;
        hideNavDropdown(dropdownEl, toggleEl);
      });
    });
    document.addEventListener("keydown", event => {
      const timetableModal = document.getElementById("timetableModal");
      const isTimetableOpen = timetableModal && !timetableModal.classList.contains("hidden");
      if (isTimetableOpen && event.key === "Tab") {
        const focusable = Array.from(timetableModal.querySelectorAll(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )).filter(element => !element.hidden);
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!first) {
          event.preventDefault();
          timetableModal.focus();
        } else if (event.shiftKey && (document.activeElement === first || !timetableModal.contains(document.activeElement))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !timetableModal.contains(document.activeElement))) {
          event.preventDefault();
          first.focus();
        }
      }
      if (event.key === "Escape") {
        if (isTimetableOpen) {
          window.toggleModal("timetableModal");
          return;
        }
        const toggle = document.getElementById("appNavToggle");
        const wasOpen = toggle?.getAttribute("aria-expanded") === "true";
        window.closeAppNav();
        if (wasOpen) toggle.focus();
      }
    });

    window.jumpToSubjectAndCheatSheet = function(code) {
      window.selectSubject(code);
      window.generateAICheatSheet();
      document.getElementById("cheatSheetContent").scrollIntoView({ behavior: "smooth" });
    };

    window.selectSubject = function(code, options = {}) {
      const next = String(code || "").toUpperCase();
      if (!syncClassSubjects().includes(next)) return false;
      activeSubject = next;
      activeAppView = "subject";
      window.closeAppNav();
      const timetableModal = document.getElementById("timetableModal");
      if (timetableModal && !timetableModal.classList.contains("hidden")) {
        window.toggleModal("timetableModal", { restoreFocus: false });
      }
      renderAll();
      // Adresa odpovídá otevřenému předmětu, aby šel poslat odkaz.
      if (!options.skipRoute) pushRoute({ view: "subject", subject: next });
      if (options.focusHeading !== false) document.getElementById("subjectViewHeading").focus();
      return true;
    };

    function canManageItem(authorEmail) {
      if (!currentUser) return false;
      return isAdmin() || currentUser.email.toLowerCase() === String(authorEmail).toLowerCase();
    }

    // ============================================================================
    // OZNÁMENÍ (toasty) A VRÁCENÍ SMAZANÉHO
    // ============================================================================
    const toastTimers = new Map();
    let toastSeq = 0;

    window.studyhubToast = function(message, options = {}) {
      const type = ["success", "error", "info"].includes(options.type) ? options.type : "info";
      const timeout = options.timeout === undefined ? (options.actionLabel ? 7000 : 3600) : options.timeout;
      let stack = document.getElementById("studyhubToastStack");
      if (!stack) {
        stack = document.createElement("div");
        stack.id = "studyhubToastStack";
        stack.className = "studyhub-toast-stack";
        stack.setAttribute("role", "region");
        stack.setAttribute("aria-label", "Oznámení");
        stack.setAttribute("aria-live", "polite");
        document.body.appendChild(stack);
      }

      const toast = document.createElement("div");
      toast.className = "studyhub-toast is-" + type;
      const icon = document.createElement("span");
      icon.className = "studyhub-toast-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = type === "success" ? "✅" : type === "error" ? "⚠️" : "ℹ️";
      const label = document.createElement("span");
      label.className = "studyhub-toast-text";
      label.textContent = message;
      toast.append(icon, label);

      const id = ++toastSeq;
      const dismiss = () => {
        clearTimeout(toastTimers.get(id));
        toastTimers.delete(id);
        toast.classList.add("is-leaving");
        setTimeout(() => toast.remove(), 200);
      };

      if (options.actionLabel) {
        const action = document.createElement("button");
        action.type = "button";
        action.className = "studyhub-toast-action";
        action.textContent = options.actionLabel;
        action.addEventListener("click", () => {
          dismiss();
          try { options.onAction?.(); } catch (error) { console.error(error); }
        });
        toast.appendChild(action);
      }

      const close = document.createElement("button");
      close.type = "button";
      close.className = "studyhub-toast-close";
      close.setAttribute("aria-label", "Zavřít oznámení");
      close.textContent = "✕";
      close.addEventListener("click", dismiss);
      toast.appendChild(close);

      stack.appendChild(toast);
      if (timeout > 0) toastTimers.set(id, setTimeout(dismiss, timeout));
      return id;
    };

    // Řádky ve state mají camelCase, ale Supabase sloupce jsou snake_case.
    // Vracení smazaného proto musí sloupce pojmenovat přesně, jinak insert spadne.
    const RESTORE_COLUMNS = {
      notes: row => ({
        subject: row.subject, class_code: row.classCode, type: row.type, title: row.title,
        content: row.content || "", file_name: row.fileName || "", image_data: row.imageData || "",
        author_email: row.author
      }),
      exams: row => ({
        subject: row.subject, class_code: row.classCode, topic: row.topic,
        exam_date: row.date, author_email: row.author
      }),
      qa: row => ({
        subject: row.subject, class_code: row.classCode, question: row.question,
        replies: Array.isArray(row.replies) ? row.replies : [], author_email: row.author
      })
    };

    async function restoreRow(table, row) {
      if (!row || !sb) return;
      const toColumns = RESTORE_COLUMNS[table];
      if (!toColumns) return;
      const payload = toColumns(row);
      const missing = Object.keys(payload).filter(key => payload[key] === undefined || payload[key] === null);
      if (missing.length) {
        window.studyhubToast("Vrácení se nepovedlo: chybí " + missing.join(", ") + ".", { type: "error" });
        return;
      }
      const { error } = await insertRow(table, payload);
      if (error) {
        window.studyhubToast("Vrácení se nepovedlo: " + error.message, { type: "error" });
        return;
      }
      await refreshTables([table]);
      window.studyhubToast("Vráceno zpět.", { type: "success", timeout: 2400 });
    }

    // ============================================================================
    // ULOŽENÉ ZÁPISY (hvězdička) A FILTR ZÁPISŮ
    // ============================================================================
    const SAVED_NOTES_KEY = "studyhub_saved_notes_v1";
    let noteFilter = "all";

    function readSavedNoteIds() {
      try {
        const stored = JSON.parse(localStorage.getItem(SAVED_NOTES_KEY) || "[]");
        return new Set((Array.isArray(stored) ? stored : []).map(Number));
      } catch (e) { return new Set(); }
    }

    function writeSavedNoteIds(ids) {
      try { localStorage.setItem(SAVED_NOTES_KEY, JSON.stringify([...ids])); } catch (e) {}
    }

    window.toggleNoteSaved = function(noteId) {
      const ids = readSavedNoteIds();
      const id = Number(noteId);
      const nowSaved = !ids.has(id);
      if (nowSaved) ids.add(id); else ids.delete(id);
      writeSavedNoteIds(ids);
      renderAll();
      window.studyhubToast(nowSaved ? "Přidáno do Uložené." : "Odebráno z Uložené.", { type: "success", timeout: 2200 });
    };

    window.setNoteFilter = function(filter) {
      noteFilter = ["all", "mine", "saved"].includes(filter) ? filter : "all";
      renderAll();
    };

    // ============================================================================
    // SOUBORY K NAHRÁNÍ (výběr, foťák, drag & drop, Ctrl+V)
    // ============================================================================
    let pendingNoteFiles = [];

    function renderPendingNoteFiles() {
      const list = document.getElementById("noteFileList");
      if (!list) return;
      list.replaceChildren();
      pendingNoteFiles.forEach((file, index) => {
        const item = document.createElement("li");
        item.className = "note-file-chip";
        if (file.type && file.type.startsWith("image/")) {
          const thumb = document.createElement("img");
          thumb.alt = "";
          thumb.src = URL.createObjectURL(file);
          thumb.addEventListener("load", () => URL.revokeObjectURL(thumb.src), { once: true });
          item.appendChild(thumb);
        }
        const name = document.createElement("span");
        name.textContent = `${file.name || "fotka"} · ${Math.max(1, Math.round(file.size / 1024))} kB`;
        item.appendChild(name);
        const remove = document.createElement("button");
        remove.type = "button";
        remove.setAttribute("aria-label", `Odebrat ${file.name || "soubor"}`);
        remove.textContent = "✕";
        remove.addEventListener("click", () => window.removeNoteFile(index));
        item.appendChild(remove);
        list.appendChild(item);
      });
      const hint = document.getElementById("noteFileHint");
      if (hint) {
        hint.textContent = pendingNoteFiles.length
          ? `${countWord(pendingNoteFiles.length, "soubor připraven", "soubory připraveny", "souborů připraveno")} k nahrání.`
          : "Screenshot z clipboardu stačí vložit do formuláře.";
      }
    }

    window.addNoteFiles = function(fileList) {
      Array.from(fileList || []).forEach(file => {
        const duplicate = pendingNoteFiles.some(existing => existing.name === file.name && existing.size === file.size);
        if (!duplicate) pendingNoteFiles.push(file);
      });
      renderPendingNoteFiles();
    };

    window.removeNoteFile = function(index) {
      pendingNoteFiles.splice(index, 1);
      renderPendingNoteFiles();
    };

    window.clearPendingNoteFiles = function() {
      pendingNoteFiles = [];
      const input = document.getElementById("noteFile");
      if (input) input.value = "";
      renderPendingNoteFiles();
    };

    window.getPendingNoteFiles = function() { return pendingNoteFiles.slice(); };

    document.getElementById("noteFile")?.addEventListener("change", event => {
      window.addNoteFiles(event.target.files);
      event.target.value = "";
    });

    document.getElementById("noteCamera")?.addEventListener("change", event => {
      window.addNoteFiles(event.target.files);
      event.target.value = "";
    });

    document.addEventListener("paste", event => {
      const form = document.getElementById("noteForm");
      if (!form || form.classList.contains("hidden")) return;
      const files = Array.from(event.clipboardData?.items || [])
        .filter(item => item.kind === "file")
        .map(item => item.getAsFile())
        .filter(Boolean);
      if (!files.length) return;
      event.preventDefault();
      window.addNoteFiles(files);
      window.studyhubToast(`Vloženo z clipboardu: ${countWord(files.length, "soubor", "soubory", "souborů")}.`, { type: "success", timeout: 2400 });
    });

    (() => {
      const zone = document.getElementById("noteUploadZone");
      if (!zone) return;
      ["dragenter", "dragover"].forEach(type => zone.addEventListener(type, event => {
        event.preventDefault();
        zone.classList.add("is-dragging");
      }));
      ["dragleave", "dragend", "drop"].forEach(type => zone.addEventListener(type, event => {
        event.preventDefault();
        zone.classList.remove("is-dragging");
      }));
      zone.addEventListener("drop", event => {
        const files = Array.from(event.dataTransfer?.files || []);
        if (!files.length) return;
        window.addNoteFiles(files);
        window.studyhubToast(`Přidáno přetažením: ${countWord(files.length, "soubor", "soubory", "souborů")}.`, { type: "success", timeout: 2400 });
      });
    })();

    function renderAll() {
      renderBakalariAlerts();
      renderQuickDashboard();
      if (currentUser && !lessonStatusTimer) {
        lastLessonAnnouncement = null;
        renderLessonOverview();
        lessonStatusTimer = setInterval(renderLessonOverview, 30000);
      } else {
        renderLessonOverview();
      }
      updateAiKeyButtonBadge();

      const suggBadge = document.getElementById("suggestionsCountBadge");
      if (suggBadge) suggBadge.textContent = String(state.suggestions.length);

      renderAppNavigation();

      const subj = getSubjectInfo(activeSubject);
      document.getElementById("activeSubjectCode").textContent = subj.code;
      document.getElementById("activeSubjectName").textContent = subj.name;
      document.getElementById("activeSubjectMeta").textContent = "Vyučující: " + subj.teacher + " • Učebna: " + subj.room + " • Třída: " + activeClass;
      document.getElementById("examSubjectLabel").textContent = subj.code;
      document.getElementById("cheatSheetSubject").textContent = subj.code;
      const qaBadge = document.getElementById("qaSubjectBadge");
      if (qaBadge) qaBadge.textContent = subj.code;

      const exams = state.exams.filter(e => e.subject === activeSubject && isInActiveClass(e));
      document.getElementById("examList").innerHTML = exams.length ? exams.map(e => {
        const diff = getExamUrgency(e.date);
        const badge = diff < 0 ? "Proběhlo" : formatDaysDiffLabel(diff);
        return `
          <div id="exam-${e.id}" class="bg-gray-900 border ${diff === 1 || diff === 0 ? 'border-red-500' : 'border-gray-800'} rounded-xl p-3 flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between gap-1.5">
                <span class="text-[10px] text-red-400 font-bold uppercase">${e.date} (${badge})</span>
                <span class="flex items-center gap-1.5 shrink-0">
                  ${canManageItem(e.author) ? `<button type="button" onclick="window.deleteExam(${e.id})" class="text-[10px] text-gray-500 hover:text-red-400">Smazat</button>` : ''}
                  <button type="button" onclick="window.reportContent('exam', ${Number(e.id)}, ${jsArg(e.classCode)}, ${jsArg(e.subject)}, ${jsArg(e.topic)})" class="text-[10px] text-gray-500 hover:text-amber-400 cursor-pointer" title="Nahlásit tento test" aria-label="Nahlásit tento test">⚑</button>
                </span>
              </div>
              <p class="text-xs font-semibold mt-1">${escapeHtml(e.topic)}</p>
            </div>
            <div class="text-[10px] text-gray-500 mt-2">Přidal: ${renderUserInlineBadge(e.author)}</div>
          </div>
        `;
      }).join("") : `<p class="text-xs text-gray-500 col-span-3">Pro předmět ${subj.code} zatím není zapsaný žádný test.</p>`;

      const subjectNotes = state.notes.filter(n => n.subject === activeSubject && isInActiveClass(n));
      const savedNoteIds = readSavedNoteIds();
      const myEmail = currentUser ? String(currentUser.email).toLowerCase() : "";
      const notes = subjectNotes.filter(note => {
        if (noteFilter === "mine") return String(note.author || "").toLowerCase() === myEmail;
        if (noteFilter === "saved") return savedNoteIds.has(Number(note.id));
        return true;
      });
      const allCountEl = document.getElementById("noteFilterAllCount");
      if (allCountEl) allCountEl.textContent = String(subjectNotes.length);
      const mineCountEl = document.getElementById("noteFilterMineCount");
      if (mineCountEl) mineCountEl.textContent = String(subjectNotes.filter(note => String(note.author || "").toLowerCase() === myEmail).length);
      const savedCountEl = document.getElementById("noteFilterSavedCount");
      if (savedCountEl) savedCountEl.textContent = String(subjectNotes.filter(note => savedNoteIds.has(Number(note.id))).length);
      document.querySelectorAll("[data-note-filter]").forEach(button => {
        const active = button.dataset.noteFilter === noteFilter;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", String(active));
      });
      document.getElementById("notesList").innerHTML = notes.length ? notes.map(n => {
        const imgs = n.images && n.images.length ? n.images : parseNoteImages(n.imageData);
        const noteLikes = state.likes.filter(l => l.note_id === n.id);
        const iLiked = currentUser && noteLikes.some(l => String(l.user_email).toLowerCase() === currentUser.email.toLowerCase());
        return `
        <div id="note-${n.id}" class="bg-gray-900 border border-gray-800 rounded-xl p-4 space-y-2.5">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked data-note-id="${n.id}" class="note-checkbox accent-red-600 rounded" />
              <span class="text-[10px] px-2 py-0.5 rounded font-semibold ${
                n.type === 'Test' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' :
                n.type === 'Fotka' ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30' :
                'bg-blue-500/20 text-blue-300 border border-blue-500/30'
              }">${escapeHtml(n.type)}${imgs.length > 1 ? ` (${imgs.length}×)` : ''}</span>
              <span class="text-xs font-bold">${escapeHtml(n.title)}</span>
            </label>
            <div class="flex items-center gap-2 text-[11px]">
              ${renderUserInlineBadge(n.author)}
              <button type="button" onclick="window.toggleNoteSaved(${n.id})" aria-pressed="${savedNoteIds.has(Number(n.id))}" title="${savedNoteIds.has(Number(n.id)) ? 'Odebrat z uložených' : 'Uložit mezi oblíbené'}" aria-label="${savedNoteIds.has(Number(n.id)) ? 'Odebrat z uložených' : 'Uložit mezi oblíbené'}" class="note-star${savedNoteIds.has(Number(n.id)) ? ' is-on' : ''}">${savedNoteIds.has(Number(n.id)) ? '★' : '☆'}</button>
              <button type="button" onclick="window.toggleNoteLike(${n.id})"
                class="flex items-center gap-1 px-2 py-0.5 rounded-lg border transition cursor-pointer ${
                  iLiked ? 'bg-red-600/25 border-red-500 text-red-300 font-bold' : 'bg-gray-800 border-gray-700 text-gray-300 hover:border-red-500/60'
                }">
                ${iLiked ? '❤️' : '🤍'} <span>${noteLikes.length}</span>
              </button>
              ${canManageItem(n.author) ? `<button type="button" onclick="window.deleteNote(${n.id})" class="text-[11px] bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 px-2 py-0.5 rounded cursor-pointer">🗑️</button>` : ''}
              <button type="button" onclick="window.reportContent('note', ${Number(n.id)}, ${jsArg(n.classCode)}, ${jsArg(n.subject)}, ${jsArg(n.title)})" class="text-[11px] text-gray-500 hover:text-amber-400 cursor-pointer" title="Nahlásit zápis" aria-label="Nahlásit zápis">⚑</button>
            </div>
          </div>
          ${n.content ? `<p class="text-xs text-gray-300 whitespace-pre-wrap pl-6">${escapeHtml(n.content)}</p>` : ''}
          ${imgs.length ? `
            <div class="pl-6 pt-1">
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                ${imgs.map((imgSrc, idx) => `
                  <div class="relative group">
                    <img src="${escapeHtml(imgSrc)}" onclick="window.openLightbox(this.src)" alt="Fotka zápisu ${idx + 1}" class="h-44 w-full object-cover rounded-xl border border-gray-700 cursor-zoom-in hover:opacity-90 transition" />
                    <span class="absolute bottom-1.5 right-1.5 bg-black/75 text-[10px] text-gray-200 px-1.5 py-0.5 rounded">#${idx + 1}</span>
                  </div>
                `).join("")}
              </div>
              <span class="text-[10px] text-gray-500 block mt-1.5">Klikni na fotku pro zvětšení (${imgs.length} ${imgs.length === 1 ? 'fotka' : 'fotky/fotek'})</span>
            </div>
          ` : (n.fileName ? `<div class="pl-6"><span class="inline-block text-[10px] bg-gray-800 border border-gray-700 px-2 py-1 rounded text-gray-300">📎 ${escapeHtml(n.fileName)}</span></div>` : '')}
        </div>
      `}).join("") : `<p class="text-xs text-gray-500">${subjectNotes.length && noteFilter !== "all" ? "Tomuto filtru neodpovídá žádný zápis." : `Zatím žádné zápisy ani fotky pro ${subj.code}. Nahraj první!`}</p>`;

      const qas = state.qa.filter(q => q.subject === activeSubject && isInActiveClass(q));
      document.getElementById("qaList").innerHTML = qas.length ? qas.map(q => `
        <div id="qa-${q.id}" class="bg-gray-900 border border-gray-800 rounded-xl p-3 space-y-2">
          <div class="flex items-start justify-between gap-2">
            <p class="text-xs font-semibold">${escapeHtml(q.question)}</p>
            <span class="flex items-center gap-1.5 shrink-0">
              ${canManageItem(q.author) ? `<button type="button" onclick="window.deleteQa(${q.id})" class="text-[10px] text-gray-500 hover:text-red-400">🗑️</button>` : ''}
              <button type="button" onclick="window.reportContent('qa', ${Number(q.id)}, ${jsArg(q.classCode)}, ${jsArg(q.subject)}, ${jsArg(q.question)})" class="text-[10px] text-gray-500 hover:text-amber-400 cursor-pointer" title="Nahlásit dotaz" aria-label="Nahlásit dotaz">⚑</button>
            </span>
          </div>
          <div class="text-[10px] text-gray-500">Zeptal se: ${renderUserInlineBadge(q.author)}</div>
          <div class="space-y-1 pl-2 border-l-2 border-gray-800">
            ${q.replies.map(r => `<p class="text-xs text-gray-300">↳ ${escapeHtml(r)}</p>`).join("")}
          </div>
          <div class="flex gap-1 pt-1">
            <input id="reply-${q.id}" type="text" maxlength="300" placeholder="Napiš odpověď..." class="flex-1 bg-darkbg border border-gray-700 rounded px-2 py-1 text-[11px]" />
            <button type="button" onclick="window.addReply(${q.id})" class="bg-red-600 text-white px-2.5 py-1 rounded text-[11px] font-semibold">Odpovědět</button>
          </div>
        </div>
      `).join("") : `<p class="text-xs text-gray-500">Zatím žádné dotazy v předmětu ${subj.code}.</p>`;
      applyAppView();
    }

    // ============================================================================
    // LAJKOVÁNÍ ZÁPISŮ
    // ============================================================================
    window.toggleNoteLike = async function(noteId) {
      if (!currentUser || !sb) return;
      const myEmail = currentUser.email.toLowerCase();
      const existing = state.likes.find(l => l.note_id === noteId && String(l.user_email).toLowerCase() === myEmail);

      const res = existing
        ? await sb.from("note_likes").delete().eq("id", existing.id)
        : await sb.from("note_likes").insert([{ note_id: noteId, user_email: myEmail }]);

      if (res.error) {
        window.studyhubToast("Lajkování se nepovedlo: " + res.error.message, { type: "error" });
        return;
      }
      await refreshTables(["likes"]);
    };

    // ============================================================================
    // PROFILOVÉ OKNO
    // ============================================================================
    window.openProfileModal = function(targetEmail) {
      if (!currentUser) return;
      const email = (targetEmail || currentUser.email).toLowerCase();
      const isMe = email === currentUser.email.toLowerCase();
      const u = getDisplayUser(email);
      const stats = getUserStatsAndBadges(email);

      const modal = document.getElementById("profileModal");
      modal.classList.remove("hidden");
      modal.classList.add("flex");

      document.getElementById("profileModalTitle").textContent = isMe ? `Můj profil · ${activeClass}` : "Profil spolužáka";
      const msgEl = document.getElementById("profileSaveMsg");
      if (msgEl) msgEl.classList.add("hidden");

      const tagHtml = u.tag ? `<span class="px-2 py-0.5 text-[10px] font-bold rounded bg-purple-600/30 text-purple-300 border border-purple-500/40">${escapeHtml(u.tag)}</span>` : "";

      document.getElementById("profileHeaderCard").innerHTML = `
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="flex items-center gap-3.5">
            ${renderAvatarCircle(u, "w-16 h-16 text-2xl")}
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-base font-extrabold text-gray-50">${escapeHtml(u.name)}</span>
                ${u.isAdmin ? '<span class="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold">Admin</span>' : ''}
                ${tagHtml}
              </div>
              <div class="text-xs text-gray-400">${escapeHtml(u.email)}</div>
              <p class="text-xs text-gray-300 mt-1.5 italic">${u.bio ? escapeHtml(u.bio) : "Zatím bez popisku (bio)."}</p>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2 text-center shrink-0">
            <div class="bg-darkbg border border-gray-800 rounded-xl px-3.5 py-2">
              <div class="text-lg font-extrabold text-gray-50">${stats.uploadCount}</div>
              <div class="text-[10px] text-gray-400">Uploadů</div>
            </div>
            <div class="bg-darkbg border border-gray-800 rounded-xl px-3.5 py-2">
              <div class="text-lg font-extrabold text-red-400">❤️ ${stats.totalLikesReceived}</div>
              <div class="text-[10px] text-gray-400">Získaných lajků</div>
            </div>
          </div>
        </div>
      `;

      const editForm = document.getElementById("editProfileForm");
      if (isMe) {
        editForm.classList.remove("hidden");
        document.getElementById("profileBioInput").value = u.bio || "";
        const nameField = document.getElementById("profileNameInput");
        if (nameField) nameField.value = u.realName || "";
      } else {
        editForm.classList.add("hidden");
      }

      // GDPR blok vidí jen vlastník profilu. Správce účet smazat nemůže.
      const privacyBlock = document.getElementById("profilePrivacyBlock");
      if (privacyBlock) {
        privacyBlock.classList.toggle("hidden", !isMe);
        const adminNote = document.getElementById("profileDeletionAdminNote");
        const deleteButton = document.getElementById("deleteAccountBtn");
        const cancelButton = document.getElementById("cancelDeletionBtn");
        const stateBox = document.getElementById("profileDeletionState");
        if (isMe && isAdmin()) {
          adminNote?.classList.remove("hidden");
          deleteButton?.classList.add("hidden");
          cancelButton?.classList.add("hidden");
          if (stateBox) stateBox.textContent = "";
        } else {
          adminNote?.classList.add("hidden");
          if (isMe) window.refreshAccountDeletionState();
        }
      }

      document.getElementById("profileBadgesGrid").innerHTML = stats.unlockedBadges.length ? stats.unlockedBadges.map(b => `
        <div class="flex items-center gap-2.5 p-2.5 rounded-xl border ${b.color}">
          <span class="text-xl shrink-0">${b.icon}</span>
          <div class="min-w-0">
            <div class="text-xs font-bold leading-tight">${escapeHtml(b.name)}</div>
            <div class="text-[10px] opacity-85 mt-0.5">${escapeHtml(b.desc)}</div>
          </div>
        </div>
      `).join("") : `<p class="text-xs text-gray-500 col-span-2">Zatím žádné odemčené odznaky. Podívej se níže, jak je získat!</p>`;

      document.getElementById("lockedBadgesGrid").innerHTML = stats.lockedBadges.length ? stats.lockedBadges.map(b => `
        <div class="flex items-center gap-2.5 p-2.5 rounded-xl border border-gray-800 bg-gray-900/50 text-gray-400 opacity-75">
          <span class="text-lg grayscale shrink-0">${b.icon}</span>
          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-gray-300 truncate">${escapeHtml(b.name)}</span>
              <span class="text-[9px] px-1.5 py-0.5 rounded bg-gray-800 text-gray-400 shrink-0">${escapeHtml(b.progress)}</span>
            </div>
            <div class="text-[10px] text-gray-500 mt-0.5">${escapeHtml(b.desc)}</div>
          </div>
        </div>
      `).join("") : `<p class="text-xs text-emerald-400 col-span-2">Všechny odznaky jsou odemčené!</p>`;

      document.getElementById("profileUploadsList").innerHTML = stats.userNotes.length ? stats.userNotes.map(n => {
        const likesCount = state.likes.filter(l => l.note_id === n.id).length;
        return `
          <div class="bg-gray-900 border border-gray-800 rounded-xl p-3 flex items-center justify-between gap-2">
            <div class="truncate">
              <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-red-600/20 text-red-400 mr-1.5">${n.subject}</span>
              <span class="text-xs font-semibold text-gray-50">${escapeHtml(n.title)}</span>
            </div>
            <div class="flex items-center gap-2 shrink-0 text-xs">
              <span class="text-red-300 font-semibold">❤️ ${likesCount}</span>
              ${canManageItem(n.author) ? `<button type="button" onclick="window.deleteNote(${n.id})" class="text-red-400 hover:underline">🗑️</button>` : ''}
            </div>
          </div>
        `;
      }).join("") : `<p class="text-xs text-gray-500">Zatím žádné nahrané zápisy ani fotky.</p>`;
    };

    document.getElementById("editProfileForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!currentUser || !sb) return;
      const btn = document.getElementById("saveProfileBtn");
      const msgEl = document.getElementById("profileSaveMsg");
      const bio = document.getElementById("profileBioInput").value.trim();
      const file = document.getElementById("profileAvatarFile").files[0];
      const nameField = document.getElementById("profileNameInput");
      const visibleName = nameField ? nameField.value.trim() : "";

      if (visibleName && (visibleName.length < 2 || visibleName.length > 32 || !/^[\p{L}\p{N} ._-]+$/u.test(visibleName))) {
        msgEl.textContent = "Jméno musí mít 2–32 znaků – písmena, číslice, mezera, tečka nebo pomlčka.";
        msgEl.className = "text-xs text-red-400";
        msgEl.classList.remove("hidden");
        return;
      }

      btn.textContent = "Ukládám...";
      btn.disabled = true;
      msgEl.classList.add("hidden");

      try {
        let avatarUrl = (state.profiles[currentUser.email]?.avatar_url) || "";
        if (file && file.type.startsWith("image/")) {
          avatarUrl = await compressImageFile(file, 220, 0.8);
        }

        const nextName = visibleName || currentUser.name;
        const { error } = await sb.from("profiles").upsert([{
          email: currentUser.email,
          display_name: nextName,
          bio,
          avatar_url: avatarUrl,
          updated_at: new Date().toISOString()
        }], { onConflict: "email" });

        btn.textContent = "Uložit profil";
        btn.disabled = false;

        if (error) {
          msgEl.textContent = "Chyba uložení: " + error.message;
          msgEl.className = "text-xs text-red-400";
          msgEl.classList.remove("hidden");
          return;
        }

        document.getElementById("profileAvatarFile").value = "";
        currentUser.name = nextName;
        try { await sb.auth.updateUser({ data: { full_name: nextName } }); } catch (e) {}
        updateTopbarProfileButton();
        await refreshTables(["profiles"]);
        window.openProfileModal(currentUser.email);
        const m2 = document.getElementById("profileSaveMsg");
        m2.textContent = "Profil uložen!";
        m2.className = "text-xs text-emerald-400";
        m2.classList.remove("hidden");
      } catch (err) {
        btn.textContent = "Uložit profil";
        btn.disabled = false;
        msgEl.textContent = "Chyba: " + err.message;
        msgEl.className = "text-xs text-red-400";
        msgEl.classList.remove("hidden");
      }
    });
