const TOKEN_KEY = 'neho.admin.token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export class AdminApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Every call goes through here so there is one place that notices a dead
 * session. Admin tokens last 30 minutes and there is no refresh — expiry means
 * signing in again, which is the point of a short console session.
 */
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();

  const res = await fetch(`/api${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });

  if (res.status === 401) {
    setToken(null);
    // Full reload rather than a router push: it clears any state loaded under
    // the old session.
    if (!path.startsWith('/admin/auth/')) window.location.assign('/');
  }

  const text = await res.text();
  const data: unknown = text ? JSON.parse(text) : null;

  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string } } | null)?.error;
    throw new AdminApiError(res.status, err?.code ?? 'UNKNOWN', err?.message ?? 'Request failed');
  }

  return data as T;
}

export const api = {
  get: <T,>(path: string) => request<T>(path),
  post: <T,>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }),
};

// --- Shapes the console reads ----------------------------------------------

export type ReportStatus = 'PENDING' | 'REVIEWING' | 'ACTIONED' | 'DISMISSED';
export type ReportOutcome = 'WARN' | 'HIDE_PHOTO' | 'SUSPEND' | 'BAN';

export interface ReportRow {
  id: string;
  reason: string;
  status: ReportStatus;
  createdAt: string;
  outcome: ReportOutcome | null;
  reported: { id: string; profile: { displayName: string } | null };
  reporter: { id: string; profile: { displayName: string } | null };
  reviewedBy: { id: string; name: string } | null;
}

export interface ReportDetail extends ReportRow {
  details: string | null;
  resolutionNote: string | null;
  reviewedAt: string | null;
  priorActioned: number;
  reported: {
    id: string;
    phone: string;
    deletedAt: string | null;
    profile: {
      displayName: string;
      bio: string | null;
      isVisible: boolean;
      photos: { id: string; url: string; position: number }[];
    } | null;
  };
  reporter: { id: string; phone: string; profile: { displayName: string } | null };
}

export interface UserRow {
  id: string;
  phone: string;
  email: string | null;
  deletedAt: string | null;
  createdAt: string;
  profile: { displayName: string; isVisible: boolean; isComplete: boolean } | null;
}

export interface UserDetail extends UserRow {
  karmaBalance: number;
  reportsAgainst: number;
  reportsMade: number;
  blocksAgainst: number;
  subscription: { tier: string; status: string; expiresAt: string | null } | null;
  profile:
    | (UserRow['profile'] & {
        bio: string | null;
        city: string | null;
        lastActiveAt: string;
        photos: { id: string; url: string; position: number }[];
      })
    | null;
}

export interface Stats {
  users: number;
  newUsersLast7d: number;
  activeMatches: number;
  messagesLast7d: number;
  openReports: number;
  resolvedReports: number;
  activeBeyond: number;
}

export interface VerificationRow {
  userId: string;
  displayName: string;
  /** The submitted selfie. Null only if the row was written without one. */
  selfieUrl: string | null;
  submittedAt: string;
  photos: string[];
}

export type AdminRole = 'ADMIN' | 'MODERATOR';

/** Who is signed in. Drives which nav entries and actions are offered. */
export interface Me {
  adminId: string;
  role: AdminRole;
}

/** One row of the console's own history. */
export interface AdminAction {
  id: string;
  action: string;
  subjectType: string;
  subjectId: string;
  reason: string | null;
  createdAt: string;
  admin: { id: string; name: string; email: string };
}

export interface AdminRow {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}
