import { useState, useEffect } from "react";
import { useApp } from "../context/AppContext";
import { api } from "../lib/api";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Badge } from "./ui/badge";
import { Input } from "./ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./ui/tabs";
import { ScrollArea } from "./ui/scroll-area";
import { Separator } from "./ui/separator";
import { Alert, AlertDescription } from "./ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "./ui/dropdown-menu";
import { formatDate, formatRelativeTime, isAdmin, CLASS_LIST, SUBJECT_NAMES, getSubjectName, ALERT_KINDS } from "../lib/utils";
import {
  X,
  Users,
  Flag,
  Bell,
  Volume2,
  BarChart3,
  Settings,
  Shield,
  Trash2,
  Edit,
  Mail,
  Search,
  MoreHorizontal,
  CheckCircle,
  XCircle,
  Loader2,
  Send,
  Crown,
} from "lucide-react";
import { cn } from "../lib/utils";

interface AdminModalProps {
  onClose: () => void;
}

const ADMIN_TABS = [
  { id: "users", label: "👥 Uživatelé", icon: Users },
  { id: "reports", label: "🚩 Nahlášení", icon: Flag },
  { id: "alerts", label: "📢 Změny rozvrhu", icon: Bell },
  { id: "soundboard", label: "🔊 Soundboard", icon: Volume2 },
  { id: "stats", label: "📊 Statistiky", icon: BarChart3 },
  { id: "settings", label: "⚙️ Nastavení", icon: Settings },
] as const;

type AdminTab = typeof ADMIN_TABS[number]["id"];

const SOUNDS = [
  { id: "success", name: "Úspěch", emoji: "✅" },
  { id: "error", name: "Chyba", emoji: "❌" },
  { id: "notification", name: "Notifikace", emoji: "🔔" },
  { id: "message", name: "Zpráva", emoji: "💬" },
  { id: "alert", name: "Výstraha", emoji: "🚨" },
  { id: "chaos", name: "Chaos", emoji: "🌪️" },
];

export default function AdminModal({ onClose }: AdminModalProps) {
  const { state, playSound, addAlert } = useApp();
  const [activeTab, setActiveTab] = useState<AdminTab>("users");
  const [users, setUsers] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [newAlert, setNewAlert] = useState({
    class_code: "",
    day: "Po",
    slot: 0,
    kind: "suplovani" as any,
    info: "",
  });
  const [soundboardPlaying, setSoundboardPlaying] = useState<string | null>(null);

  useEffect(() => {
    loadUsers();
    loadReports();
    loadAlerts();
    loadStats();
  }, []);

  const loadUsers = async () => {
    const response = await api.admin.getUsers();
    if (response.ok && response.data) setUsers(response.data);
  };

  const loadReports = async () => {
    const response = await api.reports.list();
    if (response.ok && response.data) setReports(response.data);
  };

  const loadAlerts = async () => {
    const response = await api.alerts.list("");
    if (response.ok && response.data) setAlerts(response.data);
  };

  const loadStats = async () => {
    const response = await api.admin.getStats();
    if (response.ok && response.data) setStats(response.data);
  };

  const handleDeleteUser = async (email: string) => {
    if (!confirm(`Opravdu smazat uživatele ${email}?`)) return;
    const response = await api.admin.deleteUser(email);
    if (response.ok) {
      setUsers(prev => prev.filter(u => u.email !== email));
      playSound("success");
    }
  };

  const handleResolveReport = async (id: string, status: "resolved" | "dismissed") => {
    const response = await api.reports.resolve(id, status);
    if (response.ok) {
      setReports(prev => prev.map(r => r.id === id ? { ...r, status } : r));
      playSound("success");
    }
  };

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAlert.class_code || !newAlert.info) return;

    const response = await api.alerts.create({
      ...newAlert,
      author_email: "admin@spselit.cz",
    });

    if (response.ok && response.data) {
      addAlert(response.data);
      setNewAlert({ ...newAlert, info: "" });
      playSound("success");
    }
  };

  const handleDeleteAlert = async (id: string) => {
    if (!confirm("Smazat tuto změnu rozvrhu?")) return;
    const response = await api.alerts.delete(id);
    if (response.ok) {
      setAlerts(prev => prev.filter(a => a.id !== id));
      playSound("success");
    }
  };

  const playSoundboardSound = (soundId: string) => {
    setSoundboardPlaying(soundId);
    playSound(soundId);
    setTimeout(() => setSoundboardPlaying(null), 1000);
  };

  const broadcastMessage = async () => {
    const message = prompt("Zpráva pro broadcast:");
    if (!message) return;

    const response = await api.admin.broadcastMessage("", message);
    if (response.ok) {
      playSound("success");
    }
  };

  return (
    <div id="adminModal" className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-5xl max-h-[90vh] animate-scale-in flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-white/10">
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5" />
            Administrace StudyHub
          </CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-5 h-5" />
          </Button>
        </div>

        <div className="flex flex-1 overflow-hidden">
          <nav className="w-48 border-r border-white/10 p-3 space-y-1 bg-studyhub-card/50 flex-shrink-0" role="tablist">
            {ADMIN_TABS.map(({ id, label, icon: Icon }) => (
              <Button
                key={id}
                role="tab"
                variant={activeTab === id ? "primary" : "ghost"}
                className="w-full justify-start gap-2 px-3 py-2"
                onClick={() => setActiveTab(id)}
              >
                <Icon className="w-4 h-4" />
                <span className="text-xs">{label}</span>
              </Button>
            ))}
          </nav>

          <div className="flex-1 overflow-y-auto p-4">
            {activeTab === "users" && <UsersPanel users={users} onDelete={handleDeleteUser} loading={loading} />}
            {activeTab === "reports" && <ReportsPanel reports={reports} onResolve={handleResolveReport} />}
            {activeTab === "alerts" && <AlertsPanel alerts={alerts} onDelete={handleDeleteAlert} onCreate={handleCreateAlert} newAlert={newAlert} setNewAlert={setNewAlert} />}
            {activeTab === "soundboard" && <SoundboardPanel onPlay={playSoundboardSound} playing={soundboardPlaying} onBroadcast={broadcastMessage} />}
            {activeTab === "stats" && <StatsPanel stats={stats} />}
            {activeTab === "settings" && <SettingsPanel />}
          </div>
        </div>
      </Card>
    </div>
  );
}

