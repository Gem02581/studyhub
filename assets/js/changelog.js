
    // ============================================================================
    // CO JE NOVÉHO
    // ============================================================================
    const CHANGELOG = [
      {
        date: "28. prosince 2026",
        title: "Fotky v prostoru a víc pohybu",
        items: [
          { tag: "Nové", text: "Fotky zápisu stojí za sebou a dají se listovat tažením, prstem nebo šipkami." },
          { tag: "Nové", text: "Při nahrávání se tlačítko změní v ukazatel a vidíš, co se zrovna děje." },
          { tag: "Vylepšení", text: "Účet se maže podržením tlačítka, takže to nejde omylem." },
          { tag: "Opraveno", text: "Když vrátíš smazaný zápis, vrátí se i jeho fotky." },
          { tag: "Opraveno", text: "Odpovídat a lajkovat jde jen pod vlastním jménem." }
        ]
      },
      {
        date: "9. prosince 2026",
        title: "Nový vzhled a zabezpečení",
        items: [
          { tag: "Vylepšení", text: "Jednodušší a klidnější vzhled úvodní stránky i aplikace." },
          { tag: "Opraveno", text: "Názvy, fotky a odpovědi AI už nemůžou v prohlížeči spustit cizí kód." },
          { tag: "Opraveno", text: "Dvě odpovědi poslané najednou se nepřepíšou." }
        ]
      },
      {
        date: "7. prosince 2026",
        title: "Každá stránka má vlastní odkaz",
        items: [
          { tag: "Nové", text: "Home, Informace, Hledání, Rozvrh i materiály předmětu mají teď vlastní adresu – třeba /predmet/mat nebo /hledat?q=maturita. Odkaz můžeš poslat spolužákovi a on otevře přesně to, co vidíš ty." },
          { tag: "Nové", text: "Tlačítko Zpět v prohlížeči tě vrátí tam, odkud jsi přišel. Dřív zůstala adresa pořád stejná a Zpět z webu rovnou odcházelo." },
          { tag: "Vylepšení", text: "Odkaz na předmět tě přepne i na správnou třídu, ve které se předmět učí, a otevře jeho materiály." },
          { tag: "Vylepšení", text: "Hledaný výraz zůstane v adrese, takže se dá poslat odkaz na výsledky hledání i s filtrem typu." }
        ]
      },
      {
        date: "7. prosince 2026",
        title: "Šetrnější načítání dat",
        items: [
          { tag: "Vylepšení", text: "Chat si teď bere jen nové zprávy, ne celou historii pořád dokola. Web je díky tomu rychlejší a spotřebuje méně přenosu dat." },
          { tag: "Vylepšení", text: "Když máš StudyHub na pozadí v jiném tabu, nic nestahuje. Po návratu se sám dorovná." },
          { tag: "Vylepšení", text: "Po smazání nebo přidání se načte jen ta část dat, které se to týká – dřív se kvůli tomu stahovalo úplně všechno." },
          { tag: "Oprava", text: "Tlačítko „Obnovit zprávy“ v chatu obnoví jen chat, ne celou appku." },
          { tag: "Oprava", text: "Zprávy smazané někým jiným zmizí z chatu nejpozději do 5 minut (dřív hned), aby se nemusela pořád stahovat celá historie." }
        ]
      },
      {
        date: "7. prosince 2026",
        title: "Obnova zapomenutého hesla",
        items: [
          { tag: "Nové", text: "V přihlášení je nově odkaz „Zapomněl jsi heslo?“. Pošle ti e-mail s odkazem, kde si nastavíš nové heslo – platí hodinu." },
          { tag: "Nové", text: "Když odkaz neprojde (školní filtr ho otevře dřív), opiš šestimístný kód z mailu a nastav si heslo přes něj." },
          { tag: "Nové", text: "Po otevření odkazu nebo zadání kódu se StudyHub zeptá na nové heslo (aspoň 6 znaků, dvakrát pro kontrolu) a rovnou tě přihlásí." },
          { tag: "Oprava", text: "Formulář obnovy pustí jen jedno odeslání za minutu, aby se přes něj nedaly spamovat cizí schránky." },
          { tag: "Oprava", text: "StudyHub už ze Supabase nestahuje celé tabulky, ale jen nejnovějších pár stovek záznamů. Šetří to přenos dat, který Supabase počítá do kvóty." },
          { tag: "Oprava", text: "Do pole s kódem jde vložit i kód s mezerami – StudyHub si z něj nechá jen číslice. Když kód nesedí, napíše i důvod ze serveru, aby se dalo zjistit, jestli vypršel, nebo je opsaný špatně." }
        ]
      },
      {
        date: "7. prosince 2026",
        title: "Odkaz z potvrzovacího e-mailu",
        items: [
          { tag: "Oprava", text: "Odkaz v potvrzovacím e-mailu se teď vrací přímo na StudyHub a hned tě přihlásí. Dřív mohl skončit jinde nebo jen znovu ukázat přihlášení." },
          { tag: "Oprava", text: "Když odkaz mezitím otevře školní filtr a tím ho znehodnotí, StudyHub to napíše česky a pošle tě přihlásit se heslem – filtr totiž účet obvykle stejně potvrdí." }
        ]
      },
      {
        date: "7. prosince 2026",
        title: "Mobilní menu a předměty ze stálého rozvrhu",
        items: [
          { tag: "Oprava", text: "Na mobilu se Předměty i Třídy otevíraly, ale seznam zůstal schovaný za horní lištou. Menu se teď na mobilu rozbalí pod lištou přes celou šířku." },
          { tag: "Oprava", text: "Seznam předmětů třídy se bere jen ze stálého rozvrhu, takže se do něj nedostanou zkratky ze suplování (třeba CJ místo Český jazyk a literatura)." },
          { tag: "Oprava", text: "Když se ověřovacích e-mailů pošle v krátké době příliš mnoho, registrace to napíše česky místo anglické hlášky a nepočítá se to jako neplatný pokus." }
        ]
      },
      {
        date: "6. prosince 2026",
        title: "Předměty podle zvolené třídy",
        items: [
          { tag: "Oprava", text: "Seznam předmětů se teď řídí zvolenou třídou. Když přepneš z T2A na T2B, zmizí předměty áčka a objeví se předměty grafiky." },
          { tag: "Oprava", text: "Stejně se chová nabídka předmětů u přidání změny rozvrhu a výběr předmětu se po přepnutí třídy sám přesune na platný předmět." }
        ]
      },
      {
        date: "6. prosince 2026",
        title: "Mobil a dolazení světlého tématu",
        items: [
          { tag: "Oprava", text: "Na mobilu přetékala horní lišta do strany a posouvala celou stránku. Lišta se teď posouvá sama a obsah zůstává na svém místě." },
          { tag: "Oprava", text: "Ve světlém tématu byly nečitelné karty v Co je nového, na stránce Informace a v AI panelu – texty i podklady jsou teď tmavé na světlém." },
          { tag: "Vylepšení", text: "Seznam tříd jde po oborech: T1A až T4A, pak T1B až T4B a nakonec S1E až S4E." }
        ]
      },
      {
        date: "6. prosince 2026",
        title: "Světlé téma je opravené",
        items: [
          { tag: "Oprava", text: "Ve světlém tématu zůstával tmavý chat, rozvrh a karty zápasů – teď je světlé opravdu všechno a texty jdou přečíst." },
          { tag: "Oprava", text: "Opravily se i barvy změn v rozvrhu, filtrů, patičky a dialogů, které byly v light režimu vybledlé." },
          { tag: "Vylepšení", text: "Seznam tříd v menu je nově v jednom sloupci, takže jde po ročnících hezky za sebou." }
        ]
      },
      {
        date: "6. prosince 2026",
        title: "Správné názvy tříd a právní informace",
        items: [
          { tag: "Oprava", text: "Třídy T1A, T2A, T3A a T4A se jmenují Počítačové sítě a programování. Digitální grafická tvorba zůstala jen u béčkových tříd." },
          { tag: "Vylepšení", text: "Třídy jsou v menu i v registraci seřazené po ročnících: první ročník, druhý, třetí a čtvrtý." },
          { tag: "Vylepšení", text: "Pruh s přepínáním tříd pod hlavičkou zmizel – třídu přepneš tlačítkem Třídy v horní liště, kde je i vidět, kterou máš vybranou." },
          { tag: "Nové", text: "V patičce přibyly Zásady ochrany osobních údajů a Podmínky užívání včetně upozornění, že StudyHub není oficiální systém školy." }
        ]
      },
      {
        date: "6. prosince 2026",
        title: "Soukromí a smazání účtu",
        items: [
          { tag: "Nové", text: "V profilu si jedním kliknutím stáhneš všechna svá data v souboru JSON – zápisy, testy, dotazy, lajky i profil." },
          { tag: "Nové", text: "Účet jde smazat přímo z profilu. Obsah se hned přestane zobrazovat a po 30 dnech se nevratně smaže i s účtem; do té doby jde smazání zrušit a obsah se vrátí." },
          { tag: "Nové", text: "Přibyly Zásady ochrany osobních údajů – česky a bez právničiny: co ukládáme, kdo to vidí, jak dlouho a jaká máš práva." },
          { tag: "Vylepšení", text: "Účet správce smazat nejde, aby StudyHub nezůstal bez správy." }
        ]
      },
      {
        date: "6. prosince 2026",
        title: "Hledání přes celou databázi",
        items: [
          { tag: "Nové", text: "Hledání teď běží přímo v databázi, takže najde i zápisy, testy a dotazy z ostatních tříd, a to včetně textu přečteného z fotek." },
          { tag: "Vylepšení", text: "Hledá se i bez diakritiky – „fyzika“ najde i „FYZIKA“ a „kmitani“ najde „kmitání“. Výsledky jsou seřazené podle shody." }
        ]
      },
      {
        date: "6. prosince 2026",
        title: "Nahlášení a moderace",
        items: [
          { tag: "Nové", text: "U každého zápisu, testu i dotazu je tlačítko Nahlásit. Zápis, který někam nepatří, tak můžeš poslat ke kontrole." },
          { tag: "Nové", text: "V administraci je nově záložka Nahlášení – správce může obsah skrýt před studenty, nebo nahlášení zamítnout." },
          { tag: "Vylepšení", text: "Skrytý obsah se studentům přestane zobrazovat i v hledání a v přehledech, ale v databázi zůstává, takže ho jde vrátit." }
        ]
      },
      {
        date: "6. prosince 2026",
        title: "Offline zápisy se neztratí",
        items: [
          { tag: "Nové", text: "Když při přidávání zápisu vypadne signál, StudyHub si ho uloží a pošle sám, až se připojení vrátí." },
          { tag: "Vylepšení", text: "Fronta se zkouší odeslat při návratu online i při každém otevření stránky. Velké přílohy ti dá vědět, že je potřeba je nahrát znovu online." }
        ]
      },
      {
        date: "6. prosince 2026",
        title: "Návštěvy bez cookies",
        items: [
          { tag: "Nové", text: "StudyHub počítá návštěvy bez cookies a bez osobních údajů – ukládá se jen jedno anonymní číslo za den." }
        ]
      },
      {
        date: "6. prosince 2026",
        title: "Třídy v hlavním menu",
        items: [
          { tag: "Nové", text: "V horní liště je nové tlačítko Třídy – otevře seznam všech dvanácti tříd a přepneš třídu stejně snadno jako předmět, i když je tabulka tříd zrovna odscrollovaná." },
          { tag: "Vylepšení", text: "Aktuální třída je vidět přímo na tlačítku a v seznamu je označená, takže vždy víš, za kterou třídu se díváš." }
        ]
      },
      {
        date: "6. prosince 2026",
        title: "Rozvrhy se aktualizují samy",
        items: [
          { tag: "Nové", text: "Suplování, odpadlé hodiny i změny učeben se načítají přímo z Bakalářů školy – rozvrh se sám aktualizuje, nemusíš nic obnovovat." },
          { tag: "Vylepšení", text: "Server drží rozvrhy 15 minut v cache, takže se stránka načítá rychle a školu to nezatěžuje. Offline se použije poslední známý rozvrh." },
          { tag: "Vylepšení", text: "Přepínač skupin nabízí přesně ty skupiny, které třída má – dvě, nebo čtyři, když se část třídy učí jinou věc v jiné učebně." }
        ]
      },
      {
        date: "6. prosince 2026",
        title: "Rozvrhy všech tříd školy",
        items: [
          { tag: "Nové", text: "Přepínač tříd nabízí všech 12 tříd – přibyly T1B, T2B, T3B, T4A, T4B a S4E." },
          { tag: "Vylepšení", text: "Rozvrhy jsou stažené z veřejných Bakalářů školy (baka.spselitdobruska.cz), takže sedí s tím, co učitelé opravdu učí." },
          { tag: "Vylepšení", text: "Nové předměty (EIU, OPS, TWS, MIT, RAS a další) mají v rozvrhu i celý český název." },
          { tag: "Odebráno", text: "Microsoft přihlášení je pryč, zůstává školní e-mail a heslo." }
        ]
      },
      {
        date: "5. prosince 2026",
        title: "Rozvrh do kalendáře a konec Bakalářů",
        items: [
          { tag: "Nové", text: "Rozvrh si stáhneš jako soubor .ics tlačítkem „Do kalendáře“ a máš ho v Google, Apple i Outlook kalendáři." },
          { tag: "Vylepšení", text: "Přihlásit se může jen účet s doménou @spselit.cz. Cizí účet se hned odhlásí." },
          { tag: "Vylepšení", text: "AI klíč si nastavuje každý student sám a zůstává jen v jeho prohlížeči. Sdílení klíče přes Supabase je zrušené." },
          { tag: "Odebráno", text: "Napojení na Bakaláře je pryč – rozvrhy jsou statický snapshot a změny hlásí studenti přes „Přidat změnu“." }
        ]
      },
      {
        date: "4. prosince 2026",
        title: "Doména, vlastní jméno, OCR a podpora",
        items: [
          { tag: "Nové", text: "StudyHub běží na vlastní doméně studyhub.work s HTTPS, HSTS a bezpečnostními hlavičkami." },
          { tag: "Nové", text: "V profilu si můžeš změnit zobrazované jméno – uvidí ho celá třída." },
          { tag: "Nové", text: "Fotky se při nahrání samy přečtou (OCR) a text se uloží do databáze, takže hledání je okamžité a nemusí znovu načítat obrázky." },
          { tag: "Nové", text: "Nová stránka Podpořit – můžeš přispět na provoz StudyHubu." },
          { tag: "Nové", text: "Podpořit jde i bankovním převodem: QR platba (SPAYD) s částkou 50, 100, 200, 500 Kč nebo vlastní – stačí naskenovat v bance, bez registrace a bez poplatků." },
          { tag: "Vylepšení", text: "Přihlášení před potvrzením e-mailu: web ti potvrzovací odkaz umí poslat znovu (jakmile je ověřování e-mailů zapnuté)." },
          { tag: "Vylepšení", text: "Patička má odkaz na podporu a všechny novinky jsou tady v Co je nového." },
          { tag: "Vylepšení", text: "Registrace při výpadku e-mailů zobrazí srozumitelnou českou hlášku místo anglické chyby ze serveru." }
        ]
      },
      {
        date: "4. prosince 2026",
        title: "Data přímo z Bakalářů",
        items: [
          { tag: "Nové", text: "Rozvrhy tříd se stahují z veřejných rozvrhů školy, takže sedí s Bakaláři." },
          { tag: "Oprava", text: "Hodiny se řadí podle času začátku – zmizel posun, kdy se předměty objevovaly o hodinu jinde." },
          { tag: "Nové", text: "Suplování, odpadlé hodiny a změny učeben se ukazují přímo v rozvrhu včetně seznamu „Změny tento týden“." },
          { tag: "Nové", text: "Přehled Bakalářů na Home ukazuje skutečné změny z tohoto týdne, ne jen ručně nahlášená upozornění." },
          { tag: "Nové", text: "Karty „Teď“ a „Následuje“ počítají se změnami – uvidíš suplujícího učitele, jinou učebnu i odpadlou hodinu." },
          { tag: "Nové", text: "Přidána tahle stránka Co je nového." }
        ]
      },
      {
        date: "3. prosince 2026",
        title: "Třídy, hledání a vylepšení",
        items: [
          { tag: "Nové", text: "Záložky tříd, globální hledání a změny z „Suplování“ přímo v aplikaci." },
          { tag: "Oprava", text: "Home už neprosakuje do předmětů a skupiny T2A mají správné rozvrhy." },
          { tag: "Nové", text: "Akcentové barvy z CSS proměnných – celý web se přebarví podle zvoleného odstínu." },
          { tag: "Vylepšení", text: "Dashboard písemek a záře pozadí se řídí zvoleným akcentem." },
          { tag: "Nové", text: "Vylepšení: toasty s „Vrátit“, filtry hledání, ukládané zápisy, vkládání fotek, nepřečtený chat a PWA." },
          { tag: "Oprava", text: "„Vrátit“ zase maže správné sloupce, service worker nedrží staré CSS a admin pranky jsou zamčené." },
          { tag: "Nové", text: "iOS metadata – aplikace se na iPhonu otevře celoobrazovkově." },
          { tag: "Nové", text: "Vlastní výběr třídy místo nativního selectu." },
          { tag: "Oprava", text: "Zabezpečení Supabase: uzamčené tabulky a oprávnění." }
        ]
      },
      {
        date: "2. prosince 2026",
        title: "Nová verze StudyHubu",
        items: [
          { tag: "Nové", text: "Kompletní redesign webu bez demo přihlášení – přihlašuje se školním účtem." }
        ]
      },
      {
        date: "26.–27. listopadu 2026",
        title: "První verze",
        items: [
          { tag: "Nové", text: "Vznikla první verze StudyHubu pro třídu T2A." },
          { tag: "Nové", text: "Napojení na Bakaláře přes funkci /api/bakalari." },
          { tag: "Nové", text: "Zvuky a easter eggy – Eminem flashbang a Toyota Yaris." }
        ]
      }
    ];

    function renderChangelog() {
      const list = document.getElementById("changelogList");
      if (!list || list.dataset.rendered === "1") return;
      const tagClass = tag => tag === "Oprava" ? "is-fix" : tag === "Vylepšení" ? "is-polish" : "is-new";
      list.innerHTML = CHANGELOG.map(entry => `
        <section class="changelog-entry">
          <header>
            <h4>${escapeHtml(entry.title)}</h4>
            <span>${escapeHtml(entry.date)}</span>
          </header>
          <ul>
            ${entry.items.map(item => `<li><b class="changelog-tag ${tagClass(item.tag)}">${escapeHtml(item.tag)}</b><span>${escapeHtml(item.text)}</span></li>`).join("")}
          </ul>
        </section>
      `).join("");
      list.dataset.rendered = "1";
    }

    window.openChangelog = function() {
      renderChangelog();
      window.toggleModal("changelogModal");
    };

    // ============================================================================
    // PODPOŘIT STUDYHUB
    // ============================================================================
    // Odkazy se doplní po založení účtu (viz SETUP.md). Prázdná hodnota se skryje.
    // Bankovní převod funguje bez registrace i bez věkového omezení – QR kód je
    // česká platba SPAYD, kterou přečte aplikace každé banky.
    const DONATE_LINKS = {
      buyMeACoffee: "",
      stripe: "",
      bank: "CZ5827000000001383010007"
    };
    const DONATE_AMOUNTS = [50, 100, 200, 500];
    let donateAmount = 100;

    function donateSpayd(amount) {
      const value = Math.max(1, Math.round(Number(amount) || 1));
      return `SPD*1.0*ACC:${DONATE_LINKS.bank}*AM:${value}.00*CC:CZK*MSG:Podpora StudyHub`;
    }

    function renderDonateQr() {
      const box = document.getElementById("donateQrBox");
      if (!box) return;
      const amount = Math.max(1, Math.round(Number(donateAmount) || 1));
      donateAmount = amount;
      const label = document.getElementById("donateQrAmount");
      if (label) label.textContent = `${amount} Kč`;
      document.querySelectorAll("#donateOptions [data-donate-amount]").forEach(button => {
        button.setAttribute("aria-pressed", button.dataset.donateAmount === String(amount) ? "true" : "false");
      });
      if (typeof qrcode !== "function") {
        box.innerHTML = `<p class="text-[11px] leading-tight text-gray-700 text-center">QR kód se nepodařilo načíst – použij IBAN vedle.</p>`;
        return;
      }
      const qr = qrcode(0, "M");
      qr.addData(donateSpayd(amount));
      qr.make();
      box.innerHTML = qr.createSvgTag(6, 0, `QR platba ${amount} Kč pro StudyHub`);
    }

    function renderDonateOptions() {
      const box = document.getElementById("donateOptions");
      if (!box) return;
      const cards = [];
      const card = (title, text, href, action) => `
        <article class="bg-gray-900 border border-gray-800 rounded-xl p-4 flex flex-col gap-2">
          <h4 class="text-sm font-bold text-gray-50">${title}</h4>
          <p class="text-xs text-gray-400 flex-1">${text}</p>
          ${href ? `<a class="bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold px-3 py-2 rounded-lg text-center" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${action}</a>` : ""}
        </article>
      `;
      if (DONATE_LINKS.buyMeACoffee) cards.push(card('<i class="icon-coffee ui-icon" aria-hidden="true"></i> Káva pro StudyHub', "Jednorázový příspěvek kartou nebo Apple/Google Pay, bez registrace.", DONATE_LINKS.buyMeACoffee, "Přispět kartou"));
      if (DONATE_LINKS.stripe) cards.push(card('<i class="icon-credit-card ui-icon" aria-hidden="true"></i> Platební odkaz', "Zvolíš si částku – platba proběhne na zabezpečené stránce Stripe.", DONATE_LINKS.stripe, "Přejít na platbu"));
      if (DONATE_LINKS.bank) cards.push(`
        <article class="bg-gray-900 border border-gray-800 rounded-xl p-4 flex flex-col gap-3 sm:col-span-2">
          <h4 class="text-sm font-bold text-gray-50"><i class="icon-landmark ui-icon" aria-hidden="true"></i> Bankovní převod nebo QR platba</h4>
          <p class="text-xs text-gray-400">Přispět může kdokoliv – bez registrace, bez karty a bez poplatků. Naskenuj QR kód v aplikaci své banky, nebo pošli převod ručně podle IBAN.</p>
          <div class="flex flex-col sm:flex-row gap-4">
            <div class="flex flex-col items-center gap-1 shrink-0">
              <div id="donateQrBox" class="bg-white p-2 rounded-lg w-[160px] [&>svg]:w-full [&>svg]:h-auto flex items-center justify-center"></div>
              <span id="donateQrAmount" class="text-[11px] font-bold text-gray-300">100 Kč</span>
              <span class="inline-flex items-center gap-1.5 text-xs bg-gray-800 border border-gray-700 rounded-full px-2 py-1 text-gray-200" title="hod nocí na zápisech" aria-label="hod nocí na zápisech"><i class="icon-heart ui-icon" aria-hidden="true"></i> <span class="sr-only">hod nocí</span></span>
            </div>
            <div class="flex flex-col gap-2 flex-1 min-w-0">
              <span class="text-[11px] uppercase tracking-wide text-gray-500">Částka</span>
              <div class="flex flex-wrap gap-2">
                ${DONATE_AMOUNTS.map(value => `<button type="button" data-donate-amount="${value}" aria-pressed="${value === donateAmount}" class="bg-gray-800 hover:bg-gray-700 aria-pressed:bg-amber-500 aria-pressed:text-black text-xs font-bold px-3 py-1.5 rounded-lg">${value} Kč</button>`).join("")}
              </div>
              <label class="flex items-center gap-2 text-xs text-gray-400">Jiná částka
                <input id="donateAmountInput" type="number" min="1" step="1" inputmode="numeric" value="${donateAmount}" class="w-24 bg-gray-800 border border-gray-700 rounded-lg px-2 py-1 text-xs text-gray-100" /> Kč
              </label>
              <p class="text-xs text-gray-400 break-all">IBAN: <strong class="text-gray-200">${escapeHtml(DONATE_LINKS.bank)}</strong></p>
              <p class="text-[11px] text-gray-500">Do poznámky patří „StudyHub“ – QR kód ji vyplní sám.</p>
            </div>
          </div>
        </article>
      `);
      if (!cards.length) {
        cards.push(`
          <article class="bg-gray-900 border border-amber-500/30 rounded-xl p-4 sm:col-span-2">
            <h4 class="text-sm font-bold text-amber-300">Podpora se právě zapíná</h4>
            <p class="text-xs text-gray-400 mt-1">Platební odkazy se doplňují. Pokud chceš přispět hned, napiš nám přes záložku Návrhy a domluvíme se.</p>
          </article>
        `);
      }
      box.innerHTML = cards.join("");
      if (DONATE_LINKS.bank) {
        box.querySelectorAll("[data-donate-amount]").forEach(button => {
          button.addEventListener("click", () => {
            donateAmount = Number(button.dataset.donateAmount) || donateAmount;
            const input = document.getElementById("donateAmountInput");
            if (input) input.value = donateAmount;
            renderDonateQr();
          });
        });
        const input = document.getElementById("donateAmountInput");
        if (input) input.addEventListener("input", () => {
          const value = Math.round(Number(input.value));
          if (!value || value < 1) return;
          donateAmount = Math.min(100000, value);
          renderDonateQr();
        });
        renderDonateQr();
      }
    }

    window.openDonate = function() {
      renderDonateOptions();
      window.toggleModal("donateModal");
    };

    window.openTimetableFromNav = function() {
      // Adresu /rozvrh si modal zapíše sám, takže funguje odkaz i tlačítko Zpět.
      if (!document.getElementById("timetableModal").classList.contains("hidden")) return;
      window.closeAppNav();
      window.toggleModal("timetableModal");
    };
