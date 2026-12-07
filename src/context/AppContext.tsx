import React, { createContext, useContext, useState, useCallback, useEffect, ReactNode } from "react";
import type {
  AppState,
  Note,
  Exam,
  QAItem,
  ChatMessage,
  ScheduleAlert,
  Suggestion,
  User,
  TimetableData,
  ViewType,
  SubjectTab,
  QuickCaptureItem,
} from "../lib/types";
import { api } from "../lib/api";
import { CLASS_LIST, SUBJECT_NAMES } from "../lib/utils";

interface AppContextType {
  state: AppState;
  currentView: ViewType;
  activeClass: string;
  activeSubject: string;
  activeGroup: "P1" | "P2";
  subjectTab: SubjectTab;
  setCurrentView: (view: ViewType) => void;
  setActiveClass: (classCode: string) => void;
  setActiveSubject: (subject: string) => void;
  setActiveGroup: (group: "P1" | "P2") => void;
  setSubjectTab: (tab: SubjectTab) => void;
  loadAllData: () => Promise<void>;
  loadTimetable: () => Promise<void>;
  addNote: (note: Note) => void;
  updateNote: (note: Note) => void;
  removeNote: (id: string) => void;
  addExam: (exam: Exam) => void;
  updateExam: (exam: Exam) => void;
  removeExam: (id: string) => void;
  addQA: (qa: QAItem) => void;
  updateQA: (qa: QAItem) => void;
  removeQA: (id: string) => void;
  addChatMessage: (message: ChatMessage) => void;
  addAlert: (alert: ScheduleAlert) => void;
  removeAlert: (id: string) => void;
  addSuggestion: (suggestion: Suggestion) => void;
  updateSuggestionVotes: (id: string, votes: string[]) => void;
  addQuickCapture: (item: QuickCaptureItem) => void;
  removeQuickCapture: (id: string) => void;
  updateQuickCapture: (id: string, processed: boolean) => void;
  quickCaptureItems: QuickCaptureItem[];
  setQuickCaptureItems: React.Dispatch<React.SetStateAction<QuickCaptureItem[]>>;
  focusMode: boolean;
  toggleFocusMode: () => void;
  playSound: (name: string) => void;
}

