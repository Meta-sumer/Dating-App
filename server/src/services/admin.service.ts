import bcrypt from 'bcryptjs';

import { ApiError } from '../lib/errors';
import { signAdminToken } from '../lib/jwt';
import { prisma } from '../lib/prisma';
import type { ReportOutcome, ReportStatus } from '../generated/prisma/enums';

/** Cost 12 rather than the OTP's 10 — a console password is worth more. */
const BCRYPT_COST = 12;

export function hashAdminPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

export async function login(email: string, password: string) {
  const admin = await prisma.adminUser.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: { id: true, email: true, name: true, role: true, isActive: true, passwordHash: true },
  });

  // Same error whether the address is unknown or the password is wrong — the
  // difference would tell an attacker which admin emails exist.
  const ok = admin ? await bcrypt.compare(password, admin.passwordHash) : false;
  if (!admin || !ok || !admin.isActive) {
    throw ApiError.unauthorized('Those details did not match', 'ADMIN_CREDENTIALS_INVALID');
  }

  await prisma.adminUser.update({
    where: { id: admin.id },
    data: { lastLoginAt: new Date() },
    select: { id: true },
  });

  return {
    token: signAdminToken(admin.id),
    admin: { id: admin.id, email: admin.email, name: admin.name, role: admin.role },
  };
}

/** Every console mutation gets one of these. */
async function record(
  adminId: string,
  action: string,
  subjectType: string,
  subjectId: string,
  reason?: string | null,
) {
  await prisma.adminAction.create({
    data: { adminId, action, subjectType, subjectId, reason: reason ?? null },
  });
}

// --- Reports ---------------------------------------------------------------

export async function listReports(status: ReportStatus | undefined, limit: number, cursor?: string) {
  const rows = await prisma.report.findMany({
    where: status ? { status } : {},
    // Oldest first: the queue is a backlog, not a feed. A report left behind
    // should surface, not sink.
    orderBy: { createdAt: 'asc' },
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: {
      id: true,
      reason: true,
      status: true,
      createdAt: true,
      outcome: true,
      reported: { select: { id: true, profile: { select: { displayName: true } } } },
      reporter: { select: { id: true, profile: { select: { displayName: true } } } },
      reviewedBy: { select: { id: true, name: true } },
    },
  });

  const hasMore = rows.length > limit;
  return { reports: hasMore ? rows.slice(0, limit) : rows, nextCursor: hasMore ? rows[limit - 1]!.id : null };
}

/**
 * A report with the context needed to judge it.
 *
 * Messages are **not** included. Reading a conversation is a separate, explicit
 * step — see `reportedMessages` — so that merely opening the queue does not
 * expose private threads.
 */
export async function getReport(id: string) {
  const report = await prisma.report.findUnique({
    where: { id },
    select: {
      id: true,
      reason: true,
      details: true,
      status: true,
      outcome: true,
      resolutionNote: true,
      createdAt: true,
      reviewedAt: true,
      reviewedBy: { select: { id: true, name: true } },
      reporter: { select: { id: true, phone: true, profile: { select: { displayName: true } } } },
      reported: {
        select: {
          id: true,
          phone: true,
          deletedAt: true,
          profile: {
            select: {
              displayName: true,
              bio: true,
              isVisible: true,
              photos: { orderBy: { position: 'asc' }, select: { id: true, url: true, position: true } },
            },
          },
        },
      },
    },
  });

  if (!report) throw ApiError.notFound('No such report', 'REPORT_NOT_FOUND');

  // Prior history against the same user is usually what decides a borderline call.
  const priors = await prisma.report.count({
    where: { reportedId: report.reported.id, id: { not: id }, status: 'ACTIONED' },
  });

  return { ...report, priorActioned: priors };
}

export async function claimReport(adminId: string, id: string) {
  const report = await prisma.report.findUnique({ where: { id }, select: { status: true } });
  if (!report) throw ApiError.notFound('No such report', 'REPORT_NOT_FOUND');
  if (report.status !== 'PENDING') {
    throw ApiError.conflict('Someone is already on this one', 'REPORT_NOT_PENDING');
  }

  await prisma.report.update({
    where: { id },
    data: { status: 'REVIEWING', reviewedById: adminId },
    select: { id: true },
  });
  await record(adminId, 'report.claim', 'report', id);

  return getReport(id);
}

