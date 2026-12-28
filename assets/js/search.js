
    // ============================================================================
    // GLOBÁLNÍ HLEDÁNÍ (všechny třídy a všechny materiály)
    // ============================================================================
    function normalizeSearchText(value) {
      return String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    }

    // --- OCR: hledání v textu na fotkách zápisů (běží v prohlížeči) ---
    const OCR_CACHE_KEY = "studyhub_ocr_cache_v1";
    let ocrCache = null;
    let ocrScriptPromise = null;
    let ocrRunning = false;
    let ocrWorkerPromise = null;
    let ocrQueue = Promise.resolve();

    function getOcrCache() {
      if (ocrCache) return ocrCache;
      try { ocrCache = JSON.parse(localStorage.getItem(OCR_CACHE_KEY) || "{}") || {}; }
      catch (e) { ocrCache = {}; }
      return ocrCache;
    }

    function saveOcrCache() {
      try { localStorage.setItem(OCR_CACHE_KEY, JSON.stringify(getOcrCache())); }
      catch (e) { console.warn("OCR text se nepodařilo uložit do prohlížeče.", e); }
    }

    function noteImageSources(note) {
      return note.images && note.images.length ? note.images : parseNoteImages(note.imageData);
    }

    function ocrKeyFor(note, index, src) {
      return String(note.id) + ":" + index + ":" + String(src).split("?")[0].length;
    }

    // Text z fotek: primárně uložený u zápisu (notes.ocr_text), pak lokální cache.
    function notePhotoText(note) {
      const cache = getOcrCache();
      const parts = [note.ocrText || ""];
      noteImageSources(note).forEach((src, index) => parts.push(cache[ocrKeyFor(note, index, src)] || ""));
      return parts.filter(Boolean).join(" ").trim();
    }

    function countPhotoOcr() {
      const cache = getOcrCache();
      let total = 0;
      let done = 0;
      state.notes.forEach(note => noteImageSources(note).forEach((src, index) => {
        total += 1;
        if (note.ocrText || cache[ocrKeyFor(note, index, src)]) done += 1;
      }));
      return { total, done };
    }

    function searchSnippet(text, terms) {
      const normalized = normalizeSearchText(text);
      const hit = terms.map(term => normalized.indexOf(term)).filter(index => index >= 0).sort((a, b) => a - b)[0];
      if (hit === undefined) return String(text).slice(0, 200);
      const start = Math.max(0, hit - 70);
      return (start > 0 ? "… " : "") + String(text).slice(start, start + 200);
    }

    function loadOcrEngine() {
      if (window.Tesseract) return Promise.resolve(window.Tesseract);
      if (!ocrScriptPromise) {
        ocrScriptPromise = new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
          script.integrity = "sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F";
          script.crossOrigin = "anonymous";
          script.onload = () => window.Tesseract ? resolve(window.Tesseract) : reject(new Error("OCR knihovna se nenačetla."));
          script.onerror = () => reject(new Error("Nepodařilo se načíst OCR knihovnu – zkontroluj připojení k internetu."));
          document.head.appendChild(script);
        });
      }
      return ocrScriptPromise;
    }

    // Jeden OCR worker pro celou stránku – jeho start je drahý, proto se drží.
    function getOcrWorker() {
      if (!ocrWorkerPromise) {
        ocrWorkerPromise = loadOcrEngine().then(Tesseract => Tesseract.createWorker("ces+eng", 1));
        ocrWorkerPromise.catch(() => { ocrWorkerPromise = null; });
      }
      return ocrWorkerPromise;
    }

    // Tesseract zvládne jedno rozpoznávání najednou → všechno jde přes frontu.
    function runOcrOnImage(src) {
      const job = ocrQueue.then(async () => {
        const worker = await getOcrWorker();
        const result = await worker.recognize(src);
        return String((result && result.data && result.data.text) || "").replace(/\s+/g, " ").trim();
      });
      ocrQueue = job.catch(() => {});
      return job;
    }

    window.indexPhotosForSearch = async function() {
      const button = document.getElementById("ocrIndexBtn");
      const status = document.getElementById("ocrStatus");
      if (ocrRunning) return;
      const cache = getOcrCache();
      const pending = [];
      state.notes.forEach(note => noteImageSources(note).forEach((src, index) => {
        const key = ocrKeyFor(note, index, src);
        if (!cache[key]) pending.push({ note, key, src });
      }));
      if (!pending.length) {
        if (status) status.textContent = "Všechny fotky už jsou přečtené.";
        return;
      }

      ocrRunning = true;
      if (button) button.disabled = true;
      if (status) status.textContent = `Načítám OCR engine… (0/${pending.length})`;
      const touchedNotes = new Set();
      try {
        for (let i = 0; i < pending.length; i += 1) {
          if (status) status.textContent = `Čtu fotku ${i + 1} z ${pending.length}…`;
          cache[pending[i].key] = await runOcrOnImage(pending[i].src);
          saveOcrCache();
          touchedNotes.add(pending[i].note.id);
        }
        if (status) status.textContent = `Hotovo – přečteno ${pending.length} fotek. Hledání teď prochází i text na nich.`;
      } catch (error) {
        if (status) status.textContent = "OCR se nepodařilo dokončit: " + ((error && error.message) || "neznámá chyba");
      } finally {
        ocrRunning = false;
        if (button) button.disabled = false;
      }

      // Přečtený text se uloží k zápisu, aby ho hledání mělo hned a nemuselo načítat obrázky.
      for (const id of touchedNotes) {
        const note = state.notes.find(n => String(n.id) === String(id));
        if (!note) continue;
        note.ocrText = notePhotoText(note);
        if (sb && note.ocrText && canManageItem(note.author)) {
          try { await sb.from("notes").update({ ocr_text: note.ocrText }).eq("id", note.id); } catch (e) {}
        }
      }
      renderGlobalSearch();
    };

    let searchFilters = { kind: "all", onlyMyClass: false };
    let searchDebounceTimer = null;

    window.queueGlobalSearch = function() {
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = setTimeout(() => {
        renderGlobalSearch();
        syncSearchUrl();
        requestServerSearch(document.getElementById("globalSearchInput")?.value || "");
      }, 140);
    };

    // Serverové hledání: databáze projde všechny zápisy, testy i dotazy
    // (i ty, které se do prohlížeče ještě nenačetly), a to včetně textu z fotek.
    let serverSearchState = { query: "", results: [] };
    let serverSearchToken = 0;
    let serverSearchTimer = null;

    function mapServerSearchRow(row) {
      const item = row && row.payload ? row.payload : null;
      if (!item) return null;
      const classCode = String(item.class_code || "").toUpperCase();
      if (!classCode) return null;
      if (row.kind === "note") {
        return {
          kind: "note",
          kindLabel: item.type || "Zápis",
          classCode,
          subject: item.subject,
          title: item.title,
          preview: item.content || "",
          meta: item.author_email,
          id: item.id
        };
      }
      if (row.kind === "exam") {
        return {
          kind: "exam",
          kindLabel: "Termín testu",
          classCode,
          subject: item.subject,
          title: item.topic,
          preview: "",
          meta: item.exam_date,
          id: item.id
        };
      }
      if (row.kind === "qa") {
        const replies = Array.isArray(item.replies) ? item.replies : [];
        return {
          kind: "qa",
          kindLabel: "Dotaz",
          classCode,
          subject: item.subject,
          title: item.question,
          preview: replies.slice(-1)[0] || "",
          meta: item.author_email,
          id: item.id
        };
      }
      return null;
    }

    function requestServerSearch(rawQuery) {
      clearTimeout(serverSearchTimer);
      const query = String(rawQuery || "").trim();
      if (!sb || query.length < 2) {
        serverSearchToken += 1;
        serverSearchState = { query: "", results: [] };
        return;
      }
      serverSearchTimer = setTimeout(async () => {
        const token = ++serverSearchToken;
        try {
          const { data, error } = await sb.rpc("search_studyhub", {
            p_query: query,
            p_class: searchFilters.onlyMyClass ? activeClass : null,
            p_limit: 60
          });
          if (token !== serverSearchToken) return;
          // Když databáze neodpoví (nebo funkce ještě není nasazená), hledá se dál lokálně.
          if (error || !Array.isArray(data)) {
            serverSearchState = { query: "", results: [] };
            return;
          }
          const results = data.map(mapServerSearchRow).filter(Boolean);
          await loadResultPhotos(results);
          if (token !== serverSearchToken) return;
          serverSearchState = { query, results };
          renderGlobalSearch();
        } catch (e) {
          serverSearchState = { query: "", results: [] };
        }
      }, 200);
    }

    // Fotky k nálezům. Zápisy, které prohlížeč ještě nemá, si je dotáhnou z databáze.
    async function loadResultPhotos(results) {
      const missing = results.filter(result => result.kind === "note" && !state.notes.some(note => Number(note.id) === Number(result.id)));
      if (!missing.length) return;
      try {
        const { data } = await sb.from("notes").select("id,image_data").in("id", missing.map(result => result.id));
        await signPhotoRefs((data || []).map(row => row.image_data));
        (data || []).forEach(row => { missing.find(result => Number(result.id) === Number(row.id)).photos = parseNoteImages(row.image_data); });
      } catch (error) { /* Bez fotek zůstane u nálezu jen text. */ }
    }

    // Fotka, na které je hledané slovo, jde první.
    function resultPhotos(result, terms) {
      if (result.kind !== "note") return [];
      const note = state.notes.find(item => Number(item.id) === Number(result.id));
      if (!note) return result.photos || [];
      const cache = getOcrCache();
      const photos = noteImageSources(note).map((src, index) => {
        const text = normalizeSearchText(cache[ocrKeyFor(note, index, src)] || "");
        return { src, hit: Boolean(text) && terms.length > 0 && terms.every(term => text.includes(term)) };
      });
      return photos.filter(photo => photo.hit).concat(photos.filter(photo => !photo.hit)).map(photo => photo.src);
    }

    function hasPhotos(result) { return resultPhotos(result, []).length > 0; }

    window.setSearchFilter = function(key, value) {
      if (key === "kind") searchFilters.kind = value;
      else if (key === "onlyMyClass") searchFilters.onlyMyClass = Boolean(value);
      document.querySelectorAll("[data-search-kind]").forEach(button => {
        const active = button.dataset.searchKind === searchFilters.kind;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", String(active));
      });
      document.querySelectorAll("[data-search-class]").forEach(button => {
        button.classList.toggle("is-active", searchFilters.onlyMyClass);
        button.setAttribute("aria-pressed", String(searchFilters.onlyMyClass));
      });
      renderGlobalSearch();
      syncSearchUrl();
      requestServerSearch(document.getElementById("globalSearchInput")?.value || "");
    };

    // Zvýraznění najde shodu i bez diakritiky a vrátí bezpečné HTML se <mark>.
    function normalizeWithMap(value) {
      const input = String(value || "");
      let normalized = "";
      const offsets = [];
      for (let index = 0; index < input.length; index += 1) {
        const base = input[index].toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        for (let inner = 0; inner < base.length; inner += 1) {
          normalized += base[inner];
          offsets.push(index);
        }
      }
      offsets.push(input.length);
      return { normalized, offsets };
    }

    function highlightSearchText(value, terms) {
      const input = String(value || "");
      const needles = (terms || []).map(term => normalizeSearchText(term)).filter(Boolean);
      if (!needles.length) return escapeHtml(input);
      const { normalized, offsets } = normalizeWithMap(input);
      const ranges = [];
      needles.forEach(term => {
        let from = 0;
        while (from <= normalized.length) {
          const at = normalized.indexOf(term, from);
          if (at < 0) break;
          ranges.push([offsets[at], offsets[at + term.length - 1] + 1]);
          from = at + term.length;
        }
      });
      if (!ranges.length) return escapeHtml(input);
      ranges.sort((a, b) => a[0] - b[0]);
      const merged = [];
      ranges.forEach(range => {
        const last = merged[merged.length - 1];
        if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
        else merged.push([range[0], range[1]]);
      });
      let html = "";
      let cursor = 0;
      merged.forEach(([start, end]) => {
        html += escapeHtml(input.slice(cursor, start));
        html += `<mark class="search-mark">${escapeHtml(input.slice(start, end))}</mark>`;
        cursor = end;
      });
      return html + escapeHtml(input.slice(cursor));
    }

    function buildSearchResults(query) {
      const terms = normalizeSearchText(query).trim().split(/\s+/).filter(Boolean);
      if (!terms.length) return [];
      const matches = (...values) => {
        const haystack = normalizeSearchText(values.filter(Boolean).join(" "));
        return terms.every(term => haystack.includes(term));
      };
      const results = [];

      state.notes.forEach(note => {
        const photoText = notePhotoText(note);
        const textMatch = matches(note.title, note.content, note.type, note.subject);
        const photoMatch = Boolean(photoText) && matches(photoText);
        if (!textMatch && !photoMatch) return;
        const preview = note.content || (photoMatch ? searchSnippet(photoText, terms) : "");
        results.push({
          kind: "note",
          kindLabel: photoMatch && !textMatch ? "Fotka (OCR)" : (note.type || "Zápis"),
          classCode: rowClass(note),
          subject: note.subject,
          title: note.title,
          preview,
          meta: note.author,
          id: note.id
        });
      });
      state.exams.forEach(exam => {
        if (!matches(exam.topic, exam.subject)) return;
        results.push({ kind: "exam", kindLabel: "Termín testu", classCode: rowClass(exam), subject: exam.subject, title: exam.topic, preview: "", meta: exam.date, id: exam.id });
      });
      state.qa.forEach(item => {
        if (!matches(item.question, item.subject, ...(item.replies || []))) return;
        results.push({ kind: "qa", kindLabel: "Dotaz", classCode: rowClass(item), subject: item.subject, title: item.question, preview: (item.replies || []).slice(-1)[0] || "", meta: item.author, id: item.id });
      });
      return results;
    }

    function countWord(count, one, few, many) {
      if (count === 1) return `${count} ${one}`;
      if (count > 1 && count < 5) return `${count} ${few}`;
      return `${count} ${many}`;
    }

    function renderGlobalSearch() {
      const box = document.getElementById("globalSearchResults");
      if (!box) return;
      const input = document.getElementById("globalSearchInput");
      const summary = document.getElementById("globalSearchSummary");
      const query = input ? input.value.trim() : "";
      const terms = normalizeSearchText(query).trim().split(/\s+/).filter(Boolean);
      if (activeAppView === "search") updateStageLetters();

      // Než někdo začne psát, stojí tu poslední zápisy jeho třídy.
      const start = document.getElementById("searchStart");
      const onlyPhotos = searchFilters.kind === "photo";
      const latest = query ? [] : state.notes.filter(note => isInActiveClass(note) && (!onlyPhotos || noteImageSources(note).length)).sort((a, b) => Number(b.id) - Number(a.id)).slice(0, onlyPhotos ? 40 : 5);
      start.innerHTML = latest.length ? `<h2>${onlyPhotos ? "Fotky třídy" : "Naposledy nahráno"}</h2>` + latest.map(note => searchResultHtml({
        kind: "note", kindLabel: note.type || "Zápis", classCode: rowClass(note), subject: note.subject, title: note.title, preview: note.content, id: note.id
      }, [])).join("") : "";

      const ocrCount = countPhotoOcr();
      const ocrStatus = document.getElementById("ocrStatus");
      if (ocrStatus && !ocrRunning) {
        ocrStatus.textContent = ocrCount.total
          ? `Přečteno ${ocrCount.done} z ${countWord(ocrCount.total, "fotky", "fotek", "fotek")}.`
          : "Zatím nejsou nahrané žádné fotky k přečtení.";
      }
      const ocrIndexButton = document.getElementById("ocrIndexBtn");
      if (ocrIndexButton && !ocrRunning) ocrIndexButton.disabled = ocrCount.total === 0 || ocrCount.done >= ocrCount.total;

      if (!query) {
        box.innerHTML = "";
        if (summary) summary.textContent = `Hledá ve všech třídách (${state.notes.length} zápisů, ${state.exams.length} testů, ${state.qa.length} dotazů).`;
        return;
      }

      const localResults = buildSearchResults(query);
      const serverResults = serverSearchState.query === query.trim() ? serverSearchState.results : [];
      const seenServerResults = new Set(serverResults.map(result => `${result.kind}:${result.id}`));
      // Serverové výsledky jdou první (jsou seřazené podle shody), lokální je doplní.
      const all = serverResults.concat(
        localResults.filter(result => !seenServerResults.has(`${result.kind}:${result.id}`))
      );
      const counts = { note: 0, exam: 0, qa: 0 };
      all.forEach(result => { counts[result.kind] = (counts[result.kind] || 0) + 1; });
      const results = all
        .filter(result => searchFilters.kind === "all" || (searchFilters.kind === "photo" ? hasPhotos(result) : result.kind === searchFilters.kind))
        .filter(result => !searchFilters.onlyMyClass || result.classCode === activeClass)
        .sort((a, b) => a.classCode.localeCompare(b.classCode) || a.subject.localeCompare(b.subject));

      if (summary) {
        if (!all.length) {
          summary.textContent = `Nic jsme nenašli pro „${query}“.`;
        } else {
          const parts = [];
          if (counts.note) parts.push(countWord(counts.note, "zápis", "zápisy", "zápisů"));
          if (counts.exam) parts.push(countWord(counts.exam, "test", "testy", "testů"));
          if (counts.qa) parts.push(countWord(counts.qa, "dotaz", "dotazy", "dotazů"));
          summary.textContent = `${countWord(all.length, "výsledek", "výsledky", "výsledků")} pro „${query}“`
            + (parts.length ? " — " + parts.join(" · ") : "")
            + (searchFilters.onlyMyClass ? ` · jen ${activeClass}` : "")
            + (searchFilters.kind !== "all" ? " · filtr typu" : "");
        }
      }

      if (!results.length) {
        box.innerHTML = all.length
          ? `<p class="empty">Tomuto filtru neodpovídá nic. Zruš filtr a uvidíš ${countWord(all.length, "výsledek", "výsledky", "výsledků")}.</p>`
          : `<p class="empty">Nic jsme nenašli. Zkus jiné slovo nebo kratší výraz.</p>`;
        return;
      }

      box.innerHTML = results.slice(0, 80).map(result => searchResultHtml(result, terms)).join("") + (results.length > 80 ? `<p class="empty">Zobrazeno prvních 80 z ${results.length} výsledků, upřesni hledání.</p>` : "");
    }

    function searchResultHtml(result, terms) {
      const photos = resultPhotos(result, terms);
      return `
        <button type="button" class="result${photos.length ? " has-photos" : ""}" data-kind="${result.kind}" onclick="window.openSearchResult(${jsArg(result.classCode)}, ${jsArg(result.subject)}, ${jsArg(result.kind)}, ${Number(result.id)})">
          <span class="result-code">${escapeHtml(result.subject)}</span>
          <span class="result-by">${escapeHtml(result.kindLabel)}, ${escapeHtml(result.classCode)}</span>
          <span class="result-title">${highlightSearchText(result.title, terms)}</span>
          ${result.preview ? `<span class="result-text">${highlightSearchText(String(result.preview).slice(0, 220), terms)}</span>` : ""}
          ${photos.length ? `<span class="result-photos" data-count="${Math.min(photos.length, 3)}">${photos.slice(0, 3).map(src => `<img src="${escapeHtml(src)}" alt="" loading="lazy" />`).join("")}${photos.length > 3 ? `<b>+${photos.length - 3}</b>` : ""}</span>` : ""}
        </button>
      `;
    }
    window.renderGlobalSearch = renderGlobalSearch;

    window.clearGlobalSearch = function() {
      const input = document.getElementById("globalSearchInput");
      if (input) { input.value = ""; input.focus(); }
      renderGlobalSearch();
    };

    window.openGlobalSearch = function() {
      const input = document.getElementById("globalSearchInput");
      navigateToRoute({ view: "search", q: input ? input.value.trim() : "", kind: searchFilters.kind });
      document.getElementById("globalSearchInput")?.focus();
    };

    window.openSearchResult = function(classCode, subject, kind, id) {
      if (classCode && classCode !== activeClass) window.setActiveClass(classCode, { keepSubject: true });
      // Adresa odpovídá výsledku, na který se z hledání skočilo.
      window.selectSubject(subject, { focusHeading: false });
      const selector = kind === "exam" ? `#exam-${id}` : kind === "qa" ? `#qa-${id}` : `#note-${id}`;
      window.showSubjectTab(kind === "exam" ? "exams" : kind === "qa" ? "qa" : "notes");
      if (kind === "note" && noteFilter !== "all") window.setNoteFilter("all");
      const target = document.querySelector(selector);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        target.classList.add("search-hit");
        setTimeout(() => target.classList.remove("search-hit"), 2400);
      }
      document.getElementById("subjectViewHeading")?.focus({ preventScroll: true });
    };
