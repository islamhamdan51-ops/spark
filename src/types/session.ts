import { Activity, AudienceType, EnergyLevel, GoalType } from "./index";

export type SessionRhythmStage =
  | "ICEBREAKER"
  | "ENERGY"
  | "TEAMWORK"
  | "LEARNING"
  | "DISCUSSION"
  | "CREATIVE"
  | "VALUES"
  | "REFLECTION"
  | "CLOSING";

export interface SessionStage {
  id: string;
  order: number;
  stageType: SessionRhythmStage;
  titleAr: string;
  subtitleAr?: string;
  timeRange: string; // e.g. "00:00–05:00"
  durationMinutes: number; // e.g. 5
  activity: Activity;
  facilitatorTipAr: string;
  nowInstructionAr: string; // "NOW" facilitation step
  nextInstructionAr: string; // "NEXT" facilitation step
  closingPromptAr?: string;
  /** How many rounds fit the stage time (phone activities only). */
  roundsLimit?: number;
  /** Why the engine chose this activity for this group. */
  whyAr?: string;
}

export interface SparkSession {
  id: string;
  titleAr: string;
  descriptionAr?: string;
  audience: AudienceType;
  participantCount: number;
  totalDuration: number; // in minutes (e.g. 30)
  goal: GoalType | string;
  energy: EnergyLevel;
  requiresPhone: boolean;
  requiresScreen: boolean;
  stages: SessionStage[];
  templateId?: string;
  isTemplate?: boolean;
  createdAt: number;
  facilitatorNotes?: string;
}

export interface SessionPulseEntry {
  timestamp: number;
  level: EnergyLevel;
  stageIndex: number;
  stageTitleAr: string;
}

export interface SessionReport {
  id: string;
  sessionTitleAr: string;
  createdAt: number;
  plannedDurationMinutes: number | null;
  actualDurationMinutes: number;
  /** null when the session ran without phones: we do not guess attendance. */
  participantCount: number | null;
  /** 0-100, or null when nothing was measured. */
  participationPercent: number | null;
  accuracyPercent: number | null;
  completedStagesCount: number;
  totalStagesCount: number;
  topActivity: { titleAr: string; percent: number } | null;
  pulseHistory: SessionPulseEntry[];
  activities: { titleAr: string; stageType?: SessionRhythmStage; durationMinutes?: number; percent: number | null; done: boolean }[];
  leaders: { nickname: string; avatar: string; score: number }[];
  facilitatorNotes?: string;
}

export type DiscussionLevel = "light" | "medium" | "deep";

export interface DiscussionEngineItem {
  id: string;
  level: DiscussionLevel;
  category: "team" | "values" | "work" | "reflection" | "youth" | "general";
  titleAr: string;
  questionAr: string;
  followUpPromptAr: string; // "ناقشوا..."
  conclusionPromptAr: string; // "اختموا بـ..."
}

// Future Organization & Monetization Architecture interfaces
export type SubscriptionTier = "FREE" | "PRO" | "ORGANIZATION";

export interface OrganizationWorkspace {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string;
  brandColor?: string;
  tier: SubscriptionTier;
  facilitatorIds: string[];
  privateActivityIds: string[];
  savedTemplateIds: string[];
  createdAt: number;
}
