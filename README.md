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
- Dotykový D-pad ovladač vlevo dole (nebo klepnutí přímo na místo ve scéně)
- Tlačítko **AKCE** pro interakci a sběr
- Tlačítko **Haf!** pro čenichání Betynky

## Lokální vývoj a build pro GitHub Pages

```bash
npm install
npm run dev          # Lokální vývojový server na portu 3000
npm run lint         # Kontrola TypeScript typů
npm run build:pages  # Vygeneruje statický build do složky docs/ (včetně .nojekyll)
```

Pro nasazení na GitHub Pages stačí v nastavení repozitáře zvolit **Deploy from a branch -> `main` / `/docs`**.
