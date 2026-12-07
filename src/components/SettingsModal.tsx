import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { X, Save, Key, Eye, EyeOff, Loader2 } from "lucide-react";
import { cn } from "../lib/utils";

interface SettingsModalProps {
  onClose: () => void;
}

export default function SettingsModal({ onClose }: SettingsModalProps) {
  const { user } = useAuth();
  const [geminiKey, setGeminiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      localStorage.setItem("studyhub_gemini_key", geminiKey);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (error) {
      console.error("Failed to save API key:", error);
    }
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-md animate-scale-in">
        <div className="flex items-center justify-between p-4 border-b border-white/10">
          <CardTitle className="flex items-center gap-2">
            <Key className="w-5 h-5" />
            Nastavení AI
          </CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-5 h-5" />
          </Button>
        </div>

        <CardContent className="p-4 space-y-4">
          <div>
            <h4 className="font-bold mb-2">Gemini API Klíč</h4>
            <p className="text-xs text-gray-400 mb-3">
              Pro AI funkce (vysvětlování, generování otázek, taháky) potřebuješ vlastní Gemini API klíč.
              Získej ho na <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener" className="text-primary hover:underline">Google AI Studio</a>.
              Klíč se ukládá pouze v tomto prohlížeči (localStorage).
            </p>

            <div className="relative">
              <Input
                type={showKey ? "text" : "password"}
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                placeholder="AIzaSy..."
                className="pr-10"
              />
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-2 top-1/2 -translate-y-1/2"
                onClick={() => setShowKey(!showKey)}
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </Button>
            </div>

            <div className="flex justify-end gap-2 mt-3">
              <Button variant="outline" onClick={onClose}>Zavřít</Button>
              <Button onClick={handleSave} loading={saving}>
                <Save className="w-4 h-4 mr-2" />
                {saved ? "Uloženo!" : "Uložit klíč"}
              </Button>
            </div>
          </div>

          <div className="pt-4 border-t border-white/10">
            <h4 className="font-bold mb-2">Ostatní nastavení</h4>
            <p className="text-xs text-gray-400">
              Pro změnu vzhledu (motiv, barva akcentu, hustota) použij tlačítko nastavení v horní liště
              (ikona ⚙️) nebo stiskni <kbd className="px-1.5 py-0.5 bg-white/10 rounded text-xs font-mono">Ctrl+,</kbd>.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}