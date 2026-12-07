import { useApp } from "../context/AppContext";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { ScrollArea } from "./ui/scroll-area";
import { Separator } from "./ui/separator";
import { Alert, AlertDescription } from "./ui/alert";
import { formatDate, formatRelativeTime, getSubjectName, getSubjectColor, CLASS_LIST } from "../lib/utils";
import {
  Calendar,
  Clock,
  AlertCircle,
  BookOpen,
  Plus,
  Target,
  Zap,
  ChevronRight,
  CheckCircle,
  XCircle,
  HelpCircle,
} from "lucide-react";
import { cn } from "../lib/utils";

export default function HomeView() {
  const {
    state,
    activeClass,
    activeGroup,
    loadAllData,
    addAlert,
    playSound,
  } = useApp();

  const { notes, exams, alerts, timetable } = state;
  const today = new Date();
  const todayStr = today.toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "long" });

  const currentLesson = getCurrentLesson(timetable, activeClass, activeGroup);
  const nextLesson = getNextLesson(timetable, activeClass, activeGroup);
  const upcomingExams = getUpcomingExams(exams, 5);

  return (
    <div className="space-y-4 animate-slide-up">
      <section id="homeOverviewHero" className="bg-cardbg border border-white/10 rounded-2xl p-6 md:p-8 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-transparent" />
        <div className="relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
            <div>
              <p id="heroEyebrow" className="text-xs font-bold uppercase tracking-wider text-primary mb-1">
                {activeClass} • {todayStr}
              </p>
              <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
                Twój prostor pro učení
              </h1>
              <p className="text-gray-400 mt-2 max-w-xl">
                Máš všechno pod kontrolou. Zápisy, testy, rozvrh a týmový chat na jednom místě.
              </p>
            </div>
            <div className="flex gap-3 flex-wrap">
              <Button size="lg" onClick={() => window.dispatchEvent(new CustomEvent("open-note-form"))}>
                <Plus className="w-5 h-5 mr-2" />
                Přidat zápis
              </Button>
              <Button variant="outline" size="lg" onClick={() => window.dispatchEvent(new CustomEvent("open-timetable"))}>
                <Calendar className="w-5 h-5 mr-2" />
                Zobrazit rozvrh
              </Button>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <StatCard
              icon={<BookOpen className="w-5 h-5" />}
              value={notes.length}
              label="Zápisů"
              trend="+3 tento týden"
            />
            <StatCard
              icon={<Zap className="w-5 h-5" />}
              value={exams.filter(e => !e.deleted_at).length}
              label="Testů"
              trend={upcomingExams.length > 0 ? `${upcomingExams.length} nadcházejících` : "Žádné testy"}
            />
            <StatCard
              icon={<Target className="w-5 h-5" />}
              value={alerts.filter(a => !a.deleted_at).length}
              label="Změn rozvrhu"
              trend="Aktualizováno"
            />
          </div>
        </div>
      </section>

      <section id="homeAlertsOverview" className="bg-cardbg border border-white/10 rounded-2xl p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Badge variant="warning">
              <AlertCircle className="w-3 h-3 mr-1" />
              Změny rozvrhu
            </Badge>
            <h2 className="font-bold">Suplování, odpadlé, změny učeben</h2>
          </div>
          <Button size="sm" variant="outline" onClick={() => window.dispatchEvent(new CustomEvent("open-bakalari-modal"))}>
            <Plus className="w-4 h-4 mr-1" />
            Přidat změnu
          </Button>
        </div>
        <div id="bakalariAlertsList" className="space-y-2">
          {alerts.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <Calendar className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>Žádné změny rozvrhu pro tuto třídu</p>
              <p className="text-xs mt-1">Klikni na "Přidat změnu" pro ruční přidání</p>
            </div>
          ) : (
            alerts.slice(0, 5).map((alert) => (
              <AlertCard key={alert.id} alert={alert} />
            ))
          )}
        </div>
      </section>

      <section id="nextClassWidgetSection" className="bg-cardbg border border-white/10 rounded-2xl p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Badge variant="primary">
              <Zap className="w-3 h-3 mr-1" />
              Příští hodina & nejbližší zkouška
            </Badge>
            <h2 className="font-bold">Widget nejbližších událostí</h2>
          </div>
        </div>
        <div id="nextClassWidget" className="grid md:grid-cols-2 gap-4">
          <LessonCard
            title="Právě teď / Příští hodina"
            lesson={currentLesson}
            nextLesson={nextLesson}
            timetable={timetable}
            activeClass={activeClass}
            activeGroup={activeGroup}
          />
          <ExamCard
            exams={upcomingExams}
            title="Nejbližší testy"
          />
        </div>
      </section>

      <section id="quickCaptureSection" className="bg-cardbg border border-white/10 rounded-2xl p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Badge variant="primary">
              <Zap className="w-3 h-3 mr-1" />
              Inbox rychlých poznámek
            </Badge>
            <h2 className="font-bold">Rychlý zápis myšlenek (Alt+N)</h2>
          </div>
          <Button size="sm" variant="outline" onClick={() => window.dispatchEvent(new CustomEvent("quick-capture-open"))}>
            <Plus className="w-4 h-4 mr-1" />
            + Přidat
          </Button>
        </div>
        <div id="quickCaptureInbox" className="space-y-2 max-h-64 overflow-y-auto">
          {quickCaptureItems.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <Zap className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>Inbox je prázdný</p>
              <p className="text-xs mt-1">Stiskni Alt+N pro rychlý zápis</p>
            </div>
          ) : (
            quickCaptureItems.slice(0, 10).map((item) => (
              <QuickCaptureItemCard key={item.id} item={item} />
            ))
          )}
        </div>
      </section>

      <section id="homeExamsOverview" className="bg-cardbg border border-white/10 rounded-2xl p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Badge variant="primary">
              <Calendar className="w-3 h-3 mr-1" />
              Quick Dashboard
            </Badge>
            <h2 className="font-bold">Nadcházející testy a úkoly</h2>
          </div>
          <span id="todayDateLabel" className="text-xs text-gray-400 font-mono">
            {todayStr}
          </span>
        </div>
        <div id="quickDashboardGrid" className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {upcomingExams.length === 0 ? (
            <div className="col-span-full text-center py-8 text-gray-400">
              <CheckCircle className="w-12 h-12 mx-auto mb-3 text-emerald-400" />
              <p>Žádné nadcházející testy 🎉</p>
            </div>
          ) : (
            upcomingExams.map((exam) => (
              <DashboardExamCard key={exam.id} exam={exam} />
            ))
          )}
        </div>
      </section>

      <section id="homeLessonOverview" className="bg-cardbg border border-white/10 rounded-2xl p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase text-primary px-2 py-0.5 rounded bg-primary/10">
              ROZVRH {activeClass} · {activeGroup}
            </span>
            <h2 className="font-bold">Výuka právě teď</h2>
          </div>
          <Button variant="outline" size="sm" onClick={() => window.dispatchEvent(new CustomEvent("open-timetable"))}>
            <Calendar className="w-4 h-4 mr-1" />
            Celý rozvrh
          </Button>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          <CurrentLessonCard lesson={currentLesson} />
          <NextLessonCard lesson={nextLesson} />
        </div>
        <p id="lessonStatusAnnouncement" className="sr-only" aria-live="polite">
          {currentLesson ? `Právě probíhá ${getSubjectName(currentLesson.code)}` : "Žádná hodina právě neprobíhá"}
        </p>
      </section>
    </div>
  );
}

