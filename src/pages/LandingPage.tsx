import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Card, CardContent } from "../components/ui/card";
import { Separator } from "../components/ui/separator";
import { Alert, AlertDescription } from "../components/ui/alert";
import { BookOpen, MessageSquare, Calendar, ArrowRight, CheckCircle, Users, Zap } from "lucide-react";
import { cn } from "../lib/utils";

export default function LandingPage() {
  const { login, register } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [classCode, setClassCode] = useState("T2A");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const CLASS_LIST = [
    "T1A", "T1B", "T2A", "T2B", "T3A", "T3B", "T4A", "T4B",
    "S1E", "S2E", "S3E", "S4E"
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    if (!email.endsWith("@spselit.cz")) {
      setError("Použij školní email (@spselit.cz)");
      setLoading(false);
      return;
    }

    if (isLogin) {
      const result = await login(email, password);
      if (!result.success) setError(result.error || "Přihlášení selhalo");
    } else {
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
      if (!result.success) setError(result.error || "Registrace selhala");
    }

    setLoading(false);
  };

  return (
    <div id="landingPage" className="min-h-screen flex flex-col">
      <header className="fixed top-0 left-0 right-0 z-40 bg-studyhub-bg/80 backdrop-blur-xl border-b border-white/10">
        <nav className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-red-500 to-red-600 flex items-center justify-center">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-xl">StudyHub</span>
          </div>
          <div className="flex items-center gap-4">
            <Button variant="ghost" onClick={() => setIsLogin(true)}>Přihlásit se</Button>
            <Button variant="primary" onClick={() => setIsLogin(false)}>Založ účet</Button>
          </div>
        </nav>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-20">
        <div className="w-full max-w-md">
          <Card className="animate-slide-up">
            <CardContent className="p-6 sm:p-8">
              <div className="text-center mb-6">
                <h1 className="text-3xl font-bold tracking-tight">Vítej ve StudyHub</h1>
                <p className="text-gray-400 mt-2">Twój prostor pro učení. Zápisy, testy, rozvrh, třídní chat a AI asistent.</p>
              </div>

              {error && (
                <Alert variant="destructive" className="mb-4">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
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
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  disabled={loading}
                />

                {!isLogin && (
                  <>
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
                      <select
                        value={classCode}
                        onChange={(e) => setClassCode(e.target.value)}
                        className="input-field w-full"
                        disabled={loading}
                      >
                        {CLASS_LIST.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                <Button type="submit" className="w-full" size="lg" loading={loading}>
                  {isLogin ? "Přihlásit se" : "Založ účet"}
                </Button>
              </form>

              <Separator className="my-6" />
              <p className="text-center text-sm text-gray-400">
                {isLogin ? "Nemáš účet? " : "Už máš účet? "}
                <button
                  type="button"
                  onClick={() => {
                    setIsLogin(!isLogin);
                    setError("");
                  }}
                  className="text-primary hover:underline font-medium"
                >
                  {isLogin ? "Založ účet" : "Přihlásit se"}
                </button>
              </p>
            </CardContent>
          </Card>
        </div>
      </main>

      <section className="px-4 py-20 bg-studyhub-card/30 border-t border-white/10">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl font-bold text-center mb-12">Proč StudyHub?</h2>
          <div className="grid md:grid-cols-3 gap-6">
            <FeatureCard
              icon={<BookOpen className="w-6 h-6" />}
              title="Všechny materiály na jednom místě"
              description="Zápisy z přednášek, cvičení, laboratoří. Organizované podle předmětů a tříd. Fulltextové vyhledávání i v obrázcích."
            />
            <FeatureCard
              icon={<Calendar className="w-6 h-6" />}
              title="Rozvrh v reálném čase"
              description="Přímá integrace s Bakaláři. Suplování, změny učeben, odpadlé hodiny. Offline záloha pro případ výpadku."
            />
            <FeatureCard
              icon={<MessageSquare className="w-6 h-6" />}
              title="Třídní chat a spolupráce"
              description="Komunikuj se svou třídou v reálném čase. Poradna s dotazy a odpověďmi. AI asistent pro vysvětlení a generování taháků."
            />
          </div>
        </div>
      </section>

      <footer className="px-4 py-8 border-t border-white/10 text-center text-sm text-gray-500">
        <p>StudyHub v2.0 — Vytvořeno pro studenty SPŠ Elit</p>
      </footer>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <Card className="h-full animate-slide-up">
      <CardContent className="p-6">
        <div className="w-12 h-12 rounded-xl bg-primary/20 flex items-center justify-center text-primary mb-4">
          {icon}
        </div>
        <h3 className="font-bold text-lg mb-2">{title}</h3>
        <p className="text-gray-400 text-sm">{description}</p>
      </CardContent>
    </Card>
  );
}