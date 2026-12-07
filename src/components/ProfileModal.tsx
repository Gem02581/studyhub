import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useApp } from "../context/AppContext";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Badge } from "./ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Separator } from "./ui/separator";
import { Alert, AlertDescription } from "./ui/alert";
import { formatDate, getSubjectName, isAdmin } from "../lib/utils";
import {
  X,
  Edit,
  Save,
  Download,
  Trash2,
  Award,
  Lock,
  Upload,
  Loader2,
} from "lucide-react";
import { cn } from "../lib/utils";

interface ProfileModalProps {
  onClose: () => void;
}

const ACHIEVEMENTS = [
  { id: "first_note", name: "První zápis", description: "Vytvořil jsi svůj první zápis", icon: "📝" },
  { id: "ten_notes", name: "Poznámkář", description: "10 zápisů v jednom předmětu", icon: "📚" },
  { id: "first_exam", name: "Testovací král", description: "Přidal jsi první test", icon: "📅" },
  { id: "chat_active", name: "Komunikátor", description: "50 zpráv v chatu", icon: "💬" },
  { id: "helper", name: "Pomocník", description: "Odpověděl jsi na 10 dotazů v poradně", icon: "🤝" },
  { id: "ai_user", name: "AI Entuziasta", description: "Použil jsi AI asistent 5krát", icon: "🤖" },
  { id: "streak_7", name: "Týdenní streak", description: "7 dnů po sobě aktivní", icon: "🔥" },
  { id: "admin", name: "Admin", description: "Správce systému", icon: "🛡️" },
];

