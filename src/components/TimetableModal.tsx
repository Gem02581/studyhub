import { useState, useEffect } from "react";
import { useApp } from "../context/AppContext";
import { api } from "../lib/api";
import { Button } from "./ui/button";
import { Card, CardContent } from "./ui/card";
import { Badge } from "./ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { ScrollArea } from "./ui/scroll-area";
import { Separator } from "./ui/separator";
import { X, Calendar, Download, ChevronDown, AlertTriangle, DoorOpen, User, RotateCcw } from "lucide-react";
import { CLASS_LIST, SUBJECT_NAMES, getSubjectName, getSubjectColor, DAYS_CS, SLOTS, GROUPS, ALERT_KINDS } from "../lib/utils";
import { cn } from "../lib/utils";

interface TimetableModalProps {
  onClose: () => void;
}

const SLOT_TIMES = [
  "7:55 – 8:40",
  "8:50 – 9:35",
  "9:55 – 10:40",
  "10:50 – 11:35",
  "11:45 – 12:30",
  "12:40 – 13:25",
  "13:35 – 14:20",
  "14:30 – 15:15",
  "15:25 – 16:10",
];

export default function TimetableModal({ onClose }: TimetableModalProps) {
  const { activeClass, activeGroup, setActiveGroup, state, playSound } = useApp();
  const { timetable } = state;

  const [weekLabel, setWeekLabel] = useState("");
  const [changes, setChanges] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadTimetableData();
  }, [activeClass, activeGroup]);

  const loadTimetableData = async () => {
    setLoading(true);
    try {
      const response = await api.timetable.get(activeClass);
      if (response.ok && response.data) {
        const data = response.data;
        if (data.actual) {
          setWeekLabel(data.actual.weekLabel);
          const classChanges = data.actual.changes?.[activeClass]?.[activeGroup];
          if (classChanges) {
            const changesList: any[] = [];
            Object.entries(classChanges).forEach(([day, dayChanges]: [string, any]) => {
              Object.entries(dayChanges).forEach(([slot, change]: [string, any]) => {
                changesList.push({ day, slot: parseInt(slot), ...change });
              });
            });
            setChanges(changesList);
          }
        }
      }
    } catch (error) {
      console.error("Failed to load timetable:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleExportIcs = async () => {
    try {
      const response = await api.timetable.exportIcs(activeClass, activeGroup);
      if (response.ok && response.data) {
        const blob = response.data as Blob;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `rozvrh-${activeClass}-${activeGroup}.ics`;
        a.click();
        URL.revokeObjectURL(url);
        playSound("success");
      }
    } catch (error) {
      console.error("Failed to export ICS:", error);
    }
  };

  const getSchedule = () => {
    if (!timetable?.schedules?.[activeClass]?.[activeGroup]) return null;
    return timetable.schedules[activeClass][activeGroup];
  };

  const getActualSchedule = () => {
    if (!timetable?.actual?.schedules?.[activeClass]?.[activeGroup]) return null;
    return timetable.actual.schedules[activeClass][activeGroup];
  };

  const getDetails = (day: string, slot: number) => {
    if (!timetable?.actual?.details?.[activeClass]?.[activeGroup]?.[day]?.[slot]) return null;
    return timetable.actual.details[activeClass][activeGroup][day][slot];
  };

  const getChangeForSlot = (day: string, slot: number) => {
    return changes.find(c => c.day === day && c.slot === slot);
  };

  const schedule = getSchedule();
  const actualSchedule = getActualSchedule();

  return (
    <div id="timetableModal" className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true">
      <Card className="w-full max-w-5xl max-h-[90vh] animate-scale-in flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-white/10">
          <div>
            <h3 id="timetableModalTitle" className="font-bold text-lg">
              📅 Rozvrh {activeClass} · {activeGroup}
            </h3>
            <p id="timetableModalSubtitle" className="text-xs text-gray-400">
              {weekLabel || "Načítám týden..."} • Klikni na hodinu pro přechod do předmětu
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Select value={activeGroup} onValueChange={setActiveGroup}>
              <SelectTrigger className="w-32">
                <SelectValue placeholder="Skupina" />
              </SelectTrigger>
              <SelectContent>
                {GROUPS.map(g => (
                  <SelectItem key={g} value={g}>{g}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={handleExportIcs}>
              <Download className="w-4 h-4 mr-1" />
              Do kalendáře
            </Button>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="w-5 h-5" />
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-hidden flex flex-col">
          {changes.length > 0 && (
            <div id="timetableChangesList" className="p-4 border-b border-white/10 bg-red-500/5">
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <span className="font-bold text-sm">Změny v rozvrhu ({changes.length})</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {changes.slice(0, 10).map((change, i) => (
                  <Badge key={i} variant="outline" className={cn(
                    ALERT_KINDS[change.kind as keyof typeof ALERT_KINDS]?.color || "bg-gray-500/20 text-gray-400 border-gray-500/30"
                  )}>
                    {ALERT_KINDS[change.kind as keyof typeof ALERT_KINDS]?.icon || ""}
                    {change.day} {change.slot + 1}. {change.info}
                  </Badge>
                ))}
                {changes.length > 10 && (
                  <Badge variant="outline">+{changes.length - 10} dalších</Badge>
                )}
              </div>
            </div>
          )}

          <ScrollArea className="flex-1 overflow-auto">
            <div className="p-4" id="timetableGrid">
              {loading ? (
                <div className="flex items-center justify-center h-64">
                  <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                </div>
              ) : schedule ? (
                <table className="w-full min-w-[780px] border-collapse">
                  <thead>
                    <tr>
                      <th className="w-24 p-2 text-xs font-bold text-gray-400 border-b border-white/10">Hodina</th>
                      <th className="w-24 p-2 text-xs font-bold text-gray-400 border-b border-white/10">Čas</th>
                      {DAYS_CS.map(day => (
                        <th key={day} className="p-2 text-xs font-bold text-gray-400 border-b border-white/10 border-l border-white/10">
                          {day}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: SLOTS }, (_, slot) => (
                      <tr key={slot}>
                        <td className="w-24 p-2 text-xs font-bold text-gray-400 border-b border-white/10 border-r border-white/10">
                          {slot + 1}.
                        </td>
                        <td className="w-24 p-2 text-xs text-gray-500 border-b border-white/10 border-r border-white/10 font-mono">
                          {SLOT_TIMES[slot]}
                        </td>
                        {DAYS_CS.map(day => {
                          const permanentSubject = schedule[day]?.[slot];
                          const actualSubject = actualSchedule?.[day]?.[slot];
                          const details = getDetails(day, slot);
                          const change = getChangeForSlot(day, slot);

                          const displaySubject = actualSubject || permanentSubject;
                          const isChanged = change && actualSubject !== permanentSubject;

                          if (!displaySubject) {
                            return (
                              <td key={day} className="p-2 border-b border-white/10 border-r border-white/10" />
                            );
                          }

                          const teacher = details?.[0] || "";
                          const room = details?.[1] || "";

                          return (
                            <td
                              key={day}
                              className={cn(
                                "p-2 border-b border-white/10 border-r border-white/10 relative cursor-pointer hover:bg-primary/5 transition-colors",
                                isChanged && "bg-primary/5"
                              )}
                              onClick={() => window.dispatchEvent(new CustomEvent("navigate-to-subject", { detail: { subject: displaySubject } }))}
                            >
                              <Badge
                                variant="outline"
                                className={cn(
                                  "w-full text-xs font-mono mb-1",
                                  getSubjectColor(displaySubject),
                                  isChanged && "ring-1 ring-primary"
                                )}
                              >
                                {displaySubject}
                              </Badge>
                              {teacher && <p className="text-[10px] text-gray-400 truncate">{teacher}</p>}
                              {room && <p className="text-[10px] text-gray-500 truncate">🚪 {room}</p>}
                              {change && (
                                <div className="absolute bottom-0 left-0 right-0 h-1.5" style={{ backgroundColor: ALERT_KINDS[change.kind as keyof typeof ALERT_KINDS]?.color?.split(" ")[0] || "red" }} />
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="text-center py-12">
                  <Calendar className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                  <p className="text-gray-400">Rozvrh pro tuto třídu není k dispozici</p>
                  <p className="text-xs text-gray-500 mt-1">Zkus jinou třídu nebo počkej na načtení dat</p>
                </div>
              )}
            </div>
          </ScrollArea>

          <div className="p-4 border-t border-white/10 bg-white/5 flex flex-wrap gap-2">
            <span className="flex items-center gap-1 text-xs text-gray-400">
              <span className="w-3 h-3 rounded bg-blue-500/20 border border-blue-500/30" /> suplování
            </span>
            <span className="flex items-center gap-1 text-xs text-gray-400">
              <span className="w-3 h-3 rounded bg-amber-500/20 border border-amber-500/30" /> změna místnosti
            </span>
            <span className="flex items-center gap-1 text-xs text-gray-400">
              <span className="w-3 h-3 rounded bg-red-500/20 border border-red-500/30" /> odpadlé
            </span>
            <span className="flex items-center gap-1 text-xs text-gray-400">
              <span className="w-3 h-3 rounded bg-purple-500/20 border border-purple-500/30" /> změna učitele
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
}