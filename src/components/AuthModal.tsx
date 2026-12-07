import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Card, CardContent } from "./ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./ui/tabs";
import { Alert, AlertDescription } from "./ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { X, Loader2 } from "lucide-react";
import { CLASS_LIST } from "../lib/utils";
import { cn } from "../lib/utils";

interface AuthModalProps {
  onClose: () => void;
}

export default function AuthModal({ onClose }: AuthModalProps) {
  const { login, register } = useAuth();
  const [activeTab, setActiveTab] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [classCode, setClassCode] = useState("T2A");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    if (!email.endsWith("@spselit.cz")) {
      setError("Použij školní email (@spselit.cz)");
      setLoading(false);
      return;
    }

    const result = await login(email, password);
    if (result.success) {
      onClose();
    } else {
      setError(result.error || "Přihlášení selhalo");
    }
    setLoading(false);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    if (!email.endsWith("@spselit.cz")) {
      setError("Použij školní email (@spselit.cz)");
      setLoading(false);
      return;
    }

    if (password.length < 8) {
      setError("Heslo musí mít alespoň 8 znaků");
      setLoading(false);
      return;
    }

    if (!name.trim()) {
      setError("Zadej jméno");
      setLoading(false);
      return;
    }

    const result = await register(email, password, name, classCode);
    if (result.success) {
      onClose();
    } else {
      setError(result.error || "Registrace selhala");
    }
    setLoading(false);
  };

  return (
    <div id="authModal" className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-md animate-scale-in">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-bold text-lg">StudyHub</h3>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="w-5 h-5" />
            </Button>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full mb-6">
            <TabsList className="grid grid-cols-2">
              <TabsTrigger value="login" onClick={() => setError("")}>Přihlášení</TabsTrigger>
              <TabsTrigger value="register" onClick={() => setError("")}>Registrace</TabsTrigger>
            </TabsList>

            <TabsContent value="login">
              <form onSubmit={handleLogin} className="space-y-4">
                {error && (
                  <Alert variant="destructive">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                <Input
                  label="Email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@spselit.cz"
                  required
                  autoComplete="email"
                  disabled={loading}
                />

                <Input
                  label="Heslo"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  autoComplete="current-password"
                  disabled={loading}
                />

                <Button type="submit" className="w-full" loading={loading}>
                  <Loader2 className="w-4 h-4 mr-2" />
                  Přihlásit se
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="register">
              <form onSubmit={handleRegister} className="space-y-4">
                {error && (
                  <Alert variant="destructive">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                <Input
                  label="Email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@spselit.cz"
                  required
                  autoComplete="email"
                  disabled={loading}
                />

                <Input
                  label="Heslo"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min. 8 znaků"
                  required
                  autoComplete="new-password"
                  minLength={8}
                  disabled={loading}
                />

                <Input
                  label="Zobrazované jméno"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Jan Novák"
                  required
                  autoComplete="name"
                  disabled={loading}
                />

                <div>
                  <label className="label-text">Třída</label>
                  <Select value={classCode} onValueChange={setClassCode} disabled={loading}>
                    <SelectTrigger>
                      <SelectValue placeholder="Vyber třídu" />
                    </SelectTrigger>
                    <SelectContent>
                      {CLASS_LIST.map((c) => (
                        <SelectItem key={c} value={c}>{c}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <Button type="submit" className="w-full" loading={loading}>
                  <Loader2 className="w-4 h-4 mr-2" />
                  Založ účet
                </Button>
              </form>
            </TabsContent>
          </Tabs>

          <p className="text-center text-xs text-gray-400 mt-4">
            Používáním StudyHub souhlasíš s
            <a href="#" className="text-primary hover:underline ml-1" onClick={(e) => { e.preventDefault(); window.dispatchEvent(new CustomEvent("show-terms")); }}>
              podmínkami užívání
            </a>
            a
            <a href="#" className="text-primary hover:underline ml-1" onClick={(e) => { e.preventDefault(); window.dispatchEvent(new CustomEvent("show-privacy")); }}>
              zásadami ochrany osobních údajů
            </a>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}