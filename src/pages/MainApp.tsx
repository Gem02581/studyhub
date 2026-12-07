import { useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useApp } from "../context/AppContext";
import LandingPage from "./LandingPage";
import AppShell from "./AppShell";

function MainApp() {
  const { isLoading, user } = useAuth();
  const { loadAllData, loadTimetable } = useApp();

  useEffect(() => {
    if (user) {
      loadAllData();
      loadTimetable();
    }
  }, [user, loadAllData, loadTimetable]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-studyhub-bg">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-gray-400">Načítání StudyHub...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LandingPage />;
  }

  return <AppShell />;
}

export default MainApp;