import { DatabaseSync } from "node:sqlite";
import fs from "fs";
import path from "path";
import { after } from "next/server";
import type {
  BracketFormat,
  BracketGroup,
  CustomPage,
  Match,
  MatchStatus,
  Player,
  PlayerRank,
  PlayerRole,
  PublicTextsMap,
  RankPointsMap,
  Sponsor,
  Streamer,
  StreamPlatform,
  Team,
  TournamentData,
  TournamentMode,
  TournamentSettings,
} from "./types";
import {
  DEFAULT_PUBLIC_TEXTS,
  DEFAULT_RANK_POINTS,
  getRoundLabel,
  ROLE_ORDER,
} from "./constants";
import { seedInitialData } from "./seed";
import {
  fetchCloudSnapshotTimestamp,
  fetchCloudSnapshotWithMeta,
  isCloudSyncConfigured,
  pushCloudSnapshot,
} from "./cloud-sync";

const globalForDb = globalThis as unknown as {
  __tournamentDb?: DatabaseSync;
  __cloudHydrated?: boolean;
  __cloudHydratingPromise?: Promise<void>;
  __lastCloudUpdatedAt?: string | null;
  __lastCloudCheckMs?: number;
};

function toPlain<T>(row: unknown): T {
  return { ...(row as Record<string, unknown>) } as T;
}

function toPlainArray<T>(rows: unknown[]): T[] {
  return rows.map((r) => ({ ...(r as Record<string, unknown>) }) as T);
}

