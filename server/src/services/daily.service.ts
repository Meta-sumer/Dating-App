import { ApiError } from '../lib/errors';
import { scoreMany } from './compatibility.service';
import { distanceKm } from '../lib/geo';
import { prisma } from '../lib/prisma';
import { cardsByUserIds, getDeck, modeFor, type DeckCard } from './discovery.service';
import * as karma from './karma.service';
import { entitlementsFor } from './subscription.service';

/**
 * "Your Daily 10" — a curated batch that is chosen once a day and then held
 * still. Free accounts see the first few outright; the rest arrive locked and
 * open with Karma, or all at once on NÉHO Beyond.
 */

export const DAILY_SIZE = 10;

/** How many a free account sees without paying anything. */
export const FREE_REVEALED = 3;

/**
 * The batch turns over at local midnight, and "local" for the launch market is
 * IST. Anchoring on UTC instead would refresh at 5:30 in the morning, which is
 * nobody's idea of a new day.
 */
const TZ_OFFSET_MINUTES = 5 * 60 + 30;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Midnight of the current app-timezone day, as the UTC instant Postgres stores. */
export function dayKey(now = new Date()): Date {
  const shifted = now.getTime() + TZ_OFFSET_MINUTES * 60_000;
  return new Date(Math.floor(shifted / DAY_MS) * DAY_MS);
}

/** When the current batch is replaced — the countdown on the design's header. */
export function refreshesAt(now = new Date()): Date {
  return new Date(dayKey(now).getTime() + DAY_MS - TZ_OFFSET_MINUTES * 60_000);
}

/** A card the viewer has not paid for: enough to tempt, nothing identifying. */
export interface LockedPick {
  position: number;
  locked: true;
  unlockCost: number;
  /** Kept because the design shows the match pill through the lock. */
  matchScore: number | null;
  /** Also shown through the lock — it describes the pair, not the person. */
  strapline: string | null;
  distanceKm: number | null;
}

export interface UnlockedPick {
  position: number;
  locked: false;
  card: DeckCard;
}

export type Pick = LockedPick | UnlockedPick;

export interface DailyBatch {
  day: string;
  refreshesAt: string;
  picks: Pick[];
  /** Of `DAILY_SIZE`; the header reads "3 of 10 revealed". */
  revealedCount: number;
  unlockCost: number;
  /** True on Beyond — the client hides the unlock prompts entirely. */
  allRevealed: boolean;
}

/**
 * Chooses today's batch if it does not exist yet.
 *
 * Uses the same shortlist the deck does, so the picks respect the viewer's
 * filters *at the moment the batch is built*. Later filter changes do not
 * reshuffle it — see the note on `cardsByUserIds`.
 */
async function ensureBatch(userId: string, day: Date): Promise<string[]> {
  const existing = await prisma.dailyPick.findMany({
    where: { userId, day },
    orderBy: { position: 'asc' },
    select: { targetId: true },
  });
  if (existing.length > 0) return existing.map((p) => p.targetId);

  const candidates = await getDeck(userId, DAILY_SIZE);
  if (candidates.length === 0) return [];

  await prisma.dailyPick.createMany({
    data: candidates.map((c, position) => ({
      userId,
      day,
      position,
      targetId: c.userId,
      score: c.matchScore,
    })),
    // Two requests can race on the first open of the day. The unique on
    // (userId, day, position) makes the loser's rows collide; skipping is
    // correct because the winner wrote a complete batch.
    skipDuplicates: true,
  });

  const written = await prisma.dailyPick.findMany({
    where: { userId, day },
    orderBy: { position: 'asc' },
    select: { targetId: true },
  });
  return written.map((p) => p.targetId);
}

