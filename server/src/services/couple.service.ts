import { randomInt } from 'node:crypto';

import { ApiError } from '../lib/errors';
import { prisma } from '../lib/prisma';

/**
 * Couple mode: one user creates a link and shares a short code out of band, the
 * partner redeems it. A user may hold at most one PENDING or ACTIVE link at a
 * time — enforced in the service rather than the schema, because "at most one row
 * in either of two states" is not expressible as a unique constraint.
 */

// No 0/O/1/I — these get read aloud and typed by hand.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makeCode(length = 6): string {
  let code = '';
  for (let i = 0; i < length; i += 1) code += ALPHABET[randomInt(ALPHABET.length)];
  return code;
}

const LIVE = ['PENDING', 'ACTIVE'] as const;

export async function current(userId: string) {
  return prisma.coupleLink.findFirst({
    where: {
      status: { in: [...LIVE] },
      OR: [{ initiatorId: userId }, { partnerId: userId }],
    },
    select: {
      id: true,
      inviteCode: true,
      status: true,
      createdAt: true,
      acceptedAt: true,
      initiatorId: true,
      partnerId: true,
      initiator: { select: { id: true, profile: { select: { displayName: true } } } },
      partner: { select: { id: true, profile: { select: { displayName: true } } } },

      partnerName: true,
      partnerDateOfBirth: true,
      partnerBirthTimeMinutes: true,
      partnerBirthPlace: true,
    },
  });
}

export interface PartnerDetailsInput {
  partnerName?: string | null;
  /** YYYY-MM-DD */
  partnerDateOfBirth?: string | null;
  partnerBirthTimeMinutes?: number | null;
  partnerBirthPlace?: string | null;
  partnerBirthLatitude?: number | null;
  partnerBirthLongitude?: number | null;
  partnerBirthTzOffsetMinutes?: number | null;
}

/**
 * Records a partner the initiator typed in rather than invited.
 *
 * Only the initiator of a still-pending link may write these: once the partner
 * has accepted, they have a profile of their own, and letting hand-entered
 * details keep overwriting it would leave two competing answers for the same
 * person. Creates the link (and its invite code) when there is not one yet, so
 * the onboarding flow does not have to invite first.
 */
export async function setPartnerDetails(userId: string, input: PartnerDetailsInput) {
  const link = (await current(userId)) ?? (await invite(userId));

  if (link.initiatorId !== userId) {
    throw ApiError.forbidden(
      'Only the person who started the link can add these',
      'COUPLE_NOT_INITIATOR',
    );
  }
  if (link.partnerId !== null) {
    throw ApiError.conflict('Your partner has their own profile now', 'COUPLE_ALREADY_LINKED');
  }

  await prisma.coupleLink.update({
    where: { id: link.id },
    data: {
      ...input,
      // `undefined` leaves the column alone, `null` clears it — the date needs
      // converting only in the third case.
      partnerDateOfBirth:
        input.partnerDateOfBirth == null
          ? input.partnerDateOfBirth
          : new Date(input.partnerDateOfBirth),
    },
  });

  return current(userId);
}

export async function invite(userId: string) {
  const existing = await current(userId);
  if (existing) {
    // Re-inviting should hand back the same code, not silently orphan the old one.
    if (existing.status === 'PENDING' && existing.initiatorId === userId) return existing;
    throw ApiError.conflict('You are already linked with a partner', 'COUPLE_ALREADY_LINKED');
  }

  // Codes are short enough to collide; retry rather than widening them.
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const inviteCode = makeCode();
    try {
      return await prisma.coupleLink.create({
        data: { initiatorId: userId, inviteCode },
        select: {
          id: true,
          inviteCode: true,
          status: true,
          createdAt: true,
          acceptedAt: true,
          initiatorId: true,
          partnerId: true,
          initiator: { select: { id: true, profile: { select: { displayName: true } } } },
          partner: { select: { id: true, profile: { select: { displayName: true } } } },
        },
      });
    } catch (err) {
      if ((err as { code?: string }).code !== 'P2002') throw err;
    }
  }

  throw ApiError.conflict('Could not allocate an invite code, try again', 'COUPLE_CODE_EXHAUSTED');
}

export async function accept(userId: string, inviteCode: string) {
  const link = await prisma.coupleLink.findUnique({
    where: { inviteCode: inviteCode.trim().toUpperCase() },
  });

  if (!link || link.status !== 'PENDING') {
    throw ApiError.notFound('That invite code is not valid', 'COUPLE_INVITE_INVALID');
  }
  if (link.initiatorId === userId) {
    throw ApiError.badRequest('You cannot accept your own invite', 'COUPLE_SELF_INVITE');
  }

  const mine = await current(userId);
  if (mine) throw ApiError.conflict('You are already linked with a partner', 'COUPLE_ALREADY_LINKED');

  return prisma.coupleLink.update({
    where: { id: link.id },
    data: { partnerId: userId, status: 'ACTIVE', acceptedAt: new Date() },
    select: {
      id: true,
      inviteCode: true,
      status: true,
      createdAt: true,
      acceptedAt: true,
      initiatorId: true,
      partnerId: true,
      initiator: { select: { id: true, profile: { select: { displayName: true } } } },
      partner: { select: { id: true, profile: { select: { displayName: true } } } },
    },
  });
}

export async function end(userId: string) {
  const link = await current(userId);
  if (!link) throw ApiError.notFound('You have no active couple link', 'COUPLE_NOT_LINKED');

  await prisma.coupleLink.update({
    where: { id: link.id },
    data: { status: 'ENDED', endedAt: new Date() },
  });
}
