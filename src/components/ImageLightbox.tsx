import { useEffect } from "react";
import { Button } from "./ui/button";
import { X, Download, Maximize2, Minimize2 } from "lucide-react";
import { cn } from "../lib/utils";

interface ImageLightboxProps {
  src: string;
  onClose: () => void;
}

export default function ImageLightbox({ src, onClose }: ImageLightboxProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 bg-black/95 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Náhled obrázku"
    >
      <div className="relative max-w-[95vw] max-h-[95vh]" onClick={e => e.stopPropagation()}>
        <Button
          variant="ghost"
          size="icon"
          className="absolute -top-12 right-0 z-10 bg-white/10 hover:bg-white/20"
          onClick={onClose}
          aria-label="Zavřít"
        >
          <X className="w-6 h-6" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="absolute -top-12 right-12 z-10 bg-white/10 hover:bg-white/20"
          onClick={() => window.open(src, "_blank")}
          aria-label="Otevřít v novém okně"
        >
          <Maximize2 className="w-5 h-5" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="absolute -top-12 right-24 z-10 bg-white/10 hover:bg-white/20"
          onClick={() => {
            const a = document.createElement("a");
            a.href = src;
            a.download = "";
            a.click();
          }}
          aria-label="Stáhnout"
        >
          <Download className="w-5 h-5" />
        </Button>

        <img
          id="lightboxImg"
          src={src}
          alt="Náhled"
          className="max-w-[95vw] max-h-[95vh] object-contain"
          onLoad={() => {}}
        />
      </div>
    </div>
  );
}