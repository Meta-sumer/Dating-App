export type Gender = 'MALE' | 'FEMALE' | 'NON_BINARY' | 'OTHER';
export type SwipeAction = 'LIKE' | 'PASS' | 'SUPERLIKE';

// --- NÉHO ------------------------------------------------------------------

export type Intent = 'DATING' | 'COUPLE';
export type DiscoveryMode = 'TERRA' | 'COSMIC';
export type Frequency = 'NEVER' | 'RARELY' | 'SOMETIMES' | 'OFTEN';
export type KidsPreference =
  | 'WANT'
  | 'DONT_WANT'
  | 'HAVE_AND_WANT_MORE'
  | 'HAVE_AND_DONT_WANT'
  | 'UNSURE';
export type EducationLevel =
  | 'HIGH_SCHOOL'
  | 'UNDERGRADUATE'
  | 'POSTGRADUATE'
  | 'DOCTORATE'
  | 'OTHER';
export type SubscriptionTier = 'FREE' | 'PLUS' | 'PREMIUM';

export interface Prompt {
  slug: string;
  question: string;
}

export interface PromptAnswer extends Prompt {
  answer: string;
  position: number;
}

export type ReportReason =
  | 'FAKE_PROFILE'
  | 'INAPPROPRIATE_PHOTOS'
  | 'HARASSMENT'
  | 'SPAM'
  | 'UNDERAGE'
  | 'OTHER';

export interface Photo {
  id: string;
  url: string;
  width: number | null;
  height: number | null;
  position: number;
}

export interface Interest {
  slug: string;
  label: string;
  emoji: string | null;
}

export interface Preference {
  minAge: number;
  maxAge: number;
  interestedIn: Gender[];
  maxDistanceKm: number;

  minHeightCm: number | null;
  maxHeightCm: number | null;
  educationIn: EducationLevel[];
  drinkingIn: Frequency[];
  smokingIn: Frequency[];
  kidsIn: KidsPreference[];
  requirePrompts: boolean;
  mode: DiscoveryMode;
}

export interface MyProfile {
  id: string;
  userId: string;
  displayName: string;
  /** YYYY-MM-DD */
  dateOfBirth: string;
  age: number;
  gender: Gender;
  bio: string | null;
  jobTitle: string | null;
  company: string | null;
  school: string | null;
  heightCm: number | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  isComplete: boolean;
  isVisible: boolean;
  lastActiveAt: string;

  pronouns: string | null;
  educationLevel: EducationLevel | null;
  drinking: Frequency | null;
  smoking: Frequency | null;
  workout: Frequency | null;
  kids: KidsPreference | null;
  birthTimeMinutes: number | null;
  birthPlace: string | null;
  birthLatitude: number | null;
  birthLongitude: number | null;
  sunSign: string | null;
  intent: Intent;

  photos: Photo[];
  interests: Interest[];
  prompts: PromptAnswer[];
  preference: Preference | null;
}

export interface DeckCard {
  userId: string;
  displayName: string;
  age: number;
  gender: Gender;
  bio: string | null;
  jobTitle: string | null;
  company: string | null;
  school: string | null;
  heightCm: number | null;
  city: string | null;
  distanceKm: number | null;
  likedYou: boolean;
  photos: Pick<Photo, 'id' | 'url' | 'width' | 'height'>[];
  interests: Interest[];

  pronouns: string | null;
  educationLevel: EducationLevel | null;
  drinking: Frequency | null;
  smoking: Frequency | null;
  workout: Frequency | null;
  kids: KidsPreference | null;
  sunSign: string | null;
  prompts: { slug: string; question: string; answer: string }[];
  /** 0..100 — the design's match pill. Null when there is nothing to score on. */
  matchScore: number | null;
  mode: DiscoveryMode;
}

export interface SwipeResult {
  matched: boolean;
  match?: {
    id: string;
    createdAt: string;
    otherUser: { userId: string; displayName: string; photoUrl: string | null };
  };
}

