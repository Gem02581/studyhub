import { useState, useEffect } from "react";
import { useApp } from "../context/AppContext";
import { api } from "../lib/api";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./ui/tabs";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { ScrollArea } from "./ui/scroll-area";
import { Separator } from "./ui/separator";
import { Alert, AlertDescription } from "./ui/alert";
import { Checkbox } from "./ui/checkbox";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "./ui/dropdown-menu";
import { getSubjectName, getSubjectColor, NOTE_TYPES, SUBJECT_NAMES } from "../lib/utils";
import {
  Plus,
  FileText,
  Clock,
  HelpCircle,
  Zap,
  Inbox,
  Send,
  Loader2,
  Lightbulb,
  FilePenLine,
  ListChecks,
  ChevronDown,
  MoreHorizontal,
  Trash2,
  Edit,
  ThumbsUp,
  Download,
  Image as ImageIcon,
} from "lucide-react";
import { cn } from "../lib/utils";

export default function SubjectContentView() {
  const {
    activeSubject,
    activeClass,
    subjectTab,
    setSubjectTab,
    state,
    addNote,
    updateNote,
    removeNote,
    addExam,
    updateExam,
    removeExam,
    addQA,
    updateQA,
    removeQA,
    loadAllData,
    playSound,
  } = useApp();

  const { notes, exams, qa } = state;
  const subjectNotes = notes.filter(n => n.subject === activeSubject && !n.deleted_at);
  const subjectExams = exams.filter(e => e.subject === activeSubject && !e.deleted_at);
  const subjectQA = qa.filter(q => q.subject === activeSubject && !q.deleted_at);

  const [showNoteForm, setShowNoteForm] = useState(false);
  const [showExamForm, setShowExamForm] = useState(false);
  const [editingNote, setEditingNote] = useState<any>(null);
  const [editingExam, setEditingExam] = useState<any>(null);
  const [aiOutput, setAiOutput] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [cheatSheetNotes, setCheatSheetNotes] = useState<string[]>([]);
  const [cheatSheetOutput, setCheatSheetOutput] = useState("");
  const [cheatSheetLoading, setCheatSheetLoading] = useState(false);
  const [newQAQuestion, setNewQAQuestion] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState("");

  const handleSaveNote = async (noteData: any) => {
    try {
      const response = await api.notes.create({
        ...noteData,
        class_code: activeClass,
        subject: activeSubject,
        author_email: "", // Will be filled by backend
      });

      if (response.ok && response.data) {
        addNote(response.data);
        setShowNoteForm(false);
        setEditingNote(null);
        playSound("success");
      }
    } catch (error) {
      console.error("Failed to save note:", error);
    }
  };

  const handleSaveExam = async (examData: any) => {
    try {
      const response = await api.exams.create({
        ...examData,
        class_code: activeClass,
        subject: activeSubject,
        author_email: "",
      });

      if (response.ok && response.data) {
        addExam(response.data);
        setShowExamForm(false);
        setEditingExam(null);
        playSound("success");
      }
    } catch (error) {
      console.error("Failed to save exam:", error);
    }
  };

  const handleDeleteNote = async (id: string) => {
    if (!confirm("Opravdu smazat tento zápis?")) return;
    try {
      await api.notes.delete(id);
      removeNote(id);
      playSound("delete");
    } catch (error) {
      console.error("Failed to delete note:", error);
    }
  };

  const handleDeleteExam = async (id: string) => {
    if (!confirm("Opravdu smazat tento test?")) return;
    try {
      await api.exams.delete(id);
      removeExam(id);
      playSound("delete");
    } catch (error) {
      console.error("Failed to delete exam:", error);
    }
  };

  const handleRunAI = async (task: "explain" | "quiz" | "plan") => {
    if (!subjectNotes.length) {
      setAiOutput("Nemáš žádné zápisy k tomuto předmětu. Přidej nejdřív nějaké poznámky.");
      return;
    }

    setAiLoading(true);
    setAiOutput("");

    try {
      const response = await api.ai.generate(
        `Udělej ${task === "explain" ? "stručné vysvětlení" : task === "quiz" ? "zkoušební otázky" : "učební plán"} z těchto poznámek pro předmět ${getSubjectName(activeSubject)}.`,
        subjectNotes.map(n => `${n.title}: ${n.content}`).join("\n\n")
      );

      if (response.ok && response.data) {
        setAiOutput(response.data.text);
      } else {
        setAiOutput("Chyba při generování. Zkus to znovu později.");
      }
    } catch (error) {
      setAiOutput("Chyba při komunikaci s AI.");
    } finally {
      setAiLoading(false);
    }
  };

  const handleGenerateCheatSheet = async () => {
    if (!cheatSheetNotes.length) {
      alert("Vyber alespoň jednu poznámku pro tahák");
      return;
    }

    setCheatSheetLoading(true);
    try {
      const response = await api.ai.cheatSheet(cheatSheetNotes, activeSubject);
      if (response.ok && response.data) {
        setCheatSheetOutput(response.data.text);
      }
    } catch (error) {
      console.error("Failed to generate cheat sheet:", error);
    } finally {
      setCheatSheetLoading(false);
    }
  };

  const toggleCheatSheetNote = (noteId: string) => {
    setCheatSheetNotes(prev =>
      prev.includes(noteId) ? prev.filter(id => id !== noteId) : [...prev, noteId]
    );
  };

  const handleSubmitQA = async () => {
    if (!newQAQuestion.trim()) return;

    try {
      const response = await api.qa.create({
        class_code: activeClass,
        subject: activeSubject,
        question: newQAQuestion,
        author_email: "",
        replies: [],
      });

      if (response.ok && response.data) {
        addQA(response.data);
        setNewQAQuestion("");
        playSound("success");
      }
    } catch (error) {
      console.error("Failed to submit QA:", error);
    }
  };

  const handleReply = async (qaId: string) => {
    if (!replyContent.trim()) return;

    try {
      const response = await api.qa.reply(qaId, replyContent);
      if (response.ok && response.data) {
        const qaItem = subjectQA.find(q => q.id === qaId);
        if (qaItem) {
          updateQA({ ...qaItem, replies: [...qaItem.replies, response.data] });
        }
        setReplyingTo(null);
        setReplyContent("");
        playSound("success");
      }
    } catch (error) {
      console.error("Failed to reply:", error);
    }
  };

  return (
    <div id="subjectContentView" className="space-y-4 animate-slide-up">
      <header className="bg-cardbg border border-white/10 rounded-2xl p-4">
        <div className="flex items-center gap-3">
          <Badge className={cn("text-lg px-3 py-1", getSubjectColor(activeSubject))}>
            {activeSubject}
          </Badge>
          <h2 id="activeSubjectName" className="text-xl font-bold">{getSubjectName(activeSubject)}</h2>
        </div>
      </header>

      <Tabs value={subjectTab} onValueChange={setSubjectTab} className="w-full">
        <TabsList className="grid grid-cols-5" role="tablist" aria-label="Předmět tabs">
          <TabsTrigger value="notes" className="tab-btn">
            <FileText className="w-4 h-4 mr-1" />
            Zápisy
          </TabsTrigger>
          <TabsTrigger value="exams" className="tab-btn">
            <Clock className="w-4 h-4 mr-1" />
            Testy
          </TabsTrigger>
          <TabsTrigger value="qa" className="tab-btn">
            <HelpCircle className="w-4 h-4 mr-1" />
            Poradna
          </TabsTrigger>
          <TabsTrigger value="ai" className="tab-btn">
            <Zap className="w-4 h-4 mr-1" />
            AI
          </TabsTrigger>
          <TabsTrigger value="inbox" className="tab-btn">
            <Inbox className="w-4 h-4 mr-1" />
            Inbox
          </TabsTrigger>
        </TabsList>

        <TabsContent value="notes" className="subject-panel">
          <div className="flex items-center justify-between mb-4">
            <CardTitle className="text-lg">Zápisy z {getSubjectName(activeSubject)}</CardTitle>
            <Button onClick={() => { setEditingNote(null); setShowNoteForm(true); }}>
              <Plus className="w-4 h-4 mr-2" />
              + Přidat zápis
            </Button>
          </div>

          {showNoteForm && (
            <NoteForm
              onClose={() => { setShowNoteForm(false); setEditingNote(null); }}
              onSave={handleSaveNote}
              initialData={editingNote}
              subject={activeSubject}
            />
          )}

          <div id="notesList" className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {subjectNotes.length === 0 ? (
              <div className="col-span-full text-center py-12">
                <FileText className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                <p className="text-gray-400">Žádné zápisy k tomuto předmětu</p>
                <Button variant="outline" className="mt-2" onClick={() => { setEditingNote(null); setShowNoteForm(true); }}>
                  Přidat první zápis
                </Button>
              </div>
            ) : (
              subjectNotes.map((note) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  onEdit={() => { setEditingNote(note); setShowNoteForm(true); }}
                  onDelete={() => handleDeleteNote(note.id)}
                  onLike={() => {}}
                  onSelectCheatSheet={toggleCheatSheetNote}
                  selectedForCheatSheet={cheatSheetNotes.includes(note.id)}
                />
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="exams" className="subject-panel">
          <div className="flex items-center justify-between mb-4">
            <CardTitle className="text-lg">Testy a zkoušky</CardTitle>
            <Button onClick={() => { setEditingExam(null); setShowExamForm(true); }}>
              <Plus className="w-4 h-4 mr-2" />
              + Přidat test
            </Button>
          </div>

          {showExamForm && (
            <ExamForm
              onClose={() => { setShowExamForm(false); setEditingExam(null); }}
              onSave={handleSaveExam}
              initialData={editingExam}
            />
          )}

          <div id="examsList" className="space-y-3">
            {subjectExams.length === 0 ? (
              <div className="text-center py-12">
                <Clock className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                <p className="text-gray-400">Žádné testy k tomuto předmětu</p>
                <Button variant="outline" className="mt-2" onClick={() => { setEditingExam(null); setShowExamForm(true); }}>
                  Přidat první test
                </Button>
              </div>
            ) : (
              subjectExams.map((exam) => (
                <ExamCard key={exam.id} exam={exam} onDelete={() => handleDeleteExam(exam.id)} />
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="qa" className="subject-panel">
          <div id="qaList" className="space-y-4 mb-6">
            {subjectQA.length === 0 ? (
              <div className="text-center py-8">
                <HelpCircle className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                <p className="text-gray-400">Žádné dotazy k tomuto předmětu</p>
              </div>
            ) : (
              subjectQA.map((item) => (
                <QACard
                  key={item.id}
                  item={item}
                  onReply={(id) => { setReplyingTo(id); setReplyContent(""); }}
                  replyingTo={replyingTo}
                  replyContent={replyContent}
                  onReplyChange={setReplyContent}
                  onSubmitReply={() => handleReply(item.id)}
                />
              ))
            )}
          </div>

          <Card>
            <CardContent className="p-4">
              <h4 className="font-bold mb-3">Polož nový dotaz</h4>
              <Textarea
                value={newQAQuestion}
                onChange={(e) => setNewQAQuestion(e.target.value)}
                placeholder="Napiš svou otázku..."
                rows={3}
                className="mb-3"
              />
              <Button onClick={handleSubmitQA} disabled={!newQAQuestion.trim()}>
                <Send className="w-4 h-4 mr-2" />
                Odeslat dotaz
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ai" className="subject-panel">
          <div id="panelAI" className="space-y-4">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-xl bg-primary/20 flex items-center justify-center text-primary">
                    <Zap className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">AI Asistent pro {getSubjectName(activeSubject)}</h3>
                    <p className="text-gray-400 text-sm">Využij své poznámky k vysvětlení, testování nebo plánování</p>
                  </div>
                </div>

                {subjectNotes.length === 0 ? (
                  <Alert variant="warning">
                    <AlertDescription>
                      Nemáš ještě žádné zápisy k tomuto předmětu. AI funguje nejlépe s kontextem tvých poznámek.
                    </AlertDescription>
                  </Alert>
                ) : (
                  <div className="flex flex-wrap gap-3">
                    <Button
                      onClick={() => handleRunAI("explain")}
                      disabled={aiLoading}
                      loading={aiLoading}
                    >
                      <Lightbulb className="w-4 h-4 mr-2" />
                      Vysvětlit téma
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => handleRunAI("quiz")}
                      disabled={aiLoading}
                    >
                      <ListChecks className="w-4 h-4 mr-2" />
                      Vygenerovat otázky
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => handleRunAI("plan")}
                      disabled={aiLoading}
                    >
                      <FileText className="w-4 h-4 mr-2" />
                      Učební plán
                    </Button>
                  </div>
                )}

                {aiOutput && (
                  <div id="subjectAiOutput" className="mt-4 p-4 bg-white/5 rounded-xl border border-white/10 whitespace-pre-wrap" aria-live="polite">
                    {aiOutput}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FilePenLine className="w-5 h-5" />
                  AI Tahák z poznámek
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4">
                {subjectNotes.length === 0 ? (
                  <p className="text-gray-400 text-center py-4">Přidej zápisy pro generování taháku</p>
                ) : (
                  <div className="space-y-3">
                    <div className="max-h-48 overflow-y-auto">
                      {subjectNotes.map((note) => (
                        <label key={note.id} className="flex items-center gap-3 p-3 bg-white/5 rounded-lg border border-white/10 cursor-pointer hover:border-primary/30 transition-colors">
                          <Checkbox
                            checked={cheatSheetNotes.includes(note.id)}
                            onCheckedChange={() => toggleCheatSheetNote(note.id)}
                          />
                          <div className="flex-1 min-w-0">
                            <p className="font-medium truncate">{note.title}</p>
                            <p className="text-xs text-gray-400">{note.type} • {new Date(note.created_at).toLocaleDateString("cs-CZ")}</p>
                          </div>
                        </label>
                      ))}
                    </div>
                    <Button
                      onClick={handleGenerateCheatSheet}
                      disabled={cheatSheetLoading || cheatSheetNotes.length === 0}
                      loading={cheatSheetLoading}
                      className="w-full"
                    >
                      <FilePenLine className="w-4 h-4 mr-2" />
                      {cheatSheetLoading ? "Generuji..." : "Vytvořit tahák"}
                    </Button>
                  </div>
                )}

                {cheatSheetOutput && (
                  <div id="cheatSheetContent" className="mt-4 p-4 bg-white/5 rounded-xl border border-white/10 whitespace-pre-wrap" aria-live="polite">
                    {cheatSheetOutput}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="inbox" className="subject-panel">
          <div id="panelInbox" className="space-y-3">
            <p className="text-gray-400 text-center py-8">Inbox pro tento předmět – rychlé poznámky filtrované podle {getSubjectName(activeSubject)}</p>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function NoteCard({ note, onEdit, onDelete, onLike, onSelectCheatSheet, selectedForCheatSheet }: any) {
  return (
    <Card className="h-full flex flex-col">
      <CardContent className="p-4 flex flex-col h-full">
        <div className="flex items-start justify-between mb-2">
          <Badge variant="outline" className={getSubjectColor(note.subject)}>
            {note.subject}
          </Badge>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <MoreHorizontal className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onEdit}>
                <Edit className="w-4 h-4 mr-2" />
                Upravit
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onSelectCheatSheet(note.id)} className={selectedForCheatSheet ? "text-primary" : ""}>
                <FilePenLine className="w-4 h-4 mr-2" />
                {selectedForCheatSheet ? "Odebrat z taháku" : "Přidat do taháku"}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onDelete} className="text-red-400">
                <Trash2 className="w-4 h-4 mr-2" />
                Smazat
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <h4 className="font-bold mb-2 line-clamp-1">{note.title}</h4>
        <p className="text-gray-400 text-sm flex-1 line-clamp-3">{note.content}</p>

        {note.images?.length && (
          <div className="flex gap-2 mt-2 overflow-x-auto pb-2">
            {note.images.slice(0, 3).map((img: string, i: number) => (
              <img key={i} src={img} alt="" className="w-16 h-16 rounded-lg object-cover cursor-pointer" />
            ))}
          </div>
        )}

        <div className="flex items-center justify-between mt-3 pt-3 border-t border-white/10">
          <div className="flex items-center gap-3 text-xs text-gray-400">
            <span>{note.type}</span>
            <span>{new Date(note.created_at).toLocaleDateString("cs-CZ")}</span>
          </div>
          <Button variant="ghost" size="icon" onClick={onLike} className="h-8 w-8">
            <ThumbsUp className="w-4 h-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function NoteForm({ onClose, onSave, initialData, subject }: any) {
  const [title, setTitle] = useState(initialData?.title || "");
  const [content, setContent] = useState(initialData?.content || "");
  const [type, setType] = useState(initialData?.type || "lecture");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    setLoading(true);
    await onSave({
      id: initialData?.id || crypto.randomUUID(),
      title,
      content,
      type,
      subject,
      images: initialData?.images || [],
    });
    setLoading(false);
  };

  return (
    <Card className="mb-4 animate-slide-up">
      <CardContent className="p-4">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center justify-between mb-2">
            <CardTitle className="text-lg">{initialData ? "Upravit zápis" : "Nový zápis"}</CardTitle>
            <Button type="button" variant="ghost" size="icon" onClick={onClose}>
              <X className="w-4 h-4" />
            </Button>
          </div>

          <Input
            label="Název"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Název zápisu..."
            required
          />

          <Textarea
            label="Obsah"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Zde napiš své poznámky..."
            rows={6}
            required
          />

          <div>
            <label className="label-text">Typ zápisu</label>
            <div className="flex flex-wrap gap-2">
              {NOTE_TYPES.map((t) => (
                <Button
                  key={t.value}
                  variant={type === t.value ? "primary" : "outline"}
                  size="sm"
                  type="button"
                  onClick={() => setType(t.value)}
                  className="gap-1"
                >
                  {t.icon} {t.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>Zrušit</Button>
            <Button type="submit" loading={loading}>
              {initialData ? "Uložit změny" : "Vytvořit zápis"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function ExamCard({ exam, onDelete }: any) {
  const daysLeft = Math.ceil((new Date(exam.exam_date).getTime() - Date.now()) / 86400000);

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div>
            <h4 className="font-bold">{exam.topic}</h4>
            <p className="text-gray-400 text-sm mt-1">{new Date(exam.exam_date).toLocaleDateString("cs-CZ")}</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={daysLeft <= 1 ? "destructive" : daysLeft <= 3 ? "warning" : "outline"} className={getSubjectColor(exam.subject)}>
              {exam.subject}
            </Badge>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreHorizontal className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={onDelete} className="text-red-400">
                  <Trash2 className="w-4 h-4 mr-2" />
                  Smazat
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        {exam.description && <p className="text-gray-400 text-sm mt-2">{exam.description}</p>}
        <div className="mt-3 text-sm font-bold text-primary font-mono">
          {daysLeft <= 0 ? "Dnes" : daysLeft === 1 ? "Zítra" : `${daysLeft} dny`}
        </div>
      </CardContent>
    </Card>
  );
}

function ExamForm({ onClose, onSave, initialData }: any) {
  const [topic, setTopic] = useState(initialData?.topic || "");
  const [examDate, setExamDate] = useState(initialData?.exam_date?.split("T")[0] || "");
  const [description, setDescription] = useState(initialData?.description || "");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || !examDate) return;

    setLoading(true);
    await onSave({
      id: initialData?.id || crypto.randomUUID(),
      topic,
      exam_date: examDate,
      description,
    });
    setLoading(false);
  };

  return (
    <Card className="mb-4 animate-slide-up">
      <CardContent className="p-4">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center justify-between mb-2">
            <CardTitle className="text-lg">{initialData ? "Upravit test" : "Nový test"}</CardTitle>
            <Button type="button" variant="ghost" size="icon" onClick={onClose}>
              <X className="w-4 h-4" />
            </Button>
          </div>

          <Input
            label="Téma testu"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Např. Derivace, Kinematika, Redoxové reakce..."
            required
          />

          <Input
            label="Datum"
            type="date"
            value={examDate}
            onChange={(e) => setExamDate(e.target.value)}
            required
          />

          <Textarea
            label="Popis (volitelné)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Co se bude zkoušet, povolené pomůcky, atd."
            rows={3}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>Zrušit</Button>
            <Button type="submit" loading={loading}>
              {initialData ? "Uložit změny" : "Vytvořit test"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function QACard({ item, onReply, replyingTo, replyContent, onReplyChange, onSubmitReply }: any) {
  const isReplying = replyingTo === item.id;

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start gap-3 mb-3">
          <Avatar className="w-8 h-8">
            <AvatarFallback>{item.author_name?.charAt(0) || "?"}</AvatarFallback>
          </Avatar>
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="font-bold">{item.author_name || "Anonym"}</span>
              <span className="text-xs text-gray-400">{new Date(item.created_at).toLocaleDateString("cs-CZ")}</span>
              <Badge variant="outline" className={getSubjectColor(item.subject)}>
                {item.subject}
              </Badge>
            </div>
            <p className="text-gray-300">{item.question}</p>
          </div>
        </div>

        {item.replies?.length > 0 && (
          <div className="ml-10 space-y-2 mb-3 border-l border-white/10 pl-4">
            {item.replies.map((reply: any, i: number) => (
              <div key={i} className="text-sm">
                <div className="flex items-center gap-2 mb-1">
                  <Avatar className="w-6 h-6">
                    <AvatarFallback className="text-xs">{reply.author_name?.charAt(0) || "?"}</AvatarFallback>
                  </Avatar>
                  <span className="font-medium text-xs">{reply.author_name || "Anonym"}</span>
                  <span className="text-xs text-gray-400">{new Date(reply.created_at).toLocaleDateString("cs-CZ")}</span>
                  {reply.is_admin && <Badge variant="primary" className="text-xs">Admin</Badge>}
                </div>
                <p className="text-gray-300 ml-8">{reply.content}</p>
              </div>
            ))}
          </div>
        )}

        {isReplying ? (
          <div className="ml-10 space-y-2">
            <Textarea
              value={replyContent}
              onChange={(e) => onReplyChange(e.target.value)}
              placeholder="Napiš odpověď..."
              rows={2}
              className="w-full"
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => onReply(null)}>Zrušit</Button>
              <Button size="sm" onClick={onSubmitReply} disabled={!replyContent.trim()}>
                <Send className="w-3 h-3 mr-1" />
                Odeslat
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="outline" size="sm" onClick={() => onReply(item.id)} className="ml-10">
            <Send className="w-3 h-3 mr-1" />
            Odpovědět
          </Button>
        )}
      </CardContent>
    </Card>
  );
}