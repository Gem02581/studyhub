# StudyHub – nastavení domény, e-mailů a podpory

Stav: doména `studyhub.work` je připojená k projektu Cloudflare Pages `studyhub`
(ověřeno 4. 12. 2026 – `https://studyhub.work` i `https://www.studyhub.work`
vrací 200, `http://` se přesměrovává na `https://`).

## 1. Doména a DNS

1. **Nameservery** – v Namecheapu nastav u domény nameservery, které ukazuje
   Cloudflare (Dashboard → studyhub.work → Overview → *Nameservers*). Teprve pak
   Cloudflare spravuje DNS a umí vydat certifikát.
2. **DNS záznamy** (Cloudflare → DNS → Records):
   - `A` / `AAAA` pro `@` s proxied (oranžový mráček) – u Cloudflare Pages je
     ale čistší nechat záznamy vytvořit automaticky při připojení domény.
   - `CNAME` `www` → `studyhub.pages.dev`, proxied.
   - Žádný `AAAA` záznam mimo Cloudflare (typicky starý parking z Namecheapu),
     jinak část lidí skončí na chybové stránce.
3. **Custom domains** – Pages → studyhub → Custom domains: `studyhub.work`
   a `www.studyhub.work` (oba už jsou připojené).
4. **www → apex** (volitelné): Cloudflare → Rules → Redirect Rules →
   nové pravidlo `www.studyhub.work/*` → dynamický redirect na
   `https://studyhub.work/${1}` s kódem 301. Zatím obě varianty servírují web.

## 2. SSL/TLS

Cloudflare → SSL/TLS:
- **Overview**: režim *Full (strict)*.
- **Edge Certificates**:
  - Always Use HTTPS: **on**
  - Automatic HTTPS Rewrites: **on**
  - Minimum TLS Version: **TLS 1.2**
  - Opportunistic Encryption: on
- **HSTS**: zapnout (max-age 12 měsíců, includeSubDomains). Web už posílá
  hlavi\u010dku `Strict-Transport-Security` ze souboru `_headers`, HSTS v dashboardu
  ji jen doplní pro všechny odpovědi.
- **API tokeny**: pro deploy se používá `wrangler` (OAuth přihlášení). Pokud
  budeš nasazovat z CI, vytvoř token s právem *Cloudflare Pages: Edit*
  a ulož ho jako `CLOUDFLARE_API_TOKEN` v prostředí CI, nikdy do repozitáře.

## 3. Ověření e-mailu (Supabase Auth + doména)

Cíl: potvrzovací e-maily chodí z `noreply@studyhub.work`, ne z výchozího
Supabase serveru (ten má přísné limity a padá do spamu).

### Stav DNS (ověřeno 4. 12. 2026 přes veřejné resolvery)

- `send.studyhub.work` je `CNAME` na `send.forge.rmta.net` → to je Resend
  Forge (Return-Path). Přes CNAME se správně vrací i `MX feedback.forge.rmta.net`
  a SPF pro tento subdoménový hostitel.
- `resend._domainkey.studyhub.work` má `TXT` s DKIM klíčem (`p=MIGf…`) – tam, kde ho Resend čeká.
- `_dmarc.studyhub.work` **chybí** (nepovinné pro ověření, ale doporučené pro doručitelnost).

Záznamy tedy na straně Cloudflare existují; zbývá je v Resendu potvrdit a vzít API klíč.

### 1. Resend – doména

resend.com → *Domains* → `studyhub.work`:
- Stav musí být **Verified**. Pokud je `pending` / `partially_verified`, klikni
  na *Verify DNS Records* (případně *Restart verification*) a porovnej záznamy
  v záložce *Records* s tím, co je v Cloudflare.
- U CNAME záznamů nesmí být v Cloudflare zapnutý proxy (oranžový mráček) –
  Resend pak ověření nedokončí.
- Volitelně přidej `TXT` `_dmarc` → `v=DMARC1; p=none; rua=mailto:admin@studyhub.work`.
- Bez ověřené domény Resend odmítne posílat komukoli jinému než sobě (403).

### 2. Resend – API klíč pro SMTP

resend.com → *API keys* → **Create API key**:
- Name: `Supabase SMTP`
- Permission: **Sending access** (Full access není potřeba)
- Domain: `studyhub.work` (omezí klíč jen na tuhle doménu)
- Klíč (`re_…`) se zobrazí **jednou** – zkopíruj ho rovnou do Supabase.
  Nikdy ho nedávej do `index.html`, do gitu ani do chatu; patří jen do Supabase.

### 3. Supabase – SMTP

Authentication → *Emails* → SMTP Settings (Enable custom SMTP):

| Pole | Hodnota |
| --- | --- |
| Host | `smtp.resend.com` |
| Port | `465` (SSL) nebo `587` (STARTTLS) |
| Username | `resend` |
| Password | API klíč `re_…` z kroku 2 |
| Sender email | `noreply@studyhub.work` |
| Sender name | `StudyHub` |