function getDatabasePath(): string {
  if (process.env.VERCEL) {
    return "/tmp/tournament.db";
  }
  const configured = process.env.DATABASE_PATH || "./data/tournament.db";
  return path.isAbsolute(configured)
    ? configured
    : path.join(process.cwd(), configured);
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS tournament_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      name TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      mode TEXT NOT NULL CHECK (mode IN ('LOCK_IN', 'PRE_TOURNAMENT', 'LIVE')) DEFAULT 'PRE_TOURNAMENT',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS teams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      tag TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#38BDF8',
      logo_url TEXT NOT NULL DEFAULT '',
      seed_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS players (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      team_id INTEGER NOT NULL,
      riot_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT', 'SUB')),
      rank TEXT NOT NULL CHECK (rank IN (
        'UNRANKED', 'IRON', 'BRONZE', 'SILVER', 'GOLD',
        'PLATINUM', 'EMERALD', 'DIAMOND_4_3', 'DIAMOND_2_1',
        'MASTER_0_99', 'MASTER_100_299', 'MASTER_300_499',
        'GRANDMASTER', 'CHALLENGER'
      )),
      profile_url TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS matches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      round INTEGER NOT NULL,
      position INTEGER NOT NULL,
      round_name TEXT NOT NULL DEFAULT '',
      best_of INTEGER NOT NULL DEFAULT 1,
      team1_id INTEGER,
      team2_id INTEGER,
      score1 INTEGER NOT NULL DEFAULT 0,
      score2 INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED', 'LIVE', 'FINISHED')),
      winner_id INTEGER,
      next_match_id INTEGER,
      next_match_slot INTEGER CHECK (next_match_slot IN (1, 2) OR next_match_slot IS NULL),
      scheduled_time TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (team1_id) REFERENCES teams(id) ON DELETE SET NULL,
      FOREIGN KEY (team2_id) REFERENCES teams(id) ON DELETE SET NULL,
      FOREIGN KEY (winner_id) REFERENCES teams(id) ON DELETE SET NULL,
      FOREIGN KEY (next_match_id) REFERENCES matches(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS sponsors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      website_url TEXT NOT NULL DEFAULT '',
      icon_url TEXT NOT NULL DEFAULT '',
      emoji TEXT NOT NULL DEFAULT '',
      tier TEXT NOT NULL DEFAULT 'Partner',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_login_security (
      ip TEXT PRIMARY KEY,
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked INTEGER NOT NULL DEFAULT 0,
      last_attempt_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pages (
      slug TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      content TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS streamers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      stream_url TEXT NOT NULL,
      platform TEXT NOT NULL DEFAULT 'TWITCH',
      avatar_url TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      is_live INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  // Safe schema migrations for Elo settings & individual player points
  const settingsCols = (
    db.prepare("PRAGMA table_info(tournament_settings)").all() as { name: string }[]
  ).map((c) => c.name);

  if (!settingsCols.includes("elo_offrole_threshold")) {
    db.exec(
      "ALTER TABLE tournament_settings ADD COLUMN elo_offrole_threshold REAL NOT NULL DEFAULT 25"
    );
  }
  if (!settingsCols.includes("elo_max_threshold")) {
    db.exec(
      "ALTER TABLE tournament_settings ADD COLUMN elo_max_threshold REAL NOT NULL DEFAULT 28"
    );
  }
  if (!settingsCols.includes("rank_points_json")) {
    db.exec(
      `ALTER TABLE tournament_settings ADD COLUMN rank_points_json TEXT NOT NULL DEFAULT '${JSON.stringify(DEFAULT_RANK_POINTS)}'`
    );
  }
  if (!settingsCols.includes("custom_texts_json")) {
    db.exec(
      `ALTER TABLE tournament_settings ADD COLUMN custom_texts_json TEXT NOT NULL DEFAULT '{}'`
    );
  }
  if (!settingsCols.includes("bracket_format")) {
    db.exec(
      `ALTER TABLE tournament_settings ADD COLUMN bracket_format TEXT NOT NULL DEFAULT 'SINGLE_ELIMINATION'`
    );
  }
  if (!settingsCols.includes("elo_current_weight")) {
    db.exec(
      "ALTER TABLE tournament_settings ADD COLUMN elo_current_weight REAL NOT NULL DEFAULT 60"
    );
  }
  if (!settingsCols.includes("elo_peak_years")) {
    db.exec(
      "ALTER TABLE tournament_settings ADD COLUMN elo_peak_years REAL NOT NULL DEFAULT 2"
    );
  }
  if (!settingsCols.includes("elo_flex_weight")) {
    db.exec(
      "ALTER TABLE tournament_settings ADD COLUMN elo_flex_weight REAL NOT NULL DEFAULT 100"
    );
  }
  if (!settingsCols.includes("show_public_elo_warnings")) {
    db.exec(
      "ALTER TABLE tournament_settings ADD COLUMN show_public_elo_warnings INTEGER NOT NULL DEFAULT 1"
    );
  }

  // Migrate tournament_settings CHECK constraint to include 'LOCK_IN' if needed
  const settingsTableRow = db
    .prepare(
      "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'tournament_settings'"
    )
    .get() as { sql?: string } | undefined;

  if (settingsTableRow?.sql && !settingsTableRow.sql.includes("LOCK_IN")) {
    db.exec("BEGIN");
    try {
      db.exec(`
        CREATE TABLE tournament_settings_new (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          name TEXT NOT NULL,
          subtitle TEXT NOT NULL,
          mode TEXT NOT NULL CHECK (mode IN ('LOCK_IN', 'PRE_TOURNAMENT', 'LIVE')) DEFAULT 'PRE_TOURNAMENT',
          updated_at TEXT NOT NULL,
          elo_offrole_threshold REAL NOT NULL DEFAULT 25,
          elo_max_threshold REAL NOT NULL DEFAULT 28,
          rank_points_json TEXT NOT NULL DEFAULT '${JSON.stringify(DEFAULT_RANK_POINTS)}',
          custom_texts_json TEXT NOT NULL DEFAULT '{}',
          bracket_format TEXT NOT NULL DEFAULT 'SINGLE_ELIMINATION',
          elo_current_weight REAL NOT NULL DEFAULT 60,
          elo_peak_years REAL NOT NULL DEFAULT 2,
          elo_flex_weight REAL NOT NULL DEFAULT 100
        );
        INSERT INTO tournament_settings_new (
          id, name, subtitle, mode, updated_at,
          elo_offrole_threshold, elo_max_threshold,
          rank_points_json, custom_texts_json, bracket_format,
          elo_current_weight, elo_peak_years, elo_flex_weight
        )
        SELECT
          id, name, subtitle, mode, updated_at,
          elo_offrole_threshold, elo_max_threshold,
          rank_points_json, custom_texts_json, bracket_format,
          elo_current_weight, elo_peak_years, elo_flex_weight
        FROM tournament_settings;
        DROP TABLE tournament_settings;
        ALTER TABLE tournament_settings_new RENAME TO tournament_settings;
      `);
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }

  const playerCols = (
    db.prepare("PRAGMA table_info(players)").all() as { name: string }[]
  ).map((c) => c.name);

  if (!playerCols.includes("custom_points")) {
    db.exec("ALTER TABLE players ADD COLUMN custom_points REAL DEFAULT NULL");
  }
  if (!playerCols.includes("peak_rank")) {
    db.exec("ALTER TABLE players ADD COLUMN peak_rank TEXT DEFAULT NULL");
  }
  if (!playerCols.includes("flex_rank")) {
    db.exec("ALTER TABLE players ADD COLUMN flex_rank TEXT DEFAULT NULL");
  }
  if (!playerCols.includes("flex_peak_rank")) {
    db.exec("ALTER TABLE players ADD COLUMN flex_peak_rank TEXT DEFAULT NULL");
  }
  if (!playerCols.includes("peak_is_all_time")) {
    db.exec(
      "ALTER TABLE players ADD COLUMN peak_is_all_time INTEGER NOT NULL DEFAULT 0"
    );
  }
  if (!playerCols.includes("is_captain")) {
    db.exec(
      "ALTER TABLE players ADD COLUMN is_captain INTEGER NOT NULL DEFAULT 0"
    );
  }

  // Migrate players CHECK constraint to include split Diamond & Master tiers
  const playersTableRow = db
    .prepare(
      "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'players'"
    )
    .get() as { sql?: string } | undefined;

  if (
    playersTableRow?.sql &&
    (!playersTableRow.sql.includes("DIAMOND_4_3") ||
      !playersTableRow.sql.includes("MASTER_0_99"))
  ) {
    db.exec("PRAGMA foreign_keys = OFF");
    db.exec("BEGIN");
    try {
      db.exec(`
        CREATE TABLE players_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          team_id INTEGER NOT NULL,
          riot_id TEXT NOT NULL,
          role TEXT NOT NULL CHECK (role IN ('TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT', 'SUB')),
          rank TEXT NOT NULL CHECK (rank IN (
            'UNRANKED', 'IRON', 'BRONZE', 'SILVER', 'GOLD',
            'PLATINUM', 'EMERALD', 'DIAMOND_4_3', 'DIAMOND_2_1',
            'MASTER_0_99', 'MASTER_100_299', 'MASTER_300_499',
            'GRANDMASTER', 'CHALLENGER'
          )),
          profile_url TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL,
          custom_points REAL DEFAULT NULL,
          peak_rank TEXT DEFAULT NULL,
          flex_rank TEXT DEFAULT NULL,
          flex_peak_rank TEXT DEFAULT NULL,
          peak_is_all_time INTEGER NOT NULL DEFAULT 0,
          is_captain INTEGER NOT NULL DEFAULT 0,
          FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE
        );
        INSERT INTO players_new (
          id, team_id, riot_id, role, rank, profile_url, created_at,
          custom_points, peak_rank, flex_rank, flex_peak_rank, peak_is_all_time, is_captain
        )
        SELECT
          id, team_id, riot_id, role,
          CASE WHEN rank = 'DIAMOND' THEN 'DIAMOND_4_3' WHEN rank = 'MASTER' THEN 'MASTER_0_99' ELSE rank END,
          profile_url, created_at,
          custom_points,
          CASE WHEN peak_rank = 'DIAMOND' THEN 'DIAMOND_4_3' WHEN peak_rank = 'MASTER' THEN 'MASTER_0_99' ELSE peak_rank END,
          CASE WHEN flex_rank = 'DIAMOND' THEN 'DIAMOND_4_3' WHEN flex_rank = 'MASTER' THEN 'MASTER_0_99' ELSE flex_rank END,
          CASE WHEN flex_peak_rank = 'DIAMOND' THEN 'DIAMOND_4_3' WHEN flex_peak_rank = 'MASTER' THEN 'MASTER_0_99' ELSE flex_peak_rank END,
          COALESCE(peak_is_all_time, 0),
          COALESCE(is_captain, 0)
        FROM players;
        DROP TABLE players;
        ALTER TABLE players_new RENAME TO players;
      `);
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    } finally {
      db.exec("PRAGMA foreign_keys = ON");
    }
  }

  const matchCols = (
    db.prepare("PRAGMA table_info(matches)").all() as { name: string }[]
  ).map((c) => c.name);

  if (!matchCols.includes("bracket_group")) {
    db.exec(
      "ALTER TABLE matches ADD COLUMN bracket_group TEXT NOT NULL DEFAULT 'UPPER'"
    );
  }
  if (!matchCols.includes("loser_next_match_id")) {
    db.exec("ALTER TABLE matches ADD COLUMN loser_next_match_id INTEGER DEFAULT NULL");
  }
  if (!matchCols.includes("loser_next_match_slot")) {
    db.exec("ALTER TABLE matches ADD COLUMN loser_next_match_slot INTEGER DEFAULT NULL");
  }

  const existingSettings = db
    .prepare("SELECT id FROM tournament_settings WHERE id = 1")
    .get();

  if (!existingSettings) {
    seedInitialData(db);
  }

  ensureDefaultPages(db);
}

const DEFAULT_PAGES: Omit<CustomPage, "updated_at">[] = [
  {
    slug: "informace",
    title: "Informace o turnaji",
    subtitle: "Předběžný termín, formát, kapacita týmů, afterparty a kontakt na organizátora",
    content: `> **Hledáme angažované týmy!** Aby se turnaj uskutečnil, je potřeba přihlásit **alespoň 4 týmy** — pokud máte chuť hrát, ozvěte se prosím co nejdříve.

## Základní přehled

| | |
|---|---|
| **Předběžný termín** | **Neděle 27. 12. 2026** *(zatím vede, finálně se ještě potvrdí)* |
| **Čas hraní** | **cca 13:00 – 20:00** *(maximálně)* |
| **Počet zápasů** | **Maximálně 7 zápasů** na tým |
| **Počet týmů** | **Minimálně 4 týmy**, maximálně **8 týmů** |
| **Bodový limit týmu** | Max. **[limit] bodů** *(offrole nad **[offrole] bodů**)* |
| **Startovné** | *Bude upřesněno* *(zvažuje se navýšení oproti minulým ročníkům)* |
| **Afterparty** | Jako vždy po turnaji **U Supa** |

---

## Formát a harmonogram

- **Herní čas:** Hraje se přibližně od **13:00 do 20:00** (maximálně), abychom stihli vše v rozumném tempu.
- **Maximálně 7 zápasů:** Turnaj je koncipován stejně jako každý rok tak, aby každý tým odehrál **maximálně 7 zápasů**.
- **Minimální účast:** Aby se turnaj vůbec uskutečnil, potřebujeme **alespoň 4 týmy** — prosíme zájemce, aby se ozývali včas.
- **Maximální kapacita (cap):** Maximálně **8 týmů** — pro 9 nebo 10 týmů prakticky nejde vymyslet dostatečně rychlý a zároveň spravedlivý formát.

---

## Termín a startovné

- **Datum turnaje:** V tuto chvíli vyhrává **neděle 27. 12. 2026**, která vychází jako nejlepší termín. Finální potvrzení ještě proběhne podle domluvy.
- **Startovné:** Zvažuje se navýšení startovného, přesná částka bude upřesněna po domluvě se všemi účastníky.

---

## Afterparty

- Po skončení turnaje (po **20:00**) proběhne jako každý rok tradiční **afterparty U Supa**! Počítejte s tím rovnou do večerních plánů.

---

## Přihlášky a dotazy

> Veškeré otázky k turnaji, přihlášky týmů i případné nejasnosti pište přímo do DM **Magičovi** na Discordu: [ustinadlabem](https://discord.com/users/419952713540042753/).`,
  },
  {
    slug: "pravidla",
    title: "Pravidla turnaje",
    subtitle: "Závazná pravidla pro bodové hodnocení, High Elo limity, draft, pauzy a fair-play",
    content: `> Zdravím příznivce LoL gaming turnaje. Dovolte mi připomenout pravidla z minulého roku, která budou s několika úpravami platná i letos, aby nedošlo k nesrovnalostem.

# HIGH ELO RULE

Jelikož se jedná o čistě **AMATÉRSKÝ a PŘÁTELSKÝ turnaj**, jehož cílem je zajistit všem týmům co nejvyrovnanější šance na vítězství, nepřeji si, aby se turnaje zúčastnil kdokoliv, kdo na libovolném účtu v SoloQ nebo FlexQ kdykoliv dosáhl ranku [rank:Master] **500+ LP**, [rank:Grandmaster] nebo [rank:Challenger], včetně poloprofesionálních a profesionálních hráčů.

## 1. Bodové ohodnocení hráčů

Každému hráči bude přidělena bodová hodnota na základě jeho **aktuálního ranku ([vaha_aktualni] %)** a **nejvyššího dosaženého ranku za poslední [peak_roky] roky ([vaha_peak] %)**.

| Rank | Body |
|---|---:|
| [rank:Iron] | **[body:Iron] b.** |
| [rank:Bronze] | **[body:Bronze] b.** |
| [rank:Silver] | **[body:Silver] b.** |
| [rank:Gold] | **[body:Gold] b.** |
| [rank:Platinum] | **[body:Platinum] b.** |
| [rank:Emerald] | **[body:Emerald] b.** |
| [rank:Diamond] **IV–III** | **[body:Diamond] b.** |
| [rank:Diamond] **II–I** | **8,5 b.** |
| [rank:Master] **0–99 LP** | **9,5 b.** |
| [rank:Master] **100–299 LP** | **10,5 b.** |
| [rank:Master] **300–499 LP** | **12 b.** |
| [rank:Master] **500+ LP** | Zákaz účasti |
| [rank:Grandmaster] | Zákaz účasti |
| [rank:Challenger] | Zákaz účasti |

Pro účely bodového hodnocení má FlexQ váhu **[vaha_flex] %** vůči SoloQ. Při stanovení aktuálního i historického ranku se vždy započítává nejvyšší relevantní rank ze všech účtů daného hráče.

> **Výsledné body hráče = (aktuální body × [vaha_aktualni] %) + (historické body × [vaha_peak] %)**

### Hodnocení neaktivních hráčů
- Pokud je hráč aktuálně [rank:Unranked] v SoloQ i FlexQ, ale v posledních [peak_roky] letech hrál rankedy, jeho aktuální bodová hodnota odpovídá nejvyššímu dosaženému ranku za poslední [peak_roky] roky **minus 2 body**.
- Pokud hráč v posledních [peak_roky] letech neodehrál žádný ranked zápas, bude se počítat jeho nejvyšší dosažený rank za celou historii hraní (*all-time peak*). Jeho aktuální bodová hodnota bude odpovídat **50 % hodnoty tohoto maxima**, přičemž odpočet musí činit **minimálně 2 body**.
- Žádná bodová hodnota nesmí být záporná.

## 2. Bodové ohodnocení týmů

Celková bodová síla týmu je součtem výsledných bodových hodnot všech pěti hráčů.

- **Offrole hranice týmu:** **[offrole] bodů**
- **Maximální povolená bodová síla týmu:** **[limit] bodů**
- **Doporučený maximální počet [rank:Master] hráčů v jednom týmu:** **2**

Překročí-li tým stanovený bodový limit, bude muset upravit svou sestavu.

> Splnění bodového limitu automaticky neznamená schválení sestavy pořadatelem.

## 3. Omezení HIGH ELO hráčů

Hráči, kteří za poslední 2 roky dosáhli ranku [rank:Master] na libovolném účtu v SoloQ nebo FlexQ, nebudou moci hrát svou **MAIN ROLI** ([role:TOP] [role:JUNGLE] [role:MID] [role:ADC] [role:SUPPORT]) ani své **TOP 3 CHAMPIONY** podle mastery pointů.

- Na hráče, kteří dosáhli [rank:Master] před více než 2 lety, se tato omezení nevztahují.
- Hráči s rankem [rank:Diamond] a nižším nemají žádná individuální omezení, pokud v posledních 2 letech nedosáhli [rank:Master].
- U dlouhodobě neaktivních hráčů a dalších nestandardních případů si pořadatel vyhrazuje právo rozhodnout individuálně.

## 4. Individuální výjimky

Jelikož smyslem těchto omezení není trestat kvalitní hráče, ale vybalancovat jednotlivé týmy, může pořadatel v závislosti na celkové bodové síle týmu udělit následující výjimky:

- **Povolení MAIN ROLE:** **+0,75 bodu** k výslednému hodnocení hráče.
- **Povolení TOP 3 CHAMPIONŮ:** **+0,25 bodu** k výslednému hodnocení hráče.
- **Úplné zrušení obou omezení:** **+1 bod** k výslednému hodnocení hráče.

Výjimky budou udělovány zejména týmům, jejichž bodová síla se nachází výrazně pod průměrem všech přihlášených týmů.

> Na udělení výjimky nevzniká automatický nárok. Veškeré výjimky musí být schváleny pořadatelem před zahájením turnaje a započítávají se do maximálního bodového limitu **[limit] bodů**.

---

# SILNĚJŠÍ PES ŠUKÁ

Pořadatel si vyhrazuje právo upravit pravidla podle potřeby a provést všechny další úpravy považované za nezbytné pro úspěšné uspořádání turnaje.

Pořadatel si rovněž vyhrazuje právo individuálně upravit bodové hodnocení hráče, pokud existují důvodné a doložitelné skutečnosti nasvědčující tomu, že jeho evidovaný rank neodpovídá jeho skutečné herní výkonnosti.

Hráči jsou odpovědní za pravidelnou kontrolu pravidel, a to zejména před samotnou událostí, aby se ujistili, že je plně dodržují.

> Hráči musí chápat, že uvedená pravidla slouží jako vodítko pro zajištění férové a soutěžní hry.

---

# HRA

- Kapitán týmu na **levé straně** je povinen vytvořit herní místnost.
- Všechny zápasy se hrají: **Custom Match, Tournament Draft, 5v5** (nestanoví-li pořadatel výjimku).
- Role hráčů se nemohou měnit v průběhu turnaje. Tým má právo na jednoho univerzálního náhradníka [role:SUB].
- Náhradník [role:SUB] podléhá stejným pravidlům bodového hodnocení a individuálním omezením jako ostatní hráči. Sestava s náhradníkem nesmí překročit limit **[limit] bodů**.
- V champion selectu nemusí být hráči seřazeni podle toho, jakou roli hrají.
- Místo draftování v klientu můžete využít stránky typu [draftlol.dawe.gg](https://draftlol.dawe.gg/) a následně svůj draft převést do Blind Picku. Doporučuje se prostudovat si tento typ stránek, ať se pak neztrácí čas.
- **Není povoleno kapitulovat** v průběhu zápasu (**/ff**).
- Kapitán výherního týmu po každém zápase pošle do **#mvp** screenshot pozápasových statistik a napíše k tomu, koho vybral(i) jako nejlepšího hráče v daném zápase (**MVP**).

---

# CHYBY PŘI DRAFTU

Pokud dojde k omylu při výběru nebo zákazu šampiona, tým musí okamžitě informovat soupeře. Restart je doporučený, aby byla zachována sportovní atmosféra, ale není povinný, pokud to časové omezení neumožňuje. Dávejte pozor při výběru šampionů během draftu.

Pokud dojde k problémům v draftu, které by měly za důsledek, že draft bude trvat **více než 10 minut**, zápas se odehraje v **Blind Picku**. Tým, který bude úmyslně zneužívat toto pravidlo, bude potrestán **20 ranami bičem a kontumační prohrou**.

> Individuální omezení HIGH ELO hráčů platí bez ohledu na způsob draftování.

---

# PŘERUŠENÍ HRY

- Každý tým má povoleno **jedno přerušení („Pause“)** na zápas v případě odpojení hráče nebo technické závady.
- Přerušení může trvat **maximálně 5 minut**, bez ohledu na stav postiženého hráče.
- Oba týmy musí potvrdit, že jsou **„Připraveni“**, než se přerušení ukončí.
- Nepovolené přerušení se považuje za **„zneužití chyby“** a zápas bude pro tým, který přerušení provedl, ztracen.

---

# FAIRPLAY

Následující jednání bude považováno za nespravedlivou hru:

- Použití jakéhokoliv podvodného programu a/nebo programu na hackování mapy.
- Úmyslné odpojení bez řádného a jasně uvedeného důvodu.
- Záměrné umožnění soupeři vyhrát zápas.
- Nesportovní nebo rušivé chování, jako například nevhodné a/nebo neprofesionální jednání vůči jinému hráči nebo turnajovému rozhodčímu.
- Využití herní chyby.
- Použití neoprávněného hráče (tzv. *„ringing“*).
- Úmyslné zatajení alternativního účtu, aktuálního či historicky dosaženého ranku.
- Úmyslné snižování ranku za účelem získání nižšího bodového hodnocení.
- Poskytnutí nepravdivých informací o hlavní roli či TOP 3 championech.
- Porušení individuálních omezení stanovených v rámci **HIGH ELO RULE**.
- Použití neschváleného náhradníka [role:SUB] nebo neoprávněná změna sestavy.

Každý hráč je povinen na vyžádání pořadatele poskytnout pravdivé informace o svých účtech a historii ranked zápasů.

> Pokud bude zjištěno, že některý hráč spáchal jakékoliv z výše uvedených porušení považovaných za nespravedlivou hru, může být dle uvážení pořadatele turnaje nebo polního soudu potrestán **napomenutím, kontumací zápasu nebo diskvalifikací z turnaje**.

Během turnaje může pořadatel stanovit další jednání, která budou považována za nespravedlivou hru.`,
  },
];

const RULES_MIGRATION_ID = "rules_update_2026_v3";
const RULES_MIGRATION_CUTOFF_ISO = "2026-11-28T18:05:00.000Z";
const INFO_MIGRATION_ID = "info_update_2026_v4";
const INFO_MIGRATION_CUTOFF_ISO = "2026-11-28T18:05:00.000Z";

function ensureDefaultPages(db: DatabaseSync) {
  const now = new Date().toISOString();
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO pages (slug, title, subtitle, content, updated_at)
     VALUES (?, ?, ?, ?, ?)`
  );
  for (const p of DEFAULT_PAGES) {
    stmt.run(p.slug, p.title, p.subtitle, p.content, now);
  }
  applyOneTimeRulesMigration(db);
  applyOneTimeInfoMigration(db);
}

function applyOneTimePageMigration(
  db: DatabaseSync,
  slug: string,
  migrationId: string,
  cutoffIso: string,
  forceCheckTimestamp = false
): boolean {
  const already = db
    .prepare("SELECT id FROM schema_migrations WHERE id = ?")
    .get(migrationId);

  if (already && !forceCheckTimestamp) return false;

  const pageDefault = DEFAULT_PAGES.find((p) => p.slug === slug);
  if (!pageDefault) return false;

  const existing = db
    .prepare("SELECT updated_at FROM pages WHERE slug = ?")
    .get(slug) as { updated_at?: string } | undefined;

  const now = new Date().toISOString();

  // Only overwrite if the existing page predates this update (preserves any future admin edits)
  if (!existing?.updated_at || existing.updated_at < cutoffIso) {
    db.prepare(
      `INSERT OR REPLACE INTO pages (slug, title, subtitle, content, updated_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(slug, pageDefault.title, pageDefault.subtitle, pageDefault.content, now);

    db.prepare(
      `INSERT OR IGNORE INTO schema_migrations (id, applied_at) VALUES (?, ?)`
    ).run(migrationId, now);
    return true;
  }

  db.prepare(
    `INSERT OR IGNORE INTO schema_migrations (id, applied_at) VALUES (?, ?)`
  ).run(migrationId, now);
  return false;
}

function applyOneTimeRulesMigration(db: DatabaseSync, forceCheckTimestamp = false): boolean {
  return applyOneTimePageMigration(
    db,
    "pravidla",
    RULES_MIGRATION_ID,
    RULES_MIGRATION_CUTOFF_ISO,
    forceCheckTimestamp
  );
}

function applyOneTimeInfoMigration(db: DatabaseSync, forceCheckTimestamp = false): boolean {
  return applyOneTimePageMigration(
    db,
    "informace",
    INFO_MIGRATION_ID,
    INFO_MIGRATION_CUTOFF_ISO,
    forceCheckTimestamp
  );
}

export function getDb(): DatabaseSync {
  if (!globalForDb.__tournamentDb) {
    const dbPath = getDatabasePath();
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const db = new DatabaseSync(dbPath);
    initSchema(db);
    globalForDb.__tournamentDb = db;
  }
  return globalForDb.__tournamentDb;
}

interface SettingsRow {
  id: number;
  name: string;
  subtitle: string;
  mode: TournamentMode;
  bracket_format: BracketFormat;
  elo_offrole_threshold: number;
  elo_max_threshold: number;
  elo_current_weight: number;
  elo_peak_years: number;
  elo_flex_weight: number;
  show_public_elo_warnings?: number;
  rank_points_json: string;
  custom_texts_json: string;
  updated_at: string;
}

export function getSettings(): TournamentSettings {
  const db = getDb();
  const row = toPlain<SettingsRow>(
    db.prepare("SELECT * FROM tournament_settings WHERE id = 1").get()
  );

  let parsedRankPoints: RankPointsMap = { ...DEFAULT_RANK_POINTS };
  if (row.rank_points_json) {
    try {
      const parsed = JSON.parse(row.rank_points_json) as Partial<RankPointsMap> & {
        DIAMOND?: number;
        MASTER?: number;
      };
      parsedRankPoints = { ...DEFAULT_RANK_POINTS, ...parsed };
      if (parsed.DIAMOND_4_3 === undefined && typeof parsed.DIAMOND === "number") {
        parsedRankPoints.DIAMOND_4_3 = parsed.DIAMOND;
      }
      if (parsed.DIAMOND_2_1 === undefined && typeof parsed.DIAMOND === "number") {
        parsedRankPoints.DIAMOND_2_1 = Math.max(
          DEFAULT_RANK_POINTS.DIAMOND_2_1,
          Math.round((parsed.DIAMOND + 0.5) * 100) / 100
        );
      }
      if (parsed.MASTER_0_99 === undefined && typeof parsed.MASTER === "number") {
        parsedRankPoints.MASTER_0_99 = parsed.MASTER;
      }
    } catch {
      parsedRankPoints = { ...DEFAULT_RANK_POINTS };
    }
  }

  let parsedTexts: PublicTextsMap = { ...DEFAULT_PUBLIC_TEXTS };
  if (row.custom_texts_json) {
    try {
      const parsed = JSON.parse(row.custom_texts_json) as Partial<PublicTextsMap>;
      parsedTexts = { ...DEFAULT_PUBLIC_TEXTS, ...parsed };
    } catch {
      parsedTexts = { ...DEFAULT_PUBLIC_TEXTS };
    }
  }

  return {
    id: row.id,
    name: row.name,
    subtitle: row.subtitle,
    mode: row.mode,
    bracket_format: row.bracket_format || "SINGLE_ELIMINATION",
    elo_offrole_threshold:
      typeof row.elo_offrole_threshold === "number"
        ? row.elo_offrole_threshold
        : 25,
    elo_max_threshold:
      typeof row.elo_max_threshold === "number" ? row.elo_max_threshold : 28,
    elo_current_weight:
      typeof row.elo_current_weight === "number" &&
      Number.isFinite(row.elo_current_weight)
        ? Math.min(100, Math.max(0, row.elo_current_weight))
        : 60,
    elo_peak_years:
      typeof row.elo_peak_years === "number" &&
      Number.isFinite(row.elo_peak_years)
        ? Math.max(0, Math.round(row.elo_peak_years))
        : 2,
    elo_flex_weight:
      typeof row.elo_flex_weight === "number" &&
      Number.isFinite(row.elo_flex_weight)
        ? Math.min(100, Math.max(0, row.elo_flex_weight))
        : 100,
    show_public_elo_warnings:
      row.show_public_elo_warnings === undefined
        ? true
        : Boolean(row.show_public_elo_warnings),
    rank_points: parsedRankPoints,
    custom_texts: parsedTexts,
    updated_at: row.updated_at,
  };
}

export function updateSettings(input: {
  name?: string;
  subtitle?: string;
  mode?: TournamentMode;
  bracket_format?: BracketFormat;
  elo_offrole_threshold?: number;
  elo_max_threshold?: number;
  elo_current_weight?: number;
  elo_peak_years?: number;
  elo_flex_weight?: number;
  show_public_elo_warnings?: boolean;
  rank_points?: Partial<RankPointsMap>;
  custom_texts?: Partial<PublicTextsMap>;
}): TournamentSettings {
  const db = getDb();
  const current = getSettings();
  const nextName = input.name !== undefined ? input.name.trim() : current.name;
  const nextSubtitle =
    input.subtitle !== undefined ? input.subtitle.trim() : current.subtitle;
  const nextMode = input.mode ?? current.mode;
  const nextFormat = input.bracket_format ?? current.bracket_format;
  const nextOffrole =
    input.elo_offrole_threshold !== undefined &&
    Number.isFinite(input.elo_offrole_threshold)
      ? input.elo_offrole_threshold
      : current.elo_offrole_threshold;
  const nextMax =
    input.elo_max_threshold !== undefined &&
    Number.isFinite(input.elo_max_threshold)
      ? input.elo_max_threshold
      : current.elo_max_threshold;
  const nextCurrentWeight =
    input.elo_current_weight !== undefined &&
    Number.isFinite(input.elo_current_weight)
      ? Math.min(100, Math.max(0, input.elo_current_weight))
      : current.elo_current_weight;
  const nextPeakYears =
    input.elo_peak_years !== undefined &&
    Number.isFinite(input.elo_peak_years)
      ? Math.max(0, Math.round(input.elo_peak_years))
      : current.elo_peak_years;
  const nextFlexWeight =
    input.elo_flex_weight !== undefined &&
    Number.isFinite(input.elo_flex_weight)
      ? Math.min(100, Math.max(0, input.elo_flex_weight))
      : current.elo_flex_weight;
  const nextShowPublicEloWarnings =
    input.show_public_elo_warnings !== undefined
      ? Boolean(input.show_public_elo_warnings)
      : current.show_public_elo_warnings;
  const nextRankPoints: RankPointsMap = input.rank_points
    ? { ...current.rank_points, ...input.rank_points }
    : current.rank_points;
  const nextCustomTexts: PublicTextsMap = input.custom_texts
    ? { ...current.custom_texts, ...input.custom_texts }
    : current.custom_texts;
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE tournament_settings
     SET name = ?, subtitle = ?, mode = ?, bracket_format = ?,
         elo_offrole_threshold = ?, elo_max_threshold = ?,
         elo_current_weight = ?, elo_peak_years = ?, elo_flex_weight = ?,
         show_public_elo_warnings = ?,
         rank_points_json = ?, custom_texts_json = ?, updated_at = ?
     WHERE id = 1`
  ).run(
    nextName || current.name,
    nextSubtitle,
    nextMode,
    nextFormat,
    nextOffrole,
    nextMax,
    nextCurrentWeight,
    nextPeakYears,
    nextFlexWeight,
    nextShowPublicEloWarnings ? 1 : 0,
    JSON.stringify(nextRankPoints),
    JSON.stringify(nextCustomTexts),
    now
  );

  scheduleCloudSync();
  return getSettings();
}

export function getTeamsWithPlayers(): Team[] {
  const db = getDb();
  const teamRows = toPlainArray<Omit<Team, "players">>(
    db.prepare("SELECT * FROM teams ORDER BY seed_order ASC, id ASC").all()
  );
  const playerRows = toPlainArray<
    Omit<Player, "peak_is_all_time" | "is_captain"> & {
      peak_is_all_time?: number;
      is_captain?: number;
    }
  >(db.prepare("SELECT * FROM players ORDER BY id ASC").all()).map((p) => ({
    ...p,
    peak_is_all_time: Boolean(p.peak_is_all_time),
    is_captain: Boolean(p.is_captain),
  }));

  const playersByTeam = new Map<number, Player[]>();
  for (const player of playerRows) {
    const list = playersByTeam.get(player.team_id) ?? [];
    list.push(player);
    playersByTeam.set(player.team_id, list);
  }

  return teamRows.map((team) => {
    const roster = playersByTeam.get(team.id) ?? [];
    roster.sort((a, b) => (ROLE_ORDER[a.role] ?? 99) - (ROLE_ORDER[b.role] ?? 99));
    return {
      ...team,
      players: roster,
    };
  });
}

export function getMatches(): Match[] {
  const db = getDb();
  return toPlainArray<Match>(
    db
      .prepare("SELECT * FROM matches ORDER BY round ASC, position ASC, id ASC")
      .all()
  );
}

export function getSponsors(): Sponsor[] {
  const db = getDb();
  return toPlainArray<Sponsor>(
    db.prepare("SELECT * FROM sponsors ORDER BY sort_order ASC, id ASC").all()
  );
}

export function createSponsor(input: {
  name: string;
  website_url?: string;
  icon_url?: string;
  emoji?: string;
  tier?: string;
}): Sponsor {
  const db = getDb();
  const now = new Date().toISOString();
  const maxOrderRow = db
    .prepare("SELECT COALESCE(MAX(sort_order), 0) AS maxOrder FROM sponsors")
    .get() as { maxOrder: number };

  const result = db
    .prepare(
      `INSERT INTO sponsors (name, website_url, icon_url, emoji, tier, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.name.trim(),
      input.website_url?.trim() || "",
      input.icon_url?.trim() || "",
      input.emoji?.trim() || "",
      input.tier?.trim() || "Partner",
      maxOrderRow.maxOrder + 1,
      now
    );

  const created = db
    .prepare("SELECT * FROM sponsors WHERE id = ?")
    .get(Number(result.lastInsertRowid)) as unknown as Sponsor;
  scheduleCloudSync();
  return created;
}

export function updateSponsor(
  id: number,
  input: {
    name?: string;
    website_url?: string;
    icon_url?: string;
    emoji?: string;
    tier?: string;
    sort_order?: number;
  }
): Sponsor | null {
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM sponsors WHERE id = ?")
    .get(id) as unknown as Sponsor | undefined;
  if (!existing) return null;

  db.prepare(
    `UPDATE sponsors
     SET name = ?, website_url = ?, icon_url = ?, emoji = ?, tier = ?, sort_order = ?
     WHERE id = ?`
  ).run(
    input.name !== undefined ? input.name.trim() : existing.name,
    input.website_url !== undefined ? input.website_url.trim() : existing.website_url,
    input.icon_url !== undefined ? input.icon_url.trim() : existing.icon_url,
    input.emoji !== undefined ? input.emoji.trim() : existing.emoji,
    input.tier !== undefined ? input.tier.trim() : existing.tier,
    input.sort_order !== undefined ? input.sort_order : existing.sort_order,
    id
  );

  const updated = db
    .prepare("SELECT * FROM sponsors WHERE id = ?")
    .get(id) as unknown as Sponsor;
  scheduleCloudSync();
  return updated;
}

export function deleteSponsor(id: number): boolean {
  const db = getDb();
  const result = db.prepare("DELETE FROM sponsors WHERE id = ?").run(id);
  if (result.changes > 0) scheduleCloudSync();
  return result.changes > 0;
}

export function getStreamers(): Streamer[] {
  const db = getDb();
  const rows = toPlainArray<Omit<Streamer, "is_live"> & { is_live: number }>(
    db
      .prepare(
        "SELECT * FROM streamers ORDER BY is_live DESC, sort_order ASC, id ASC"
      )
      .all()
  );
  return rows.map((r) => ({ ...r, is_live: Boolean(r.is_live) }));
}

export function createStreamer(input: {
  name: string;
  stream_url: string;
  platform?: StreamPlatform;
  avatar_url?: string;
  description?: string;
  is_live?: boolean;
}): Streamer {
  const db = getDb();
  const now = new Date().toISOString();
  const maxOrderRow = db
    .prepare("SELECT COALESCE(MAX(sort_order), 0) AS maxOrder FROM streamers")
    .get() as { maxOrder: number };

  const result = db
    .prepare(
      `INSERT INTO streamers (name, stream_url, platform, avatar_url, description, is_live, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.name.trim(),
      input.stream_url.trim(),
      input.platform ?? "TWITCH",
      input.avatar_url?.trim() || "",
      input.description?.trim() || "",
      input.is_live ? 1 : 0,
      maxOrderRow.maxOrder + 1,
      now
    );

  const row = toPlain<Omit<Streamer, "is_live"> & { is_live: number }>(
    db
      .prepare("SELECT * FROM streamers WHERE id = ?")
      .get(Number(result.lastInsertRowid))
  );
  scheduleCloudSync();
  return { ...row, is_live: Boolean(row.is_live) };
}

export function updateStreamer(
  id: number,
  input: {
    name?: string;
    stream_url?: string;
    platform?: StreamPlatform;
    avatar_url?: string;
    description?: string;
    is_live?: boolean;
    sort_order?: number;
  }
): Streamer | null {
  const db = getDb();
  const raw = db.prepare("SELECT * FROM streamers WHERE id = ?").get(id);
  if (!raw) return null;
  const existing = toPlain<Omit<Streamer, "is_live"> & { is_live: number }>(raw);

  db.prepare(
    `UPDATE streamers
     SET name = ?, stream_url = ?, platform = ?, avatar_url = ?, description = ?, is_live = ?, sort_order = ?
     WHERE id = ?`
  ).run(
    input.name !== undefined ? input.name.trim() : existing.name,
    input.stream_url !== undefined ? input.stream_url.trim() : existing.stream_url,
    input.platform ?? existing.platform,
    input.avatar_url !== undefined ? input.avatar_url.trim() : existing.avatar_url,
    input.description !== undefined ? input.description.trim() : existing.description,
    input.is_live !== undefined ? (input.is_live ? 1 : 0) : existing.is_live,
    input.sort_order !== undefined ? input.sort_order : existing.sort_order,
    id
  );

  const updated = toPlain<Omit<Streamer, "is_live"> & { is_live: number }>(
    db.prepare("SELECT * FROM streamers WHERE id = ?").get(id)
  );
  scheduleCloudSync();
  return { ...updated, is_live: Boolean(updated.is_live) };
}

export function deleteStreamer(id: number): boolean {
  const db = getDb();
  const result = db.prepare("DELETE FROM streamers WHERE id = ?").run(id);
  if (result.changes > 0) scheduleCloudSync();
  return result.changes > 0;
}

function shortMediaHash(dataUrl: string): string {
  let h = 2166136261;
  const len = dataUrl.length;
  const step = Math.max(1, Math.floor(len / 64));
  for (let i = 0; i < len; i += step) {
    h ^= dataUrl.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${len.toString(36)}_${(h >>> 0).toString(36)}`;
}

function toPublicMediaUrl(
  kind: "team" | "sponsor" | "streamer",
  id: number,
  url: string
): string {
  if (!url || !url.startsWith("data:")) return url;
  return `/api/media/${kind}/${id}?v=${shortMediaHash(url)}`;
}

export function getMediaDataUrl(
  kind: "team" | "sponsor" | "streamer",
  id: number
): string | null {
  const db = getDb();
  const query =
    kind === "team"
      ? "SELECT logo_url AS url FROM teams WHERE id = ?"
      : kind === "sponsor"
      ? "SELECT icon_url AS url FROM sponsors WHERE id = ?"
      : "SELECT avatar_url AS url FROM streamers WHERE id = ?";
  const row = db.prepare(query).get(id) as { url?: string } | undefined;
  return row?.url ?? null;
}

export function getPublicTournamentData(): TournamentData {
  const settings = getSettings();
  const rawTeams = getTeamsWithPlayers().map((t) => ({
    ...t,
    logo_url: toPublicMediaUrl("team", t.id, t.logo_url),
  }));
  const teams =
    settings.mode === "LOCK_IN"
      ? rawTeams.map((t) => ({
          ...t,
          player_count: t.players.length,
          players: [],
        }))
      : rawTeams;
  const matches = settings.mode === "LIVE" ? getMatches() : [];
  const sponsors = getSponsors().map((sp) => ({
    ...sp,
    icon_url: toPublicMediaUrl("sponsor", sp.id, sp.icon_url),
  }));
  const streamers = getStreamers().map((st) => ({
    ...st,
    avatar_url: toPublicMediaUrl("streamer", st.id, st.avatar_url),
  }));
  return { settings, teams, matches, sponsors, streamers };
}

export function getAdminTournamentData(): TournamentData {
  const settings = getSettings();
  const teams = getTeamsWithPlayers();
  const matches = getMatches();
  const sponsors = getSponsors();
  const streamers = getStreamers();
  const pages = getPages();
  return { settings, teams, matches, sponsors, streamers, pages };
}

export function getPages(): CustomPage[] {
  const db = getDb();
  ensureDefaultPages(db);
  return toPlainArray<CustomPage>(
    db.prepare("SELECT * FROM pages ORDER BY slug ASC").all()
  );
}

export function getPageBySlug(slug: "informace" | "pravidla"): CustomPage {
  const db = getDb();
  ensureDefaultPages(db);
  const row = db.prepare("SELECT * FROM pages WHERE slug = ?").get(slug);
  return toPlain<CustomPage>(row);
}

export function updatePage(
  slug: "informace" | "pravidla",
  input: { title?: string; subtitle?: string; content?: string }
): CustomPage {
  const db = getDb();
  const existing = getPageBySlug(slug);
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE pages
     SET title = ?, subtitle = ?, content = ?, updated_at = ?
     WHERE slug = ?`
  ).run(
    input.title !== undefined ? input.title.trim() || existing.title : existing.title,
    input.subtitle !== undefined ? input.subtitle.trim() : existing.subtitle,
    input.content !== undefined ? input.content : existing.content,
    now,
    slug
  );

  scheduleCloudSync();
  return getPageBySlug(slug);
}

export function exportFullBackup(): TournamentData {
  return getAdminTournamentData();
}

export function importFullBackup(
  backup: TournamentData,
  skipCloudSync = false
): TournamentData {
  const db = getDb();
  const now = new Date().toISOString();

  db.exec("BEGIN");
  try {
    // Update settings
    if (backup.settings) {
      const s = backup.settings;
      db.prepare(
        `INSERT OR REPLACE INTO tournament_settings (
          id, name, subtitle, mode, bracket_format,
          elo_offrole_threshold, elo_max_threshold,
          elo_current_weight, elo_peak_years, elo_flex_weight,
          show_public_elo_warnings,
          rank_points_json, custom_texts_json, updated_at
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        s.name || "Vánoční LoL Turnaj 2026",
        s.subtitle ?? "",
        s.mode === "LIVE"
          ? "LIVE"
          : s.mode === "LOCK_IN"
          ? "LOCK_IN"
          : "PRE_TOURNAMENT",
        s.bracket_format || "SINGLE_ELIMINATION",
        Number.isFinite(s.elo_offrole_threshold) ? s.elo_offrole_threshold : 25,
        Number.isFinite(s.elo_max_threshold) ? s.elo_max_threshold : 28,
        Number.isFinite(s.elo_current_weight)
          ? Math.min(100, Math.max(0, s.elo_current_weight))
          : 60,
        Number.isFinite(s.elo_peak_years)
          ? Math.max(0, Math.round(s.elo_peak_years))
          : 2,
        Number.isFinite(s.elo_flex_weight)
          ? Math.min(100, Math.max(0, s.elo_flex_weight))
          : 100,
        s.show_public_elo_warnings === false ? 0 : 1,
        JSON.stringify({ ...DEFAULT_RANK_POINTS, ...(s.rank_points ?? {}) }),
        JSON.stringify({ ...DEFAULT_PUBLIC_TEXTS, ...(s.custom_texts ?? {}) }),
        now
      );
    }

    // Replace teams, players, matches, sponsors, streamers
    db.exec("DELETE FROM matches; DELETE FROM players; DELETE FROM teams; DELETE FROM sponsors; DELETE FROM streamers;");

    const teamIdMap = new Map<number, number>();
    const insertTeam = db.prepare(
      `INSERT INTO teams (name, tag, color, logo_url, seed_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    const insertPlayer = db.prepare(
      `INSERT INTO players (team_id, riot_id, role, rank, peak_rank, flex_rank, flex_peak_rank, peak_is_all_time, is_captain, profile_url, custom_points, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const t of backup.teams ?? []) {
      const res = insertTeam.run(
        t.name,
        t.tag,
        t.color || "#38BDF8",
        t.logo_url || "",
        t.seed_order ?? 0,
        t.created_at || now
      );
      const newTeamId = Number(res.lastInsertRowid);
      teamIdMap.set(t.id, newTeamId);

      for (const p of t.players ?? []) {
        const normRank = (r?: string | null) =>
          r === "DIAMOND"
            ? "DIAMOND_4_3"
            : r === "MASTER"
            ? "MASTER_0_99"
            : r ?? null;
        insertPlayer.run(
          newTeamId,
          p.riot_id,
          p.role,
          normRank(p.rank) || "UNRANKED",
          normRank(p.peak_rank),
          normRank(p.flex_rank),
          normRank(p.flex_peak_rank),
          p.peak_is_all_time ? 1 : 0,
          p.is_captain ? 1 : 0,
          p.profile_url || "",
          p.custom_points ?? null,
          p.created_at || now
        );
      }
    }

    // Matches (two-pass to remap next_match_id & loser_next_match_id)
    const matchIdMap = new Map<number, number>();
    const insertMatch = db.prepare(
      `INSERT INTO matches (
        round, position, round_name, bracket_group, best_of,
        team1_id, team2_id, score1, score2,
        status, winner_id, next_match_id, next_match_slot,
        loser_next_match_id, loser_next_match_slot,
        scheduled_time, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, NULL, ?, ?, ?)`
    );

    for (const m of backup.matches ?? []) {
      const res = insertMatch.run(
        m.round,
        m.position,
        m.round_name || "",
        m.bracket_group || "UPPER",
        m.best_of ?? 1,
        m.team1_id ? teamIdMap.get(m.team1_id) ?? null : null,
        m.team2_id ? teamIdMap.get(m.team2_id) ?? null : null,
        m.score1 ?? 0,
        m.score2 ?? 0,
        m.status || "SCHEDULED",
        m.winner_id ? teamIdMap.get(m.winner_id) ?? null : null,
        m.next_match_slot ?? null,
        m.loser_next_match_slot ?? null,
        m.scheduled_time || "",
        m.created_at || now
      );
      matchIdMap.set(m.id, Number(res.lastInsertRowid));
    }

    const updateMatchLinks = db.prepare(
      "UPDATE matches SET next_match_id = ?, loser_next_match_id = ? WHERE id = ?"
    );
    for (const m of backup.matches ?? []) {
      const mappedSelf = matchIdMap.get(m.id);
      if (!mappedSelf) continue;
      const mappedNext = m.next_match_id ? matchIdMap.get(m.next_match_id) ?? null : null;
      const mappedLoser = m.loser_next_match_id
        ? matchIdMap.get(m.loser_next_match_id) ?? null
        : null;
      if (mappedNext || mappedLoser) {
        updateMatchLinks.run(mappedNext, mappedLoser, mappedSelf);
      }
    }

    // Sponsors
    const insertSponsor = db.prepare(
      `INSERT INTO sponsors (name, website_url, icon_url, emoji, tier, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const sp of backup.sponsors ?? []) {
      insertSponsor.run(
        sp.name,
        sp.website_url || "",
        sp.icon_url || "",
        sp.emoji || "",
        sp.tier || "Partner",
        sp.sort_order ?? 0,
        sp.created_at || now
      );
    }

    // Streamers
    const insertStreamer = db.prepare(
      `INSERT INTO streamers (name, stream_url, platform, avatar_url, description, is_live, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const st of backup.streamers ?? []) {
      insertStreamer.run(
        st.name,
        st.stream_url || "",
        st.platform || "TWITCH",
        st.avatar_url || "",
        st.description || "",
        st.is_live ? 1 : 0,
        st.sort_order ?? 0,
        st.created_at || now
      );
    }

    // Pages
    if (Array.isArray(backup.pages)) {
      const upsertPage = db.prepare(
        `INSERT OR REPLACE INTO pages (slug, title, subtitle, content, updated_at)
         VALUES (?, ?, ?, ?, ?)`
      );
      for (const pg of backup.pages) {
        if (pg.slug === "informace" || pg.slug === "pravidla") {
          upsertPage.run(
            pg.slug,
            pg.title || "",
            pg.subtitle || "",
            pg.content || "",
            pg.updated_at || now
          );
        }
      }
    }

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  if (!skipCloudSync) {
    scheduleCloudSync();
  }
  return getAdminTournamentData();
}

export function createTeam(input: {
  name: string;
  tag: string;
  color?: string;
  logo_url?: string;
}): Team {
  const db = getDb();
  const now = new Date().toISOString();
  const maxSeedRow = db
    .prepare("SELECT COALESCE(MAX(seed_order), 0) AS maxSeed FROM teams")
    .get() as { maxSeed: number };

  const result = db
    .prepare(
      `INSERT INTO teams (name, tag, color, logo_url, seed_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.name.trim(),
      input.tag.trim().toUpperCase().slice(0, 6),
      input.color?.trim() || "#38BDF8",
      input.logo_url?.trim() || "",
      maxSeedRow.maxSeed + 1,
      now
    );

  const team = db
    .prepare("SELECT * FROM teams WHERE id = ?")
    .get(Number(result.lastInsertRowid)) as unknown as Omit<Team, "players">;
  scheduleCloudSync();
  return { ...team, players: [] };
}

export function updateTeam(
  id: number,
  input: {
    name?: string;
    tag?: string;
    color?: string;
    logo_url?: string;
    seed_order?: number;
  }
): Team | null {
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM teams WHERE id = ?")
    .get(id) as unknown as Omit<Team, "players"> | undefined;
  if (!existing) return null;

  db.prepare(
    `UPDATE teams
     SET name = ?, tag = ?, color = ?, logo_url = ?, seed_order = ?
     WHERE id = ?`
  ).run(
    input.name !== undefined ? input.name.trim() : existing.name,
    input.tag !== undefined
      ? input.tag.trim().toUpperCase().slice(0, 6)
      : existing.tag,
    input.color !== undefined ? input.color.trim() : existing.color,
    input.logo_url !== undefined ? input.logo_url.trim() : existing.logo_url,
    input.seed_order !== undefined ? input.seed_order : existing.seed_order,
    id
  );

  const players = toPlainArray<
    Omit<Player, "peak_is_all_time" | "is_captain"> & {
      peak_is_all_time?: number;
      is_captain?: number;
    }
  >(
    db.prepare("SELECT * FROM players WHERE team_id = ? ORDER BY id ASC").all(id)
  ).map((p) => ({
    ...p,
    peak_is_all_time: Boolean(p.peak_is_all_time),
    is_captain: Boolean(p.is_captain),
  }));
  players.sort((a, b) => (ROLE_ORDER[a.role] ?? 99) - (ROLE_ORDER[b.role] ?? 99));

  const updated = toPlain<Omit<Team, "players">>(
    db.prepare("SELECT * FROM teams WHERE id = ?").get(id)
  );
  scheduleCloudSync();
  return { ...updated, players };
}

export function deleteTeam(id: number): boolean {
  const db = getDb();
  const result = db.prepare("DELETE FROM teams WHERE id = ?").run(id);
  if (result.changes > 0) scheduleCloudSync();
  return result.changes > 0;
}

export function createPlayer(input: {
  team_id: number;
  riot_id: string;
  role: PlayerRole;
  rank: PlayerRank;
  peak_rank?: PlayerRank | null;
  flex_rank?: PlayerRank | null;
  flex_peak_rank?: PlayerRank | null;
  peak_is_all_time?: boolean;
  is_captain?: boolean;
  profile_url?: string;
  custom_points?: number | null;
}): Player {
  const db = getDb();
  const now = new Date().toISOString();
  const customPts =
    input.custom_points !== undefined &&
    input.custom_points !== null &&
    Number.isFinite(input.custom_points)
      ? input.custom_points
      : null;

  if (input.is_captain) {
    db.prepare("UPDATE players SET is_captain = 0 WHERE team_id = ?").run(
      input.team_id
    );
  }

  const result = db
    .prepare(
      `INSERT INTO players (team_id, riot_id, role, rank, peak_rank, flex_rank, flex_peak_rank, peak_is_all_time, is_captain, profile_url, custom_points, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.team_id,
      input.riot_id.trim(),
      input.role,
      input.rank,
      input.peak_rank ?? null,
      input.flex_rank ?? null,
      input.flex_peak_rank ?? null,
      input.peak_is_all_time ? 1 : 0,
      input.is_captain ? 1 : 0,
      input.profile_url?.trim() || "",
      customPts,
      now
    );

  scheduleCloudSync();
  const row = toPlain<
    Omit<Player, "peak_is_all_time" | "is_captain"> & {
      peak_is_all_time?: number;
      is_captain?: number;
    }
  >(
    db.prepare("SELECT * FROM players WHERE id = ?").get(Number(result.lastInsertRowid))
  );
  return {
    ...row,
    peak_is_all_time: Boolean(row.peak_is_all_time),
    is_captain: Boolean(row.is_captain),
  };
}

export function updatePlayer(
  id: number,
  input: {
    riot_id?: string;
    role?: PlayerRole;
    rank?: PlayerRank;
    peak_rank?: PlayerRank | null;
    flex_rank?: PlayerRank | null;
    flex_peak_rank?: PlayerRank | null;
    peak_is_all_time?: boolean;
    is_captain?: boolean;
    profile_url?: string;
    custom_points?: number | null;
  }
): Player | null {
  const db = getDb();
  const rawExisting = db.prepare("SELECT * FROM players WHERE id = ?").get(id);
  if (!rawExisting) return null;
  const existing = toPlain<
    Omit<Player, "peak_is_all_time" | "is_captain"> & {
      peak_is_all_time?: number;
      is_captain?: number;
    }
  >(rawExisting);

  const nextCustomPoints =
    input.custom_points === undefined
      ? existing.custom_points ?? null
      : input.custom_points !== null && Number.isFinite(input.custom_points)
      ? input.custom_points
      : null;

  const nextPeakRank =
    input.peak_rank === undefined
      ? existing.peak_rank ?? null
      : input.peak_rank;
  const nextFlexRank =
    input.flex_rank === undefined
      ? existing.flex_rank ?? null
      : input.flex_rank;
  const nextFlexPeakRank =
    input.flex_peak_rank === undefined
      ? existing.flex_peak_rank ?? null
      : input.flex_peak_rank;
  const nextPeakIsAllTime =
    input.peak_is_all_time === undefined
      ? existing.peak_is_all_time ?? 0
      : input.peak_is_all_time
      ? 1
      : 0;
  const nextIsCaptain =
    input.is_captain === undefined
      ? existing.is_captain ?? 0
      : input.is_captain
      ? 1
      : 0;

  if (input.is_captain === true) {
    db.prepare(
      "UPDATE players SET is_captain = 0 WHERE team_id = ? AND id != ?"
    ).run(existing.team_id, id);
  }

  db.prepare(
    `UPDATE players
     SET riot_id = ?, role = ?, rank = ?, peak_rank = ?, flex_rank = ?, flex_peak_rank = ?, peak_is_all_time = ?, is_captain = ?, profile_url = ?, custom_points = ?
     WHERE id = ?`
  ).run(
    input.riot_id !== undefined ? input.riot_id.trim() : existing.riot_id,
    input.role ?? existing.role,
    input.rank ?? existing.rank,
    nextPeakRank,
    nextFlexRank,
    nextFlexPeakRank,
    nextPeakIsAllTime,
    nextIsCaptain,
    input.profile_url !== undefined
      ? input.profile_url.trim()
      : existing.profile_url,
    nextCustomPoints,
    id
  );

  scheduleCloudSync();
  const row = toPlain<
    Omit<Player, "peak_is_all_time" | "is_captain"> & {
      peak_is_all_time?: number;
      is_captain?: number;
    }
  >(db.prepare("SELECT * FROM players WHERE id = ?").get(id));
  return {
    ...row,
    peak_is_all_time: Boolean(row.peak_is_all_time),
    is_captain: Boolean(row.is_captain),
  };
}

export function deletePlayer(id: number): boolean {
  const db = getDb();
  const result = db.prepare("DELETE FROM players WHERE id = ?").run(id);
  if (result.changes > 0) scheduleCloudSync();
  return result.changes > 0;
}

export function createMatch(input: {
  round: number;
  position?: number;
  round_name?: string;
  bracket_group?: BracketGroup;
  best_of?: number;
  team1_id?: number | null;
  team2_id?: number | null;
  scheduled_time?: string;
  next_match_id?: number | null;
  next_match_slot?: number | null;
  loser_next_match_id?: number | null;
  loser_next_match_slot?: number | null;
}): Match {
  const db = getDb();
  const now = new Date().toISOString();
  const group = input.bracket_group ?? "UPPER";
  const maxPosRow = db
    .prepare(
      "SELECT COALESCE(MAX(position), -1) AS maxPos FROM matches WHERE round = ? AND bracket_group = ?"
    )
    .get(input.round, group) as { maxPos: number };

  const position =
    input.position !== undefined ? input.position : maxPosRow.maxPos + 1;

  const result = db
    .prepare(
      `INSERT INTO matches (
        round, position, round_name, bracket_group, best_of,
        team1_id, team2_id, score1, score2,
        status, winner_id, next_match_id, next_match_slot,
        loser_next_match_id, loser_next_match_slot,
        scheduled_time, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 'SCHEDULED', NULL, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.round,
      position,
      input.round_name?.trim() || "",
      group,
      input.best_of ?? 1,
      input.team1_id ?? null,
      input.team2_id ?? null,
      input.next_match_id ?? null,
      input.next_match_slot ?? null,
      input.loser_next_match_id ?? null,
      input.loser_next_match_slot ?? null,
      input.scheduled_time?.trim() || "",
      now
    );

  scheduleCloudSync();
  return toPlain<Match>(
    db
      .prepare("SELECT * FROM matches WHERE id = ?")
      .get(Number(result.lastInsertRowid))
  );
}

export function updateMatch(
  id: number,
  input: {
    round?: number;
    position?: number;
    round_name?: string;
    bracket_group?: BracketGroup;
    best_of?: number;
    team1_id?: number | null;
    team2_id?: number | null;
    score1?: number;
    score2?: number;
    status?: MatchStatus;
    winner_id?: number | null;
    next_match_id?: number | null;
    next_match_slot?: number | null;
    loser_next_match_id?: number | null;
    loser_next_match_slot?: number | null;
    scheduled_time?: string;
  }
): Match | null {
  const db = getDb();
  const rawExisting = db.prepare("SELECT * FROM matches WHERE id = ?").get(id);
  if (!rawExisting) return null;
  const existing = toPlain<Match>(rawExisting);

  const nextTeam1 =
    input.team1_id !== undefined ? input.team1_id : existing.team1_id;
  const nextTeam2 =
    input.team2_id !== undefined ? input.team2_id : existing.team2_id;
  const nextScore1 = input.score1 !== undefined ? input.score1 : existing.score1;
  const nextScore2 = input.score2 !== undefined ? input.score2 : existing.score2;
  const nextStatus = input.status ?? existing.status;
  let nextWinner =
    input.winner_id !== undefined ? input.winner_id : existing.winner_id;

  if (
    nextWinner !== null &&
    nextWinner !== nextTeam1 &&
    nextWinner !== nextTeam2
  ) {
    nextWinner = null;
  }

  const nextMatchId =
    input.next_match_id !== undefined
      ? input.next_match_id
      : existing.next_match_id;
  const nextMatchSlot =
    input.next_match_slot !== undefined
      ? input.next_match_slot
      : existing.next_match_slot;
  const loserNextMatchId =
    input.loser_next_match_id !== undefined
      ? input.loser_next_match_id
      : existing.loser_next_match_id;
  const loserNextMatchSlot =
    input.loser_next_match_slot !== undefined
      ? input.loser_next_match_slot
      : existing.loser_next_match_slot;

  const loserId =
    nextWinner !== null
      ? nextWinner === nextTeam1
        ? nextTeam2
        : nextTeam1
      : null;

  const prevLoserId =
    existing.winner_id !== null
      ? existing.winner_id === existing.team1_id
        ? existing.team2_id
        : existing.team1_id
      : null;

  db.exec("BEGIN");
  try {
    db.prepare(
      `UPDATE matches
       SET round = ?, position = ?, round_name = ?, bracket_group = ?, best_of = ?,
           team1_id = ?, team2_id = ?, score1 = ?, score2 = ?,
           status = ?, winner_id = ?, next_match_id = ?, next_match_slot = ?,
           loser_next_match_id = ?, loser_next_match_slot = ?,
           scheduled_time = ?
       WHERE id = ?`
    ).run(
      input.round ?? existing.round,
      input.position ?? existing.position,
      input.round_name !== undefined ? input.round_name.trim() : existing.round_name,
      input.bracket_group ?? existing.bracket_group ?? "UPPER",
      input.best_of ?? existing.best_of,
      nextTeam1,
      nextTeam2,
      nextScore1,
      nextScore2,
      nextStatus,
      nextWinner,
      nextMatchId,
      nextMatchSlot,
      loserNextMatchId,
      loserNextMatchSlot,
      input.scheduled_time !== undefined
        ? input.scheduled_time.trim()
        : existing.scheduled_time,
      id
    );

    // Auto-advance winner
    if (nextMatchId && (nextMatchSlot === 1 || nextMatchSlot === 2)) {
      const slotColumn = nextMatchSlot === 1 ? "team1_id" : "team2_id";
      if (nextWinner !== null) {
        db.prepare(`UPDATE matches SET ${slotColumn} = ? WHERE id = ?`).run(
          nextWinner,
          nextMatchId
        );
      } else if (existing.winner_id !== null && nextWinner === null) {
        db.prepare(
          `UPDATE matches SET ${slotColumn} = NULL WHERE id = ? AND ${slotColumn} = ?`
        ).run(nextMatchId, existing.winner_id);
      }
    }

    // Auto-drop loser (Double Elimination)
    if (
      loserNextMatchId &&
      (loserNextMatchSlot === 1 || loserNextMatchSlot === 2)
    ) {
      const slotColumn = loserNextMatchSlot === 1 ? "team1_id" : "team2_id";
      if (loserId !== null) {
        db.prepare(`UPDATE matches SET ${slotColumn} = ? WHERE id = ?`).run(
          loserId,
          loserNextMatchId
        );
      } else if (prevLoserId !== null && loserId === null) {
        db.prepare(
          `UPDATE matches SET ${slotColumn} = NULL WHERE id = ? AND ${slotColumn} = ?`
        ).run(loserNextMatchId, prevLoserId);
      }
    }

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  scheduleCloudSync();
  return toPlain<Match>(db.prepare("SELECT * FROM matches WHERE id = ?").get(id));
}

export function deleteMatch(id: number): boolean {
  const db = getDb();
  const result = db.prepare("DELETE FROM matches WHERE id = ?").run(id);
  if (result.changes > 0) scheduleCloudSync();
  return result.changes > 0;
}

function buildSeedPairings(size: number): number[] {
  let order = [0, 1];
  while (order.length < size) {
    const nextSize = order.length * 2;
    const expanded: number[] = [];
    for (const seed of order) {
      expanded.push(seed);
      expanded.push(nextSize - 1 - seed);
    }
    order = expanded;
  }
  return order;
}

export function generateBracket(options: {
  format?: BracketFormat;
  mode: "RANDOM" | "SEEDED";
  teamIds?: number[];
  bestOf?: number;
  finalBestOf?: number;
  bracketSize?: number;
}): Match[] {
  const format = options.format ?? "SINGLE_ELIMINATION";
  const db = getDb();
  const allTeams = getTeamsWithPlayers();
  let orderedIds: number[];

  if (options.teamIds && options.teamIds.length > 0) {
    const validSet = new Set(allTeams.map((t) => t.id));
    orderedIds = options.teamIds.filter((id) => validSet.has(id));
  } else {
    orderedIds = allTeams.map((t) => t.id);
  }

  const isTemplate =
    format === "THREE_STEPS" ||
    format === "VANOCNI_PLAYOFF" ||
    (typeof options.bracketSize === "number" &&
      [4, 8, 16].includes(options.bracketSize));

  if (!isTemplate && orderedIds.length < 2) {
    throw new Error(
      "Pro vygenerování pavouka ze zapsaných týmů jsou potřeba alespoň 2 týmy (nebo zvolte šablonu pro 4 / 8 / 16 týmů)."
    );
  }

  if (options.mode === "RANDOM") {
    for (let i = orderedIds.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [orderedIds[i], orderedIds[j]] = [orderedIds[j], orderedIds[i]];
    }
  }

  const defaultBo = options.bestOf ?? 1;
  const finalBo = options.finalBestOf ?? Math.max(defaultBo, 3);
  const now = new Date().toISOString();

  db.exec("BEGIN");
  try {
    db.exec("DELETE FROM matches");
    db.prepare(
      "UPDATE tournament_settings SET bracket_format = ?, updated_at = ? WHERE id = 1"
    ).run(format, now);

    const insertMatch = db.prepare(
      `INSERT INTO matches (
        round, position, round_name, bracket_group, best_of,
        team1_id, team2_id, score1, score2,
        status, winner_id, next_match_id, next_match_slot,
        loser_next_match_id, loser_next_match_slot,
        scheduled_time, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 'SCHEDULED', NULL, ?, ?, ?, ?, '', ?)`
    );

    if (format === "THREE_STEPS") {
      // 3 STEPS — 8 teams / 21 matches / BO1 (configurable)
      // 01 ROZŘAZENÍ (GROUP, rounds 1-2): 2 pods of 4 teams (LOS 1/3 and LOS 2/4)
      // 02 PLAY-OFF (UPPER = Skupina A, LOWER = Skupina B, rounds 3-5): 2 GSL groups of 5 matches each
      // 03 TOP 4 (FINAL, rounds 6-7): Semifinále 1 (A1 vs B2), Semifinále 2 (B1 vs A2), Finále
      const teamAt = (idx0: number) => orderedIds[idx0] ?? null;

      // 03 TOP 4 (FINAL)
      const finalId = Number(
        insertMatch.run(
          7,
          0,
          "Finále",
          "FINAL",
          finalBo,
          null,
          null,
          null,
          null,
          null,
          null,
          now
        ).lastInsertRowid
      );

      const sf1Id = Number(
        insertMatch.run(
          6,
          0,
          "Semifinále 1",
          "FINAL",
          defaultBo,
          null,
          null,
          finalId,
          1,
          null,
          null,
          now
        ).lastInsertRowid
      );

      const sf2Id = Number(
        insertMatch.run(
          6,
          1,
          "Semifinále 2",
          "FINAL",
          defaultBo,
          null,
          null,
          finalId,
          2,
          null,
          null,
          now
        ).lastInsertRowid
      );

      // 02 PLAY-OFF — SKUPINA A (UPPER)
      const aDeciderId = Number(
        insertMatch.run(
          5,
          0,
          "Skupina A – O druhé místo",
          "UPPER",
          defaultBo,
          null,
          null,
          sf2Id,
          2,
          null,
          null,
          now
        ).lastInsertRowid
      );

      const aSeed1Id = Number(
        insertMatch.run(
          4,
          0,
          "Skupina A – O první seed",
          "UPPER",
          defaultBo,
          null,
          null,
          sf1Id,
          1,
          aDeciderId,
          1,
          now
        ).lastInsertRowid
      );

      const aElimId = Number(
        insertMatch.run(
          4,
          1,
          "Skupina A – O přežití",
          "UPPER",
          defaultBo,
          null,
          null,
          aDeciderId,
          2,
          null,
          null,
          now
        ).lastInsertRowid
      );

      const a1Id = Number(
        insertMatch.run(
          3,
          0,
          "A I (2-0 vs. 0-2)",
          "UPPER",
          defaultBo,
          null,
          null,
          aSeed1Id,
          1,
          aElimId,
          1,
          now
        ).lastInsertRowid
      );

      const a2Id = Number(
        insertMatch.run(
          3,
          1,
          "A II (1-1 vs. 1-1)",
          "UPPER",
          defaultBo,
          null,
          null,
          aSeed1Id,
          2,
          aElimId,
          2,
          now
        ).lastInsertRowid
      );

      // 02 PLAY-OFF — SKUPINA B (LOWER)
      const bDeciderId = Number(
        insertMatch.run(
          5,
          0,
          "Skupina B – O druhé místo",
          "LOWER",
          defaultBo,
          null,
          null,
          sf1Id,
          2,
          null,
          null,
          now
        ).lastInsertRowid
      );

      const bSeed1Id = Number(
        insertMatch.run(
          4,
          0,
          "Skupina B – O první seed",
          "LOWER",
          defaultBo,
          null,
          null,
          sf2Id,
          1,
          bDeciderId,
          1,
          now
        ).lastInsertRowid
      );

      const bElimId = Number(
        insertMatch.run(
          4,
          1,
          "Skupina B – O přežití",
          "LOWER",
          defaultBo,
          null,
          null,
          bDeciderId,
          2,
          null,
          null,
          now
        ).lastInsertRowid
      );

      const b1Id = Number(
        insertMatch.run(
          3,
          0,
          "B I (2-0 vs. 0-2)",
          "LOWER",
          defaultBo,
          null,
          null,
          bSeed1Id,
          1,
          bElimId,
          1,
          now
        ).lastInsertRowid
      );

      const b2Id = Number(
        insertMatch.run(
          3,
          1,
          "B II (1-1 vs. 1-1)",
          "LOWER",
          defaultBo,
          null,
          null,
          bSeed1Id,
          2,
          bElimId,
          2,
          now
        ).lastInsertRowid
      );

      // 01 ROZŘAZENÍ — 2. KOLO BILANCE (GROUP, round 2)
      const pod1WinId = Number(
        insertMatch.run(
          2,
          0,
          "1-0 Vítězové (Los 1/3)",
          "GROUP",
          defaultBo,
          null,
          null,
          a1Id,
          1,
          a2Id,
          1,
          now
        ).lastInsertRowid
      );

      const pod1LoseId = Number(
        insertMatch.run(
          2,
          1,
          "0-1 Poražení (Los 1/3)",
          "GROUP",
          defaultBo,
          null,
          null,
          b2Id,
          2,
          b1Id,
          2,
          now
        ).lastInsertRowid
      );

      const pod2WinId = Number(
        insertMatch.run(
          2,
          2,
          "1-0 Vítězové (Los 2/4)",
          "GROUP",
          defaultBo,
          null,
          null,
          b1Id,
          1,
          b2Id,
          1,
          now
        ).lastInsertRowid
      );

      const pod2LoseId = Number(
        insertMatch.run(
          2,
          3,
          "0-1 Poražení (Los 2/4)",
          "GROUP",
          defaultBo,
          null,
          null,
          a2Id,
          2,
          a1Id,
          2,
          now
        ).lastInsertRowid
      );

      // 01 ROZŘAZENÍ — 1. KOLO LOS (GROUP, round 1)
      // Pod 1: LOS 1 (team 0 vs team 1) & LOS 3 (team 2 vs team 3)
      insertMatch.run(
        1,
        0,
        "Los 1",
        "GROUP",
        defaultBo,
        teamAt(0),
        teamAt(1),
        pod1WinId,
        1,
        pod1LoseId,
        1,
        now
      );

      insertMatch.run(
        1,
        1,
        "Los 3",
        "GROUP",
        defaultBo,
        teamAt(2),
        teamAt(3),
        pod1WinId,
        2,
        pod1LoseId,
        2,
        now
      );

      // Pod 2: LOS 2 (team 4 vs team 5) & LOS 4 (team 6 vs team 7)
      insertMatch.run(
        1,
        2,
        "Los 2",
        "GROUP",
        defaultBo,
        teamAt(4),
        teamAt(5),
        pod2WinId,
        1,
        pod2LoseId,
        1,
        now
      );

      insertMatch.run(
        1,
        3,
        "Los 4",
        "GROUP",
        defaultBo,
        teamAt(6),
        teamAt(7),
        pod2WinId,
        2,
        pod2LoseId,
        2,
        now
      );
    } else if (format === "VANOCNI_PLAYOFF") {
      // Exact 8-team Christmas Playoff format from user's diagram:
      // Col 1 (16:00): P1 (tým 2 vs tým 7), P2 (tým 6 vs tým 3), O 7. místo (sk. A vs sk. B)
      // Col 2 (17:00): P3 (tým 5 vs vítěz P1), P4 (tým 1 vs vítěz P2), O 5. místo (poražený P1 vs poražený P2)
      // Col 3 (18:00-20:00): Finále BO3 (vítěz P3 vs vítěz P4), O 3. místo (poražený P3 vs poražený P4)
      const teamAt = (seed1Based: number) =>
        orderedIds[seed1Based - 1] ?? null;

      // Round 3: Finále & O 3. místo
      const finalId = Number(
        insertMatch.run(
          3,
          0,
          "Finále",
          "UPPER",
          finalBo,
          null,
          null,
          null,
          null,
          null,
          null,
          now
        ).lastInsertRowid
      );
      db.prepare("UPDATE matches SET scheduled_time = ? WHERE id = ?").run(
        "18:00–20:00",
        finalId
      );

      const thirdId = Number(
        insertMatch.run(
          3,
          1,
          "O 3. místo",
          "UPPER",
          defaultBo,
          null,
          null,
          null,
          null,
          null,
          null,
          now
        ).lastInsertRowid
      );
      db.prepare("UPDATE matches SET scheduled_time = ? WHERE id = ?").run(
        "18:00",
        thirdId
      );

      // Round 2: P3, P4, O 5. místo
      const p3Id = Number(
        insertMatch.run(
          2,
          0,
          "P3",
          "UPPER",
          defaultBo,
          teamAt(5),
          null,
          finalId,
          1,
          thirdId,
          1,
          now
        ).lastInsertRowid
      );
      db.prepare("UPDATE matches SET scheduled_time = ? WHERE id = ?").run(
        "17:00",
        p3Id
      );

      const p4Id = Number(
        insertMatch.run(
          2,
          1,
          "P4",
          "UPPER",
          defaultBo,
          teamAt(1),
          null,
          finalId,
          2,
          thirdId,
          2,
          now
        ).lastInsertRowid
      );
      db.prepare("UPDATE matches SET scheduled_time = ? WHERE id = ?").run(
        "17:00",
        p4Id
      );

      const fifthId = Number(
        insertMatch.run(
          2,
          2,
          "O 5. místo",
          "UPPER",
          defaultBo,
          null,
          null,
          null,
          null,
          null,
          null,
          now
        ).lastInsertRowid
      );
      db.prepare("UPDATE matches SET scheduled_time = ? WHERE id = ?").run(
        "17:00",
        fifthId
      );

      // Round 1: P1, P2, O 7. místo
      const p1Id = Number(
        insertMatch.run(
          1,
          0,
          "P1",
          "UPPER",
          defaultBo,
          teamAt(2),
          teamAt(7),
          p3Id,
          2,
          fifthId,
          1,
          now
        ).lastInsertRowid
      );
      db.prepare("UPDATE matches SET scheduled_time = ? WHERE id = ?").run(
        "16:00",
        p1Id
      );

      const p2Id = Number(
        insertMatch.run(
          1,
          1,
          "P2",
          "UPPER",
          defaultBo,
          teamAt(6),
          teamAt(3),
          p4Id,
          2,
          fifthId,
          2,
          now
        ).lastInsertRowid
      );
      db.prepare("UPDATE matches SET scheduled_time = ? WHERE id = ?").run(
        "16:00",
        p2Id
      );

      const seventhId = Number(
        insertMatch.run(
          1,
          2,
          "O 7. místo",
          "UPPER",
          defaultBo,
          teamAt(4),
          teamAt(8),
          null,
          null,
          null,
          null,
          now
        ).lastInsertRowid
      );
      db.prepare("UPDATE matches SET scheduled_time = ? WHERE id = ?").run(
        "16:00",
        seventhId
      );
    } else if (format === "ROUND_ROBIN") {
      // Circle method for Round Robin (Každý s každým)
      const list: (number | null)[] = [...orderedIds];
      if (list.length % 2 === 1) list.push(null);
      const n = list.length;
      const totalRounds = n - 1;

      for (let r = 0; r < totalRounds; r++) {
        let pos = 0;
        for (let i = 0; i < n / 2; i++) {
          const t1 = list[i];
          const t2 = list[n - 1 - i];
          if (t1 !== null && t2 !== null) {
            insertMatch.run(
              r + 1,
              pos++,
              `${r + 1}. kolo skupiny`,
              "GROUP",
              defaultBo,
              t1,
              t2,
              null,
              null,
              null,
              null,
              now
            );
          }
        }
        // Rotate all except index 0
        const last = list.pop()!;
        list.splice(1, 0, last);
      }
    } else if (format === "DOUBLE_ELIMINATION") {
      const bracketSize = isTemplate
        ? options.bracketSize!
        : Math.pow(2, Math.ceil(Math.log2(Math.max(2, orderedIds.length))));
      const upperRounds = Math.log2(bracketSize);
      const seedOrder = buildSeedPairings(bracketSize);

      // 1. Grand Final
      const grandFinalId = Number(
        insertMatch.run(
          upperRounds + 1,
          0,
          "Grand Finále",
          "FINAL",
          finalBo,
          null,
          null,
          null,
          null,
          null,
          null,
          now
        ).lastInsertRowid
      );

      // 2. Upper Bracket (from final down to round 1)
      const ubRounds = new Map<number, number[]>();
      for (let round = upperRounds; round >= 1; round--) {
        const count = Math.pow(2, upperRounds - round);
        const ids: number[] = [];
        const label =
          round === upperRounds
            ? "Finále horního pavouka"
            : `Horní pavouk – ${getRoundLabel(round, upperRounds)}`;

        for (let pos = 0; pos < count; pos++) {
          const nextMatchId =
            round === upperRounds
              ? grandFinalId
              : ubRounds.get(round + 1)![Math.floor(pos / 2)];
          const nextMatchSlot = round === upperRounds ? 1 : pos % 2 === 0 ? 1 : 2;
          const res = insertMatch.run(
            round,
            pos,
            label,
            "UPPER",
            defaultBo,
            null,
            null,
            nextMatchId,
            nextMatchSlot,
            null,
            null,
            now
          );
          ids.push(Number(res.lastInsertRowid));
        }
        ubRounds.set(round, ids);
      }

      // 3. Lower Bracket (if >= 4 bracketSize, standard 2*(upperRounds-1) LB rounds; for 2 teams just 1 LB final)
      const lbTotalRounds = Math.max(1, (upperRounds - 1) * 2);
      const lbRounds = new Map<number, number[]>();
      for (let lr = lbTotalRounds; lr >= 1; lr--) {
        // Matches halve every 2 rounds
        const count = Math.pow(2, Math.floor((lbTotalRounds - lr) / 2));
        const ids: number[] = [];
        const label =
          lr === lbTotalRounds
            ? "Finále dolního pavouka"
            : `Dolní pavouk – ${lr}. kolo`;

        for (let pos = 0; pos < count; pos++) {
          let nextId: number;
          let nextSlot: number;
          if (lr === lbTotalRounds) {
            nextId = grandFinalId;
            nextSlot = 2;
          } else {
            const nextRoundIds = lbRounds.get(lr + 1)!;
            if (nextRoundIds.length === count) {
              // Drop-in round next: LB winner takes slot 1, UB loser drops into slot 2
              nextId = nextRoundIds[pos];
              nextSlot = 1;
            } else {
              nextId = nextRoundIds[Math.floor(pos / 2)];
              nextSlot = pos % 2 === 0 ? 1 : 2;
            }
          }

          const res = insertMatch.run(
            lr,
            pos,
            label,
            "LOWER",
            defaultBo,
            null,
            null,
            nextId,
            nextSlot,
            null,
            null,
            now
          );
          ids.push(Number(res.lastInsertRowid));
        }
        lbRounds.set(lr, ids);
      }

      // Wire UB losers into LB slots
      const updateLoserLink = db.prepare(
        "UPDATE matches SET loser_next_match_id = ?, loser_next_match_slot = ? WHERE id = ?"
      );
      // UB Round 1 losers -> LB Round 1 (pairs)
      const ub1 = ubRounds.get(1) ?? [];
      const lb1 = lbRounds.get(1) ?? [];
      for (let pos = 0; pos < ub1.length; pos++) {
        if (lb1.length > 0) {
          const targetLb = lb1[Math.floor(pos / 2)] ?? lb1[0];
          const slot = pos % 2 === 0 ? 1 : 2;
          updateLoserLink.run(targetLb, slot, ub1[pos]);
        }
      }
      // UB Round r (r >= 2) losers -> LB Round 2*(r-1) slot 2
      for (let r = 2; r <= upperRounds; r++) {
        const ubR = ubRounds.get(r) ?? [];
        const targetLbRound = lbRounds.get(Math.min(lbTotalRounds, (r - 1) * 2)) ?? [];
        for (let pos = 0; pos < ubR.length; pos++) {
          const targetLb = targetLbRound[pos] ?? targetLbRound[0];
          if (targetLb) {
            updateLoserLink.run(targetLb, 2, ubR[pos]);
          }
        }
      }

      // Populate UB Round 1 with seeded teams & auto-advance BYEs
      for (let pos = 0; pos < ub1.length; pos++) {
        const matchId = ub1[pos];
        const seedIdx1 = seedOrder[pos * 2];
        const seedIdx2 = seedOrder[pos * 2 + 1];
        const team1Id = seedIdx1 < orderedIds.length ? orderedIds[seedIdx1] : null;
        const team2Id = seedIdx2 < orderedIds.length ? orderedIds[seedIdx2] : null;

        let status: MatchStatus = "SCHEDULED";
        let winnerId: number | null = null;
        if (!isTemplate) {
          if (team1Id && !team2Id) {
            status = "FINISHED";
            winnerId = team1Id;
          } else if (!team1Id && team2Id) {
            status = "FINISHED";
            winnerId = team2Id;
          }
        }

        db.prepare(
          "UPDATE matches SET team1_id = ?, team2_id = ?, status = ?, winner_id = ? WHERE id = ?"
        ).run(team1Id, team2Id, status, winnerId, matchId);

        if (winnerId && upperRounds > 1) {
          const nextId = ubRounds.get(2)![Math.floor(pos / 2)];
          const slotCol = pos % 2 === 0 ? "team1_id" : "team2_id";
          db.prepare(`UPDATE matches SET ${slotCol} = ? WHERE id = ?`).run(
            winnerId,
            nextId
          );
        }
      }
    } else {
      // SINGLE_ELIMINATION
      const bracketSize = isTemplate
        ? options.bracketSize!
        : Math.pow(2, Math.ceil(Math.log2(Math.max(2, orderedIds.length))));
      const totalRounds = Math.log2(bracketSize);
      const seedOrder = buildSeedPairings(bracketSize);
      const roundMatchIds: Map<number, number[]> = new Map();

      for (let round = totalRounds; round >= 1; round--) {
        const matchesInRound = Math.pow(2, totalRounds - round);
        const ids: number[] = [];
        const roundName = getRoundLabel(round, totalRounds);
        const bo = round === totalRounds ? finalBo : defaultBo;
        const group: BracketGroup = round === totalRounds ? "FINAL" : "UPPER";

        for (let pos = 0; pos < matchesInRound; pos++) {
          let nextMatchId: number | null = null;
          let nextMatchSlot: number | null = null;

          if (round < totalRounds) {
            const nextRoundIds = roundMatchIds.get(round + 1)!;
            nextMatchId = nextRoundIds[Math.floor(pos / 2)];
            nextMatchSlot = pos % 2 === 0 ? 1 : 2;
          }

          const res = insertMatch.run(
            round,
            pos,
            roundName,
            group,
            bo,
            null,
            null,
            nextMatchId,
            nextMatchSlot,
            null,
            null,
            now
          );
          ids.push(Number(res.lastInsertRowid));
        }

        roundMatchIds.set(round, ids);
      }

      const round1Ids = roundMatchIds.get(1)!;
      for (let pos = 0; pos < round1Ids.length; pos++) {
        const matchId = round1Ids[pos];
        const seedIdx1 = seedOrder[pos * 2];
        const seedIdx2 = seedOrder[pos * 2 + 1];
        const team1Id = seedIdx1 < orderedIds.length ? orderedIds[seedIdx1] : null;
        const team2Id = seedIdx2 < orderedIds.length ? orderedIds[seedIdx2] : null;

        let status: MatchStatus = "SCHEDULED";
        let winnerId: number | null = null;

        if (!isTemplate) {
          if (team1Id && !team2Id) {
            status = "FINISHED";
            winnerId = team1Id;
          } else if (!team1Id && team2Id) {
            status = "FINISHED";
            winnerId = team2Id;
          }
        }

        db.prepare(
          `UPDATE matches SET team1_id = ?, team2_id = ?, status = ?, winner_id = ? WHERE id = ?`
        ).run(team1Id, team2Id, status, winnerId, matchId);

        if (winnerId && totalRounds > 1) {
          const nextRoundIds = roundMatchIds.get(2)!;
          const nextMatchId = nextRoundIds[Math.floor(pos / 2)];
          const slotColumn = pos % 2 === 0 ? "team1_id" : "team2_id";
          db.prepare(`UPDATE matches SET ${slotColumn} = ? WHERE id = ?`).run(
            winnerId,
            nextMatchId
          );
        }
      }
    }

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  scheduleCloudSync();
  return getMatches();
}

export const generateSingleEliminationBracket = generateBracket;

export function clearAllTournamentData(): void {
  const db = getDb();
  db.exec("BEGIN");
  try {
    db.exec("DELETE FROM matches; DELETE FROM players; DELETE FROM teams; DELETE FROM sponsors; DELETE FROM streamers;");
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
  scheduleCloudSync();
}

export function reseedDemoData(): void {
  const db = getDb();
  seedInitialData(db, true);
  scheduleCloudSync();
}

export async function ensureCloudHydrated(forceCheck = false): Promise<void> {
  if (!isCloudSyncConfigured()) return;

  const isServerless = Boolean(process.env.VERCEL);
  const nowMs = Date.now();

  if (globalForDb.__cloudHydrated) {
    // On single-container hosts (local/Render), one-time hydration is enough unless forced.
    // On Vercel serverless, re-check Turso's updated_at timestamp (50 bytes) so all instances stay in sync.
    if (!isServerless && !forceCheck) return;
    if (!forceCheck && nowMs - (globalForDb.__lastCloudCheckMs ?? 0) < 3000) {
      return;
    }

    globalForDb.__lastCloudCheckMs = nowMs;
    const remoteUpdatedAt = await fetchCloudSnapshotTimestamp();
    if (!remoteUpdatedAt || remoteUpdatedAt === globalForDb.__lastCloudUpdatedAt) {
      return;
    }
    // Remote snapshot is newer — re-hydrate below
    globalForDb.__cloudHydrated = false;
    globalForDb.__cloudHydratingPromise = undefined;
  }

  if (!globalForDb.__cloudHydratingPromise) {
    globalForDb.__cloudHydratingPromise = (async () => {
      try {
        const res = await fetchCloudSnapshotWithMeta();
        if (res?.snapshot && res.snapshot.settings) {
          importFullBackup(res.snapshot, true);
          globalForDb.__lastCloudUpdatedAt = res.updatedAt;
          globalForDb.__lastCloudCheckMs = Date.now();
          const rulesMigrated = applyOneTimeRulesMigration(getDb(), true);
          const infoMigrated = applyOneTimeInfoMigration(getDb(), true);
          if (rulesMigrated || infoMigrated) {
            scheduleCloudSync();
          }
        }
      } finally {
        globalForDb.__cloudHydrated = true;
      }
    })();
  }
  await globalForDb.__cloudHydratingPromise;
}

export function scheduleCloudSync(): void {
  if (!isCloudSyncConfigured()) return;
  try {
    const snapshot = exportFullBackup();
    const syncTask = pushCloudSnapshot(snapshot).then((updatedAt) => {
      if (updatedAt) {
        globalForDb.__lastCloudUpdatedAt = updatedAt;
        globalForDb.__lastCloudCheckMs = Date.now();
      }
    });
    // Keep Vercel serverless functions alive until Turso write finishes
    try {
      after(() => syncTask);
    } catch {
      // Called outside Next.js request context (e.g. CLI script)
      void syncTask;
    }
  } catch (err) {
    console.error("[CloudSync] Failed to prepare snapshot:", err);
  }
}

export interface LoginSecurityState {
  ip: string;
  failed_attempts: number;
  locked: number;
  last_attempt_at: string;
}

export function getLoginSecurity(ip: string): LoginSecurityState | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM admin_login_security WHERE ip = ?")
    .get(ip);
  return row ? toPlain<LoginSecurityState>(row) : null;
}

export function recordFailedLogin(
  ip: string,
  maxAttempts: number
): LoginSecurityState {
  const db = getDb();
  const now = new Date().toISOString();
  const existing = getLoginSecurity(ip);
  const nextAttempts = (existing?.failed_attempts ?? 0) + 1;
  const locked = nextAttempts >= maxAttempts ? 1 : 0;

  db.prepare(
    `INSERT INTO admin_login_security (ip, failed_attempts, locked, last_attempt_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(ip) DO UPDATE SET
       failed_attempts = excluded.failed_attempts,
       locked = CASE WHEN locked = 1 THEN 1 ELSE excluded.locked END,
       last_attempt_at = excluded.last_attempt_at`
  ).run(ip, nextAttempts, locked, now);

  return getLoginSecurity(ip)!;
}

export function resetLoginFailures(ip: string): void {
  const db = getDb();
  db.prepare("DELETE FROM admin_login_security WHERE ip = ? AND locked = 0").run(
    ip
  );
}

export function unlockAllAdminLockouts(): number {
  const db = getDb();
  const res = db.prepare("DELETE FROM admin_login_security").run();
  return Number(res.changes);
}
