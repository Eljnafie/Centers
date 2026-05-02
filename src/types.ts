export type Role = "educator" | "child";

export interface UserProfile {
  uid: string;
  role: Role;
  email: string;
  createdAt: string; // ISO date or Timestamp
}

export interface ChildStats {
  childId: string;
  educatorId: string;
  name: string;
  nativeLanguage: string;
  targetLanguage: string;
  currentStageId: string;
  points: number;
  level: number;
  badges: string[];
}

export interface Stage {
  stageId: string;
  educatorId: string | null;
  title: string;
  description: string;
  orderIndex: number;
}

export interface Challenge {
  challengeId: string;
  stageId: string;
  type: "translation" | "listening" | "vocabulary";
  prompt: string;
  basePoints: number;
  aiEstimatedCompletionTime?: number;
  aiDifficulty?: string;
}

export interface Submission {
  submissionId: string;
  challengeId: string;
  stageId: string;
  status: "pending_ai" | "pending_educator" | "approved" | "rejected";
  nativeAnswer: string;
  translatedAnswer?: string;
  simplifiedTranslation?: string;
  languageHint?: string;
  aiSuggestedPoints?: number;
  aiFeedback?: string;
  aiReasoning?: string;
  awardedPoints?: number;
  educatorFeedback?: string;
}
