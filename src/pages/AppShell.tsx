import { useState, useEffect, useRef } from "react";
import { useAuth } from "../context/AuthContext";
import { useApp } from "../context/AppContext";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "../components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "../components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTrigger } from "../components/ui/sheet";
import { Badge } from "../components/ui/badge";
import { Separator } from "../components/ui/separator";
import { ScrollArea } from "../components/ui/scroll-area";
import { Toaster } from "../components/ui/toaster";
import {
  Home,
  Info,
  Search,
  BookOpen,
  Users,
  Calendar,
  Target,
  Plus,
  User,
  Settings,
  Shield,
  LogOut,
  ChevronDown,
  Menu,
  X,
  Bell,
  Lightbulb,
  Zap,
  MessageSquare,
  Moon,
  Sun,
  Monitor,
  Layout,
  Palette,
  Hash,
} from "lucide-react";
import { CLASS_LIST, SUBJECT_NAMES, getSubjectName, getSubjectColor, isAdmin } from "../lib/utils";
import AuthModal from "../components/AuthModal";
import HomeView from "../components/HomeView";
import InfoView from "../components/InfoView";
import GlobalSearchView from "../components/GlobalSearchView";
import SubjectContentView from "../components/SubjectContentView";
import GlobalChatSidebar from "../components/GlobalChatSidebar";
import ProfileModal from "../components/ProfileModal";
import TimetableModal from "../components/TimetableModal";
import AdminModal from "../components/AdminModal";
import SettingsModal from "../components/SettingsModal";
import DonateModal from "../components/DonateModal";
import ChangelogModal from "../components/ChangelogModal";
import ImageLightbox from "../components/ImageLightbox";
import PrivacyModal from "../components/PrivacyModal";
import TermsModal from "../components/TermsModal";
import SuggestionsModal from "../components/SuggestionsModal";
import QuickCaptureSubjectModal from "../components/QuickCaptureSubjectModal";
import QuickCaptureExamModal from "../components/QuickCaptureExamModal";
import PreferencesModal from "../components/PreferencesModal";
import AIContextPanel from "../components/AIContextPanel";
import { cn } from "../lib/utils";

