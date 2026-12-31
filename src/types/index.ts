export type ActivityCategory =
  | "ICEBREAKER"
  | "QUIZ"
  | "SOCIAL"
  | "TEAM"
  | "ENERGY"
  | "CREATIVE"
  | "MEMORY"
  | "DISCUSSION"
  | "MOVEMENT"
  | "GUESSING"
  | "KIDS"
  | "ISLAMIC"
  | "ARABIC"
  | "GENERAL_KNOWLEDGE"
  | "VALUES"
  | "TRIVIA"
  | "REFLECTION";

export type ActivityType =
  | "QUICK_QUIZ"
  | "THIS_OR_THAT"
  | "WOULD_YOU_RATHER"
  | "TWO_TRUTHS_AND_A_LIE"
  | "WORD_CLOUD"
  | "RAPID_FIRE"
  | "GUESS_IT"
  | "MEMORY_CHALLENGE"
  | "EMOJI_CHALLENGE"
  | "RANK_IT"
  | "TEAM_CHALLENGE"
  | "SIXTY_SEC_CHALLENGE"
  | "CHARADES"
  | "FIND_SOMEONE_WHO"
  | "DISCUSSION_STARTER"
  | "KIDS_MOVEMENT"
  | "RANDOM_SPARK";

export type AudienceType = "adults" | "kids" | "teens" | "mixed";
export type KidsAgeGroup = "4-6" | "7-9" | "10-12" | "all";
export type EnergyLevel = "calm" | "medium" | "high";
export type GoalType =
  | "icebreaker"
  | "laughter"
  | "competition"
  | "cooperation"
  | "silence_breaker"
  | "energizer"
  | "discussion"
  | "creativity"
  | "faith"
  | "learning"
  | "reflection"
  | "values"
  | "movement"
  | "thinking"
  | "arabic";

export interface ActivityRound {
  id: string;
  roundNumber: number;
  promptAr: string;
  promptEn?: string;
  subtitleAr?: string;
  optionsAr?: string[];
  optionsEn?: string[];
  correctAnswer?: string | number; // index or value
  timeLimit?: number; // seconds
  /** Shown to everyone once the round is closed: the "why" behind the answer, with its source. */
  explanationAr?: string;
  media?: {
    type: "emoji" | "image" | "sound" | "icon";
    content: string; // emoji character, svg, image url
  };
  statements?: { textAr: string; isLie: boolean }[];
  memoryItems?: string[];
  secretWordAr?: string;
  hintsAr?: string[];
  actionPromptAr?: string; // for physical movement or non-phone tasks
}

export interface Activity {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  taglineAr: string;
  descriptionAr: string;
  descriptionEn?: string;
  category: ActivityCategory;
  audience: AudienceType;
  kidsAgeGroup?: KidsAgeGroup;
  minAge: number;
  maxAge: number;
  minPlayers: number;
  maxPlayers: number;
  duration: number; // minutes
  energy: EnergyLevel;
  goal: GoalType;
  type: ActivityType;
  requiresPhone: boolean;
  requiresScreen: boolean;
  requiresMovement: boolean;
  requiresMaterials: boolean;
  competitive: boolean;
  cooperative: boolean;
  isPlayable: boolean; // has multi-round automated mechanics
  iconName: string;
  accentColor: string; // hex or tailwind color
  instructions: {
    overviewAr: string;
    hostAr: string[];
    participantAr: string[];
    facilitatorSteps?: string[]; // for non-phone facilitation
  };
  rounds?: ActivityRound[];
  whyRecommended?: string;
  faithContent?: boolean;
  languageContent?: boolean;
  educationContent?: boolean;
  tags?: string[];
}

export interface Player {
  id: string;
  nickname: string;
  avatar: string;
  joinedAt: number;
  score: number;
  isSimulated?: boolean;
}

export interface PlayerAnswer {
  playerId: string;
  /** Which launch of which round this answers. Unique per launch, so stale answers can never leak. */
  roundSeq: number;
  answer: string | number;
  answeredAt: number;
  isCorrect?: boolean;
  points: number;
}

export type RoomStatus =
  | "LOBBY"
  | "COUNTDOWN"
  | "PLAYING_ROUND"
  | "ROUND_RESULTS"
  | "FACILITATING" // phone-free activity: the facilitator runs it from their own screen
  | "ACTIVITY_DONE"
  | "SESSION_DONE";

/** One closed round, as evidence for the report. */
export interface RoundStat {
  activitySlug: string;
  activityTitleAr: string;
  stageIndex: number;
  answered: number;
  expected: number;
  correct?: number;
}

export interface RoomState {
  code: string;
  version: number;
  createdAt: number;
  updatedAt: number;
  mode: "live" | "local" | "demo";
  status: RoomStatus;
  activitySlug: string;
  /** Max rounds to play for the current activity (time budget). */
  roundsLimit?: number;
  currentRoundIndex: number;
  currentRound?: ActivityRound;
  roundSeq: number;
  /** Server clock. Start of the countdown, round or facilitated activity. */
  phaseStartedAt: number;
  roundTimer: number;
  players: Player[];
  answers: PlayerAnswer[];
  session?: import("./session").SparkSession;
  stageIndex: number;
  /** True while an activity outside the plan (rescue) is running. */
  isDetour?: boolean;
  completedStages: number[];
  extraActivities: { titleAr: string; slug: string }[];
  pulses: import("./session").SessionPulseEntry[];
  stats: RoundStat[];
  notice?: string;
  startedAt?: number;
  endedAt?: number;
  /** Recently applied operation ids, so a retried request is never applied twice. */
  recentOps: string[];
}

/** What a phone is allowed to see: no other players' ids, no answer key while a round is open. */
export interface ParticipantView {
  code: string;
  version: number;
  status: RoomStatus;
  activityTitleAr: string;
  activityType: ActivityType;
  round?: ActivityRound;
  roundIndex: number;
  totalRounds: number;
  roundSeq: number;
  phaseStartedAt: number;
  roundTimer: number;
  playerCount: number;
  me: Player | null;
  myAnswer?: PlayerAnswer;
  rank?: number;
  votes?: number[];
  isScored: boolean;
}

export * from "./session";
