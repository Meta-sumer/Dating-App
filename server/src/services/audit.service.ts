import { ApiError } from '../lib/errors';
import { prisma } from '../lib/prisma';
import * as karma from './karma.service';

/**
 * The starter audit — a short questionnaire whose per-trait averages feed the
 * `values` facet of compatibility scoring.
 */

export async function questions() {
  return prisma.auditQuestion.findMany({
    where: { isActive: true },
    orderBy: { position: 'asc' },
    select: {
      id: true,
      slug: true,
      prompt: true,
      trait: true,
      position: true,
      options: {
        orderBy: { position: 'asc' },
        // `weight` is deliberately not exposed — showing users which answer scores
        // higher would turn the audit into a test to game.
        select: { id: true, label: true, position: true },
      },
    },
  });
}

export async function myAnswers(userId: string) {
  return prisma.auditResponse.findMany({
    where: { userId },
    select: { questionId: true, optionId: true, updatedAt: true },
  });
}

export interface AnswerInput {
  questionId: string;
  optionId: string;
}

/**
 * Records answers. Re-answering a question updates in place — the unique on
 * (userId, questionId) means there is only ever one row per question.
 */
export async function answer(userId: string, answers: AnswerInput[]) {
  if (answers.length === 0) return { saved: 0, complete: false, traits: {} };

  const optionIds = answers.map((a) => a.optionId);
  const options = await prisma.auditOption.findMany({
    where: { id: { in: optionIds } },
    select: { id: true, questionId: true },
  });
  const byId = new Map(options.map((o) => [o.id, o]));

  // Every option must exist and belong to the question it was submitted against,
  // otherwise a client could attach any option to any question and skew its trait.
  for (const a of answers) {
    const option = byId.get(a.optionId);
    if (!option) throw ApiError.badRequest('Unknown option', 'AUDIT_OPTION_NOT_FOUND');
    if (option.questionId !== a.questionId) {
      throw ApiError.badRequest('Option does not belong to that question', 'AUDIT_OPTION_MISMATCH');
    }
  }

  await prisma.$transaction(
    answers.map((a) =>
      prisma.auditResponse.upsert({
        where: { userId_questionId: { userId, questionId: a.questionId } },
        create: { userId, questionId: a.questionId, optionId: a.optionId },
        update: { optionId: a.optionId },
      }),
    ),
  );

  const [answered, total] = await Promise.all([
    prisma.auditResponse.count({ where: { userId, question: { isActive: true } } }),
    prisma.auditQuestion.count({ where: { isActive: true } }),
  ]);

  const complete = total > 0 && answered >= total;
  if (complete) {
    await karma.award({
      userId,
      reason: 'AUDIT_COMPLETED',
      idempotencyKey: 'audit:completed',
      note: 'Finished the starter audit',
    });
  }

  return { saved: answers.length, answered, total, complete, traits: await traitsOf(userId) };
}

/** Mean option weight per trait, in -2..2. This is what compatibility compares. */
export async function traitsOf(userId: string): Promise<Record<string, number>> {
  const rows = await prisma.auditResponse.findMany({
    where: { userId },
    select: { question: { select: { trait: true } }, option: { select: { weight: true } } },
  });

  const buckets: Record<string, number[]> = {};
  for (const r of rows) (buckets[r.question.trait] ??= []).push(r.option.weight);

  const traits: Record<string, number> = {};
  for (const [trait, weights] of Object.entries(buckets)) {
    traits[trait] = Number((weights.reduce((a, b) => a + b, 0) / weights.length).toFixed(2));
  }
  return traits;
}

export async function progress(userId: string) {
  const [answered, total] = await Promise.all([
    prisma.auditResponse.count({ where: { userId, question: { isActive: true } } }),
    prisma.auditQuestion.count({ where: { isActive: true } }),
  ]);
  return { answered, total, complete: total > 0 && answered >= total };
}