function StatCard({ icon, value, label, trend }: { icon: React.ReactNode; value: number; label: string; trend: string }) {
  return (
    <div className="bg-white/5 rounded-xl p-4 border border-white/10">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-2xl font-bold">{value}</p>
          <p className="text-xs text-gray-400">{label}</p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center text-primary">
          {icon}
        </div>
      </div>
      <p className="text-xs text-gray-500 mt-2">{trend}</p>
    </div>
  );
}

function AlertCard({ alert }: { alert: any }) {
  const kindLabels: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
    suplovani: { label: "Suplování", icon: <ChevronRight className="w-3 h-3" />, color: "bg-blue-500/20 text-blue-400 border-blue-500/30" },
    zmena_mistnosti: { label: "Změna místnosti", icon: <HelpCircle className="w-3 h-3" />, color: "bg-amber-500/20 text-amber-400 border-amber-500/30" },
    odpadlo: { label: "Odpadlé", icon: <XCircle className="w-3 h-3" />, color: "bg-red-500/20 text-red-400 border-red-500/30" },
    zmena_ucitele: { label: "Změna učitele", icon: <AlertCircle className="w-3 h-3" />, color: "bg-purple-500/20 text-purple-400 border-purple-500/30" },
  };

  const kind = kindLabels[alert.kind] || { label: alert.kind, icon: <AlertCircle className="w-3 h-3" />, color: "bg-gray-500/20 text-gray-400 border-gray-500/30" };

  return (
    <div className="flex items-start gap-3 p-3 bg-white/5 rounded-xl border border-white/10">
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${kind.color}`}>
        {kind.icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider">{kind.label}</span>
          <span className="text-xs text-gray-400">{alert.day} • {alert.slot + 1}. hodina</span>
        </div>
        <p className="text-sm mt-1">{alert.info}</p>
        {alert.from_subject && alert.to_subject && (
          <p className="text-xs text-gray-500 mt-1">
            {getSubjectName(alert.from_subject)} → {getSubjectName(alert.to_subject)}
          </p>
        )}
      </div>
    </div>
  );
}

function LessonCard({ title, lesson, nextLesson, timetable, activeClass, activeGroup }: any) {
  if (!lesson && !nextLesson) {
    return (
      <div className="bg-white/5 rounded-xl p-4 border border-white/10">
        <p className="text-gray-400 text-center py-4">Žádná hodina v rozvrhu</p>
      </div>
    );
  }

  const current = lesson;
  const next = nextLesson;

  return (
    <div className="bg-white/5 rounded-xl p-4 border border-white/10">
      <h4 className="font-bold mb-3">{title}</h4>
      {current && (
        <div className="mb-4 p-3 bg-primary/10 rounded-lg border border-primary/20">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-bold">{getSubjectName(current.code)}</p>
              <p className="text-xs text-gray-400">{current.teacher || ""} • {current.room || ""}</p>
            </div>
            <Badge variant="success">PROBÍHÁ</Badge>
          </div>
        </div>
      )}
      {next && (
        <div className="p-3 bg-white/5 rounded-lg border border-white/10">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-bold">{getSubjectName(next.code)}</p>
              <p className="text-xs text-gray-400">{next.teacher || ""} • {next.room || ""}</p>
            </div>
            <Badge variant="outline">ZA {getTimeUntil(next.startTime)}</Badge>
          </div>
        </div>
      )}
    </div>
  );
}

function ExamCard({ exams, title }: { exams: any[]; title: string }) {
  return (
    <div className="bg-white/5 rounded-xl p-4 border border-white/10">
      <h4 className="font-bold mb-3">{title}</h4>
      {exams.length === 0 ? (
        <p className="text-gray-400 text-center py-4">Žádné nadcházející testy</p>
      ) : (
        <div className="space-y-2">
          {exams.slice(0, 3).map((exam) => (
            <div key={exam.id} className="flex items-center justify-between p-2 bg-white/5 rounded-lg">
              <div>
                <p className="font-medium text-sm">{exam.topic}</p>
                <p className="text-xs text-gray-400">{getSubjectName(exam.subject)} • {formatDate(exam.exam_date)}</p>
              </div>
              <Badge variant="outline" className={getSubjectColor(exam.subject)}>
                {exam.subject}
              </Badge>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function QuickCaptureItemCard({ item }: { item: any }) {
  const typeLabels = { note: "Poznámka", exam: "Test", task: "Úkol" };
  const typeIcons = { note: <BookOpen className="w-3 h-3" />, exam: <Calendar className="w-3 h-3" />, task: <Target className="w-3 h-3" /> };

  return (
    <div className="flex items-center gap-3 p-3 bg-white/5 rounded-lg border border-white/10">
      <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center text-primary flex-shrink-0">
        {typeIcons[item.type] || <Zap className="w-3 h-3" />}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-sm truncate">{item.content}</p>
        <p className="text-xs text-gray-400">{typeLabels[item.type] || item.type} • {formatRelativeTime(item.created_at)}</p>
      </div>
      {item.subject && (
        <Badge variant="outline" className={getSubjectColor(item.subject)}>
          {item.subject}
        </Badge>
      )}
    </div>
  );
}

function DashboardExamCard({ exam }: { exam: any }) {
  const daysLeft = Math.ceil((new Date(exam.exam_date).getTime() - Date.now()) / 86400000);

  return (
    <div className="bg-white/5 rounded-xl p-4 border border-white/10 hover:border-primary/30 transition-colors">
      <div className="flex items-start justify-between">
        <div>
          <p className="font-bold">{exam.topic}</p>
          <p className="text-xs text-gray-400">{getSubjectName(exam.subject)}</p>
        </div>
        <Badge variant={daysLeft <= 1 ? "destructive" : daysLeft <= 3 ? "warning" : "outline"} className={getSubjectColor(exam.subject)}>
          {exam.subject}
        </Badge>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <span className="text-xs text-gray-400">{formatDate(exam.exam_date)}</span>
        <span className="font-bold text-primary font-mono">
          {daysLeft <= 0 ? "Dnes" : daysLeft === 1 ? "Zítra" : `${daysLeft} dny`}
        </span>
      </div>
    </div>
  );
}

function CurrentLessonCard({ lesson }: { lesson: any }) {
  return (
    <div className={cn(
      "rounded-xl p-4 border transition-colors",
      lesson ? "bg-primary/10 border-primary/20" : "bg-white/5 border-white/10"
    )}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-bold uppercase text-primary">PRÁVĚ TEĎ</span>
        {lesson && <Badge variant="success">PROBÍHÁ</Badge>}
      </div>
      {lesson ? (
        <div>
          <p className="text-xl font-bold">{getSubjectName(lesson.code)}</p>
          <p className="text-sm text-gray-400 mt-1">{lesson.teacher || "Neznámý učitel"} • {lesson.room || "Neznámá místnost"}</p>
          <p className="text-xs text-gray-500 mt-2">{lesson.startTime} – {lesson.endTime}</p>
        </div>
      ) : (
        <p className="text-gray-400 text-center py-4">Žádná hodina právě neprobíhá</p>
      )}
    </div>
  );
}

function NextLessonCard({ lesson }: { lesson: any }) {
  return (
    <div className="bg-white/5 rounded-xl p-4 border border-white/10">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-bold uppercase text-gray-400">PŘÍŠTÍ HODINA</span>
        {lesson && <Badge variant="outline">ZA {getTimeUntil(lesson.startTime)}</Badge>}
      </div>
      {lesson ? (
        <div>
          <p className="text-xl font-bold">{getSubjectName(lesson.code)}</p>
          <p className="text-sm text-gray-400 mt-1">{lesson.teacher || "Neznámý učitel"} • {lesson.room || "Neznámá místnost"}</p>
          <p className="text-xs text-gray-500 mt-2">{lesson.startTime} – {lesson.endTime}</p>
        </div>
      ) : (
        <p className="text-gray-400 text-center py-4">Žádná další hodina dnes</p>
      )}
    </div>
  );
}

function getCurrentLesson(timetable: any, classCode: string, group: string) {
  if (!timetable?.actual?.schedules?.[classCode]?.[group]) return null;

  const now = new Date();
  const dayName = ["Po", "Út", "St", "Čt", "Pá"][now.getDay() - 1];
  if (!dayName) return null;

  const daySchedule = timetable.actual.schedules[classCode][group][dayName];
  if (!daySchedule) return null;

  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();

  const slotTimes = [
    { start: "7:55", end: "8:40" },
    { start: "8:50", end: "9:35" },
    { start: "9:55", end: "10:40" },
    { start: "10:50", end: "11:35" },
    { start: "11:45", end: "12:30" },
    { start: "12:40", end: "13:25" },
    { start: "13:35", end: "14:20" },
    { start: "14:30", end: "15:15" },
    { start: "15:25", end: "16:10" },
  ];

  for (let i = 0; i < daySchedule.length; i++) {
    const subject = daySchedule[i];
    if (!subject) continue;

    const [startH, startM] = slotTimes[i].start.split(":").map(Number);
    const [endH, endM] = slotTimes[i].end.split(":").map(Number);
    const startMinutes = startH * 60 + startM;
    const endMinutes = endH * 60 + endM;
    const nowMinutes = currentHour * 60 + currentMinute;

    if (nowMinutes >= startMinutes && nowMinutes < endMinutes) {
      const details = timetable.actual.details?.[classCode]?.[group]?.[dayName]?.[i];
      return {
        code: subject,
        teacher: details?.[0] || "",
        room: details?.[1] || "",
        startTime: slotTimes[i].start,
        endTime: slotTimes[i].end,
      };
    }
  }

  return null;
}

function getNextLesson(timetable: any, classCode: string, group: string) {
  if (!timetable?.actual?.schedules?.[classCode]?.[group]) return null;

  const now = new Date();
  const dayName = ["Po", "Út", "St", "Čt", "Pá"][now.getDay() - 1];
  if (!dayName) return null;

  const daySchedule = timetable.actual.schedules[classCode][group][dayName];
  if (!daySchedule) return null;

  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();
  const nowMinutes = currentHour * 60 + currentMinute;

  const slotTimes = [
    { start: "7:55", end: "8:40" },
    { start: "8:50", end: "9:35" },
    { start: "9:55", end: "10:40" },
    { start: "10:50", end: "11:35" },
    { start: "11:45", end: "12:30" },
    { start: "12:40", end: "13:25" },
    { start: "13:35", end: "14:20" },
    { start: "14:30", end: "15:15" },
    { start: "15:25", end: "16:10" },
  ];

  for (let i = 0; i < daySchedule.length; i++) {
    const subject = daySchedule[i];
    if (!subject) continue;

    const [startH, startM] = slotTimes[i].start.split(":").map(Number);
    const startMinutes = startH * 60 + startM;

    if (startMinutes > nowMinutes) {
      const details = timetable.actual.details?.[classCode]?.[group]?.[dayName]?.[i];
      return {
        code: subject,
        teacher: details?.[0] || "",
        room: details?.[1] || "",
        startTime: slotTimes[i].start,
        endTime: slotTimes[i].end,
      };
    }
  }

  return null;
}

function getUpcomingExams(exams: any[], limit: number) {
  const now = new Date();
  return exams
    .filter(e => !e.deleted_at && new Date(e.exam_date) >= now)
    .sort((a, b) => new Date(a.exam_date).getTime() - new Date(b.exam_date).getTime())
    .slice(0, limit);
}

function getTimeUntil(timeStr: string) {
  const [hours, minutes] = timeStr.split(":").map(Number);
  const targetMinutes = hours * 60 + minutes;
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const diff = targetMinutes - nowMinutes;

  if (diff <= 0) return "Teď";
  if (diff < 60) return `${diff} min`;
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return `${h}h ${m}m`;
}