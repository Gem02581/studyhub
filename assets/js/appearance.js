    // Světlý nebo tmavý motiv. Dokud si uživatel nevybere, rozhoduje nastavení zařízení.
    (() => {
      const storageKey = "studyhub_appearance_v1", themes = ["light", "dark"];
      const root = document.documentElement, dark = window.matchMedia("(prefers-color-scheme: dark)");
      let chosen;
      try { chosen = JSON.parse(localStorage.getItem(storageKey))?.theme; } catch (error) { console.warn("Motiv se nepodařilo načíst.", error); }

      const get = () => ({ theme: themes.includes(chosen) ? chosen : dark.matches ? "dark" : "light" });
      const apply = () => {
        const { theme } = get();
        root.dataset.theme = theme;
        root.classList.toggle("dark", theme === "dark");
      };
      apply();
      dark.addEventListener("change", apply);
      window.StudyHubAppearance = {
        get,
        set: ({ theme }) => {
          chosen = theme;
          apply();
          try { localStorage.setItem(storageKey, JSON.stringify({ theme })); } catch (error) { console.warn("Motiv se nepodařilo uložit.", error); }
        }
      };
    })();
