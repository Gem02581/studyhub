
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
      const isTimetableOpen = timetableModal && !timetableModal.classList.contains("hidden") && document.getElementById("bakalariModal").classList.contains("hidden");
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
        const open = APP_NAV_MENUS.map(menu => document.getElementById(menu.toggle)).find(toggle => toggle?.getAttribute("aria-expanded") === "true");
        window.closeAppNav();
        open?.focus();
      }
    });

    window.jumpToSubjectAndCheatSheet = function(code) {
      window.selectSubject(code);
      window.generateAICheatSheet();
    };

    window.selectSubject = function(code, options = {}) {
      const next = openableSubject(code);
      if (!next) return false;
      // Zavřený rozvrh vrací předchozí stránku, proto se předmět nastaví až po něm.
      const timetableModal = document.getElementById("timetableModal");
      if (timetableModal && !timetableModal.classList.contains("hidden")) {
        window.toggleModal("timetableModal", { restoreFocus: false });
      }
      if (next !== activeSubject || activeAppView !== "subject") window.showSubjectTab("notes");
      activeSubject = next;
      activeAppView = "subject";
      window.closeAppNav();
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
      icon.className = `studyhub-toast-icon ui-icon icon-${type === "success" ? "circle-check" : type === "error" ? "triangle-alert" : "info"}`;
      icon.setAttribute("aria-hidden", "true");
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
      close.innerHTML = '<i class="icon-x ui-icon" aria-hidden="true"></i>';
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
        ocr_text: row.ocrText || "",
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
    let saveMotion = null;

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
      saveMotion = { id, on: nowSaved, start: Date.now() };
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
        remove.innerHTML = '<i class="icon-x ui-icon" aria-hidden="true"></i>';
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
      document.getElementById("activeSubjectMeta").textContent = [subj.code, subj.teacher && `učí ${subj.teacher}`, subj.room && `učebna ${subj.room}`, `třída ${activeClass}`].filter(Boolean).join(", ");

      // Nejdřív nejbližší termíny, pak ty, co už byly.
      const exams = state.exams.filter(e => e.subject === activeSubject && isInActiveClass(e))
        .map(e => ({ ...e, diff: getExamUrgency(e.date) }))
        .sort((a, b) => (a.diff < 0) - (b.diff < 0) || Math.abs(a.diff) - Math.abs(b.diff));
      document.getElementById("tabExamsCount").textContent = String(exams.filter(e => e.diff >= 0).length);
      document.getElementById("examList").innerHTML = firstLoad ? window.skeletonHtml("exam", 2) : exams.map(e => examRowHtml(e, true)).join("")
        || `<p class="empty">Pro předmět ${escapeHtml(subj.name)} zatím není zapsaný žádný test.</p>`;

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
      document.getElementById("tabNotesCount").textContent = String(subjectNotes.length);
      const mineCountEl = document.getElementById("noteFilterMineCount");
      if (mineCountEl) mineCountEl.textContent = String(subjectNotes.filter(note => String(note.author || "").toLowerCase() === myEmail).length);
      const savedCountEl = document.getElementById("noteFilterSavedCount");
      if (savedCountEl) savedCountEl.textContent = String(subjectNotes.filter(note => savedNoteIds.has(Number(note.id))).length);
      document.querySelectorAll("[data-note-filter]").forEach(button => {
        const active = button.dataset.noteFilter === noteFilter;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", String(active));
      });
      document.getElementById("notesList").innerHTML = firstLoad ? window.skeletonHtml("note", 4) : notes.length ? notes.map(n => {
        const imgs = n.images && n.images.length ? n.images : parseNoteImages(n.imageData);
        const noteLikes = state.likes.filter(l => l.note_id === n.id);
        const iLiked = currentUser && noteLikes.some(l => String(l.user_email).toLowerCase() === currentUser.email.toLowerCase());
        const saved = savedNoteIds.has(Number(n.id));
        const saveLabel = saved ? "Odebrat z uložených" : "Uložit mezi oblíbené";
        return `
        <article id="note-${n.id}" class="note">
          ${imgs.length ? `<div class="note-photos" data-count="${Math.min(imgs.length, 4)}">${imgs.map((src, i) => `
            <button type="button" onclick="window.openLightbox(this)" aria-label="Zvětšit fotku ${i + 1} z ${imgs.length}"><img src="${escapeHtml(src)}" alt="" loading="lazy" /></button>`).join("")}</div>` : ""}
          <h3>${escapeHtml(n.title)}</h3>
          <p class="by">${escapeHtml(n.type)}${imgs.length > 1 ? `, ${countWord(imgs.length, "fotka", "fotky", "fotek")}` : ""}, nahrál ${renderUserInlineBadge(n.author)}</p>
          ${n.content ? `<p class="note-text">${escapeHtml(n.content)}</p>` : ""}
          ${!imgs.length && n.fileName ? `<p class="note-text"><i class="icon-paperclip ui-icon" aria-hidden="true"></i> ${escapeHtml(n.fileName)}</p>` : ""}
          <div class="row-tools">
            <label class="note-pick"><input type="checkbox" ${window.unpicked?.has(Number(n.id)) ? "" : "checked "}data-note-id="${n.id}" class="note-checkbox" /><svg class="pick-tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l5 5v13H7z"/><path d="m9.5 14 2.6 2.6 4.6-5"/></svg> Do taháku</label>
            <button type="button" class="icon-btn note-like${iLiked ? " is-on" : ""}${motionClass(likeMotion, n.id, "is-pouring", "is-draining")}" aria-pressed="${Boolean(iLiked)}" aria-label="Líbí se mi, ${noteLikes.length}" title="Líbí se mi" onclick="window.toggleNoteLike(${n.id})"><span class="heart" aria-hidden="true"><i class="icon-heart ui-icon"></i><span></span></span> ${noteLikes.length}</button>
            <button type="button" class="icon-btn note-star${saved ? " is-on" : ""}${motionClass(saveMotion, n.id, "is-saving", "is-unsaving")}" aria-pressed="${saved}" aria-label="${saveLabel}" title="${saveLabel}" onclick="window.toggleNoteSaved(${n.id})">${window.moveIcon("mark")}</button>
            ${canManageItem(n.author) ? `<button type="button" class="icon-btn" aria-label="Smazat zápis" title="Smazat" onclick="window.deleteNote(${n.id})">${window.moveIcon("trash")}</button>` : ""}
            <button type="button" class="icon-btn" aria-label="Nahlásit zápis" title="Nahlásit" onclick="window.reportContent('note', ${Number(n.id)}, ${jsArg(n.classCode)}, ${jsArg(n.subject)}, ${jsArg(n.title)})">${window.moveIcon("flag")}</button>
          </div>
        </article>
      `}).join("") : subjectNotes.length && noteFilter !== "all"
        ? `<p class="empty">Tomuto filtru neodpovídá žádný zápis.</p>`
        : `<div class="empty empty-first"><p>${escapeHtml(subj.name)} zatím nemá žádné zápisy. Nahraj první, třeba fotku sešitu.</p><button type="button" class="btn" onclick="window.openNoteForm()">Přidat první zápis</button></div>`;

      const qas = state.qa.filter(q => q.subject === activeSubject && isInActiveClass(q));
      document.getElementById("tabQaCount").textContent = String(qas.length);
      document.getElementById("qaList").innerHTML = firstLoad ? window.skeletonHtml("note", 2) : qas.length ? qas.map(q => `
        <article id="qa-${q.id}" class="question">
          <h3>${escapeHtml(q.question)}</h3>
          <div class="row-tools">
            <span class="by">Ptá se ${renderUserInlineBadge(q.author)}</span>
            ${canManageItem(q.author) ? `<button type="button" class="icon-btn" aria-label="Smazat dotaz" title="Smazat" onclick="window.deleteQa(${q.id})">${window.moveIcon("trash")}</button>` : ""}
            <button type="button" class="icon-btn" aria-label="Nahlásit dotaz" title="Nahlásit" onclick="window.reportContent('qa', ${Number(q.id)}, ${jsArg(q.classCode)}, ${jsArg(q.subject)}, ${jsArg(q.question)})">${window.moveIcon("flag")}</button>
          </div>
          ${q.replies.map(r => `<p class="answer">${escapeHtml(r)}</p>`).join("")}
          <div class="answer-form">
            <input id="reply-${q.id}" type="text" maxlength="300" aria-label="Odpověď" placeholder="Napiš odpověď" onkeydown="if(event.key==='Enter'){event.preventDefault();window.addReply(${q.id})}" />
            <button type="button" class="btn" onclick="window.addReply(${q.id})">Odpovědět</button>
          </div>
        </article>
      `).join("") : `<p class="empty">Zatím se nikdo na nic neptal.</p>`;
      applyAppView();
    }

    // ============================================================================
    // LAJKOVÁNÍ ZÁPISŮ
    // ============================================================================
    // Srdce se plní hned po kliknutí. Seznam se mezitím překreslí, proto animace naváže tam, kde byla.
    let likeMotion = null;
    function motionClass(motion, noteId, on, off) {
      const elapsed = motion && motion.id === noteId ? Date.now() - motion.start : Infinity;
      return elapsed < 1200 ? ` ${motion.on ? on : off}" style="--since:-${elapsed}ms` : "";
    }

    window.toggleNoteLike = async function(noteId) {
      if (!currentUser || !sb) return;
      const myEmail = currentUser.email.toLowerCase();
      const existing = state.likes.find(l => l.note_id === noteId && String(l.user_email).toLowerCase() === myEmail);

      likeMotion = { id: noteId, on: !existing, start: Date.now() };
      const heart = document.querySelector(`#note-${noteId} .note-like`);
      heart?.classList.toggle("is-on", !existing);
      heart?.classList.toggle("is-pouring", !existing);
      heart?.classList.toggle("is-draining", Boolean(existing));

      const res = existing
        ? await sb.from("note_likes").delete().eq("id", existing.id)
        : await sb.from("note_likes").insert([{ note_id: noteId, user_email: myEmail }]);

      if (res.error) {
        likeMotion = null;
        renderAll();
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
              <div class="text-lg font-extrabold text-red-400"><i class="icon-heart ui-icon" aria-hidden="true"></i> ${stats.totalLikesReceived}</div>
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
              <span class="text-red-300 font-semibold"><i class="icon-heart ui-icon" aria-hidden="true"></i> ${likesCount}</span>
              ${canManageItem(n.author) ? `<button type="button" onclick="window.deleteNote(${n.id})" class="text-red-400 hover:underline" aria-label="Smazat zápis"><i class="icon-trash-2 ui-icon" aria-hidden="true"></i></button>` : ''}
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
