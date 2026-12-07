import { Button } from "./ui/button";
import { Card, CardContent } from "./ui/card";
import { X } from "lucide-react";

interface PrivacyModalProps {
  onClose: () => void;
}

export default function PrivacyModal({ onClose }: PrivacyModalProps) {
  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-2xl max-h-[90vh] animate-scale-in flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-white/10">
          <h3 className="font-bold text-lg">Zásady ochrany osobních údajů</h3>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-5 h-5" />
          </Button>
        </div>

        <div className="overflow-y-auto flex-1 p-4 space-y-6 text-sm text-gray-300" id="privacyContent">
          <section>
            <h4 className="font-bold text-lg mb-2">1. Správce údajů</h4>
            <p>Správcem tvých osobních údajů je vývojář aplikace StudyHub (student SPŠ Elit). Kontakt: studyhub@spselit.cz</p>
          </section>

          <section>
            <h4 className="font-bold text-lg mb-2">2. Jaké údaje sbíráme</h4>
            <ul className="list-disc list-inside space-y-1">
              <li>Emailová adresa (@spselit.cz) – pro přihlášení a identifikaci</li>
              <li>Zobrazované jméno – pro profil a autorské označení</li>
              <li>Třída – pro filtraci obsahu a chat</li>
              <li>Obsah, který vytváříš (zápisy, testy, dotazy, zprávy)</li>
              <li>Gemini API klíč (volitelné) – uložený pouze v localStorage tvého prohlížeče</li>
              <li>Nastavení vzhledu (motiv, akcent, hustota) – v localStorage</li>
            </ul>
          </section>

          <section>
            <h4 className="font-bold text-lg mb-2">3. Účel zpracování</h4>
            <ul className="list-disc list-inside space-y-1">
              <li>Poskytování funkcí aplikace (zápisy, testy, chat, rozvrh)</li>
              <li>Personalizace obsahu podle třídy a předmětů</li>
              <li>Komunikace s ostatními studenty ve třídě</li>
              <li>AI funkce (vysvětlení, generování otázek, taháky)</li>
            </ul>
          </section>

          <section>
            <h4 className="font-bold text-lg mb-2">4. Ukládání a bezpečnost</h4>
            <ul className="list-disc list-inside space-y-1">
              <li>Data jsou uložena v Cloudflare D1 (SQL) databázi v EU</li>
              <li>Hesla jsou hashlována (bcrypt/argon2), nikdy nejsou uložena v čisté podobě</li>
              <li>API klíče jsou uloženy pouze v tvém prohlížeči (localStorage)</li>
              <li>Přenos dat probíhá pouze přes HTTPS (TLS 1.3)</li>
            </ul>
          </section>

          <section>
            <h4 className="font-bold text-lg mb-2">5. Tvoje práva (GDPR)</h4>
            <ul className="list-disc list-inside space-y-1">
              <li>Přístup k datům – v profilu můžeš stáhnout všechna svá data (JSON)</li>
              <li>Oprava – můžeš upravit jméno, bio, avatar v profilu</li>
              <li>Mazání – můžeš požádat o smazání účtu (proces trvá 30 dnů, lze zrušit)</li>
              <li>Omezení zpracování – můžeš odebrat API klíč, nastavení</li>
            </ul>
          </section>

          <section>
            <h4 className="font-bold text-lg mb-2">6. Sdílení dat</h4>
            <p>Tvá data nesdílíme s třetím stranami. Veřejně viditelná jsou pouze:</p>
            <ul className="list-disc list-inside space-y-1 mt-2">
              <li>Zobrazované jméno u tvých příspěvků</li>
              <li>Zprávy v třídném chatu (vidí pouze členové třídy)</li>
            </ul>
          </section>

          <section>
            <h4 className="font-bold text-lg mb-2">7. Cookies a localStorage</h4>
            <p>Používáme localStorage pro:</p>
            <ul className="list-disc list-inside space-y-1 mt-2">
              <li>JWT session token (přihlášení)</li>
              <li>Nastavení vzhledu (motiv, akcent, hustota)</li>
              <li>Gemini API klíč</li>
              <li>Focus Mode, aktivní třídu, skupinu</li>
            </ul>
            <p className="mt-2">Žádné tracking cookies, analytika ani reklamní IDs.</p>
          </section>

          <section>
            <h4 className="font-bold text-lg mb-2">8. Změny zásad</h4>
            <p>O zásadní změně tuto stránku aktualizujeme a upozorníme v aplikaci. Poslední aktualizace: 2025-01-15.</p>
          </section>
        </div>

        <div className="p-4 border-t border-white/10 text-center">
          <Button variant="outline" onClick={onClose}>Rozumím</Button>
        </div>
      </Card>
    </div>
  );
}