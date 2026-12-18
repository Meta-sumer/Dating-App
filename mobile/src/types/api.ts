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
export type Diet =
  | 'OMNIVORE'
  | 'VEGETARIAN'
  | 'EGGETARIAN'
  | 'VEGAN'
  | 'JAIN'
  | 'HALAL'
  | 'OTHER';
export type RelationshipIntent = 'LONG_TERM' | 'CASUAL' | 'EXPLORING';

export type Religion =
  | 'HINDU'
  | 'MUSLIM'
  | 'CHRISTIAN'
  | 'SIKH'
  | 'BUDDHIST'
  | 'JAIN'
  | 'SPIRITUAL_NOT_RELIGIOUS'
  | 'NO_RELIGION'
  | 'PREFER_NOT_TO_SAY';

export type Sexuality =
  | 'STRAIGHT'
  | 'GAY'
  | 'LESBIAN'
  | 'BISEXUAL'
  | 'ASEXUAL'
  | 'PREFER_NOT_TO_SAY';

/** Separate from `KidsPreference`, which is whether they *want* them. */
export type HasChildren = 'YES' | 'NO' | 'PREFER_NOT_TO_SAY';
export type Pets = 'DOG' | 'CAT' | 'BOTH' | 'OTHER' | 'NONE' | 'PREFER_NOT_TO_SAY';
export type SubscriptionTier = 'FREE' | 'BEYOND';

/**
 * Sun / Moon / Rising plus the Vedic nakshatra, computed server-side from the
 * birth details. `moon` and `nakshatra` need only a date; `rising` additionally
 * needs a birth time and place, and is null without them.
 */
export interface Chart {
  sun: string;
  moon: string | null;
  rising: string | null;
  nakshatra: string | null;
  nakshatraPada: number | null;
  /** `approximate` means no birth time was given — see the hint on the chips. */
  precision: 'exact' | 'approximate';
}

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

export type MediaKind = 'IMAGE' | 'VIDEO';

export type VerificationStatus = 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';

export type CallKind = 'VOICE' | 'VIDEO';

export type CallStatus =
  | 'RINGING'
  | 'ONGOING'
  | 'ENDED'
  | 'DECLINED'
  | 'MISSED'
  | 'CANCELLED';

/**
 * One call attempt. The LiveKit room name is deliberately absent — it is a join
 * secret and reaches the client only inside its own grant.
 */
export interface Call {
  id: string;
  matchId: string;
  callerId: string;
  calleeId: string;
  kind: CallKind;
  status: CallStatus;
  createdAt: string;
  answeredAt: string | null;
  endedAt: string | null;
  endedById: string | null;
  durationSec: number | null;
}

/** Short-lived credentials for one room and one identity. */
export interface CallGrant {
  url: string;
  token: string;
}

export interface IncomingCall {
  call: Call;
  from: { userId: string; displayName: string; photoUrl: string | null };
  expiresInSec: number;
}

/** Named Photo because it is one model; `kind` says whether it moves. */
export interface Photo {
  id: string;
  url: string;
  width: number | null;
  height: number | null;
  position: number;
  kind: MediaKind;
  /** The still a video tile shows. Null on images, where `url` is the still. */
  thumbnailUrl: string | null;
  durationMs: number | null;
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
  workoutIn: Frequency[];
  kidsIn: KidsPreference[];
  dietIn: Diet[];
  intentionsIn: RelationshipIntent[];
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
  /** Only on your own profile — others see the boolean `isVerified`. */
  verification: VerificationStatus;
  verifiedAt: string | null;
  isVisible: boolean;
  lastActiveAt: string;

