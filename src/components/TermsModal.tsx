import { Button } from "./ui/button";
import { Card, CardContent } from "./ui/card";
import { X } from "lucide-react";

interface TermsModalProps {
  onClose: () => void;
}

export default function TermsModal({ onClose }: TermsModalProps) {
  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-2xl max-h-[90vh] animate-scale-in flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-white/10">
          <h3 className="font-bold text-lg">Podmínky užívání</h3>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-5 h-5" />
          </Button>
        </div>

        <div className="overflow-y-auto flex-1 p-4 space-y-6 text-sm text-gray-300" id="termsContent">
          <section>
            <h4 className="font-bold text-lg mb-2">1. Přijetí podmínek</h4>
            <p>Používáním aplikace StudyHub souhlasíš s těmito podmínkami. Pokud nesouhlasíš, nepoužívej aplikaci.</p>
          </section>

          <section>
            <h4 className="font-bold text-lg mb-2">2. Kdo může používat aplikaci</h4>
            <ul className="list-disc list-inside space-y-1">
              <li>Studenti a učitelé SPŠ Elit (doména @spselit.cz)</li>
              <li>Osoby starší 15 let (souhlas rodičů pro mladší)</li>
              <li>Registrace je věnována výhradně školským účelům</li>
            </ul>
          </section>

          <section>
            <h4 className="font-bold text-lg mb-2">3. Tvůj obsah</h4>
            <ul className="list-disc list-inside space-y-1">
              <li>Zachováváš autorská práva ke svému obsahu (zápisy, testy, dotazy)</li>
              <li>Uděluješ nám licenci k zobrazení tvého obsahu ostatním studentům ve stejné třídě</li>
              <li>Obsah nesmí porušovat zákony, autorská práva, ani být urážlivý/šikanující</li>
              <li>Máme právo odebrat obsah porušující tato pravidla</li>
            </ul>
          </section>

          <section>
            <h4 className="font-bold text-lg mb-2">4. Zakázané činnosti</h4>
            <ul className="list-disc list-inside space-y-1">
              <li>Spam, reklama, phishing, malware</li>
              <li>Šíření cizích osobních údajů bez souhlasu</li>
              <li>Obtěžování, bullying, hate speech</li>
              <li>Pokusy o narušení bezpečnosti aplikace</li>
              <li>Automatizované scrapování dat</li>
            </ul>
          </section>

          <section>
            <h4 className="font-bold text-lg mb-2">5. AI funkce</h4>
            <ul className="list-disc list-inside space-y-1">
              <li>AI asistent používá externí API (Gemini/OpenAI) – tvoje poznámky se posílají k nim pro zpracování</li>
              <li>Nesdílíme tvůj API klíč s nikým</li>
              <li>Výstupy AI nejsou zaručeny jako správné – vždy ověř informace</li>
              <li>AI nemůže nahradit učitele ani oficiální studijní materiály</li>
            </ul>
          </section>

          <section>
            <h4 className="font-bold text-lg mb-2">6. Rozvrh a Bakaláři</h4>
            <ul className="list-disc list-inside space-y-1">
              <li>Rozvrh získáváme z veřejného rozhraní Bakalářů SPŠ Elit</li>
              <li>Data mohou být neúplná nebo zastaralá – vždy ověř v oficiálním systému</li>
              <li>Offline záloha rozvrhů je pouze orientační</li>
              <li>Nevztahujeme se za škody způsobené chybami v rozvrhu</li>
            </ul>
          </section>

          <section>
            <h4 className="font-bold text-lg mb-2">7. Dostupnost a údržba</h4>
            <ul className="list-disc list-inside space-y-1">
              <li>Aplikace je poskytována "tak jak je" bez záruk dostupnosti</li>
              <li>Můžeme aplikaci dočasně vypnout pro údržbu</li>
              <li>Funkce se mohou měnit bez předchozího upozornění</li>
            </ul>
          </section>

          <section>
            <h4 className="font-bold text-lg mb-2">8. Odpovědnost</h4>
            <p>StudyHub je studentský projekt. Neuvádíme žádné záruky korektnosti dat, dostupnosti nebo vhodnosti pro konkrétní účel. Používáš na vlastní riziko.</p>
          </section>

          <section>
            <h4 className="font-bold text-lg mb-2">9. Změny podmínek</h4>
            <p>Můžeme tyto podmínky aktualizovat. O zásadní změně upozorníme v aplikaci. Pokračování v používání = souhlas s novou verzí.</p>
          </section>

          <section>
            <h4 className="font-bold text-lg mb-2">10. Kontakt</h4>
            <p>Otázky k podmínkám: studyhub@spselit.cz</p>
          </section>
        </div>

        <div className="p-4 border-t border-white/10 text-center">
          <Button variant="outline" onClick={onClose}>Přijmout a pokračovat</Button>
        </div>
      </Card>
    </div>
  );
}