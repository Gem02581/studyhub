import { useState, useEffect, useRef } from "react";
import { useApp } from "../context/AppContext";
import { api } from "../lib/api";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Card, CardContent } from "./ui/card";
import { ScrollArea } from "./ui/scroll-area";
import { Separator } from "./ui/separator";
import { Highlighter } from "./Highlighter";
import { getSubjectName, getSubjectColor } from "../lib/utils";
import { Search, X, Filter, Image, FileText, HelpCircle, Clock, BookOpen, Zap } from "lucide-react";
import { cn } from "../lib/utils";

type SearchKind = "all" | "note" | "exam" | "qa";
type SearchFilter = { kind: SearchKind; onlyMyClass: boolean };

export default function GlobalSearchView() {
  const { activeClass, state, setCurrentView } = useApp();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<SearchFilter>({ kind: "all", onlyMyClass: true });
  const [ocrStatus, setOcrStatus] = useState("");
  const [searchSummary, setSearchSummary] = useState("");
  const debounceRef = useRef<NodeJS.Timeout>();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const performSearch = async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      setResults([]);
      setSearchSummary("");
      return;
    }

    setLoading(true);
    try {
      const response = await api.search.global(
        searchQuery,
        filter.onlyMyClass ? activeClass : undefined,
        filter.kind !== "all" ? filter.kind : undefined,
        60
      );

      if (response.ok && response.data) {
        setResults(response.data);
        setSearchSummary(`Nalezeno ${response.data.length} výsledků pro "${searchQuery}"`);
      } else {
        setResults([]);
        setSearchSummary("Chyba při vyhledávání");
      }
    } catch (error) {
      setResults([]);
      setSearchSummary("Chyba při vyhledávání");
    } finally {
      setLoading(false);
    }
  };

  const handleQueryChange = (value: string) => {
    setQuery(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => performSearch(value), 200);
  };

  const handleFilterChange = (kind: SearchKind) => {
    setFilter(prev => ({ ...prev, kind }));
    performSearch(query);
  };

  const handleClassFilterChange = () => {
    setFilter(prev => ({ ...prev, onlyMyClass: !prev.onlyMyClass }));
    performSearch(query);
  };

  const handleOcrIndex = async () => {
    setOcrStatus("Indexuji fotky...");
    try {
      const response = await api.search.ocrIndex();
      if (response.ok) {
        setOcrStatus(`Hotovo! Zaindexováno ${response.data?.indexed || 0} fotek.`);
      } else {
        setOcrStatus("Chyba při indexování");
      }
    } catch {
      setOcrStatus("Chyba při indexování");
    }
  };

  const getResultIcon = (kind: string) => {
    switch (kind) {
      case "note": return <FileText className="w-4 h-4" />;
      case "exam": return <Clock className="w-4 h-4" />;
      case "qa": return <HelpCircle className="w-4 h-4" />;
      default: return <Search className="w-4 h-4" />;
    }
  };

  const getResultLabel = (kind: string) => {
    switch (kind) {
      case "note": return "Zápis";
      case "exam": return "Test";
      case "qa": return "Dotaz";
      default: return "Výsledek";
    }
  };

  return (
    <div id="globalSearchView" className="space-y-4 animate-slide-up">
      <div className="bg-cardbg border border-white/10 rounded-2xl p-4">
        <div className="relative max-w-3xl mx-auto">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              ref={inputRef}
              id="globalSearchInput"
              type="search"
              placeholder="Hledat ve zápisech, testech, poradně... (Enter pro vyhledávání)"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && performSearch(query)}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-10 py-3 pr-12 text-base focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30"
              autoFocus
            />
            {query && (
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                onClick={() => { setQuery(""); setResults([]); inputRef.current?.focus(); }}
              >
                <X className="w-4 h-4" />
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 mt-3">
            <div className="flex items-center gap-1 bg-white/5 rounded-lg p-1">
              {(["all", "note", "exam", "qa"] as SearchKind[]).map((kind) => (
                <Button
                  key={kind}
                  variant={filter.kind === kind ? "primary" : "ghost"}
                  size="sm"
                  onClick={() => handleFilterChange(kind)}
                  className="px-3 py-1.5 gap-1"
                >
                  {kind === "all" && <Zap className="w-3 h-3" />}
                  {kind === "note" && <FileText className="w-3 h-3" />}
                  {kind === "exam" && <Clock className="w-3 h-3" />}
                  {kind === "qa" && <HelpCircle className="w-3 h-3" />}
                  <span className="hidden sm:inline">{kind === "all" ? "Vše" : getResultLabel(kind)}</span>
                </Button>
              ))}
            </div>

            <Button
              variant={filter.onlyMyClass ? "primary" : "ghost"}
              size="sm"
              onClick={handleClassFilterChange}
              className="gap-1"
            >
              <Filter className="w-3 h-3" />
              <span className="hidden sm:inline">{filter.onlyMyClass ? `Jen ${activeClass}` : "Všechny třídy"}</span>
            </Button>

            <Button variant="outline" size="sm" onClick={handleOcrIndex} disabled={loading} className="gap-1 ml-auto">
              <Image className="w-3 h-3" />
              <span className="hidden sm:inline">OCR fotek</span>
            </Button>
          </div>

          {ocrStatus && (
            <p id="ocrStatus" className="mt-2 text-xs text-gray-400 text-center" aria-live="polite">
              {ocrStatus}
            </p>
          )}

          <p id="globalSearchSummary" className="mt-2 text-xs text-gray-400 text-center" aria-live="polite">
            {searchSummary}
          </p>
        </div>
      </div>

      <div id="globalSearchResults" className="space-y-3">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : query.trim() && results.length === 0 ? (
          <Card className="text-center py-12">
            <CardContent>
              <Search className="w-12 h-12 mx-auto mb-4 text-gray-400" />
              <p className="text-gray-400">Žádné výsledky pro "{query}"</p>
              <p className="text-xs text-gray-500 mt-1">Zkus změnit filtry nebo kratší dotaz</p>
            </CardContent>
          </Card>
        ) : (
          results.map((result) => (
            <SearchResultCard
              key={`${result.kind}-${result.id}`}
              result={result}
              query={query}
              onClick={() => {
                if (result.kind === "note") {
                  setCurrentView("subject");
                  // Navigate to note
                } else if (result.kind === "exam") {
                  setCurrentView("subject");
                  // Navigate to exam
                } else if (result.kind === "qa") {
                  setCurrentView("subject");
                  // Navigate to QA
                }
              }}
            />
          ))
        )}
      </div>
    </div>
  );
}