  pronouns: string | null;
  educationLevel: EducationLevel | null;
  drinking: Frequency | null;
  smoking: Frequency | null;
  workout: Frequency | null;
  kids: KidsPreference | null;
  diet: Diet | null;
  relationshipIntent: RelationshipIntent | null;
  religion: Religion | null;
  sexuality: Sexuality | null;
  hasChildren: HasChildren | null;
  pets: Pets | null;
  birthTimeMinutes: number | null;
  birthPlace: string | null;
  birthLatitude: number | null;
  birthLongitude: number | null;
  birthTzOffsetMinutes: number | null;
  sunSign: string | null;
  chart: Chart;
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
  photos: Pick<Photo, 'id' | 'url' | 'width' | 'height' | 'kind' | 'thumbnailUrl' | 'durationMs'>[];
  interests: Interest[];

  pronouns: string | null;
  educationLevel: EducationLevel | null;
  drinking: Frequency | null;
  smoking: Frequency | null;
  workout: Frequency | null;
  kids: KidsPreference | null;
  diet: Diet | null;
  relationshipIntent: RelationshipIntent | null;
  pets: Pets | null;
  /** The design's verified tick. True only once a moderator has approved. */
  isVerified: boolean;
  /** The design's "Replies fast" badge, earned from real reply latency. */
  repliesFast: boolean;
  sunSign: string | null;
  chart: Chart;
  prompts: { slug: string; question: string; answer: string }[];
  /** 0..100 — the design's match pill. Null when there is nothing to score on. */
  matchScore: number | null;
  /** The strongest shared dimension, phrased for a tile. */
  strapline: string | null;
  mode: DiscoveryMode;
}

/**
 * A slot in "Your Daily 10". Locked slots carry no name and no photos — the
 * server withholds them rather than sending them for the client to blur, so
 * there is nothing here to accidentally render.
 */
export type DailyPick =
  | { position: number; locked: false; card: DeckCard }
  | {
      position: number;
      locked: true;
      unlockCost: number;
      matchScore: number | null;
      /** Safe through the lock: it describes the pair, not the person. */
      strapline: string | null;
      distanceKm: number | null;
    };

export interface DailyBatch {
  /** YYYY-MM-DD */
  day: string;
  /** ISO instant the batch is replaced — the header countdown. */
  refreshesAt: string;
  picks: DailyPick[];
  revealedCount: number;
  unlockCost: number;
  allRevealed: boolean;
}

export interface DailyUnlockResult {
  charged: boolean;
  cost: number;
  balance: number;
  pick: { position: number; locked: false; card: DeckCard };
}

export interface SwipeResult {
  matched: boolean;
  match?: {
    id: string;
    createdAt: string;
    otherUser: { userId: string; displayName: string; photoUrl: string | null };
  };
}

/**
 * One entry in Recent Interest.
 *
 * `swiper` is null exactly when `locked` is true: the server strips the name,
 * photo and id rather than sending them for the client to hide, so a locked tile
 * has nothing to reveal by inspecting the response.
 */
export interface LikeReceived {
  action: Exclude<SwipeAction, 'PASS'>;
  createdAt: string;
  locked: boolean;
  /** Shown on locked tiles too — it names the pair, not the person. */
  strapline: string | null;
  swiper: {
    id: string;
    profile: {
      displayName: string;
      dateOfBirth: string;
      city: string | null;
      photos: { url: string }[];
    } | null;
  } | null;
}

/** What it would take to see the locked entries above. */
export interface RecentInterestWindow {
  id: string;
  hours: number;
  cost: number;
  /** True when a plan already reveals everything, so Karma is not offered. */
  unlockedByPlan: boolean;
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
    /** Live presence — see the server's realtime/presence.ts. */
    isOnline: boolean;
    photoUrl: string | null;
    /** 0..100, or null when there is not enough answered to score. */
    matchScore: number | null;
  };
  lastMessage: {
    id: string;
    body: string;
    createdAt: string;
    isMine: boolean;
    readAt: string | null;
  } | null;
}

export type MessageKind = 'TEXT' | 'IMAGE' | 'AUDIO';