const initialState: AppState = {
  notes: [],
  exams: [],
  qa: [],
  globalChat: [],
  alerts: [],
  suggestions: [],
  users: [],
  timetable: null,
  subjectNames: SUBJECT_NAMES,
};

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(initialState);
  const [currentView, setCurrentView] = useState<ViewType>("home");
  const [activeClass, setActiveClassState] = useState("T2A");
  const [activeSubject, setActiveSubjectState] = useState("TPS");
  const [activeGroup, setActiveGroupState] = useState<"P1" | "P2">("P1");
  const [subjectTab, setSubjectTabState] = useState<SubjectTab>("notes");
  const [quickCaptureItems, setQuickCaptureItems] = useState<QuickCaptureItem[]>([]);
  const [focusMode, setFocusMode] = useState(false);

  const setActiveClass = useCallback((classCode: string) => {
    setActiveClassState(classCode);
    localStorage.setItem("studyhub_active_class", classCode);
  }, []);

  const setActiveSubject = useCallback((subject: string) => {
    setActiveSubjectState(subject);
  }, []);

  const setActiveGroup = useCallback((group: "P1" | "P2") => {
    setActiveGroupState(group);
    localStorage.setItem("studyhub_active_group", group);
  }, []);

  const setSubjectTab = useCallback((tab: SubjectTab) => {
    setSubjectTabState(tab);
  }, []);

  const loadAllData = useCallback(async () => {
    try {
      const [notesRes, examsRes, qaRes, alertsRes, suggestionsRes, chatRes] = await Promise.all([
        api.notes.list(activeClass),
        api.exams.list(activeClass),
        api.qa.list(activeClass),
        api.alerts.list(activeClass),
        api.suggestions.list(activeClass),
        api.chat.list(activeClass, 100),
      ]);

      setState((prev) => ({
        ...prev,
        notes: notesRes.ok ? notesRes.data?.items || [] : [],
        exams: examsRes.ok ? examsRes.data || [] : [],
        qa: qaRes.ok ? qaRes.data || [] : [],
        alerts: alertsRes.ok ? alertsRes.data || [] : [],
        suggestions: suggestionsRes.ok ? suggestionsRes.data || [] : [],
        globalChat: chatRes.ok ? chatRes.data || [] : [],
      }));
    } catch (error) {
      console.error("Failed to load data:", error);
    }
  }, [activeClass]);

  const loadTimetable = useCallback(async () => {
    try {
      const response = await api.timetable.get(activeClass);
      if (response.ok && response.data) {
        setState((prev) => ({
          ...prev,
          timetable: response.data!,
          subjectNames: { ...SUBJECT_NAMES, ...response.data!.subjectNames },
        }));
      }
    } catch (error) {
      console.error("Failed to load timetable:", error);
    }
  }, [activeClass]);

  const addNote = useCallback((note: Note) => {
    setState((prev) => ({ ...prev, notes: [note, ...prev.notes] }));
  }, []);

  const updateNote = useCallback((note: Note) => {
    setState((prev) => ({
      ...prev,
      notes: prev.notes.map((n) => (n.id === note.id ? note : n)),
    }));
  }, []);

  const removeNote = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notes: prev.notes.filter((n) => n.id !== id),
    }));
  }, []);

  const addExam = useCallback((exam: Exam) => {
    setState((prev) => ({ ...prev, exams: [exam, ...prev.exams] }));
  }, []);

  const updateExam = useCallback((exam: Exam) => {
    setState((prev) => ({
      ...prev,
      exams: prev.exams.map((e) => (e.id === exam.id ? exam : e)),
    }));
  }, []);

  const removeExam = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      exams: prev.exams.filter((e) => e.id !== id),
    }));
  }, []);

  const addQA = useCallback((qa: QAItem) => {
    setState((prev) => ({ ...prev, qa: [qa, ...prev.qa] }));
  }, []);

  const updateQA = useCallback((qa: QAItem) => {
    setState((prev) => ({
      ...prev,
      qa: prev.qa.map((q) => (q.id === qa.id ? qa : q)),
    }));
  }, []);

  const removeQA = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      qa: prev.qa.filter((q) => q.id !== id),
    }));
  }, []);

  const addChatMessage = useCallback((message: ChatMessage) => {
    setState((prev) => ({
      ...prev,
      globalChat: [...prev.globalChat, message].slice(-200),
    }));
  }, []);

  const addAlert = useCallback((alert: ScheduleAlert) => {
    setState((prev) => ({ ...prev, alerts: [alert, ...prev.alerts] }));
  }, []);

  const removeAlert = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      alerts: prev.alerts.filter((a) => a.id !== id),
    }));
  }, []);

  const addSuggestion = useCallback((suggestion: Suggestion) => {
    setState((prev) => ({ ...prev, suggestions: [suggestion, ...prev.suggestions] }));
  }, []);

  const updateSuggestionVotes = useCallback((id: string, votes: string[]) => {
    setState((prev) => ({
      ...prev,
      suggestions: prev.suggestions.map((s) => (s.id === id ? { ...s, votes } : s)),
    }));
  }, []);

  const addQuickCapture = useCallback((item: QuickCaptureItem) => {
    setQuickCaptureItems((prev) => [item, ...prev]);
  }, []);

  const removeQuickCapture = useCallback((id: string) => {
    setQuickCaptureItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const updateQuickCapture = useCallback((id: string, processed: boolean) => {
    setQuickCaptureItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, processed } : i))
    );
  }, []);

  const toggleFocusMode = useCallback(() => {
    setFocusMode((prev) => {
      const next = !prev;
      document.body.classList.toggle("focus-mode", next);
      localStorage.setItem("studyhub_focus_mode", String(next));
      return next;
    });
  }, []);

  const playSound = useCallback((name: string) => {
    try {
      const audio = new Audio(`/assets/sounds/${name}.mp3`);
      audio.volume = 0.5;
      audio.play().catch(() => {});
    } catch {
      // Ignore sound errors
    }
  }, []);

  useEffect(() => {
    const savedClass = localStorage.getItem("studyhub_active_class");
    if (savedClass && CLASS_LIST.includes(savedClass)) {
      setActiveClassState(savedClass);
    }

    const savedGroup = localStorage.getItem("studyhub_active_group") as "P1" | "P2" | null;
    if (savedGroup && ["P1", "P2"].includes(savedGroup)) {
      setActiveGroupState(savedGroup);
    }

    const savedFocus = localStorage.getItem("studyhub_focus_mode");
    if (savedFocus === "true") {
      setFocusMode(true);
      document.body.classList.add("focus-mode");
    }

    const savedTheme = localStorage.getItem("studyhub-theme");
    if (savedTheme) {
      document.documentElement.setAttribute("data-theme", savedTheme);
    }

    const savedAccent = localStorage.getItem("studyhub-accent");
    if (savedAccent) {
      document.documentElement.setAttribute("data-accent", savedAccent);
    }

    const savedDensity = localStorage.getItem("studyhub-density");
    if (savedDensity) {
      document.documentElement.setAttribute("data-density", savedDensity);
    }
  }, []);

  useEffect(() => {
    loadAllData();
    loadTimetable();
  }, [loadAllData, loadTimetable]);

  return (
    <AppContext.Provider
      value={{
        state,
        currentView,
        activeClass,
        activeSubject,
        activeGroup,
        subjectTab,
        setCurrentView,
        setActiveClass,
        setActiveSubject,
        setActiveGroup,
        setSubjectTab,
        loadAllData,
        loadTimetable,
        addNote,
        updateNote,
        removeNote,
        addExam,
        updateExam,
        removeExam,
        addQA,
        updateQA,
        removeQA,
        addChatMessage,
        addAlert,
        removeAlert,
        addSuggestion,
        updateSuggestionVotes,
        quickCaptureItems,
        setQuickCaptureItems,
        addQuickCapture,
        removeQuickCapture,
        updateQuickCapture,
        focusMode,
        toggleFocusMode,
        playSound,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used within an AppProvider");
  }
  return context;
}