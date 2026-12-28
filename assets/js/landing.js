    // Přihlášený si může úvodní stránku kdykoli prohlédnout; tlačítka na ní ho vrátí zpátky.
    function showLanding(on) {
      const landing = document.getElementById("publicLanding"), signedIn = Boolean(currentUser);
      landing.classList.toggle("hidden", !on);
      document.getElementById("appShell").classList.toggle("hidden", on);
      document.getElementById("mobileChatToggle").classList.toggle("hidden", on);
      landing.querySelectorAll("button[onclick*=openAuthModal]").forEach(button => {
        button.dataset.guest ||= button.textContent;
        button.textContent = signedIn ? "Otevřít StudyHub" : button.dataset.guest;
        button.hidden = signedIn && Boolean(button.previousElementSibling?.matches("button[onclick*=openAuthModal]"));
      });
      window.scrollTo({ top: 0, behavior: "instant" });
    }

    window.openLanding = function() {
      window.closeAppNav();
      history.pushState({ ...history.state, landing: true }, "");
      showLanding(true);
    };

    // Zpět a vpřed v prohlížeči přepíná i mezi úvodní stránkou a aplikací.
    window.addEventListener("popstate", () => {
      if (currentUser) showLanding(Boolean(history.state?.landing));
    });

    window.openAuthModal = function(tab = "login") {
      if (currentUser && !document.getElementById("publicLanding").classList.contains("hidden")) {
        history.replaceState({ ...history.state, landing: false }, "");
        showLanding(false);
        return;
      }
      const modal = document.getElementById("authModal");
      if (!modal) return;
      modal.classList.remove("hidden");
      modal.classList.add("flex");
      document.body.classList.add("overflow-hidden");
      window.switchAuthTab(tab);
      requestAnimationFrame(() => {
        const target = tab === "register" ? "regName" : tab === "reset" ? "resetEmail" : tab === "code" ? "resetCodeToken" : tab === "newpass" ? "resetNewPass" : "loginEmail";
        document.getElementById(target)?.focus();
      });
    };

    window.closeAuthModal = function() {
      const modal = document.getElementById("authModal");
      if (!modal) return;
      modal.classList.add("hidden");
      modal.classList.remove("flex");
      document.body.classList.remove("overflow-hidden");
    };

    window.scrollLandingToFeatures = function() {
      document.getElementById("funkce")?.scrollIntoView({ behavior: "smooth" });
    };

    function initLandingExperience() {
      const modal = document.getElementById("authModal");
      modal?.addEventListener("click", event => {
        if (event.target === modal) window.closeAuthModal();
      });
      document.addEventListener("keydown", event => {
        if (event.key === "Escape" && modal && !modal.classList.contains("hidden")) {
          window.closeAuthModal();
        }
      });

      const revealItems = document.querySelectorAll(".reveal");
      if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        revealItems.forEach(item => item.classList.add("is-visible"));
        return;
      }

      const revealObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      }, { threshold: 0.12 });
      revealItems.forEach((item, index) => {
        item.style.transitionDelay = `${Math.min(index % 3, 2) * 90}ms`;
        revealObserver.observe(item);
      });
    }

    document.addEventListener("DOMContentLoaded", initLandingExperience, { once: true });

    window.switchAuthTab = function(tab) {
      var loginForm = document.getElementById("loginForm");
      var regForm = document.getElementById("registerForm");
      var resetForm = document.getElementById("resetRequestForm");
      var newPassForm = document.getElementById("resetPasswordForm");
      var codeForm = document.getElementById("resetCodeForm");
      var tabLoginBtn = document.getElementById("tabLoginBtn");
      var tabRegBtn = document.getElementById("tabRegisterBtn");
      var errEl = document.getElementById("authError");
      var succEl = document.getElementById("authSuccess");

      if (errEl) errEl.classList.add("hidden");
      if (succEl) succEl.classList.add("hidden");

      if (loginForm) loginForm.classList.toggle("hidden", tab !== "login");
      if (regForm) regForm.classList.toggle("hidden", tab !== "register");
      if (resetForm) resetForm.classList.toggle("hidden", tab !== "reset");
      if (newPassForm) newPassForm.classList.toggle("hidden", tab !== "newpass");
      if (codeForm) codeForm.classList.toggle("hidden", tab !== "code");

      // Obnova hesla patří k přihlášení, proto u ní zůstává zvýrazněný první přepínač.
      var onRegister = tab === "register";
      if (tabRegBtn) tabRegBtn.className = "py-2 text-xs font-bold rounded-lg transition cursor-pointer " + (onRegister ? "bg-red-600 text-white" : "text-gray-400 hover:text-gray-50");
      if (tabLoginBtn) tabLoginBtn.className = "py-2 text-xs font-bold rounded-lg transition cursor-pointer " + (onRegister ? "text-gray-400 hover:text-gray-50" : "bg-red-600 text-white");

      var titles = {
        login: ["Vítej zpátky", "Přihlas se do svého prostoru StudyHub"],
        register: ["Vytvoř si účet", "Založ si školní účet pro přístup do StudyHub"],
        reset: ["Zapomenuté heslo", "Pošleme ti odkaz pro nastavení nového hesla"],
        code: ["Kód z e-mailu", "Zadej kód z mailu pro nastavení nového hesla"],
        newpass: ["Nové heslo", "Nastav si nové heslo pro StudyHub"]
      };
      var title = titles[tab] || titles.login;
      document.getElementById("authTitle").textContent = title[0];
      document.getElementById("authDescription").textContent = title[1];
    };
