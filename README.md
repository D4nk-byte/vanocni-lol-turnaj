# Vánoční LoL Turnaj – Webová aplikace

Kompletní full-stack webová aplikace v češtině pro organizaci **Vánočního turnaje v League of Legends** v designu **Hextech × Winterblessed**.

## Hlavní funkce
- **5 rotujících vánočních LoL skinů na pozadí** (*Winterblessed Diana, Santa Braum, Ambitious Elf Jinx, Winter Wonder Soraka, Snow Day Bard*) s unikátními světelnými a částicovými efekty při každém obnovení stránky.
- **Dvě striktně oddělená rozhraní:**
  - **Veřejný portál (`/`)** bez jakýchkoliv odkazů na administraci – podporuje mód **Před turnajem** (pouze týmy, soupisky a sponzoři) a **LIVE** (vizuální Single Elimination pavouk, skóre, vítězové, týmy, sponzoři).
  - **Skrytá administrace (`/sprava-turnaje`)** chráněná dlouhým přístupovým tokenem (`ADMIN_PASSWORD`) s **trvalým zablokováním (lockout)** po 10 chybných pokusech o přihlášení.
- **6 sekcí v administraci:**
  1. **Ovládání turnaje** – přepínání módu (`PRE_TOURNAMENT` / `LIVE`), úprava názvu/podtitulku, reset/seed dat.
  2. **Týmy a soupisky** – kompletní CRUD týmů (včetně nahrávání vlastní ikonky týmu) a hráčů (Riot ID, autentické LoL role, ranky, OP.GG/U.GG/DPM.LOL odkazy).
  3. **Zápasy a pavouk** – automatický generátor Single Elimination pavouka (náhodný los i ruční nasazení), ruční editace zápasů, skóre a automatický posun vítězů.
  4. **Sponzoři** – správa partnerů s klikacím odkazem na web, emoji nebo nahranou ikonkou.
  5. **Elo & Balanc** – vizuální graf síly týmů, nastavitelné bodování všech 11 ranků, individuální přepis bodů hráčů a 2 limity (*Offrole hranice* a *Maximální povolené elo*).
  6. **Editor textů** – živý vizuální náhled veřejné stránky s přímou úpravou libovolného textu kliknutím.

## Požadavky a spuštění

- **Node.js 22.13+ / 24+** (používá nativní `node:sqlite` bez nutnosti kompilovat C++ doplňky).

1. **Instalace závislostí:**
   ```bash
   npm install
   ```

2. **Konfigurace `.env`:**
   Zkopírujte `.env.example` do `.env` a vygenerujte silný náhodný token pro `ADMIN_PASSWORD` a `AUTH_SECRET`:
   ```bash
   cp .env.example .env
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```

3. **Inicializace databáze (volitelné):**
   SQLite databáze (`./data/tournament.db`) se vytvoří a naplní ukázkovými daty automaticky při prvním spuštění. Pro ruční reset na ukázková data spusťte:
   ```bash
   npm run seed
   ```

4. **Spuštění aplikace:**
   ```bash
   npm run build
   npm start
   ```
   *(Pro vývoj: `npm run dev`)*

## Odblokování administrace po trvalém lockoutu
Pokud dojde k 10 chybným pokusům o přihlášení, daná IP adresa je **trvale zablokována** v SQLite databázi. Správce s přístupem na server může lockout ručně vymazat příkazem:
```bash
npm run unlock-admin
```
