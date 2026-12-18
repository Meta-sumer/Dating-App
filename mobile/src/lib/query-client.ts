import { QueryClient } from '@tanstack/react-query';

import { ApiRequestError } from './api';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: (failureCount, error) => {
        // 4xx means the request itself was wrong — retrying just wastes battery.
        if (error instanceof ApiRequestError && error.status >= 400 && error.status < 500) {
          return false;
        }
        return failureCount < 2;
      },
    },
    mutations: { retry: 0 },
  },
});

export const queryKeys = {
  me: ['profiles', 'me'] as const,
  publicProfile: (userId: string) => ['profiles', userId] as const,
  deck: ['discovery', 'deck'] as const,
  daily: ['discovery', 'daily'] as const,
  likes: ['discovery', 'likes'] as const,
  matches: ['matches'] as const,
  messages: (matchId: string) => ['matches', matchId, 'messages'] as const,
  calls: (matchId: string) => ['matches', matchId, 'calls'] as const,
  interests: ['interests'] as const,

  prompts: ['prompts'] as const,
  audit: ['audit'] as const,
  karma: ['karma'] as const,
  couple: ['couple'] as const,
  subscription: ['subscription'] as const,
  notifications: ['notifications'] as const,
  blocks: ['safety', 'blocks'] as const,
  insight: (matchId: string) => ['insights', matchId] as const,
};
