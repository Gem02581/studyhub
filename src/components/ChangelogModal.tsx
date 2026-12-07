import { Button } from "./ui/button";
import { Card, CardContent } from "./ui/card";
import { X, CheckCircle, Plus, Zap, Bug, Trash2 } from "lucide-react";
import { cn } from "../lib/utils";

interface ChangelogModalProps {
  onClose: () => void;
}

const CHANGELOG = [
  {
    version: "2.0.0",
    date: "2025-01-15",
    type: "major",
    changes: [
      { type: "feature", text: "Přepis na Cloudflare Workers + D1 SQL databáze" },
      { type: "feature", text: "Nový design: Dark SaaS/Bento styl (Linear/Raycast inspired)" },
      { type: "feature", text: "Glassmorphism panely, bento grid, mikrointerakce" },
      { type: "feature", text: "System-aware theming (light/dark/system)" },
      { type: "feature", text: "Vlastní barevné akcenty (coral, blue, violet, teal)" },
      { type: "feature", text: "Hustota zobrazení (comfortable/compact)" },
      { type: "feature", text: "Offline-first PWA s Service Worker" },
      { type: "feature", text: "Bakaláři proxy s offline zálohou rozvrhů" },
      { type: "feature", text: "Vlastní autentizace (JWT) bez Supabase" },
      { type: "feature", text: "AI asistent s OpenAI/Gemini fallback" },
      { type: "feature", text: "Realtime chat přes Cloudflare Workers" },
      { type: "improvement", text: "Vylepšené fulltextové vyhledávání" },
      { type: "improvement", text: "Lepší accessibility (ARIA, keyboard nav)" },
      { type: "fix", text: "Opraven export rozvrhu do .ics" },
      { type: "fix", text: "Opraveny memory leaky v realtime" },
    ]
  },
  {
    version: "1.5.0",
    date: "2024-11-20",
    type: "minor",
    changes: [
      { type: "feature", text: "AI Tahák z vybraných poznámek" },
      { type: "feature", text: "OCR vyhledávání ve fotkách" },
      { type: "feature", text: "Admin soundboard s chaos efekty" },
      { type: "feature", text: "GDPR export/smazání účtu" },
      { type: "improvement", text: "Focus Mode (Alt+F)" },
      { type: "improvement", text: "Quick Capture (Alt+N)" },
    ]
  },
  {
    version: "1.0.0",
    date: "2024-09-01",
    type: "major",
    changes: [
      { type: "feature", text: "První veřejná verze StudyHub" },
      { type: "feature", text: "Zápisy, testy, poradna, chat" },
      { type: "feature", text: "Rozvrh z Bakalářů" },
      { type: "feature", text: "Supabase backend + Realtime" },
    ]
  }
];

export default function ChangelogModal({ onClose }: ChangelogModalProps) {
  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-2xl max-h-[90vh] animate-scale-in flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-white/10">
          <h3 className="font-bold text-lg flex items-center gap-2">
            <Zap className="w-5 h-5" />
            Co je nového
          </h3>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-5 h-5" />
          </Button>
        </div>

        <div className="overflow-y-auto flex-1 p-4 space-y-6" id="changelogList">
          {CHANGELOG.map((release) => (
            <div key={release.version} className="space-y-3">
              <div className="flex items-center gap-3">
                <span className={cn(
                  "px-3 py-1 rounded-full text-xs font-bold",
                  release.type === "major" && "bg-primary/20 text-primary",
                  release.type === "minor" && "bg-emerald-500/20 text-emerald-400",
                  release.type === "patch" && "bg-blue-500/20 text-blue-400"
                )}>
                  v{release.version}
                </span>
                <span className="text-xs text-gray-400">{release.date}</span>
                {release.type === "major" && <span className="text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-400">Major</span>}
              </div>

              <div className="space-y-2 ml-8 border-l border-white/10 pl-4">
                {release.changes.map((change, i) => (
                  <div key={i} className="flex items-start gap-2 text-sm">
                    <span className={cn(
                      "w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5",
                      change.type === "feature" && "bg-primary/20 text-primary",
                      change.type === "improvement" && "bg-emerald-500/20 text-emerald-400",
                      change.type === "fix" && "bg-amber-500/20 text-amber-400",
                      change.type === "breaking" && "bg-red-500/20 text-red-400"
                    )}>
                      {change.type === "feature" && <Plus className="w-3 h-3" />}
                      {change.type === "improvement" && <Zap className="w-3 h-3" />}
                      {change.type === "fix" && <Bug className="w-3 h-3" />}
                      {change.type === "breaking" && <Trash2 className="w-3 h-3" />}
                    </span>
                    <span className="text-gray-300">{change.text}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="p-4 border-t border-white/10 text-center">
          <p className="text-xs text-gray-400">
            StudyHub v2.0 — Vytvořeno s ❤️ pro studenty SPŠ Elit
          </p>
        </div>
      </Card>
    </div>
  );
}