export async function today(userId: string): Promise<DailyBatch> {
  const now = new Date();
  const day = dayKey(now);
  const targetIds = await ensureBatch(userId, day);
  const unlockCost = karma.COST.PROFILE_REVEAL;

  const base = {
    day: day.toISOString().slice(0, 10),
    refreshesAt: refreshesAt(now).toISOString(),
    unlockCost,
  };

  if (targetIds.length === 0) {
    return { ...base, picks: [], revealedCount: 0, allRevealed: false };
  }

  const entitlements = await entitlementsFor(userId);

  // A Beyond member sees everything; otherwise the first few are free and the
  // rest depend on a PROFILE_REVEAL unlock. The unlock is the same record the
  // rest of the app uses, so paying here reveals them everywhere.
  const unlocks = entitlements.canSeeCuratedProfiles
    ? new Set(targetIds)
    : new Set(
        (
          await prisma.unlock.findMany({
            where: { userId, kind: 'PROFILE_REVEAL', subjectId: { in: targetIds } },
            select: { subjectId: true },
          })
        ).map((u) => u.subjectId),
      );

  const visibleIds = targetIds.filter((id, i) => i < FREE_REVEALED || unlocks.has(id));
  const cards = new Map((await cardsByUserIds(userId, visibleIds)).map((c) => [c.userId, c]));

  // Locked slots still need a score and a distance for the teaser. The score
  // comes from the snapshot so the pill stays put for the whole day.
  const rows = await prisma.dailyPick.findMany({
    where: { userId, day },
    orderBy: { position: 'asc' },
    select: { position: true, targetId: true, score: true },
  });

  // Distance for the locked teaser. A coordinate pair is not identifying on its
  // own — the design puts "4 km away" on the blurred card — but the name and
  // photos stay out of the response entirely rather than being blurred client
  // side, which would only hide them from the user, not from the network.
  const lockedIds = rows.map((r) => r.targetId).filter((id) => !cards.has(id));
  const [distances, lockedScores] = await Promise.all([
    distanceMap(userId, lockedIds),
    // The snapshot holds a number but no phrase, so the strapline is recomputed
    // for the handful of locked slots. `matchScore` still comes from the row —
    // the pill must not drift during the day just because a profile changed.
    scoreMany(userId, lockedIds, await modeFor(userId)),
  ]);

  const picks: Pick[] = [];
  for (const row of rows) {
    const card = cards.get(row.targetId);
    if (card) {
      picks.push({ position: row.position, locked: false, card });
    } else if (row.position < FREE_REVEALED || unlocks.has(row.targetId)) {
      // Revealed, but the profile has since gone — deleted or hidden. Dropping
      // the slot is honest; a locked card here would sell something that is
      // already gone.
      continue;
    } else {
      picks.push({
        position: row.position,
        locked: true,
        unlockCost,
        matchScore: row.score,
        strapline: lockedScores.get(row.targetId)?.strapline ?? null,
        distanceKm: distances.get(row.targetId) ?? null,
      });
    }
  }

  return {
    ...base,
    picks,
    revealedCount: picks.filter((p) => !p.locked).length,
    allRevealed: entitlements.canSeeCuratedProfiles,
  };
}

/** Rounded to one decimal, same as the deck's `distanceKm`. */
async function distanceMap(userId: string, targetIds: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (targetIds.length === 0) return out;

  const [me, them] = await Promise.all([
    prisma.profile.findUnique({ where: { userId }, select: { latitude: true, longitude: true } }),
    prisma.profile.findMany({
      where: { userId: { in: targetIds } },
      select: { userId: true, latitude: true, longitude: true },
    }),
  ]);
  if (!me || me.latitude === null || me.longitude === null) return out;

  for (const t of them) {
    if (t.latitude === null || t.longitude === null) continue;
    const km = distanceKm(
      { latitude: me.latitude, longitude: me.longitude },
      { latitude: t.latitude, longitude: t.longitude },
    );
    out.set(t.userId, Math.round(km * 10) / 10);
  }
  return out;
}

export interface UnlockResult extends karma.SpendResult {
  pick: UnlockedPick;
}

/**
 * Spends Karma to reveal one slot of today's batch.
 *
 * Takes a *position* rather than a user id: the client is never told who is
 * behind a locked slot, so it could not pass an id even if the signature asked
 * for one. That also means this cannot be repurposed into a cheap "reveal
 * anybody" endpoint — only the ten slots exist.
 */
export async function unlockPick(userId: string, position: number): Promise<UnlockResult> {
  const day = dayKey();
  const row = await prisma.dailyPick.findUnique({
    where: { userId_day_position: { userId, day, position } },
    select: { targetId: true },
  });
  if (!row) throw ApiError.notFound('That slot is not in today’s picks', 'DAILY_PICK_NOT_FOUND');

  const result = await karma.spendToUnlock(
    userId,
    'PROFILE_REVEAL',
    row.targetId,
    'Daily pick reveal',
  );

  const [card] = await cardsByUserIds(userId, [row.targetId]);
  if (!card) throw ApiError.notFound('That profile is no longer available', 'PROFILE_NOT_FOUND');

  return { ...result, pick: { position, locked: false, card } };
}
