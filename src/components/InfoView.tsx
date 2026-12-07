import { Card, CardContent } from "./ui/card";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Separator } from "./ui/separator";
import { BookOpen, MessageSquare, Calendar, Users, Zap, Shield, ArrowRight } from "lucide-react";

export default function InfoView() {
  return (
    <div className="space-y-4 animate-slide-up">
      <section className="bg-cardbg border border-white/10 rounded-2xl p-6 md:p-8 text-center">
        <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center">
          <Zap className="w-8 h-8 text-white" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight mb-2">Vítej ve StudyHub</h1>
        <p className="text-gray-400 text-lg max-w-2xl mx-auto">
          Všechny tvoje studijní materiály, rozvrh, testy a týmová komunikace na jednom místě.
          Rychlé, offline-first a plně pod tvou kontrolou.
        </p>
      </section>

      <section className="bg-cardbg border border-white/10 rounded-2xl p-6">
        <h2 className="text-xl font-bold mb-4">Rychlý přehled funkcí</h2>
        <div className="grid md:grid-cols-3 gap-4">
          <InfoCard
            icon={<BookOpen className="w-6 h-6" />}
            title="Materiály & Zápisy"
            description="Organizuj zápisy podle předmětů a typů. Fulltextové vyhledávání i v obrázcích (OCR). AI taháky z vybraných poznámek."
            features={["Přednášky, cvičení, lab", "Obrázky + OCR", "AI vysvětlení", "Generování taháků"]}
          />
          <InfoCard
            icon={<Calendar className="w-6 h-6" />}
            title="Rozvrh & Testy"
            description="Přímá integrace s Bakaláři. Suplování, změny učeben, odpadlé hodiny. Offline záloha. Export do kalendáře (.ics)."
            features={["Bakaláři proxy", "Suplování v reálném čase", "Export .ics", "Připomínky testů"]}
          />
          <InfoCard
            icon={<MessageSquare className="w-6 h-6" />}
            title="Třídní chat & Poradna"
            description="Komunikuj se svou třídou v reálném čase. Poradna s dotazy a odpověďmi. Admin impersonace pro oznámení."
            features={["Realtime chat", "Q&A poradna", "Admin broadcast", "Zvukové notifikace"]}
          />
        </div>
      </section>

      <section className="bg-cardbg border border-white/10 rounded-2xl p-6">
        <h2 className="text-xl font-bold mb-4">Jak začít</h2>
        <div className="space-y-3">
          <StepItem number="1" title="Vyber předmět" description="V horním menu vyber Předměty a klikni na libovolný pro přístup k materiálům." />
          <StepItem number="2" title="Přidej první zápis" description="Klikni na '+ Přidat' v záložce Zápisy. Můžeš nahrát fotku, psát text nebo použít rychlý inbox (Alt+N)." />
          <StepItem number="3" title="Sleduj rozvrh" description="Klikni na 'Rozvrh' v navigaci. Vidíš suplování, změny a můžeš exportovat do kalendáře." />
          <StepItem number="4" title="Komunikuj s třídou" description="Pravý panel chat je vždy k dispozici. Na mobilech ho otevřeš tlačítkem vpravo dole." />
          <StepItem number="5" title="Vyzkoušej AI" description="V záložce AI ve předmětu můžeš nechat vysvětlit téma, vygenerovat otázky nebo vytvořit tahák." />
        </div>
      </section>

      <section className="bg-cardbg border border-white/10 rounded-2xl p-6">
        <h2 className="text-xl font-bold mb-4">Tipy a triky</h2>
        <div className="grid md:grid-cols-2 gap-3">
          <TipCard icon={<Zap className="w-5 h-5" />} title="Alt+N" description="Rychlý inbox pro chvilkové myšlenky – později je zařadíš do předmětu." />
          <TipCard icon={<Shield className="w-5 h-5" />} title="Alt+F" description="Focus Mode skryje vše kromě aktivní sekce pro hlubokou práci." />
          <TipCard icon={<BookOpen className="w-5 h-5" />} title="AI Tahák" description="V záložce AI zaškrtni poznámky a klikni 'Vytvořit tahák' – získáš komprimovaný přehled." />
          <TipCard icon={<Users className="w-5 h-5" />} title="Offline first" description="Vše funguje i bez internetu. Rozvrh má zálohu v timetables.js, data se synchronizují po připojení." />
        </div>
      </section>
    </div>
  );
}

function InfoCard({ icon, title, description, features }: { icon: React.ReactNode; title: string; description: string; features: string[] }) {
  return (
    <Card className="h-full">
      <CardContent className="p-6">
        <div className="w-12 h-12 rounded-xl bg-primary/20 flex items-center justify-center text-primary mb-4">
          {icon}
        </div>
        <h3 className="font-bold text-lg mb-2">{title}</h3>
        <p className="text-gray-400 text-sm mb-4">{description}</p>
        <ul className="space-y-1">
          {features.map((feature, i) => (
            <li key={i} className="flex items-center gap-2 text-xs text-gray-300">
              <span className="w-1.5 h-1.5 rounded-full bg-primary/50" />
              {feature}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function StepItem({ number, title, description }: { number: number; title: string; description: string }) {
  return (
    <div className="flex items-start gap-4 p-4 bg-white/5 rounded-xl border border-white/10">
      <div className="w-8 h-8 rounded-xl bg-primary/20 flex items-center justify-center text-primary font-bold flex-shrink-0">
        {number}
      </div>
      <div>
        <h4 className="font-bold">{title}</h4>
        <p className="text-gray-400 text-sm mt-1">{description}</p>
      </div>
    </div>
  );
}

function TipCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="p-4 bg-white/5 rounded-xl border border-white/10">
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center text-primary">
          {icon}
        </div>
        <h4 className="font-bold">{title}</h4>
      </div>
      <p className="text-gray-400 text-sm">{description}</p>
    </div>
  );
}