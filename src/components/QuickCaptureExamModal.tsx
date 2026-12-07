import { useApp } from "../context/AppContext";
import { Button } from "./ui/button";
import { Card, CardContent } from "./ui/card";
import { Badge } from "./ui/badge";
import { X, Calendar, Zap } from "lucide-react";
import { SUBJECT_NAMES, getSubjectName, getSubjectColor } from "../lib/utils";
import { cn } from "../lib/utils";

interface QuickCaptureExamModalProps {
  onClose: () => void;
}

export default function QuickCaptureExamModal({ onClose }: QuickCaptureExamModalProps) {
  const { activeClass, addQuickCapture, playSound } = useApp();

  const handleSelectSubject = (subject: string) => {
    window.dispatchEvent(new CustomEvent("quick-capture-exam", { detail: { subject } }));
    onClose();
    playSound("success");
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-xl animate-scale-in">
        <div className="flex items-center justify-between p-4 border-b border-white/10">
          <h3 className="font-bold text-lg flex items-center gap-2">
            <Zap className="w-5 h-5" />
            Rychlý test/úkol – vyber předmět
          </h3>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-5 h-5" />
          </Button>
        </div>

        <CardContent className="p-4">
          <p className="text-gray-400 text-sm mb-4">
            Vyber předmět pro test/úkol. Pak zadáš téma a datum.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3" id="quickCaptureExamSubjectList">
            {Object.entries(SUBJECT_NAMES).map(([code, name]) => (
              <Button
                key={code}
                variant="outline"
                className={cn(
                  "h-20 flex flex-col gap-2",
                  "hover:border-primary/50 hover:bg-primary/5"
                )}
                onClick={() => handleSelectSubject(code)}
              >
                <div className="flex items-center justify-center gap-2">
                  <Calendar className="w-5 h-5" />
                  <Badge variant="outline" className={cn("text-xs", getSubjectColor(code))}>
                    {code}
                  </Badge>
                </div>
                <span className="text-sm truncate">{name}</span>
              </Button>
            ))}
          </div>

          <div className="mt-4 pt-4 border-t border-white/10">
            <Button variant="ghost" className="w-full" onClick={() => {
              window.dispatchEvent(new CustomEvent("quick-capture-exam", { detail: { subject: undefined } }));
              onClose();
            }}>
              Bez předmětu (do globálního inboxu)
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}