Pak **Save changes**. Limit se zvedne na 30 e-mailů/hodinu (dá se upravit
v *Rate Limits*). Zdarma účet Resendu má 3 000 e-mailů/měsíc a 100/den.
Odeslané e-maily uvidíš v Resendu v *Emails* – tam se pozná, jestli SMTP funguje.

### 4. Supabase – potvrzení e-mailu

Authentication → *Providers* → *Email*: zapni **Confirm email**.
Web je na to připravený: po registraci zobrazí „Zkontroluj svůj školní e-mail“
a při přihlášení bez potvrzení sám pošle potvrzení znovu (max. 1× za minutu).

Authentication → *URL Configuration*:
- Site URL: `https://studyhub.work`
- Redirect URLs: `https://studyhub.work/**`, `https://www.studyhub.work/**`,
  `http://localhost:8788/**` (lokální vývoj)

### Když registrace skončí chybou „Error sending confirmation email“

Tuhle hlášku vrací Supabase, když potvrzovací e-mail neumí odeslat – a celá
registrace kvůli tomu spadne. Web ji studentům zobrazí česky („potvrzovací
e-mail se nepodařilo odeslat“), ale příčina je v nastavení. Zkontroluj v tomto
pořadí:

1. **Authentication → Emails → SMTP Settings** – přepínač *Enable custom SMTP*
   musí být **zapnutý**. Když je vypnutý, pole se ignorují a použije se vestavěný
   mailer Supabase (přísné limity, špatná doručitelnost).
2. **Password** – patří sem celý API klíč z Resend (`re_…`), ne heslo k účtu.
   Prázdné pole znamená, že se SMTP nepřihlásí a každý e-mail selže.
3. **Host / Port / Username** – `smtp.resend.com`, `465`, `resend` (port 465 = SSL).
4. **Sender email** – musí být na doméně, kterou má Resend **Verified**
   (`noreply@studyhub.work`); neověřenou doménu Resend odmítne.
5. **API klíč** – v Resend → API Keys musí mít *Sending access* a doménu
   `studyhub.work`. Klíč omezený na jinou doménu poštu neodešle.

Po každé změně klikni na **Save** a zkus registraci znovu. Když to pořád
nejde, *Confirm email* nevypínej – bez potvrzení by se kdokoli zaregistroval pod
cizí školní adresou, třeba i správce. Spravuj SMTP, registrace mezitím počká.

### 5. Šablony e-mailů

*Confirm signup* a *Reset password* přepiš do češtiny, odkaz nech jako
`{{ .ConfirmationURL }}`, podpis „StudyHub · SPŠE Dobruška“.

### 6. Test

1. Zaregistruj se školním e-mailem, na který máš přístup.
2. V Resendu → *Emails* musí být zásilka `delivered` (ne `bounced`).
3. Klikni na odkaz v mailu → přesměruje na `studyhub.work` a přihlásí tě.
4. Zkus se přihlásit ještě před potvrzením – web nabídne nové potvrzení.

Bez vlastního SMTP jde ověření zapnout taky, ale e-maily pak odcházejí
z `supabase.co` adresy a často končí ve spamu.

## 4. Podpora (donate)

**Aktuálně zapnuto: bankovní převod / QR platba.** IBAN
`CZ5827000000001383010007` je v `DONATE_LINKS.bank` a stránka Podpořit z něj
staví českou QR platbu (SPAYD) s částkami 50, 100, 200, 500 Kč a vlastní
částkou. QR kreslí lokální kopie knihovny `assets/qrcode-generator.js` (MIT),
takže nic neodesílá data na cizí server. Výhoda: přispět může kdokoliv, bez
registrace, bez karty, bez poplatků a **bez věkového omezení** – platební brány
totiž účet pod 18 let běžně nepovolí.

Volitelně jde přidat i kartu (pozor: Buy Me a Coffee i Stripe vyžadují účet
staršího 18 let, případně rodiče jako vlastníka): **Buy Me a Coffee** – bez
měsíčních poplatků, 5 % z transakce; **Stripe Payment Link** – nejnižší poplatky,
ale delší ověření účtu.

1. Založ účet na buymeacoffee.com (nebo Stripe → Payment Links → *Customers
   choose what to pay*).
2. Zkopíruj veřejný odkaz a vlož ho do `index.html`:
   ```js
   const DONATE_LINKS = {
     buyMeACoffee: "https://buymeacoffee.com/tvojejmeno",
     stripe: "",                        // volitelně Payment Link
     bank: "CZ5827000000001383010007"   // IBAN pro převod + QR platbu
   };
   ```