/** Someone who liked you and whom you have not swiped on yet. */
export interface LikeReceived {
  action: Exclude<SwipeAction, 'PASS'>;
  createdAt: string;
  swiper: {
    id: string;
    profile: {
      displayName: string;
      dateOfBirth: string;
      city: string | null;
      photos: { url: string }[];
    } | null;
  };
}

export interface MatchSummary {
  id: string;
  createdAt: string;
  lastMessageAt: string | null;
  unreadCount: number;
  otherUser: {
    userId: string;
    displayName: string;
    age: number | null;
    city: string | null;
    lastActiveAt: string | null;
    photoUrl: string | null;
  };
  lastMessage: {
    id: string;
    body: string;
    createdAt: string;
    isMine: boolean;
    readAt: string | null;
  } | null;
}

export interface Message {
  id: string;
  body: string;
  createdAt: string;
  isMine: boolean;
  readAt: string | null;
}

// --- Starter audit ---------------------------------------------------------

export interface AuditQuestion {
  id: string;
  slug: string;
  prompt: string;
  trait: string;
  position: number;
  /** Weights are intentionally not sent — see audit.service. */
  options: { id: string; label: string; position: number }[];
}

export interface AuditState {
  questions: AuditQuestion[];
  answers: { questionId: string; optionId: string; updatedAt: string }[];
  progress: { answered: number; total: number; complete: boolean };
}

// --- Compatibility ---------------------------------------------------------

export interface Facet {
  key: string;
  label: string;
  score: number;
  weight: number;
  detail: string;
}

export interface Insight {
  score: number;
  mode: DiscoveryMode;
  facets: Facet[];
  confidence: number;
}

// --- Karma -----------------------------------------------------------------

export type KarmaReason =
  | 'PROFILE_COMPLETED'
  | 'AUDIT_COMPLETED'
  | 'FIRST_MESSAGE'
  | 'REPLIED_QUICKLY'
  | 'REPORTED_CONTENT_UPHELD'
  | 'REPORTED_CONTENT_AGAINST'
  | 'DAILY_ACTIVE'
  | 'UNMATCH_PENALTY';

export interface KarmaEvent {
  id: string;
  reason: KarmaReason;
  delta: number;
  note: string | null;
  createdAt: string;
}

// --- Subscription ----------------------------------------------------------

export interface Entitlements {
  tier: SubscriptionTier;
  dailyLikes: number | null;
  canSeeWhoLikedYou: boolean;
  canSeeMatchInsight: boolean;
  canUseCosmicMode: boolean;
  canUseAdvancedFilters: boolean;
}

export interface SubscriptionState {
  subscription: {
    tier: SubscriptionTier;
    status: 'ACTIVE' | 'CANCELLED' | 'EXPIRED';
    startedAt: string | null;
    expiresAt: string | null;
    cancelledAt: string | null;
  };
  entitlements: Entitlements;
  plans: { tier: 'PLUS' | 'PREMIUM'; name: string; priceInr: number; period: string }[];
}

// --- Couple ----------------------------------------------------------------

export interface CoupleLink {
  id: string;
  inviteCode: string;
  status: 'PENDING' | 'ACTIVE' | 'ENDED';
  createdAt: string;
  acceptedAt: string | null;
  initiatorId: string;
  partnerId: string | null;
  initiator: { id: string; profile: { displayName: string } | null };
  partner: { id: string; profile: { displayName: string } | null } | null;
}

// --- Notifications ---------------------------------------------------------

export type NotificationType =
  | 'MATCH_NEW'
  | 'MESSAGE_NEW'
  | 'LIKE_RECEIVED'
  | 'COUPLE_INVITE'
  | 'AUDIT_REMINDER'
  | 'SYSTEM';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  data: { matchId?: string } | null;
  readAt: string | null;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  isNewUser: boolean;
  needsOnboarding: boolean;
  profile: MyProfile | null;
}
