import { useState, useEffect } from "react";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { RadioGroup, RadioGroupItem } from "./ui/radio-group";
import { Label } from "./ui/label";
import { X, Monitor, Sun, Moon, Palette, Hash, Layout, Save, Loader2 } from "lucide-react";
import { cn } from "../lib/utils";

interface PreferencesModalProps {
  onClose: () => void;
}

const THEME_OPTIONS = [
  { value: "system", label: "Podle zařízení", icon: Monitor, description: "Automaticky podle nastavení systému" },
  { value: "light", label: "Světlý", icon: Sun, description: "Vždy světlý motiv" },
  { value: "dark", label: "Tmavý", icon: Moon, description: "Vždy tmavý motiv" },
];

const ACCENT_OPTIONS = [
  { value: "coral", label: "Korálová", color: "bg-red-500" },
  { value: "blue", label: "Modrá", color: "bg-blue-500" },
  { value: "violet", label: "Fialová", color: "bg-violet-500" },
  { value: "teal", label: "Tyrkysová", color: "bg-teal-500" },
];

const DENSITY_OPTIONS = [
  { value: "comfortable", label: "Pohodlné", description: "Více prostoru", icon: Layout },
  { value: "compact", label: "Kompaktní", description: "Více obsahu na obrazovce", icon: Hash },
];

export default function PreferencesModal({ onClose }: PreferencesModalProps) {
  const [theme, setTheme] = useState<"system" | "light" | "dark">("system");
  const [accent, setAccent] = useState<"coral" | "blue" | "violet" | "teal">("coral");
  const [density, setDensity] = useState<"comfortable" | "compact">("comfortable");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem("studyhub-theme") as "system" | "light" | "dark" | null;
    const savedAccent = localStorage.getItem("studyhub-accent") as "coral" | "blue" | "violet" | "teal" | null;
    const savedDensity = localStorage.getItem("studyhub-density") as "comfortable" | "compact" | null;

    if (savedTheme) setTheme(savedTheme);
    if (savedAccent) setAccent(savedAccent);
    if (savedDensity) setDensity(savedDensity);
  }, []);

  const applyTheme = (newTheme: "system" | "light" | "dark") => {
    const root = document.documentElement;
    if (newTheme === "system") {
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      root.setAttribute("data-theme", prefersDark ? "dark" : "light");
    } else {
      root.setAttribute("data-theme", newTheme);
    }
    localStorage.setItem("studyhub-theme", newTheme);
  };

  const applyAccent = (newAccent: "coral" | "blue" | "violet" | "teal") => {
    document.documentElement.setAttribute("data-accent", newAccent);
    localStorage.setItem("studyhub-accent", newAccent);
  };

  const applyDensity = (newDensity: "comfortable" | "compact") => {
    document.documentElement.setAttribute("data-density", newDensity);
    localStorage.setItem("studyhub-density", newDensity);
  };

  const handleSave = () => {
    setSaving(true);
    applyTheme(theme);
    applyAccent(accent);
    applyDensity(density);
    setTimeout(() => {
      setSaving(false);
      onClose();
    }, 500);
  };

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    applyAccent(accent);
  }, [accent]);

  useEffect(() => {
    applyDensity(density);
  }, [density]);

  return (
    <dialog id="preferencesModal" className="preferences-dialog" onClose={onClose}>
      <div className="preferences-panel">
        <header className="preferences-header">
          <div>
            <p className="preferences-eyebrow">STUDYHUB</p>
            <h2 id="preferencesTitle">Vzhled a nastavení</h2>
            <p id="preferencesDescription">Přizpůsob si vzhled aplikace. Volby se ukládají jen v tomto prohlížeči.</p>
          </div>
          <Button variant="ghost" size="icon" className="preferences-close" onClick={onClose}>
            <X className="w-5 h-5" />
          </Button>
        </header>

        <form id="preferencesForm" onSubmit={(e) => { e.preventDefault(); handleSave(); }} className="space-y-6">
          <fieldset className="preferences-group">
            <legend className="flex items-center gap-2">
              <Monitor className="w-5 h-5" />
              Motiv
            </legend>
            <div className="preferences-choice-grid mt-4">
              {THEME_OPTIONS.map((option) => (
                <label key={option.value} className="preferences-choice">
                  <input
                    type="radio"
                    name="theme"
                    value={option.value}
                    checked={theme === option.value}
                    onChange={() => setTheme(option.value as "system" | "light" | "dark")}
                  />
                  <span className="preferences-choice-card">
                    <option.icon className="preferences-choice-icon" />
                    <span>{option.label}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="preferences-group">
            <legend className="flex items-center gap-2">
              <Palette className="w-5 h-5" />
              Barva zvýraznění
            </legend>
            <div className="preferences-accent-grid mt-4">
              {ACCENT_OPTIONS.map((option) => (
                <label key={option.value} className="preferences-accent">
                  <input
                    type="radio"
                    name="accent"
                    value={option.value}
                    checked={accent === option.value}
                    onChange={() => setAccent(option.value as "coral" | "blue" | "violet" | "teal")}
                  />
                  <span className={cn("accent-swatch", option.color)}></span>
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="preferences-group">
            <legend className="flex items-center gap-2">
              <Hash className="w-5 h-5" />
              Hustota obsahu
            </legend>
            <div className="preferences-choice-grid preferences-density-grid mt-4">
              {DENSITY_OPTIONS.map((option) => (
                <label key={option.value} className="preferences-choice">
                  <input
                    type="radio"
                    name="density"
                    value={option.value}
                    checked={density === option.value}
                    onChange={() => setDensity(option.value as "comfortable" | "compact")}
                  />
                  <span className="preferences-choice-card">
                    <option.icon className="preferences-choice-icon" />
                    <div>
                      <span>{option.label}</span>
                      <br />
                      <small className="text-gray-400">{option.description}</small>
                    </div>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex justify-end gap-3 pt-4 border-t border-white/10">
            <Button type="button" variant="outline" onClick={onClose}>Zrušit</Button>
            <Button type="submit" loading={saving}>
              <Save className="w-4 h-4 mr-2" />
              {saving ? "Ukládám..." : "Uložit a zavřít"}
            </Button>
          </div>
        </form>
      </div>
    </dialog>
  );
}