export interface Message {
  id: string;
  kind: MessageKind;
  /** The text, or a caption on a media message — often empty for those. */
  body: string;
  mediaUrl: string | null;
  mediaDurationMs: number | null;
  mediaWidth: number | null;
  mediaHeight: number | null;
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

export interface SubFacet {
  key: string;
  label: string;
  score: number;
  detail: string;
}

/**
 * The three sections the deep-insight screen shows for a facet. Fixed per facet
 * — they describe what it measures, not what this pair scored.
 */
export interface FacetNarrative {
  subtitle: string;
  align: string;
  differ: string;
  meaning: string;
}

/** One of the design's Cosmic Blueprint facets. */
export interface Facet {
  key: string;
  label: string;
  narrative: FacetNarrative;
  score: number;
  weight: number;
  detail: string;
  subFacets: SubFacet[];
}

export interface ResilienceDimension {
  key: string;
  label: string;
  score: number;
  detail: string;
}

export interface Resilience {
  overall: number;
  dimensions: ResilienceDimension[];
  coreStrengths: string;
  potentialFriction: string;
  growthOpportunities: string;
  insight: string;
}

export interface Insight {
  score: number | null;
  mode: DiscoveryMode;
  facets: Facet[];
  resilience: Resilience | null;
  confidence: number;
}

// --- Karma -----------------------------------------------------------------

export type UnlockKind =
  | 'PROFILE_REVEAL'
  | 'INSIGHT'
  | 'FRICTION_REPORT'
  | 'COMPATIBILITY_REPORT'
  /** Subject is a 12-hour window the server picks, so no subjectId is sent. */
  | 'RECENT_INTEREST';

export type KarmaReason =
  // earned
  | 'WELCOME_BONUS'
  | 'PROFILE_COMPLETED'
  | 'AUDIT_COMPLETED'
  | 'FIRST_MESSAGE'
  | 'REPLIED_QUICKLY'
  | 'REPORTED_CONTENT_UPHELD'
  | 'DAILY_REWARD'
  // bought
  | 'KARMA_PACK_PURCHASE'
  // spent
  | 'PROFILE_REVEAL'
  | 'INSIGHT_UNLOCK'
  | 'FRICTION_REPORT_UNLOCK'
  | 'COMPATIBILITY_REPORT_UNLOCK'
  | 'RECENT_INTEREST_UNLOCK'
  // penalties
  | 'REPORTED_CONTENT_AGAINST'
  | 'UNMATCH_PENALTY';

export interface KarmaPack {
  id: string;
  coins: number;
  priceInr: number;
}

export interface KarmaState {
  balance: number;
  events: KarmaEvent[];
  packs: KarmaPack[];
  costs: Record<UnlockKind, number>;
}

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
  canSeeCuratedProfiles: boolean;
}

export interface Plan {
  id: string;
  months: number;
  totalInr: number;
  perMonthInr: number;
  savingPercent: number;
  isMostPopular: boolean;
}

export interface SubscriptionState {
  subscription: {
    tier: SubscriptionTier;
    status: 'ACTIVE' | 'CANCELLED' | 'EXPIRED';
    planId: string | null;
    periodMonths: number | null;
    startedAt: string | null;
    expiresAt: string | null;
    cancelledAt: string | null;
  };
  /** Server-computed: a cancelled-but-still-running plan is still active. */
  isActive: boolean;
  entitlements: Entitlements;
  plans: Plan[];
  benefits: string[];
  name: string;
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

  /**
   * Details the initiator typed for a partner who has not joined. Read only
   * while `partnerId` is null — once they accept, their own profile wins.
   */
  partnerName: string | null;
  partnerDateOfBirth: string | null;
  partnerBirthTimeMinutes: number | null;
  partnerBirthPlace: string | null;
}

export interface PartnerDetailsInput {
  partnerName?: string | null;
  /** YYYY-MM-DD */
  partnerDateOfBirth?: string | null;
  partnerBirthTimeMinutes?: number | null;
  partnerBirthPlace?: string | null;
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
