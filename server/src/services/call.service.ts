import crypto from 'node:crypto';

import { env } from '../env';
import { ApiError } from '../lib/errors';
import { prisma } from '../lib/prisma';
import { emitToUser } from '../realtime/bus';
import type { CallKind } from '../generated/prisma/enums';
import { callProvider } from './call-provider.service';
import { assertMember } from './match.service';
import * as push from './push.service';

/** States a call can still move out of. Anything else is history. */
const LIVE_STATUSES = ['RINGING', 'ONGOING'] as const;

/**
 * Long enough to cover a full call without reissuing, short enough that a
 * leaked token is not a standing invitation. LiveKit checks it at join.
 */
const TOKEN_TTL_SEC = 2 * 60 * 60;

const callSelect = {
  id: true,
  matchId: true,
  callerId: true,
  calleeId: true,
  kind: true,
  status: true,
  roomName: true,
  createdAt: true,
  answeredAt: true,
  endedAt: true,
  endedById: true,
  durationSec: true,
} as const;

type CallRow = Awaited<ReturnType<typeof prisma.call.findFirst<{ select: typeof callSelect }>>>;

/**
 * Rings the other person in a match.
 *
 * `assertMember` is what stands between a user and calling a stranger: it
 * rejects a match they are not in, and one that has been unmatched. The callee
 * is taken from the match rather than the request body for the same reason —
 * a client cannot name who it wants to ring.
 */
export async function startCall(userId: string, matchId: string, kind: CallKind) {
  if (!callProvider.enabled) {
    throw new ApiError(503, 'CALLS_UNAVAILABLE', 'Calling is not available right now');
  }

  const { otherUserId } = await assertMember(userId, matchId);

  // Clear anything that timed out while nobody was looking, or the check below
  // would refuse on a call that stopped ringing minutes ago.
  await settleStaleRinging(matchId);

  // One live call per match. Without this, tapping twice would ring the callee
  // in two rooms and neither side would know which one to answer.
  const existing = await prisma.call.findFirst({
    where: { matchId, status: { in: [...LIVE_STATUSES] } },
    select: callSelect,
  });
  if (existing) {
    throw ApiError.badRequest('A call is already in progress', 'CALL_IN_PROGRESS');
  }

  // Random rather than derived from the match id: a room name is effectively a
  // shared secret, and a predictable one would let anyone holding a token for
  // their own call guess the room of a later one.
  const roomName = `call_${crypto.randomUUID()}`;

  const call = await prisma.call.create({
    data: { matchId, callerId: userId, calleeId: otherUserId, kind, roomName },
    select: callSelect,
  });

  const grant = await callProvider.grant(roomName, userId, TOKEN_TTL_SEC);

  const from = await callerSummary(userId);

  // The callee is told over their user room, which they are in from connect —
  // they do not need the chat open to be rung.
  emitToUser(otherUserId, 'call:incoming', {
    call: publicCall(call),
    from,
    expiresInSec: env.CALL_RING_TIMEOUT_SEC,
  });

  // And by push, because the socket only reaches an app that is running. This
  // is what makes a call reach someone whose phone is in their pocket.
  //
  // Deliberately not routed through `notification.service`: a call is not a feed
  // item, and writing one would leave "incoming call" sitting in the
  // notifications list long after it was answered or missed.
  void push
    .sendToUser(otherUserId, {
      title: `${from.displayName} is calling`,
      body: kind === 'VIDEO' ? 'Video call' : 'Voice call',
      data: { type: 'CALL_INCOMING', callId: call.id, matchId },
    })
    .catch(() => {});

  return { call: publicCall(call), grant };
}

/** Accepts a ringing call and returns the callee's own join token. */
export async function acceptCall(userId: string, callId: string) {
  const call = await loadForParticipant(userId, callId);

  if (call.calleeId !== userId) {
    throw ApiError.badRequest('Only the person being called can accept', 'NOT_CALLEE');
  }
  if (call.status !== 'RINGING') {
    throw ApiError.badRequest('That call is no longer ringing', 'CALL_NOT_RINGING');
  }

  // A phone that was asleep can deliver the notification long after the caller
  // gave up. Answering then would open a room nobody is in.
  await settleStaleRinging(call.matchId);
  const fresh = await prisma.call.findUnique({ where: { id: callId }, select: { status: true } });
  if (fresh?.status !== 'RINGING') {
    throw ApiError.badRequest('That call is no longer ringing', 'CALL_NOT_RINGING');
  }

  const updated = await prisma.call.update({
    where: { id: callId },
    data: { status: 'ONGOING', answeredAt: new Date() },
    select: callSelect,
  });

  const grant = await callProvider.grant(call.roomName, userId, TOKEN_TTL_SEC);
  emitToUser(call.callerId, 'call:accepted', { call: publicCall(updated) });

  return { call: publicCall(updated), grant };
}

