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

1. **Resend** (resend.com) → *Domains* → Add domain `studyhub.work`.
   Zkopíruj DNS záznamy, které Resend vypíše, do Cloudflare (DNS → Records):
   - `MX` `send` → `feedback-smtp.eu-west-1.amazonses.com` (priorita 10)
   - `TXT` `send` → `v=spf1 include:amazonses.com ~all`
   - `TXT` `resend._domainkey` → DKIM klíč z Resendu
   - volitelně `TXT` `_dmarc` → `v=DMARC1; p=none; rua=mailto:admin@studyhub.work`
   Po ověření (Units: Verified) můžeš odesílat.
2. **Supabase** → Authentication → *Emails* → SMTP Settings → Enable custom SMTP:
   - Host: `smtp.resend.com`, Port: `465` (SSL) nebo `587` (STARTTLS)
   - User: `resend`, Password: API kl\u00ed\u010d z Resendu
   - Sender email: `noreply@studyhub.work`, Sender name: `StudyHub`
3. **Authentication → Providers → Email**: zapni *Confirm email*
   (web už po registraci zobrazí „Zkontroluj svůj školní e-mail“).
4. **Authentication → URL Configuration**:
   - Site URL: `https://studyhub.work`
   - Redirect URLs: `https://studyhub.work/**`, `https://www.studyhub.work/**`,
     `http://localhost:8788/**` (lokální vývoj)
5. **Šablony e-mailů** přepiš do češtiny (Confirm signup, Reset password):
   odkaz `{{ .ConfirmationURL }}`, podpis „StudyHub · SPŠE Dobruška“.

Bez vlastního SMTP jde ověření zapnout taky, ale e-maily pak odcházejí
z `supabase.co` adresy a často končí ve spamu.

## 4. Podpora (donate)

Doporučení: **Buy Me a Coffee** – jednorázové platby kartou bez registrace,
žádné měsíční poplatky, 5 % z transakce, výplaty do ČR přes Stripe Connect.
Alternativa: **Stripe Payment Link** (nejnižší poplatky, ale delší ověření účtu).

1. Založ účet na buymeacoffee.com (nebo Stripe → Payment Links → *Customers
   choose what to pay*).
2. Zkopíruj veřejný odkaz a vlož ho do `index.html`:
   ```js
   const DONATE_LINKS = {
     buyMeACoffee: "https://buymeacoffee.com/tvojejmeno",
     stripe: "",            // volitelně Payment Link
     bank: ""               // volitelně IBAN pro převod
   };
   ```
3. Prázdné položky se na stránce Podpořit schovají. Do poznámky u převodu
   doporučujeme „StudyHub“.

## 5. OCR text z fotek

Spusť `supabase/notes-ocr.sql` v Supabase SQL editoru. Tím vznikne sloupec
`notes.ocr_text`; nové fotky se při nahrání samy přečtou a text se uloží,
takže hledání je okamžité (staré fotky přečte tlačítko
„Prohledat text na fotkách“ v Hledání).

## 6. Nasazení (pozor na produkční branch)

Projekt Pages má jako **produkční branch `feature/class-tabs-search`**. Deploy
s `--branch main` skončí jen jako Preview a `studyhub.work` se nezmění.

```
cp index.html .deploy/index.html
cp sw.js .deploy/sw.js
cp assets/timetables.js .deploy/assets/timetables.js
cp assets/studyhub.css .deploy/assets/studyhub.css
cp _headers .deploy/_headers
../node_modules/.bin/wrangler.exe pages deploy .deploy --project-name studyhub \
  --branch feature/class-tabs-search --commit-dirty=true
```

Cloudflare na zóně posílá automatickou **CSP hlavičku jen v report-only režimu**
(`Content-Security-Policy-Report-Only`). Web načítá Tailwind, Supabase, KaTeX
a Tesseract z CDN, takže ji nezapínej vynuceně – jinak se aplikace nespustí.