function SearchResultCard({ result, query, onClick }: { result: any; query: string; onClick: () => void }) {
  const { kind, payload } = result;

  if (kind === "note") {
    const note = payload as any;
    return (
      <Card className="cursor-pointer hover:border-primary/30 transition-colors" onClick={onClick}>
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <Badge variant="outline" className={cn("flex-shrink-0", getSubjectColor(note.subject))}>
              {note.subject}
            </Badge>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-bold uppercase text-primary">Zápis</span>
                <span className="text-xs text-gray-400">{note.class_code}</span>
                <span className="text-xs text-gray-500">{note.type}</span>
              </div>
              <h4 className="font-bold truncate">
                <Highlighter text={note.title} query={query} />
              </h4>
              <p className="text-gray-400 text-sm mt-1 line-clamp-2">
                <Highlighter text={note.content || ""} query={query} />
              </p>
              {note.ocr_text && (
                <p className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                  <Image className="w-3 h-3" />
                  <Highlighter text={note.ocr_text.substring(0, 200)} query={query} />
                </p>
              )}
              <p className="text-xs text-gray-500 mt-2">{new Date(note.created_at).toLocaleDateString("cs-CZ")}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (kind === "exam") {
    const exam = payload as any;
    return (
      <Card className="cursor-pointer hover:border-primary/30 transition-colors" onClick={onClick}>
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <Badge variant="outline" className={cn("flex-shrink-0", getSubjectColor(exam.subject))}>
              {exam.subject}
            </Badge>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-bold uppercase text-amber-400">Test</span>
                <span className="text-xs text-gray-400">{exam.class_code}</span>
              </div>
              <h4 className="font-bold truncate">
                <Highlighter text={exam.topic} query={query} />
              </h4>
              <p className="text-gray-400 text-sm mt-1">{getSubjectName(exam.subject)} • {new Date(exam.exam_date).toLocaleDateString("cs-CZ")}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (kind === "qa") {
    const qa = payload as any;
    return (
      <Card className="cursor-pointer hover:border-primary/30 transition-colors" onClick={onClick}>
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <Badge variant="outline" className={cn("flex-shrink-0", getSubjectColor(qa.subject))}>
              {qa.subject}
            </Badge>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-bold uppercase text-emerald-400">Dotaz</span>
                <span className="text-xs text-gray-400">{qa.class_code}</span>
              </div>
              <h4 className="font-bold truncate">
                <Highlighter text={qa.question} query={query} />
              </h4>
              {qa.replies?.length > 0 && (
                <p className="text-gray-400 text-sm mt-1">{qa.replies.length} odpovědí</p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return null;
}