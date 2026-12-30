import { getDb, getMeta } from "./index";
import type { AccountSnapshot } from "../snapshot/schema";
import { accountWallet, withoutDeletedCharacters } from "../snapshot/roster";
import { withCarriedTotals } from "../game/currencies";
import { collectedPieceKeys } from "../stickerbook/seen";
import { seedStickerbookSeenIfNeeded } from "../stickerbook/seen-store";
import { collectCompletedAchievementIdsFromSnapshot } from "../game/pithka";
import { stripVengeanceFromCharacter } from "../game/vengeance";
import { rankGains } from "../progress/gains";
import { previousLineRanks, recordRankGains } from "./gains";
import { keepCurses } from "./curses";
import { withCurseFlags } from "../game/curses";
import { equippedClassLines } from "../game/classes";
import { sameAccount } from "../snapshot/same-account";
import { fileItem, itemsFromSnapshot } from "../game/item-index";
import { syncItems } from "./game-items";
import { fillRecipeIngredients, importCatalogBundle } from "../catalog/import";
import { blessingsFromCharacters, recipeIngredientsFromCharacters } from "../game/learn";

/**
 * Replace the entire local DB with a fresh snapshot. Because Nirnside only ever
 * holds one account's data, a full replace inside a transaction is the simplest
 * correct strategy: no partial/stale rows can survive.
 *
 * Completed achievements are rewritten too, from the save's own lists: the
 * account's and each character's, which the addon keeps and adds to in
 * SavedVariables. The one thing kept across imports is the level-ups
 * (`rank_gains`), and only for the same account (snapshot/same-account.ts).
 */