function UsersPanel({ users, onDelete, loading }: any) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Správa uživatelů ({users.length})</CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="max-h-[500px]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10 text-left text-gray-400">
                <th className="p-3">Uživatel</th>
                <th className="p-3">Třída</th>
                <th className="p-3">Role</th>
                <th className="p-3">Aktivita</th>
                <th className="p-3">Registrace</th>
                <th className="p-3">Akce</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user: any) => (
                <tr key={user.email} className="border-b border-white/5">
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      <Avatar className="w-8 h-8">
                        <AvatarFallback>{user.display_name?.charAt(0) || "?"}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium">{user.display_name}</p>
                        <p className="text-xs text-gray-400">{user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="p-3">
                    <Badge variant="outline" className="font-mono">{user.class_code}</Badge>
                  </td>
                  <td className="p-3">
                    <Badge variant={user.role === "admin" ? "primary" : "outline"}>
                      {user.role === "admin" && <Crown className="w-3 h-3 mr-1" />}
                      {user.role}
                    </Badge>
                  </td>
                  <td className="p-3 text-gray-400">
                    {user.notes_count || 0} zápisů, {user.exams_count || 0} testů
                  </td>
                  <td className="p-3 text-gray-400 text-xs">{user.created_at ? formatDate(user.created_at) : "-"}</td>
                  <td className="p-3">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => onDelete(user.email)} className="text-red-400">
                          <Trash2 className="w-4 h-4 mr-2" />
                          Smazat uživatele
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

function ReportsPanel({ reports, onResolve }: any) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Nahlášení obsahu ({reports.length})</CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="max-h-[500px]">
          <div className="space-y-3">
            {reports.length === 0 ? (
              <p className="text-gray-400 text-center py-8">Žádná nahlášení</p>
            ) : (
              reports.map((report: any) => (
                <div key={report.id} className="p-4 bg-white/5 rounded-lg border border-white/10">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant={report.status === "pending" ? "warning" : report.status === "resolved" ? "success" : "outline"}>
                          {report.status}
                        </Badge>
                        <Badge variant="outline">{report.kind}</Badge>
                        <span className="text-xs text-gray-400">{formatRelativeTime(report.created_at)}</span>
                      </div>
                      <p className="text-sm text-gray-300">{report.reason}</p>
                      <p className="text-xs text-gray-400 mt-1">Nahlásil: {report.reporter_email}</p>
                    </div>
                    {report.status === "pending" && (
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => onResolve(report.id, "resolved")}>
                          <CheckCircle className="w-3 h-3 mr-1" />
                          Vyřešit
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => onResolve(report.id, "dismissed")}>
                          <XCircle className="w-3 h-3 mr-1" />
                          Zamítnout
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

function AlertsPanel({ alerts, onDelete, onCreate, newAlert, setNewAlert }: any) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Přidat změnu rozvrhu</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onCreate} className="grid sm:grid-cols-4 gap-3">
            <Select value={newAlert.class_code} onValueChange={v => setNewAlert({ ...newAlert, class_code: v })} placeholder="Třída">
              <SelectTrigger><SelectValue placeholder="Třída" /></SelectTrigger>
              <SelectContent>
                {CLASS_LIST.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={newAlert.day} onValueChange={v => setNewAlert({ ...newAlert, day: v })}>
              <SelectTrigger><SelectValue placeholder="Den" /></SelectTrigger>
              <SelectContent>
                {["Po", "Út", "St", "Čt", "Pá"].map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={newAlert.slot} onValueChange={v => setNewAlert({ ...newAlert, slot: v })}>
              <SelectTrigger><SelectValue placeholder="Hodina" /></SelectTrigger>
              <SelectContent>
                {Array.from({ length: 9 }, (_, i) => <SelectItem key={i} value={i}>{i + 1}. hodina</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={newAlert.kind} onValueChange={v => setNewAlert({ ...newAlert, kind: v })}>
              <SelectTrigger><SelectValue placeholder="Typ" /></SelectTrigger>
              <SelectContent>
                {Object.entries(ALERT_KINDS).map(([k, v]) => (
                  <SelectItem key={k} value={k}><span className="flex items-center gap-2">{v.icon} {v.label}</span></SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              placeholder="Popis změny (suplující učitel, nová místnost...)"
              value={newAlert.info}
              onChange={e => setNewAlert({ ...newAlert, info: e.target.value })}
              className="sm:col-span-4"
            />
            <Button type="submit" className="sm:col-span-4">
              <Bell className="w-4 h-4 mr-2" />
              Přidat změnu
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Existující změny ({alerts.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <ScrollArea className="max-h-[400px]">
            <div className="space-y-2">
              {alerts.length === 0 ? (
                <p className="text-gray-400 text-center py-8">Žádné změny</p>
              ) : (
                alerts.map((alert: any) => (
                  <div key={alert.id} className="flex items-center justify-between p-3 bg-white/5 rounded-lg border border-white/10">
                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className={ALERT_KINDS[alert.kind as keyof typeof ALERT_KINDS]?.color}>
                        {ALERT_KINDS[alert.kind as keyof typeof ALERT_KINDS]?.icon} {ALERT_KINDS[alert.kind as keyof typeof ALERT_KINDS]?.label}
                      </Badge>
                      <div>
                        <p className="font-medium text-sm">{alert.class_code} • {alert.day} • {alert.slot + 1}. hodina</p>
                        <p className="text-xs text-gray-400">{alert.info}</p>
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => onDelete(alert.id)} className="text-red-400">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}

function SoundboardPanel({ onPlay, playing, onBroadcast }: any) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Volume2 className="w-5 h-5" />
            Soundboard
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {SOUNDS.map((sound) => (
              <Button
                key={sound.id}
                variant={playing === sound.id ? "primary" : "outline"}
                className="h-16 flex flex-col gap-1"
                onClick={() => onPlay(sound.id)}
                disabled={playing !== null}
              >
                <span className="text-2xl">{sound.emoji}</span>
                <span className="text-xs">{sound.name}</span>
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Send className="w-5 h-5" />
            Admin Broadcast
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-400 text-sm mb-3">Pošli zprávu do chatu všech tříd (zobrazí se jako systémová zpráva)</p>
          <Button onClick={onBroadcast} variant="primary">
            <Send className="w-4 h-4 mr-2" />
            Odeslat broadcast
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function StatsPanel({ stats }: any) {
  if (!stats) return <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin" /></div>;

  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
      <StatCard icon={<Users className="w-5 h-5" />} value={stats.users} label="Uživatelů" />
      <StatCard icon={<FileText className="w-5 h-5" />} value={stats.notes} label="Zápisů" />
      <StatCard icon={<Clock className="w-5 h-5" />} value={stats.exams} label="Testů" />
      <StatCard icon={<HelpCircle className="w-5 h-5" />} value={stats.qa} label="Dotazů" />
      <StatCard icon={<MessageSquare className="w-5 h-5" />} value={stats.chat_messages} label="Zpráv v chatu" />
      <StatCard icon={<Lightbulb className="w-5 h-5" />} value={stats.suggestions} label="Návrhů" />
    </div>
  );
}

function SettingsPanel() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Nastavení aplikace</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-gray-400">Zde by byla konfigurace aplikace (Gemini API klíč, feature flags, atd.)</p>
      </CardContent>
    </Card>
  );
}

function StatCard({ icon, value, label }: { icon: React.ReactNode; value: number; label: string }) {
  return (
    <Card>
      <CardContent className="p-6 text-center">
        <div className="w-12 h-12 mx-auto mb-2 rounded-xl bg-primary/20 flex items-center justify-center text-primary">
          {icon}
        </div>
        <p className="text-3xl font-bold">{value}</p>
        <p className="text-xs text-gray-400">{label}</p>
      </CardContent>
    </Card>
  );
}