export interface ResolveInput {
  outcome: 'DISMISSED' | ReportOutcome;
  note?: string;
}

/**
 * Closes a report and applies its consequence.
 *
 * Everything happens in one transaction — status, the action on the account, and
 * both karma rows. A half-applied decision is the worst state this system can be
 * in: a banned user whose reporter was never credited, or a payout with no ban.
 */
export async function resolveReport(adminId: string, id: string, input: ResolveInput) {
  const report = await prisma.report.findUnique({
    where: { id },
    select: { id: true, status: true, reporterId: true, reportedId: true },
  });
  if (!report) throw ApiError.notFound('No such report', 'REPORT_NOT_FOUND');
  if (report.status === 'ACTIONED' || report.status === 'DISMISSED') {
    throw ApiError.conflict('This report is already closed', 'REPORT_ALREADY_CLOSED');
  }

  const dismissed = input.outcome === 'DISMISSED';

  await prisma.$transaction(async (tx) => {
    await tx.report.update({
      where: { id },
      data: {
        status: dismissed ? 'DISMISSED' : 'ACTIONED',
        outcome: dismissed ? null : (input.outcome as ReportOutcome),
        resolutionNote: input.note ?? null,
        reviewedById: adminId,
        reviewedAt: new Date(),
      },
    });

    if (dismissed) return;

    if (input.outcome === 'SUSPEND') {
      await tx.profile.updateMany({
        where: { userId: report.reportedId },
        data: { isVisible: false },
      });
    }

    if (input.outcome === 'BAN') {
      await tx.user.update({
        where: { id: report.reportedId },
        data: { deletedAt: new Date() },
      });
      // Kill every session, or the ban does not take effect until their access
      // token expires.
      await tx.refreshToken.deleteMany({ where: { userId: report.reportedId } });
    }

    // Upholding a report pays the reporter and charges the reported user. Keyed
    // per report so re-resolving can never pay twice.
    await tx.karmaEvent.createMany({
      data: [
        {
          userId: report.reporterId,
          reason: 'REPORTED_CONTENT_UPHELD',
          delta: 10,
          idempotencyKey: `report-upheld:${id}`,
          note: 'Report upheld',
        },
        {
          userId: report.reportedId,
          reason: 'REPORTED_CONTENT_AGAINST',
          delta: -20,
          idempotencyKey: `report-against:${id}`,
          note: 'Report upheld against you',
        },
      ],
      skipDuplicates: true,
    });
  });

  await record(adminId, `report.${input.outcome.toLowerCase()}`, 'report', id, input.note);

  return getReport(id);
}

// --- Users -----------------------------------------------------------------

export async function searchUsers(q: string, limit: number) {
  const term = q.trim();
  return prisma.user.findMany({
    where: term
      ? {
          OR: [
            { phone: { contains: term, mode: 'insensitive' } },
            { email: { contains: term, mode: 'insensitive' } },
            { profile: { displayName: { contains: term, mode: 'insensitive' } } },
          ],
        }
      : {},
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true,
      phone: true,
      email: true,
      deletedAt: true,
      createdAt: true,
      profile: { select: { displayName: true, isVisible: true, isComplete: true } },
    },
  });
}

export async function getUser(id: string) {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      phone: true,
      email: true,
      createdAt: true,
      deletedAt: true,
      profile: {
        select: {
          displayName: true,
          dateOfBirth: true,
          gender: true,
          bio: true,
          city: true,
          isVisible: true,
          isComplete: true,
          lastActiveAt: true,
          photos: { orderBy: { position: 'asc' }, select: { id: true, url: true, position: true } },
        },
      },
      subscription: { select: { tier: true, status: true, expiresAt: true } },
    },
  });
  if (!user) throw ApiError.notFound('No such user', 'USER_NOT_FOUND');

  const [karma, reportsAgainst, reportsMade, blocksAgainst] = await Promise.all([
    prisma.karmaEvent.aggregate({ where: { userId: id }, _sum: { delta: true } }),
    prisma.report.count({ where: { reportedId: id } }),
    prisma.report.count({ where: { reporterId: id } }),
    prisma.block.count({ where: { blockedId: id } }),
  ]);

  return {
    ...user,
    karmaBalance: karma._sum.delta ?? 0,
    reportsAgainst,
    reportsMade,
    blocksAgainst,
  };
}