export function importSnapshot(
  scanned: AccountSnapshot,
): { items: number; characters: number; sets: number; deleted: number } {
  // A character deleted in game leaves Nirnside with its bags and its settings.
  const { snap, deleted } = withoutDeletedCharacters(scanned);
  const db = getDb();
  // The level-ups kept across imports belong to one account. A save from
  // another account (another @name, or the same name on the other megaserver)
  // starts them from nothing.
  const held = getMeta<{ displayName?: string; region?: string }>("account");
  const kept = sameAccount(held, snap);
  // Completed achievements are what the save says, and nothing else. The
  // addon keeps each character's own list in SavedVariables (an achievement
  // that is each character's own, such as a Maelstrom Arena clear, is only
  // reported while that character is logged in), so the save already holds
  // everything any character has earned. Nirnside used to add its own memory
  // on top, which a wrong entry could never leave.
  const completedAchievementIds = collectCompletedAchievementIdsFromSnapshot(snap);
  const completedSet = new Set(completedAchievementIds);

  const tx = db.transaction(() => {
    // Rewritten from the save, like the rest of the account.
    db.exec("DELETE FROM completed_achievements; DELETE FROM character_completed_achievements;");
    if (!kept) db.exec("DELETE FROM rank_gains; DELETE FROM curse_records;");
    const insCharDone = db.prepare(
      "INSERT OR IGNORE INTO character_completed_achievements (characterId, id) VALUES (?, ?)",
    );
    for (const [characterId, ids] of Object.entries(snap.characterCompletedIds ?? {})) {
      for (const id of ids) insCharDone.run(characterId, id);
    }

    // Which ranks rose since the save before this one, read before it is replaced.
    const before = kept ? previousLineRanks() : [];

    // Note: only clear account-scoped rows. The catalog table and its meta
    // (source/patch) are a separate, shared dataset and must survive re-imports.
    // (completed_achievements and character_completed_achievements were cleared above.)
    db.exec("DELETE FROM characters; DELETE FROM items; DELETE FROM stickerbook; DELETE FROM achievements;");
    db.prepare("DELETE FROM meta WHERE key = 'account'").run();

    // Gold, Tel Var, Alliance Points and Writ Vouchers: every character's own plus the bank's.
    const wallet = accountWallet(snap.characters, { gold: snap.gold, currencies: snap.currencies, bankCurrencies: snap.bankCurrencies });
    forgetCharacters(deleted.map((c) => c.id));
    const setMeta = db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)");
    setMeta.run(
      "account",
      JSON.stringify({
        displayName: snap.displayName,
        region: snap.region,
        apiVersion: snap.apiVersion,
        esoPlus: snap.esoPlus,
        lastSnapshot: snap.lastSnapshot,
        gold: wallet.gold.total,
        currencies: (() => {
          const { gold: _gold, ...rest } = withCarriedTotals(snap.currencies, wallet);
          void _gold;
          return rest;
        })(),
        bankCurrencies: snap.bankCurrencies ?? null,
        guilds: snap.guilds,
        achievements: snap.achievements,
        completedAchievementIds,
        houses: snap.houses ?? [],
        outfitStyles: snap.outfitStyles ?? [],
        mythics: snap.mythics ?? [],
        companions: snap.companions ?? [],
        keepsakes: snap.keepsakes ?? [],
        skyshards: snap.skyshards ?? null,
        collectibles: snap.collectibles ?? null,
        bankSpace: snap.bankSpace ?? null,
        rules: snap.rules ?? null,
      }),
    );

    const insDone = db.prepare("INSERT OR IGNORE INTO completed_achievements (id) VALUES (?)");
    for (const id of completedAchievementIds) insDone.run(id);

    const insChar = db.prepare(`
      INSERT INTO characters
        (id, name, class, race, alliance, level, championPoints,
         isVampire, vampireStage, isWerewolf, lastSeen, sortOrder, json,
         archivedAt, gold, telVar, alliancePoints, classMastery, gender, mundus, lines, classLines)
      VALUES (@id, @name, @class, @race, @alliance, @level, @championPoints,
              @isVampire, @vampireStage, @isWerewolf, @lastSeen, @sortOrder, @json,
              @archivedAt, @gold, @telVar, @alliancePoints, @classMastery, @gender, @mundus, @lines, @classLines)
    `);
    // Whether a curse is on is read from the lines: the addon's own flags were never right (game/curses.ts).
    const allChars = snap.characters.map((c) => withCurseFlags(stripVengeanceFromCharacter({ ...c, archivedAt: null })));
    // Each curse line this save carries is kept, so it still shows after a cure.
    keepCurses(allChars);
    recordRankGains(
      rankGains(
        before,
        allChars.map((c) => ({ id: c.id, at: c.lastSeen ?? null, lines: c.skillLines.map((l) => ({ name: l.name, rank: l.rank ?? 0 })) })),
      ),
    );
    allChars.forEach((c, i) => {
      insChar.run({
        id: c.id,
        name: c.name,
        class: c.class,
        race: c.race,
        alliance: c.alliance,
        level: c.level,
        championPoints: c.championPoints,
        isVampire: c.vampire.isVampire ? 1 : 0,
        vampireStage: c.vampire.stage,
        isWerewolf: c.werewolf.isWerewolf ? 1 : 0,
        lastSeen: c.lastSeen,
        sortOrder: i,
        json: JSON.stringify(c),
        archivedAt: c.archivedAt ?? null,
        gold: c.gold ?? 0,
        telVar: c.telVar ?? 0,
        alliancePoints: c.alliancePoints ?? 0,
        classMastery: c.classMastery ? 1 : 0,
        gender: c.gender ?? null,
        mundus: c.mundus ?? null,
        // Roster rows need line names, ranks and the experience inside the rank, never the abilities.
        lines: JSON.stringify(
          c.skillLines.map((l) => ({
            name: l.name,
            category: l.category ?? "",
            rank: l.rank ?? 0,
            subclassed: l.subclassed ? 1 : 0,
            ...(l.xp ? { xp: l.xp } : {}),
          })),
        ),
        // Which class lines the save shows equipped, for the looks that draw borrowed ones; `null` where it does not say.
        classLines: JSON.stringify(equippedClassLines(c.skillLines)),
      });
    });

    const insItem = db.prepare(`
      INSERT INTO items
        (itemId, name, icon, quality, count, ownerCharacter, location,
         setName, setId, trait, level, equipSlot, obtainable, bound, stolen, json)
      VALUES (@itemId, @name, @icon, @quality, @count, @ownerCharacter, @location,
              @setName, @setId, @trait, @level, @equipSlot, @obtainable, @bound, @stolen, @json)
    `);
    // Every item filed in its place (game/item-index.ts fileItem).
    for (const it of snap.items.map(fileItem)) {
      insItem.run({
        itemId: it.itemId,
        name: it.name,
        icon: it.icon ?? null,
        quality: it.quality ?? null,
        count: it.count,
        ownerCharacter: it.ownerCharacter,
        location: it.location,
        setName: it.setName,
        setId: it.setId,
        trait: it.trait,
        level: it.level,
        equipSlot: it.equipSlot,
        obtainable: it.obtainable ? 1 : 0,
        bound: it.bound ? 1 : 0,
        stolen: it.stolen ? 1 : 0,
        json: JSON.stringify(it),
      });
    }

    const insSet = db.prepare(`
      INSERT INTO stickerbook (setId, name, category, total, collected, json)
      VALUES (@setId, @name, @category, @total, @collected, @json)
    `);
    for (const s of snap.stickerbook) {
      insSet.run({
        setId: s.setId,
        name: s.name,
        category: s.category,
        total: s.pieces.length,
        collected: s.pieces.filter((p) => p.collected).length,
        json: JSON.stringify(s),
      });
    }

    const insAch = db.prepare(`
      INSERT OR REPLACE INTO achievements
        (id, name, description, points, completed, category, content, title, json)
      VALUES (@id, @name, @description, @points, @completed, @category, @content, @title, @json)
    `);
    // Deduplicate by id (the game can surface the same achievement via multiple
    // category paths); last write wins, which is fine since they're identical.
    // A record is the logged-in character's reading. Where the achievement is
    // each character's own, another character's list in the same save may hold
    // it: then it is completed for the account's board (game/pithka.ts).
    for (const a of snap.achievementRecords) {
      const completed = a.completed || completedSet.has(a.id);
      insAch.run({
        id: a.id,
        name: a.name,
        description: a.description,
        points: a.points,
        completed: completed ? 1 : 0,
        category: a.category,
        content: a.content,
        title: a.title,
        json: JSON.stringify({ ...a, completed }),
      });
    }

    seedStickerbookSeenIfNeeded(snap.displayName, collectedPieceKeys(snap.stickerbook));
  });

  tx();
  // Bring the item index in line with what the account holds now.
  try {
    syncItems(itemsFromSnapshot(snap), snap.lastSnapshot || undefined);
  } catch (err) {
    console.warn("[nirnside] could not update the item index:", err);
  }
  // Each character's blessing text, as the game wrote it, upgrades the catalog's Mundus rows.
  try {
    const mundus = blessingsFromCharacters(snap.characters, snap.apiVersion ? `API${snap.apiVersion}` : "live");
    if (mundus.length) importCatalogBundle({ source: "ingame", patch: `API${snap.apiVersion}`, mundus }, { touchMeta: false });
  } catch (err) {
    console.warn("[nirnside] could not learn Mundus text:", err);
  }
  // Recipe ingredients, which the game names only to a character who knows the recipe.
  try {
    fillRecipeIngredients(recipeIngredientsFromCharacters(snap.characters));
  } catch (err) {
    console.warn("[nirnside] could not learn recipe ingredients:", err);
  }
  return {
    items: snap.items.length,
    characters: snap.characters.length,
    sets: snap.stickerbook.length,
    deleted: deleted.length,
  };
}

/**
 * Settings that only meant something for one character: its roles and its
 * own targets. Photos stay; they are the player's files, not settings.
 */
function forgetCharacters(ids: string[]) {
  if (ids.length === 0) return;
  const db = getDb();
  const roles = db.prepare("DELETE FROM character_roles WHERE characterId = ?");
  const goals = db.prepare("DELETE FROM goals WHERE scope = 'character' AND characterId = ?");
  const gains = db.prepare("DELETE FROM rank_gains WHERE characterId = ?");
  const curses = db.prepare("DELETE FROM curse_records WHERE characterId = ?");
  for (const id of ids) {
    roles.run(id);
    goals.run(id);
    gains.run(id);
    curses.run(id);
  }
}