/**
 * Ends a call from any live state, and records *why* it ended.
 *
 * Declining, cancelling, missing and hanging up are one operation with
 * different labels — they all close the same row — so they share a path rather
 * than four that could drift apart.
 */
export async function endCall(userId: string, callId: string, reason: 'DECLINE' | 'HANGUP') {
  const call = await loadForParticipant(userId, callId);

  if (!isLive(call.status)) {
    // Both sides may hang up at once; the loser of that race gets the row as it
    // already stands rather than an error, because nothing is actually wrong.
    return { call: publicCall(call) };
  }

  const now = new Date();
  const status = terminalStatus(call, userId, reason);

  const updated = await prisma.call.update({
    where: { id: callId },
    data: {
      status,
      endedAt: now,
      endedById: userId,
      durationSec: call.answeredAt
        ? Math.max(0, Math.round((now.getTime() - call.answeredAt.getTime()) / 1000))
        : null,
    },
    select: callSelect,
  });

  const other = userId === call.callerId ? call.calleeId : call.callerId;
  emitToUser(other, 'call:ended', { call: publicCall(updated) });

  return { call: publicCall(updated) };
}

/**
 * Which terminal state this ending deserves.
 *
 * The distinction matters to the timeline: "Missed call" and "Call declined"
 * read very differently to the person who was rung, and only the server knows
 * which happened.
 */
export function terminalStatus(
  call: { status: string; callerId: string },
  userId: string,
  reason: 'DECLINE' | 'HANGUP',
): 'ENDED' | 'DECLINED' | 'CANCELLED' {
  if (call.status === 'ONGOING') return 'ENDED';
  // Still RINGING: who gave up decides the label.
  if (userId === call.callerId) return 'CANCELLED';
  return reason === 'DECLINE' ? 'DECLINED' : 'CANCELLED';
}

/** The call history for one match — what the chat timeline renders. */
export async function listForMatch(userId: string, matchId: string, limit: number) {
  await assertMember(userId, matchId);
  // So the timeline never shows a call as still ringing from yesterday.
  await settleStaleRinging(matchId);

  const rows = await prisma.call.findMany({
    where: { matchId },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: callSelect,
  });

  return rows.map(publicCall);
}

/**
 * Marks calls nobody answered as MISSED.
 *
 * Done lazily on read rather than by a background job, matching how
 * subscription expiry is handled: there is no scheduler in this service, and a
 * ring timeout is a pure function of `createdAt` and the clock.
 *
 * It has to happen somewhere, though — a caller who kills the app mid-ring
 * leaves the row RINGING, and `startCall`'s one-live-call rule would then block
 * that match's calls forever. So every path that cares settles first.
 */
export async function settleStaleRinging(matchId: string, now = new Date()) {
  const cutoff = new Date(now.getTime() - env.CALL_RING_TIMEOUT_SEC * 1000);

  const stale = await prisma.call.findMany({
    where: { matchId, status: 'RINGING', createdAt: { lt: cutoff } },
    select: callSelect,
  });

  for (const call of stale) {
    const updated = await prisma.call.update({
      where: { id: call.id },
      data: { status: 'MISSED', endedAt: now },
      select: callSelect,
    });
    // Anyone with the app open sees the ring stop; anyone who does not will
    // read the settled row next time they load the thread.
    emitToUser(call.callerId, 'call:ended', { call: publicCall(updated) });
    emitToUser(call.calleeId, 'call:ended', { call: publicCall(updated) });
  }

  return stale.length;
}

const isLive = (status: string) => (LIVE_STATUSES as readonly string[]).includes(status);

async function loadForParticipant(userId: string, callId: string) {
  const call = await prisma.call.findUnique({ where: { id: callId }, select: callSelect });
  // 404 rather than 403 so call ids cannot be probed, same as `assertMember`.
  if (!call) throw ApiError.notFound('Call not found', 'CALL_NOT_FOUND');
  if (call.callerId !== userId && call.calleeId !== userId) {
    throw ApiError.notFound('Call not found', 'CALL_NOT_FOUND');
  }
  return call;
}

async function callerSummary(userId: string) {
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: {
      displayName: true,
      photos: { orderBy: { position: 'asc' }, take: 1, select: { url: true } },
    },
  });

  return {
    userId,
    displayName: profile?.displayName ?? 'Someone',
    photoUrl: profile?.photos[0]?.url ?? null,
  };
}

/**
 * What leaves the server. `roomName` is deliberately absent — it is a join
 * secret, and it reaches a client only inside that client's own grant.
 */
function publicCall(call: NonNullable<CallRow>) {
  const { roomName, ...rest } = call;
  return rest;
}