export type UserAction = 'SUSPEND' | 'UNSUSPEND' | 'BAN' | 'RESTORE' | 'SIGN_OUT';

export async function actOnUser(adminId: string, id: string, action: UserAction, reason?: string) {
  const user = await prisma.user.findUnique({ where: { id }, select: { id: true } });
  if (!user) throw ApiError.notFound('No such user', 'USER_NOT_FOUND');

  // Suspending and banning both need a written reason: the next moderator to
  // open this account has no other way to know why it is in this state.
  if ((action === 'SUSPEND' || action === 'BAN') && !reason?.trim()) {
    throw ApiError.badRequest('A reason is required for this action', 'REASON_REQUIRED');
  }

  switch (action) {
    case 'SUSPEND':
      await prisma.profile.updateMany({ where: { userId: id }, data: { isVisible: false } });
      break;
    case 'UNSUSPEND':
      await prisma.profile.updateMany({ where: { userId: id }, data: { isVisible: true } });
      break;
    case 'BAN':
      await prisma.$transaction([
        prisma.user.update({ where: { id }, data: { deletedAt: new Date() } }),
        prisma.refreshToken.deleteMany({ where: { userId: id } }),
      ]);
      break;
    case 'RESTORE':
      await prisma.user.update({ where: { id }, data: { deletedAt: null } });
      break;
    case 'SIGN_OUT':
      await prisma.refreshToken.deleteMany({ where: { userId: id } });
      break;
  }

  await record(adminId, `user.${action.toLowerCase()}`, 'user', id, reason);
  return getUser(id);
}

// --- Photo verification ----------------------------------------------------

/**
 * The queue of selfies waiting on a human.
 *
 * The selfie itself is included because there is no way to judge one without
 * looking at it, but it is the only extra thing this endpoint returns — a
 * moderator deciding "is this the same person" needs the profile photos and the
 * selfie, not the account's messages or matches.
 */
export async function listVerifications(limit: number) {
  const rows = await prisma.profile.findMany({
    where: { verification: 'PENDING' },
    orderBy: { updatedAt: 'asc' },
    take: limit,
    select: {
      userId: true,
      displayName: true,
      verificationPhotoUrl: true,
      updatedAt: true,
      photos: { orderBy: { position: 'asc' }, take: 3, select: { url: true } },
    },
  });

  return rows.map((r) => ({
    userId: r.userId,
    displayName: r.displayName,
    selfieUrl: r.verificationPhotoUrl,
    submittedAt: r.updatedAt,
    photos: r.photos.map((p) => p.url),
  }));
}

export async function reviewVerification(
  adminId: string,
  userId: string,
  approve: boolean,
  reason?: string,
) {
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: { verification: true },
  });
  if (!profile) throw ApiError.notFound('No such profile', 'PROFILE_NOT_FOUND');

  // Only a pending submission can be decided. Without this, two moderators
  // opening the same queue would both "approve" and the second would overwrite
  // a decision that had already been taken and acted on.
  if (profile.verification !== 'PENDING') {
    throw ApiError.badRequest('That submission is not awaiting review', 'NOT_PENDING');
  }

  await prisma.profile.update({
    where: { userId },
    data: approve
      ? { verification: 'APPROVED', verifiedAt: new Date() }
      : // The selfie is dropped on rejection: it was collected to answer one
        // question, that question has been answered, and keeping a face photo
        // of someone who failed verification serves nothing.
        { verification: 'REJECTED', verifiedAt: null, verificationPhotoUrl: null },
  });

  await record(adminId, `verification.${approve ? 'approve' : 'reject'}`, 'user', userId, reason);
  return { userId, verification: approve ? 'APPROVED' : 'REJECTED' };
}