export default function AppShell() {
  const { user, logout } = useAuth();
  const {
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
    focusMode,
    toggleFocusMode,
    quickCaptureItems,
  } = useApp();

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  [showTimetableModal, setShowTimetableModal] = useState(false);
  [showAdminModal, setShowAdminModal] = useState(false);
  [showSettingsModal, setShowSettingsModal] = useState(false);
  [showDonateModal, setShowDonateModal] = useState(false);
  [showChangelogModal, setShowChangelogModal] = useState(false);
  [showPrivacyModal, setShowPrivacyModal] = useState(false);
  [showTermsModal, setShowTermsModal] = useState(false);
  [showSuggestionsModal, setShowSuggestionsModal] = useState(false);
  [showQuickCaptureSubjectModal, setShowQuickCaptureSubjectModal] = useState(false);
  [showQuickCaptureExamModal, setShowQuickCaptureExamModal] = useState(false);
  [showPreferencesModal, setShowPreferencesModal] = useState(false);
  [mobileChatOpen, setMobileChatOpen] = useState(false);
  [subjectsDropdownOpen, setSubjectsDropdownOpen] = useState(false);
  [classesDropdownOpen, setClassesDropdownOpen] = useState(false);
  [lightboxImage, setLightboxImage] = useState<string | null>(null);

  const chatSidebarRef = useRef<HTMLAsideElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key === "f") {
        e.preventDefault();
        toggleFocusMode();
      }
      if (e.altKey && e.key === "n") {
        e.preventDefault();
        setShowQuickCaptureSubjectModal(true);
      }
      if (e.key === "Escape") {
        setShowAuthModal(false);
        setShowProfileModal(false);
        setShowTimetableModal(false);
        setShowAdminModal(false);
        setShowSettingsModal(false);
        setShowDonateModal(false);
        setShowChangelogModal(false);
        setShowPrivacyModal(false);
        setShowTermsModal(false);
        setShowSuggestionsModal(false);
        setShowQuickCaptureSubjectModal(false);
        setShowQuickCaptureExamModal(false);
        setShowPreferencesModal(false);
        setLightboxImage(null);
        setMobileChatOpen(false);
        setSubjectsDropdownOpen(false);
        setClassesDropdownOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleFocusMode]);

  const handleLogout = async () => {
    await logout();
    setShowAuthModal(false);
  };

  const openImageLightbox = (src: string) => {
    setLightboxImage(src);
  };

  const currentUserInitials = user?.display_name ? user.display_name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2) : "?";

  return (
    <div className="min-h-screen bg-studyhub-bg flex flex-col">
      {showAuthModal && <AuthModal onClose={() => setShowAuthModal(false)} />}
      {showProfileModal && <ProfileModal onClose={() => setShowProfileModal(false)} />}
      {showTimetableModal && <TimetableModal onClose={() => setShowTimetableModal(false)} />}
      {showAdminModal && <AdminModal onClose={() => setShowAdminModal(false)} />}
      {showSettingsModal && <SettingsModal onClose={() => setShowSettingsModal(false)} />}
      {showDonateModal && <DonateModal onClose={() => setShowDonateModal(false)} />}
      {showChangelogModal && <ChangelogModal onClose={() => setShowChangelogModal(false)} />}
      {showPrivacyModal && <PrivacyModal onClose={() => setShowPrivacyModal(false)} />}
      {showTermsModal && <TermsModal onClose={() => setShowTermsModal(false)} />}
      {showSuggestionsModal && <SuggestionsModal onClose={() => setShowSuggestionsModal(false)} />}
      {showQuickCaptureSubjectModal && <QuickCaptureSubjectModal onClose={() => setShowQuickCaptureSubjectModal(false)} />}
      {showQuickCaptureExamModal && <QuickCaptureExamModal onClose={() => setShowQuickCaptureExamModal(false)} />}
      {showPreferencesModal && <PreferencesModal onClose={() => setShowPreferencesModal(false)} />}
      {lightboxImage && <ImageLightbox src={lightboxImage} onClose={() => setLightboxImage(null)} />}
      <AIContextPanel />

      <div id="appShell" className="flex flex-col min-h-screen">
        <header className="app-topbar fixed top-0 left-0 right-0 z-40 bg-studyhub-bg/80 backdrop-blur-xl border-b border-white/10">
          <div className="max-w-5xl mx-auto px-4">
            <div className="flex items-center justify-between h-14 lg:h-16">
              <div className="flex items-center gap-4 lg:gap-6">
                <Button
                  variant="ghost"
                  size="icon"
                  className="lg:hidden"
                  onClick={() => setMobileChatOpen(true)}
                  aria-label="Otevřít chat"
                >
                  <MessageSquare className="w-5 h-5" />
                </Button>

                <Button
                  variant="ghost"
                  size="icon"
                  className="hidden lg:flex"
                  onClick={() => setCurrentView("home")}
                  aria-label="StudyHub - Domů"
                >
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-red-500 to-red-600 flex items-center justify-center">
                    <Zap className="w-5 h-5 text-white" />
                  </div>
                </Button>

                <nav className="flex items-center gap-1 hidden md:flex" role="navigation" aria-label="Hlavní navigace">
                  <NavButton
                    active={currentView === "home"}
                    onClick={() => setCurrentView("home")}
                  >
                    <Home className="w-4 h-4" />
                    <span className="hidden sm:inline">Home</span>
                  </NavButton>
                  <NavButton
                    active={currentView === "info"}
                    onClick={() => setCurrentView("info")}
                  >
                    <Info className="w-4 h-4" />
                    <span className="hidden sm:inline">Informace</span>
                  </NavButton>
                  <NavButton
                    active={currentView === "search"}
                    onClick={() => setCurrentView("search")}
                  >
                    <Search className="w-4 h-4" />
                    <span className="hidden sm:inline">Hledat</span>
                  </NavButton>
                </nav>

                <div className="hidden lg:flex items-center gap-1">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        className="gap-1 px-3 py-2"
                        aria-label="Vybrat předmět"
                      >
                        <BookOpen className="w-4 h-4" />
                        <span className="hidden sm:inline">Předměty</span>
                        <ChevronDown className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-56">
                      <div className="grid grid-cols-2 gap-1 p-1">
                        {Object.entries(SUBJECT_NAMES).map(([code, name]) => (
                          <DropdownMenuItem
                            key={code}
                            onClick={() => {
                              setActiveSubject(code);
                              setCurrentView("subject");
                              setSubjectsDropdownOpen(false);
                            }}
                            className={cn(
                              "flex items-center gap-2 px-2 py-1.5",
                              activeSubject === code && "bg-primary/10 text-primary"
                            )}
                          >
                            <Badge variant="outline" className={getSubjectColor(code)}>
                              {code}
                            </Badge>
                            <span className="text-sm truncate">{name}</span>
                          </DropdownMenuItem>
                        ))}
                      </div>
                    </DropdownMenuContent>
                  </DropdownMenu>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        className="gap-1 px-3 py-2"
                        aria-label="Vybrat třídu"
                      >
                        <Users className="w-4 h-4" />
                        <span className="hidden sm:inline">Třídy</span>
                        <span className="hidden sm:inline px-2 py-0.5 rounded-full bg-primary/20 text-primary text-xs font-mono">
                          {activeClass}
                        </span>
                        <ChevronDown className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-40">
                      {CLASS_LIST.map((classCode) => (
                        <DropdownMenuItem
                          key={classCode}
                          onClick={() => {
                            setActiveClass(classCode);
                            setClassesDropdownOpen(false);
                          }}
                          className={cn(
                            "flex items-center justify-between px-2 py-1.5",
                            activeClass === classCode && "bg-primary/10 text-primary"
                          )}
                        >
                          <span className="font-mono text-sm">{classCode}</span>
                          {activeClass === classCode && <Check className="w-4 h-4 text-primary" />}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>

                  <NavButton
                    onClick={() => setShowTimetableModal(true)}
                  >
                    <Calendar className="w-4 h-4" />
                    <span className="hidden sm:inline">Rozvrh</span>
                  </NavButton>

                  <NavButton
                    variant={currentView === "suggestions" ? "primary" : "ghost"}
                    onClick={() => setShowSuggestionsModal(true)}
                    className="relative"
                  >
                    <Lightbulb className="w-4 h-4" />
                    <span className="hidden sm:inline">Návrhy</span>
                  </NavButton>
                </div>
              </div>

              <div className="flex items-center gap-3 lg:gap-4">
                <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs text-gray-400">
                  <span className={`w-2 h-2 rounded-full ${focusMode ? "bg-emerald-400" : "bg-gray-500"}`} />
                  <span id="appViewLabel" className="capitalize">{currentView}</span>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant={focusMode ? "primary" : "ghost"}
                    size="icon"
                    onClick={toggleFocusMode}
                    aria-label={focusMode ? "Vypnout Focus Mode (Alt+F)" : "Zapnout Focus Mode (Alt+F)"}
                    className="relative"
                  >
                    <Target className="w-5 h-5" />
                    {focusMode && (
                      <span className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-400 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                        ON
                      </span>
                    )}
                  </Button>

                  <div className="hidden lg:block relative">
                    <Input
                      id="quickCaptureInput"
                      placeholder="Rychlá poznámka... (Alt+N)"
                      className="w-[200px] bg-white/5 border-white/10 text-sm"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && e.currentTarget.value.trim()) {
                          // Quick capture logic here
                        }
                      }}
                    />
                    <Button variant="ghost" size="icon" className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white">
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="relative" aria-label="Uživatelské menu">
                        <Avatar className="h-8 w-8">
                          <AvatarImage src={user?.avatar_url} alt={user?.display_name || ""} />
                          <AvatarFallback className="text-xs font-bold">{currentUserInitials}</AvatarFallback>
                        </Avatar>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                      <DropdownMenuItem onClick={() => setShowProfileModal(true)}>
                        <User className="w-4 h-4 mr-2" />
                        Profil
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setShowPreferencesModal(true)}>
                        <Settings className="w-4 h-4 mr-2" />
                        Vzhled a nastavení
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      {isAdmin(user?.email || "") && (
                        <DropdownMenuItem onClick={() => setShowAdminModal(true)} className="text-primary">
                          <Shield className="w-4 h-4 mr-2" />
                          Administrace
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={handleLogout} className="text-red-400">
                        <LogOut className="w-4 h-4 mr-2" />
                        Odhlásit se
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            </div>
          </div>
        </header>

        <div id="appWorkspace" className="flex flex-col lg:flex-row flex-1 min-h-0 pt-14 lg:pt-16">
          <main className="flex-1 p-4 lg:p-6 max-w-5xl mx-auto w-full space-y-4 overflow-x-hidden">
            {currentView === "home" && <HomeView />}
            {currentView === "info" && <InfoView />}
            {currentView === "search" && <GlobalSearchView />}
            {currentView === "subject" && <SubjectContentView />}
          </main>

          <aside
            id="globalChatSidebar"
            ref={chatSidebarRef}
            className={cn(
              "fixed inset-y-0 right-0 z-40 w-80 bg-studyhub-card border-l border-white/10 flex flex-col transform transition-transform duration-200 lg:translate-x-0 lg:static lg:h-screen lg:sticky lg:top-0 shrink-0",
              mobileChatOpen ? "translate-x-0" : "lg:translate-x-0 translate-x-full"
            )}
          >
            <GlobalChatSidebar />
          </aside>
        </div>

        <Button
          id="mobileChatToggle"
          onClick={() => setMobileChatOpen(true)}
          className="hidden lg:hidden fixed bottom-4 right-4 z-30 bg-primary hover:bg-primary/90 text-white font-bold px-4 py-3 rounded-full shadow-2xl"
          aria-label="Otevřít chat"
        >
          <MessageSquare className="w-5 h-5" />
        </Button>

        <footer className="app-copyright border-t border-white/10 px-4 py-4 text-center text-xs text-gray-500">
          <p>StudyHub v2.0 — Vytvořeno pro studenty SPŠ Elit</p>
          <div className="flex justify-center gap-4 mt-2">
            <a href="#" onClick={(e) => { e.preventDefault(); setShowPrivacyModal(true); }} className="hover:text-white transition-colors">Zásady ochrany osobních údajů</a>
            <a href="#" onClick={(e) => { e.preventDefault(); setShowTermsModal(true); }} className="hover:text-white transition-colors">Podmínky užívání</a>
          </div>
        </footer>
      </div>

      <Sheet open={mobileChatOpen} onOpenChange={setMobileChatOpen}>
        <SheetContent side="right" className="w-80 p-0">
          <GlobalChatSidebar />
        </SheetContent>
      </Sheet>
    </div>
  );
}

function NavButton({
  active = false,
  onClick,
  children,
  variant = "ghost",
  className,
}: {
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
  variant?: "ghost" | "primary";
  className?: string;
}) {
  return (
    <Button
      variant={active ? "primary" : variant}
      size="sm"
      onClick={onClick}
      className={cn("gap-1 px-3 py-2 h-9", className)}
    >
      {children}
    </Button>
  );
}

function Check({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}