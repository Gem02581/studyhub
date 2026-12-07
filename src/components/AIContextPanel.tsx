import { useState, useRef, useEffect } from "react";
import { useApp } from "../context/AppContext";
import { api } from "../lib/api";
import { Button } from "./ui/button";
import { Card, CardContent } from "./ui/card";
import { Badge } from "./ui/badge";
import { ScrollArea } from "./ui/scroll-area";
import { X, Zap, Lightbulb, FilePenLine, ListChecks, Loader2, ChevronDown, Send } from "lucide-react";
import { cn } from "../lib/utils";

interface AIContextPanelState {
  open: boolean;
  contextType: "subject" | "notes" | "quick";
  subject?: string;
  noteIds?: string[];
  content?: string;
}

export default function AIContextPanel() {
  const { state, activeSubject, playSound } = useApp();
  const [panelState, setPanelState] = useState<AIContextPanelState>({
    open: false,
    contextType: "subject",
  });
  const [output, setOutput] = useState("");
  const [loading, setLoading] = useState(false);
  const [action, setAction] = useState<"explain" | "extract" | "quiz" | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const { notes } = state;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && panelState.open) {
        closePanel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [panelState.open]);

  const openPanel = (context: AIContextPanelState) => {
    setPanelState({ ...context, open: true });
    setOutput("");
    setAction(null);
    playSound("message");
  };

  const closePanel = () => {
    setPanelState(prev => ({ ...prev, open: false }));
  };

  const runAction = async (task: "explain" | "extract" | "quiz") => {
    let contextText = "";
    let subject = activeSubject;

    switch (panelState.contextType) {
      case "subject":
        const subjectNotes = notes.filter(n => n.subject === activeSubject && !n.deleted_at);
        contextText = subjectNotes.map(n => `${n.title}: ${n.content}`).join("\n\n");
        subject = activeSubject;
        break;
      case "notes":
        if (panelState.noteIds) {
          const selectedNotes = notes.filter(n => panelState.noteIds!.includes(n.id));
          contextText = selectedNotes.map(n => `${n.title}: ${n.content}`).join("\n\n");
          subject = selectedNotes[0]?.subject || activeSubject;
        }
        break;
      case "quick":
        contextText = panelState.content || "";
        subject = panelState.subject || activeSubject;
        break;
    }

    if (!contextText.trim()) {
      setOutput("Žádný kontext k dispozici. Přidej nejdřív nějaké poznámky.");
      return;
    }

    setLoading(true);
    setAction(task);
    setOutput("");

    try {
      const prompts: Record<string, string> = {
        explain: `Vysvětli stručně a srozumitelně toto téma pro studenta střední školy. Použij body, příklady a analogie.`,
        extract: `Vytvoř stručný výtah (summary) z těchto poznámek. Zaměř se na klíčová fakta, definice, vzorce a důležité pojmy.`,
        quiz: `Vygeneruj 5-10 zkušebních otázek (open-ended i multiple choice) na základě těchto poznámek. Uveď i správné odpovědi.`,
      };

      const response = await api.ai.generate(
        prompts[task],
        contextText
      );

      if (response.ok && response.data) {
        setOutput(response.data.text);
      } else {
        setOutput("Chyba při generování. Zkus to znovu později.");
      }
    } catch (error) {
      setOutput("Chyba při komunikaci s AI.");
    } finally {
      setLoading(false);
    }
  };

  const contextLabels = {
    subject: `Předmět: ${activeSubject}`,
    notes: `Vybrané poznámky (${panelState.noteIds?.length || 0})`,
    quick: "Rychlý vstup",
  };

  const contextIcons = {
    subject: Zap,
    notes: FilePenLine,
    quick: Lightbulb,
  };

  if (!panelState.open) return null;

  const ContextIcon = contextIcons[panelState.contextType];

  return (
    <div id="aiContextPanel" className="fixed bottom-4 left-4 z-50 animate-slide-up">
      <div className="flex items-center gap-2">
        <Card className="flex-1 min-w-[320px] max-w-[480px]">
          <CardContent className="p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center text-primary">
                  <ContextIcon className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-bold text-sm">AI Kontext</p>
                  <p className="text-xs text-gray-400">{contextLabels[panelState.contextType]}</p>
                </div>
              </div>
              <Button variant="ghost" size="icon" onClick={closePanel}>
                <X className="w-4 h-4" />
              </Button>
            </div>

            <div className="flex gap-2" id="aiContextActions">
              <Button
                variant={action === "explain" ? "primary" : "outline"}
                size="sm"
                onClick={() => runAction("explain")}
                disabled={loading}
                className="flex-1 gap-1"
              >
                <Lightbulb className="w-4 h-4" />
                <span className="hidden sm:inline">Vysvětlit</span>
              </Button>
              <Button
                variant={action === "extract" ? "primary" : "outline"}
                size="sm"
                onClick={() => runAction("extract")}
                disabled={loading}
                className="flex-1 gap-1"
              >
                <FilePenLine className="w-4 h-4" />
                <span className="hidden sm:inline">Výtah</span>
              </Button>
              <Button
                variant={action === "quiz" ? "primary" : "outline"}
                size="sm"
                onClick={() => runAction("quiz")}
                disabled={loading}
                className="flex-1 gap-1"
              >
                <ListChecks className="w-4 h-4" />
                <span className="hidden sm:inline">Quiz</span>
              </Button>
            </div>

            {loading && (
              <div className="flex items-center gap-2 text-sm text-gray-400">
                <Loader2 className="w-4 h-4 animate-spin" />
                Generuji...
              </div>
            )}

            {output && (
              <ScrollArea className="max-h-[300px]">
                <div id="aiContextOutput" className="p-3 bg-white/5 rounded-lg border border-white/10 whitespace-pre-wrap text-sm" aria-live="polite">
                  {output}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>

        <Button
          id="aiContextTrigger"
          variant="primary"
          size="icon"
          className="h-12 w-12"
          onClick={() => openPanel({ open: true, contextType: "subject" })}
        >
          <Zap className="w-6 h-6" />
        </Button>
      </div>
    </div>
  );
}

// Export for global access
export const AIContextPanelAPI = {
  open: (context: AIContextPanelState) => {
    window.dispatchEvent(new CustomEvent("ai-context-open", { detail: context }));
  },
  close: () => {
    window.dispatchEvent(new CustomEvent("ai-context-close"));
  },
};