// --- Audit trail -----------------------------------------------------------

/**
 * The console's own history.
 *
 * `record()` has always written these, but nothing read them, which left the
 * table unable to answer the question it exists for — "who banned this account,
 * and why". Filterable by subject so a disputed account's history can be pulled
 * up next to the account itself.
 */
export async function listActions(
  filter: { subjectType?: string; subjectId?: string; adminId?: string },
  limit: number,
) {
  const rows = await prisma.adminAction.findMany({
    where: {
      ...(filter.subjectType ? { subjectType: filter.subjectType } : {}),
      ...(filter.subjectId ? { subjectId: filter.subjectId } : {}),
      ...(filter.adminId ? { adminId: filter.adminId } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true,
      action: true,
      subjectType: true,
      subjectId: true,
      reason: true,
      createdAt: true,
      admin: { select: { id: true, name: true, email: true } },
    },
  });

  return rows;
}

// --- Console operators -----------------------------------------------------

const adminSelect = {
  id: true,
  email: true,
  name: true,
  role: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
} as const;

export async function listAdmins() {
  return prisma.adminUser.findMany({ orderBy: { createdAt: 'asc' }, select: adminSelect });
}

/** Adds an operator. Shares `hashAdminPassword` so the cost cannot drift. */
export async function createAdmin(
  actorId: string,
  input: { email: string; password: string; name: string; role: 'ADMIN' | 'MODERATOR' },
) {
  const email = input.email.trim().toLowerCase();

  const existing = await prisma.adminUser.findUnique({ where: { email }, select: { id: true } });
  if (existing) throw ApiError.badRequest('That email already has an account', 'ADMIN_EXISTS');

  const admin = await prisma.adminUser.create({
    data: {
      email,
      name: input.name.trim(),
      role: input.role,
      passwordHash: await hashAdminPassword(input.password),
    },
    select: adminSelect,
  });

  await record(actorId, 'admin.create', 'admin', admin.id, `${admin.email} as ${admin.role}`);
  return admin;
}

/**
 * Deactivates or restores an operator.
 *
 * Deactivation rather than deletion: the actions they took stay attributed, and
 * `requireAdmin` re-reads `isActive` on every request, so access is revoked on
 * the next call rather than whenever their token happens to expire.
 */
export async function setAdminActive(actorId: string, id: string, isActive: boolean) {
  if (id === actorId && !isActive) {
    // Locking yourself out is never the intent, and with one operator it would
    // leave the console unreachable.
    throw ApiError.badRequest('You cannot deactivate yourself', 'ADMIN_SELF_DEACTIVATE');
  }

  const admin = await prisma.adminUser.findUnique({ where: { id }, select: { id: true } });
  if (!admin) throw ApiError.notFound('No such admin', 'ADMIN_NOT_FOUND');

  const updated = await prisma.adminUser.update({
    where: { id },
    data: { isActive },
    select: adminSelect,
  });

  await record(actorId, isActive ? 'admin.activate' : 'admin.deactivate', 'admin', id);
  return updated;
}

// --- Dashboard -------------------------------------------------------------

/** Counts only — this screen never shows anyone's personal data. */
export async function stats() {
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [users, newUsers, matches, messages, openReports, resolvedReports, beyond] =
    await Promise.all([
      prisma.user.count({ where: { deletedAt: null } }),
      prisma.user.count({ where: { deletedAt: null, createdAt: { gte: since } } }),
      prisma.match.count({ where: { unmatchedAt: null } }),
      prisma.message.count({ where: { createdAt: { gte: since } } }),
      prisma.report.count({ where: { status: { in: ['PENDING', 'REVIEWING'] } } }),
      prisma.report.count({ where: { status: { in: ['ACTIONED', 'DISMISSED'] } } }),
      prisma.subscription.count({ where: { tier: 'BEYOND', status: 'ACTIVE' } }),
    ]);

  return {
    users,
    newUsersLast7d: newUsers,
    activeMatches: matches,
    messagesLast7d: messages,
    openReports,
    resolvedReports,
    activeBeyond: beyond,
  };
}
