# Návod pro Copilota: nasadit Vánoční přežití na GitHub Pages

Ahoj Copilote, prosím připrav a nasaď tuto hru na GitHub Pages.

## Cíl

- Repozitář: `314PAP/vanocni-preziti`
- Veřejná adresa hry: https://314pap.github.io/vanocni-preziti/
- Hra: **Vánoční Přežití: Cesta k 10. levelu**
- Po nasazení se hra přidá na rozcestník https://314pap.github.io/pipap-tvorba/ a připraví se příspěvek pro Facebook stránku **Pipap - nástroje srdcem i kódem**.

## Současný problém

Adresa https://314pap.github.io/vanocni-preziti/ zatím vrací 404. Repozitář obsahuje Vite + React + TypeScript zdrojový kód; kořenový `index.html` načítá `/src/main.tsx`, což prohlížeč na GitHub Pages sám nespustí. Chybí hotový statický build a nastavení nasazení.

## Co prosím udělej

1. Sestav Vite/React/TypeScript aplikaci do statické verze.
2. **Nepoužívej GitHub Actions.** Hotový build dej do složky `docs/` a přidej `docs/.nojekyll`, aby šly GitHub Pages zapnout z větve `main`, složky `/docs`.
3. Oprav všechny cesty k obrázkům a assetům pro podcestu `/vanocni-preziti/`. Nesmí zůstat absolutní odkazy typu `/src/assets/...`, které by na GitHub Pages mířily mimo repozitář.
4. Zkontroluj a případně odstraň nepoužívané serverové/AI Studio zbytky, pokud je hra opravdu nepotřebuje: `express`, `dotenv`, `@google/genai`, `.env.example` a serverovou Gemini schopnost v `metadata.json`. Nesmí v repozitáři zůstat žádný skutečný API klíč ani jiný secret.
5. Oprav nebo odstraň `test_e2e.mjs`, pokud Playwright není součástí projektu v `package.json`.
6. Ověř lokálně:
   - produkční build projde bez chyby,
   - náhled funguje i pod podcestou `/vanocni-preziti/`,
   - načtou se všechny obrázky,
   - hra se spustí a hlavní ovládání funguje na mobilu i počítači.
7. Přidej nebo uprav `README.md`: odkaz na veřejnou hru, stručný popis a ovládání.
8. Nahraj změny do větve `main` tohoto repozitáře.

## Po nahrání

Josef nebo Ziggy zapne v GitHubu **Settings → Pages → Deploy from a branch → `main` → `/docs`**, ověří živou adresu, přidá hru na rozcestník Pipap tvorby do sekce **Hry** a připraví Facebook příspěvek ke schválení.

Děkujeme!

Pipap
Slunce v duši ☀️