3. Prázdné položky se na stránce Podpořit schovají. Do poznámky u převodu
patří „StudyHub“ – QR ji doplní sám (`MSG:Podpora StudyHub`).
4. QR ověříš tak, že otevřeš **Podpořit** a naskenuješ kód aplikací banky:
má předvyplněný IBAN, částku i měnu CZK; částku lze před odesláním změnit.

## 5. OCR text z fotek

Spusť `supabase/notes-ocr.sql` v Supabase SQL editoru. Tím vznikne sloupec
`notes.ocr_text`; nové fotky se při nahrání samy přečtou a text se uloží,
takže hledání je okamžité (staré fotky přečte tlačítko
„Prohledat text na fotkách“ v Hledání).

## 5b. Soukromí, export dat a smazání účtu (GDPR)

1. Spusť `supabase/gdpr.sql` – vznikne tabulka `account_deletions`, funkce
   `purge_due_account_deletions()` a denní cron ve 3:30 (`pg_cron`).
2. Nasaď Edge Function `delete-account` (`supabase/functions/delete-account`).
   Používá `SUPABASE_SERVICE_ROLE_KEY`, který Edge Functions dostanou od
   Supabase samy – do kódu ani do prohlížeče se nekopíruje.
3. Funkce má akce `status`, `request` a `cancel`. Žádost hned skryje obsah
   studenta a účet nevratně smaže po 30 dnech; do té doby jde zrušit a obsah
   se vrátí. E-maily ze seznamu `ADMIN_EMAILS` funkce odmítne, aby StudyHub
   nezůstal bez správce.

Bez nasazené funkce web funguje dál, jen v profilu nepůjde účet smazat
(export dat a zásady ochrany údajů fungují vždy).

## 6. Nasazení (pozor na produkční branch)

Projekt Pages má jako **produkční branch `feature/class-tabs-search`**. Deploy
s `--branch main` skončí jen jako Preview a `studyhub.work` se nezmění.

```
npm install            # jen poprvé
npm run build:css      # po každé změně tříd v index.html nebo assets/js
npm test
rm -rf .deploy && mkdir .deploy
cp -r index.html _worker.js sw.js _headers manifest.webmanifest assets sounds eminem.png yaris.gif .deploy/
npx wrangler pages deploy .deploy --project-name studyhub --branch feature/class-tabs-search
```

Soubory v `assets/` se načítají s verzí `?v=…`, protože je Cloudflare drží v cache.
**Když je upravíš, zvyš číslo verze** v `index.html` i v `sw.js` (test hlídá, že se shodují).
Číslo verze je i v `assets/js/reveal.js` (adresy `reveal-film.js` a `old-home.html`).

**V den nasazení nového vzhledu** nastav v `assets/js/reveal.js` konstantu `SINCE` na ten den. Účty založené dřív
uvidí po přihlášení jednou proměnu starého webu v nový, novější účty ne. Zvuk je `sounds/reveal.mp3`, jeho zdroje
a licence jsou v `sounds/reveal-zdroje.txt`.

Rozvrhy stahuje `_worker.js` živě z veřejných Bakalářů (15 minut v cache) a
`assets/timetables.js` slouží jako záloha. `BAKA_URL`, `BAKA_USER` ani `BAKA_PASS`
se nečtou, v Cloudflare Pages je můžeš smazat.

## 6b. Zabezpečení databáze a fotky

1. Spusť `supabase/hardening.sql` (nejdřív na testovací větvi databáze). Přidá
   tabulku správců `admins`, pravidla jen pro školní účty, atomické odpovědi a
   soukromý bucket `note-photos`.
2. Znovu nasaď Edge Function `delete-account` (čte `admins` a uklízí osiřelé fotky).
3. Správce se přidává jen řádkem v tabulce `admins`.

Skript spusť zároveň s nasazením téhle verze webu: starší verze zapisuje odpovědi
přímo do tabulky, a to nová pravidla odmítnou. Bez kroku 1 web funguje po staru:
fotky se ukládají do databáze.

`_headers` posílá pravidlo CSP, které říká, odkud smí web načítat skripty. Když přidáš
nebo povýšíš knihovnu z CDN, uprav adresu tam i `integrity` v `index.html`
(hlídá to `npm test`). Kontrola, co vidí nepřihlášený: `node scripts/rls-smoke-test.mjs`.

## 7. Přihlášení (školní e-mail a heslo)

Přihlášení je jen přes Supabase Auth e-mailem a heslem. Po přihlášení i po
obnovení session se kontroluje, že e-mail končí na `@spselit.cz` – cizí účet
se hned odhlásí. OAuth přes Microsoft (Entra) se nedělá, provider v Supabase
nemusí být zapnutý.

Volitelné: **Supabase** → *Authentication* → *URL Configuration* → do
*Redirect URLs* patří `https://studyhub.work/` a `http://localhost:8788/`
(kvůli odkazům v e-mailech pro obnovu hesla).
