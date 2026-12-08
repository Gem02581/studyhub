
    const modalFocusStacks = new Map();
    const MODAL_FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

    function modalFocusable(modal) {
      return [...modal.querySelectorAll(MODAL_FOCUSABLE)]
        .filter(element => element.offsetParent !== null || element === document.activeElement);
    }

    function openModalFocusTrap(modal, id) {
      if (modal.dataset.focusTrap === "on") return;
      modal.dataset.focusTrap = "on";
      const onKeydown = event => {
        if (event.key !== "Tab") return;
        const items = modalFocusable(modal);
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        const outside = !modal.contains(document.activeElement);
        if (event.shiftKey && (document.activeElement === first || outside)) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || outside)) {
          event.preventDefault();
          first.focus();
        }
      };
      modal.addEventListener("keydown", onKeydown);
      modalFocusStacks.set(id, { previous: document.activeElement, onKeydown });
      if (id !== "timetableModal") {
        requestAnimationFrame(() => {
          const items = modalFocusable(modal);
          if (items.length) items[0].focus();
        });
      }
    }

    function closeModalFocusTrap(modal, id) {
      if (modal.dataset.focusTrap !== "on") return;
      delete modal.dataset.focusTrap;
      const saved = modalFocusStacks.get(id);
      modalFocusStacks.delete(id);
      if (!saved) return;
      modal.removeEventListener("keydown", saved.onKeydown);
      if (id === "timetableModal") return;
      if (saved.previous && saved.previous.isConnected && !modal.contains(saved.previous)) saved.previous.focus();
    }

    window.toggleModal = function(id, options = {}) {
      const m = document.getElementById(id);
      if (!m) return;
      if (id === "settingsModal") document.getElementById("geminiKeyInput").value = getActiveGeminiKey();
      const opening = m.classList.contains("hidden");
      if (id === "timetableModal" && opening) timetableModalTrigger = document.activeElement;
      m.classList.toggle("hidden");
      m.classList.toggle("flex");
      if (opening) openModalFocusTrap(m, id);
      else closeModalFocusTrap(m, id);
      if (id === "timetableModal") {
        const route = parseRoute();
        if (opening) {
          // Rozvrh má vlastní adresu, aby šel poslat odkazem a Zpět ho zavřelo.
          if (!route || route.view !== "timetable") {
            timetableReturnUrl = location.pathname + location.search;
            pushRoute({ view: "timetable" });
          }
        } else if (route && route.view === "timetable") {
          try { history.replaceState(history.state, "", timetableReturnUrl || "/"); } catch (e) {}
          const back = parseRoute();
          if (back) applyRoute(back, { focusHeading: false, focusSearch: false });
        }
      }
      if (id === "timetableModal") {
        if (opening) {
          document.getElementById("timetableCloseButton").focus();
        } else {
          const trigger = timetableModalTrigger;
          timetableModalTrigger = null;
          if (options.restoreFocus !== false && trigger?.isConnected && !m.contains(trigger)) trigger.focus();
        }
      }
    };

    // Esc zavírá vždy jen to, co je opravdu otevřené nahoře.
    document.addEventListener("keydown", event => {
      if (event.key !== "Escape") return;
      const lightbox = document.getElementById("imageLightbox");
      if (lightbox && !lightbox.classList.contains("hidden")) {
        window.closeLightbox();
        return;
      }
      const openModal = [...document.querySelectorAll('[id$="Modal"]')]
        .reverse()
        .find(element => element.tagName !== "DIALOG" && element.classList.contains("flex") && !element.classList.contains("hidden"));
      if (!openModal) return;
      if (openModal.id === "timetableModal" || openModal.id === "authModal") return;
      window.toggleModal(openModal.id);
    }, true);

    window.openLightbox = function(src) {
      document.getElementById("lightboxImg").src = src;
      document.getElementById("imageLightbox").classList.remove("hidden");
      document.getElementById("imageLightbox").classList.add("flex");
    };

    window.closeLightbox = function() {
      document.getElementById("imageLightbox").classList.add("hidden");
      document.getElementById("imageLightbox").classList.remove("flex");
    };

    window.saveApiKey = function() {
      const key = document.getElementById("geminiKeyInput").value.trim();
      if (key) localStorage.setItem("t2a_gemini_key", key);
      else localStorage.removeItem("t2a_gemini_key");
      updateAiKeyButtonBadge();
      window.toggleModal("settingsModal");
    };

    window.openPreferencesModal = function() {
      const dialog = document.getElementById("preferencesModal");
      if (!dialog || dialog.open) return;

      const form = document.getElementById("preferencesForm");
      const preferences = window.StudyHubAppearance.get();
      Object.entries(preferences).forEach(([name, value]) => {
        const option = form.querySelector(`input[name="${name}"][value="${value}"]`);
        if (option) option.checked = true;
      });
      document.getElementById("preferencesStatus").textContent = "";
      dialog.showModal();
      document.body.classList.add("overflow-hidden");
      requestAnimationFrame(() => form.querySelector("input:checked")?.focus());
    };

    window.closePreferencesModal = function() {
      const dialog = document.getElementById("preferencesModal");
      if (dialog?.open) dialog.close();
    };

    window.resetAppearancePreferences = function() {
      window.StudyHubAppearance.reset();
      const form = document.getElementById("preferencesForm");
      Object.entries(window.StudyHubAppearance.get()).forEach(([name, value]) => {
        const option = form.querySelector(`input[name="${name}"][value="${value}"]`);
        if (option) option.checked = true;
      });
      document.getElementById("preferencesStatus").textContent = "Výchozí vzhled byl obnoven.";
    };

    window.openAIKeySettingsFromPreferences = function() {
      window.closePreferencesModal();
      requestAnimationFrame(() => window.toggleModal("settingsModal"));
    };

    (() => {
      const dialog = document.getElementById("preferencesModal");
      const form = document.getElementById("preferencesForm");
      const status = document.getElementById("preferencesStatus");

      form.addEventListener("submit", event => event.preventDefault());
      form.addEventListener("change", event => {
        const control = event.target;
        if (!(control instanceof HTMLInputElement) || !control.checked) return;
        window.StudyHubAppearance.set({ [control.name]: control.value });
        status.textContent = "Uloženo.";
      });
      dialog.addEventListener("click", event => {
        if (event.target === dialog) dialog.close();
      });
      dialog.addEventListener("close", () => {
        document.body.classList.remove("overflow-hidden");
      });
    })();

    const emojiIconMap = new Map(Object.entries({
      "🔔": "bell", "📚": "book-open", "📅": "calendar-days", "💡": "lightbulb",
      "🤝": "handshake", "🔒": "lock-keyhole", "📝": "file-pen-line", "📄": "file-text",
      "📷": "camera", "💬": "message-circle", "👤": "user-round", "🔑": "key-round",
      "🔊": "volume-2", "🎯": "target", "🌐": "globe-2", "⚠️": "triangle-alert",
      "🚨": "siren", "🚪": "door-open", "🌈": "rainbow", "↗": "arrow-up-right",
      "❤️": "heart", "⏳": "hourglass",
      "❌": "circle-x", "✅": "circle-check", "🛡️": "shield-check", "🔄": "refresh-cw",
      "🗑️": "trash-2", "✨": "sparkles", "🤍": "heart", "⚡": "zap",
      "💥": "zap", "🪟": "panels-top-left", "🤡": "smile", "🛑": "circle-stop",
      "🟢": "circle-dot", "☑": "square-check", "🖨️": "printer", "❓": "circle-help",
      "🎭": "drama", "✏️": "pencil", "🏆": "trophy", "➕": "plus", "🏷️": "tag",
      "☁️": "cloud", "▶": "play",       "🌀": "loader-circle", "🚗": "car-front",
      "🙃": "smile", "🎨": "palette", "🫨": "waves", "🔧": "wrench",
      "💀": "skull", "😹": "cat", "🌸": "flower", "💨": "wind",
      "🎻": "music-2", "🤫": "volume-x", "🥉": "medal", "🥈": "medal",
      "🥇": "medal", "🎖️": "medal", "👑": "crown", "⭐": "star",
      "🛟": "life-buoy", "🦸": "user-round-plus", "😇": "smile",
      "🦉": "bird", "🩸": "droplet", "🔍": "search", "📎": "paperclip",
      "🎉": "party-popper", "👍": "thumbs-up", "📐": "ruler", "⬆": "arrow-up",
      "🌀": "loader-circle", "☐": "square", "➤": "send-horizontal",
      "↓": "arrow-down", "→": "arrow-right", "＋": "plus", "✦": "sparkles",
      "⌁": "waves", "◷": "clock-3"
    }));
    const emojiAlternatives = new Set();
    for (const emoji of emojiIconMap.keys()) {
      emojiAlternatives.add(emoji);
      emojiAlternatives.add(emoji.replace(/\uFE0F/g, ""));
    }
    const emojiIconRegex = new RegExp(
      `(${[...emojiAlternatives].sort((a, b) => b.length - a.length)
        .map(emoji => emoji.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        .join("|")})`,
      "gu"
    );

    function replaceEmojiTextNodes(root) {
      if (!root) return false;
      const isEligible = node => !node.parentElement?.closest("script, style, textarea, input, svg, [data-lucide]");
      const textNodes = [];
      if (root.nodeType === Node.TEXT_NODE) {
        if (isEligible(root)) textNodes.push(root);
      } else {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
          acceptNode: node => isEligible(node) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
        });
        while (walker.nextNode()) textNodes.push(walker.currentNode);
      }

      textNodes.forEach(node => {
        const parts = node.nodeValue.split(emojiIconRegex);
        if (parts.length === 1) return;
        const fragment = document.createDocumentFragment();
        parts.forEach(part => {
          const iconName = emojiIconMap.get(part) || emojiIconMap.get(part.replace(/\uFE0F/g, ""));
          if (!iconName) {
            fragment.append(document.createTextNode(part));
            return;
          }
          const icon = document.createElement("i");
          icon.className = `icon-${iconName} ui-icon`;
          icon.setAttribute("aria-hidden", "true");
          icon.setAttribute("focusable", "false");
          fragment.append(icon);
        });
        if (node.parentNode) node.parentNode.replaceChild(fragment, node);
      });
    }

    function renderLucideIcons(root = document.body) {
      replaceEmojiTextNodes(root);
    }

    renderLucideIcons();
    const iconObserver = new MutationObserver(records => {
      records.forEach(record => record.addedNodes.forEach(node => {
        if (node.nodeType === Node.ELEMENT_NODE || node.nodeType === Node.TEXT_NODE) {
          replaceEmojiTextNodes(node);
        }
      }));
    });
    iconObserver.observe(document.body, { childList: true, subtree: true });