export default function ProfileModal({ onClose }: ProfileModalProps) {
  const { user, updateProfile, exportData, requestAccountDeletion } = useAuth();
  const { state, playSound } = useApp();

  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState({
    display_name: user?.display_name || "",
    bio: user?.bio || "",
    avatar_url: user?.avatar_url || "",
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const userNotes = state.notes.filter(n => n.author_email === user?.email && !n.deleted_at).length;
  const userExams = state.exams.filter(e => e.author_email === user?.email && !e.deleted_at).length;
  const userQA = state.qa.filter(q => q.author_email === user?.email && !q.deleted_at).length;
  const userLikes = state.notes.filter(n => n.likes_count && n.likes_count > 0).length;

  const earnedBadges = ACHIEVEMENTS.filter(a => checkBadge(a.id));
  const lockedBadges = ACHIEVEMENTS.filter(a => !checkBadge(a.id));

  function checkBadge(id: string): boolean {
    switch (id) {
      case "first_note": return userNotes >= 1;
      case "ten_notes": return userNotes >= 10;
      case "first_exam": return userExams >= 1;
      case "chat_active": return state.globalChat.filter(m => m.author_email === user?.email).length >= 50;
      case "helper": return userQA >= 10;
      case "ai_user": return true; // Would track AI usage
      case "streak_7": return false; // Would track streak
      case "admin": return isAdmin(user?.email || "");
      default: return false;
    }
  }

  const handleSave = async () => {
    setSaving(true);
    setError("");

    const result = await updateProfile(formData);
    if (result.success) {
      setEditing(false);
      playSound("success");
    } else {
      setError(result.error || "Uložení selhalo");
    }
    setSaving(false);
  };

  const handleExport = async () => {
    await exportData();
    playSound("success");
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    const result = await requestAccountDeletion("request");
    if (result.success) {
      setShowDeleteConfirm(false);
      onClose();
    } else {
      setError(result.error || "Žádost o smazání selhala");
    }
    setDeleting(false);
  };

  return (
    <div id="profileModal" className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-2xl max-h-[90vh] animate-scale-in flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-white/10">
          <CardTitle className="text-lg flex items-center gap-2">
            <Award className="w-5 h-5" />
            Profil studenta
          </CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-5 h-5" />
          </Button>
        </div>

        <div className="overflow-y-auto flex-1 p-4 space-y-6">
          {/* Profile Header */}
          <Card id="profileHeaderCard" className="p-4">
            <div className="flex items-center gap-4">
              <Avatar className="w-20 h-20">
                <AvatarImage src={formData.avatar_url} alt={formData.display_name} />
                <AvatarFallback className="text-2xl font-bold">
                  {formData.display_name?.charAt(0) || "?"}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1">
                {editing ? (
                  <Input
                    value={formData.display_name}
                    onChange={(e) => setFormData(prev => ({ ...prev, display_name: e.target.value }))}
                    placeholder="Jméno"
                    className="text-xl font-bold bg-transparent border-none p-0"
                  />
                ) : (
                  <h3 className="text-xl font-bold">{formData.display_name || "Bez jména"}</h3>
                )}
                <div className="flex items-center gap-3 mt-1 text-sm text-gray-400">
                  <Badge variant="outline" className={cn("font-mono", user?.role === "admin" && "bg-primary/20 text-primary border-primary/30")}>
                    {user?.class_code || "T2A"}
                  </Badge>
                  <Badge variant="outline">{user?.role || "student"}</Badge>
                  {user?.email && <span>{user.email}</span>}
                </div>
              </div>
              {editing ? (
                <Button variant="outline" onClick={() => setEditing(false)}>Zrušit</Button>
              ) : (
                <Button variant="outline" onClick={() => setEditing(true)}>
                  <Edit className="w-4 h-4 mr-2" />
                  Upravit
                </Button>
              )}
            </div>

            {!editing && formData.bio && (
              <p className="mt-4 text-gray-300">{formData.bio}</p>
            )}

            {editing && (
              <div className="mt-4 space-y-3">
                <Textarea
                  label="Bio"
                  value={formData.bio}
                  onChange={(e) => setFormData(prev => ({ ...prev, bio: e.target.value }))}
                  placeholder="Něco o sobě..."
                  rows={3}
                />
                <Input
                  label="Avatar URL"
                  value={formData.avatar_url}
                  onChange={(e) => setFormData(prev => ({ ...prev, avatar_url: e.target.value }))}
                  placeholder="https://example.com/avatar.png"
                />
              </div>
            )}
          </Card>

          {/* Stats */}
          <div className="grid grid-cols-4 gap-3">
            <StatCard icon={<Upload className="w-5 h-5" />} value={userNotes} label="Zápisů" />
            <StatCard icon={<Award className="w-5 h-5" />} value={userExams} label="Testů" />
            <StatCard icon={<MessageSquare className="w-5 h-5" />} value={userQA} label="Dotazů" />
            <StatCard icon={<ThumbsUp className="w-5 h-5" />} value={userLikes} label="Lajků" />
          </div>

          {/* Badges */}
          <div>
            <h4 className="font-bold mb-3 flex items-center gap-2">
              <Award className="w-5 h-5" />
              Získané odznaky ({earnedBadges.length}/{ACHIEVEMENTS.length})
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {ACHIEVEMENTS.map((badge) => (
                <BadgeCard
                  key={badge.id}
                  badge={badge}
                  earned={checkBadge(badge.id)}
                />
              ))}
            </div>
          </div>

          {/* Uploads */}
          <div>
            <h4 className="font-bold mb-3 flex items-center gap-2">
              <Upload className="w-5 h-5" />
              Nahrané materiály
            </h4>
            <div className="space-y-2">
              {state.notes
                .filter(n => n.author_email === user?.email && !n.deleted_at)
                .slice(0, 10)
                .map((note) => (
                  <div key={note.id} className="flex items-center justify-between p-3 bg-white/5 rounded-lg border border-white/10">
                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className={getSubjectColor(note.subject)}>
                        {note.subject}
                      </Badge>
                      <div>
                        <p className="font-medium truncate max-w-[200px]">{note.title}</p>
                        <p className="text-xs text-gray-400">{formatDate(note.created_at)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              {state.notes.filter(n => n.author_email === user?.email).length === 0 && (
                <p className="text-gray-400 text-center py-4">Žádné nahrané materiály</p>
              )}
            </div>
          </div>

          {/* Privacy & GDPR */}
          <Card id="profilePrivacyBlock" className="border-red-500/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-red-400">
                <Shield className="w-5 h-5" />
                Soukromí a moje data
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-gray-400">
                Máš plnou kontrolu nad svými daty. Můžeš si je stáhnout nebo požádat o trvalé smazání účtu.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={handleExport}>
                  <Download className="w-4 h-4 mr-2" />
                  Stáhnout moje data (JSON)
                </Button>
                <Button
                  variant="outline"
                  className="border-red-500/30 text-red-400 hover:bg-red-500/10"
                  onClick={() => setShowDeleteConfirm(true)}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Smazat můj účet
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {editing && (
          <div className="p-4 border-t border-white/10 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditing(false)}>Zrušit</Button>
            <Button onClick={handleSave} loading={saving}>
              <Save className="w-4 h-4 mr-2" />
              Uložit
            </Button>
          </div>
        )}
      </Card>

      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md animate-scale-in border-red-500/30">
            <CardContent className="p-6 text-center">
              <Trash2 className="w-12 h-12 mx-auto mb-4 text-red-400" />
              <h3 className="text-xl font-bold mb-2">Opravdu chceš smazat účet?</h3>
              <p className="text-gray-400 mb-6">
                Toto je nevratná akce. Všechna tvá data (zápisy, testy, zprávy, chat) budou trvale smazána po 30 dnech.
                Máš 30 dnů na zrušení žádosti.
              </p>
              <div className="flex gap-3 justify-center">
                <Button variant="outline" onClick={() => setShowDeleteConfirm(false)}>Zrušit</Button>
                <Button variant="destructive" onClick={handleDeleteAccount} loading={deleting}>
                  Ano, smazat účet
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function StatCard({ icon, value, label }: { icon: React.ReactNode; value: number; label: string }) {
  return (
    <div className="bg-white/5 rounded-xl p-4 border border-white/10 text-center">
      <div className="w-10 h-10 mx-auto mb-2 rounded-lg bg-primary/20 flex items-center justify-center text-primary">
        {icon}
      </div>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs text-gray-400">{label}</p>
    </div>
  );
}

function BadgeCard({ badge, earned }: { badge: any; earned: boolean }) {
  return (
    <div className={cn(
      "p-3 rounded-xl border text-center transition-colors",
      earned
        ? "bg-primary/10 border-primary/30"
        : "bg-white/5 border-white/10 opacity-50"
    )}>
      <span className="text-2xl mb-1 block">{badge.icon}</span>
      <p className="font-bold text-sm">{badge.name}</p>
      <p className="text-xs text-gray-400">{badge.description}</p>
      {!earned && <Lock className="w-4 h-4 mx-auto mt-1 text-gray-500" />}
    </div>
  );
}

// Need to import MessageSquare and ThumbsUp
import { MessageSquare, ThumbsUp } from "lucide-react";