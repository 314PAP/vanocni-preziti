# Vánoční Přežití: Cesta k 10. levelu 🎄🐾

Veřejná hra na GitHub Pages: **[https://314pap.github.io/vanocni-preziti/](https://314pap.github.io/vanocni-preziti/)**

Autor: **[DEV:PIPAP](https://www.facebook.com/pipap.tvorba?locale=cs_CZ)**

## O hře

Zábavná česká vánoční 2D hra o 10 úrovních se špetkou logiky, spoustou vizuálních efektů a věrnou hnědou jezevčicí **Betynkou**:

1. **Sněhová kalamita & Betynka** – Najdi lopatu, odházej závěje a vysvoboď Betynku.
2. **Soused pan Novák & vybitá baterie** – Vyzvedni od pana Nováka klíč od kůlny, přines startovací kabely a nahoď Škodovku 120.
3. **Potravinová pomoc (Jana & Lukáš)** – Zapiš se u Jany, posbírej vánočku, bramborový salát i vánoční maso pro Betynku a zabal tašku u Lukáše.
4. **Lékárna U Hradeb** – Nech profi lékárnice Kláru a Petru ověřit e-recept, odvážit dávku z trezoru a vyzvedni dědovi léčebné konopí k inhalaci.
5. **Hořící auto & automechanik Mirek** – Popadni protipožární rukavice, přiveď Mirka s hasičákem a zachraň auto paní Dvořákové.
6. **Slunečný den & blesková potopa** – Seber hasák, uvolni zaseknuté prkno a uzavři kanálové stavidlo.
7. **Velký sběr lahváčů** – Vypátrej s Betynkou lahváče za 3 Kč a zlaté za 15 Kč a odevzdej je do výkupního automatu.
8. **Globus & whisky pro Kajdu** – Promluv s Kajdou, najdi v regálu jedinou nerozbitou kazetu whisky se speciální křišťálovou sklenicí, zaplať u pokladny a doruč mu ji pod stromeček.
9. **Štědrovečerní příprava** – Nachystej všechny dárky a rozsviť vánoční stromeček.
10. **Velké Vánoce & Mega Dárky** – Rozbal hromadu dárků a získej certifikát šampiona!

## Bezpečnost a soukromí

- 100% statická hra běžící čistě v prohlížeči (včetně mobilního prohlížeče Facebooku).
- Bez reklam, bez analytiky/trackerů, bez sběru osobních údajů, bez externích API volání a se striktní CSP hlavičkou.
- Herní postup se ukládá výhradně lokálně v prohlížeči (`localStorage`).

## Ovládání

### Na počítači
- **W, A, S, D** nebo **šipky**: Pohyb postavy (lze i kliknout myší přímo do herní plochy)
- **Mezerník** nebo **E**: Akce / interakce s lidmi a předměty (Mezerník nebo Enter potvrzuje i obrazovky mezi úrovněmi)
- **B** nebo **H**: Štěkot a čenichání Betynky (ukáže směr k dalšímu cíli)
- **P** nebo **Esc**: Pozastavení hry

### Na mobilu a tabletu
- Plynulý 360° dotykový ovladač vlevo dole (stačí klepnout nebo táhnout palcem), případně klepnutí/tažení prstem přímo po herní ploše (při klepnutí na předmět či postavu k nim hrdina dojde a sám provede akci)
- Tlačítko **AKCE** (nebo klepnutí na žlutý štítek u objektu) pro interakci a sběr
- Tlačítko **Haf!** pro čenichání Betynky

## Automatické nasazení na GitHub Pages a lokální vývoj

Repozitář obsahuje workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), které při každém `commit` a `push` do větve `main` aplikaci automaticky sestaví (`npm run build`) a nasadí na GitHub Pages.

1. V repozitáři na GitHubu otevři **Settings → Pages → Build and deployment → Source** a vyber **GitHub Actions** (jednorázové nastavení).
2. Při každém dalším `git commit` a `git push` do `main` se nová verze během chvíle sama nasadí na `https://314pap.github.io/vanocni-preziti/`.

```bash
npm install
npm run dev          # Lokální vývojový server na portu 3000
npm run lint         # Kontrola TypeScript typů
npm run build        # Produkční statický build do dist/ (používá GitHub Actions)
npm run build:pages  # Statický build do docs/ (včetně .nojekyll)
```
