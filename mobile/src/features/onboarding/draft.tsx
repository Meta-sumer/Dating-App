import { createContext, useContext, useMemo, useState } from 'react';

import type { Gender, Intent } from '@/types/api';

/**
 * NÉHO asks one question per screen (Figma "Onboarding (Dating)", steps 1–5), but
 * `PUT /profiles/me` needs displayName, dateOfBirth and gender in a single call —
 * `upsertProfileSchema` requires all three. So the answers accumulate here and are
 * committed once, on the last step that completes that set.
 *
 * Deliberately in-memory: a half-finished draft is not worth persisting, and the
 * server is the source of truth the moment it is submitted.
 */
export interface OnboardingDraft {
  displayName: string;
  gender?: Gender;
  interestedIn: Gender[];
  dateOfBirth: string;
  intent: Intent;
}

interface DraftContext {
  draft: OnboardingDraft;
  set: <K extends keyof OnboardingDraft>(key: K, value: OnboardingDraft[K]) => void;
}

const EMPTY: OnboardingDraft = {
  displayName: '',
  gender: undefined,
  interestedIn: [],
  dateOfBirth: '',
  intent: 'DATING',
};

const Ctx = createContext<DraftContext | null>(null);

export function OnboardingDraftProvider({ children }: { children: React.ReactNode }) {
  const [draft, setDraft] = useState<OnboardingDraft>(EMPTY);

  const value = useMemo<DraftContext>(
    () => ({
      draft,
      set: (key, val) => setDraft((prev) => ({ ...prev, [key]: val })),
    }),
    [draft],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useOnboardingDraft(): DraftContext {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useOnboardingDraft must be used inside OnboardingDraftProvider');
  return ctx;
}

/**
 * Steps shown in the "Step N of M" label: name, gender, preference, birth, location,
 * photos, lifestyle, prompts. Intent is chosen before the counter starts (it decides which
 * flow you are in) and the audit runs after the profile exists, so neither counts.
 */
export const TOTAL_STEPS = 8;
