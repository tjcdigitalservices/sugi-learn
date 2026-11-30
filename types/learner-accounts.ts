import type { LearnerAccountStatus } from "@/types/database";

export interface AdminLearnerAccount {
  id: string;
  email: string | null;
  displayName: string | null;
  accountStatus: LearnerAccountStatus;
  createdAt: string;
  /** Another permanent learner shares this display name. */
  possibleDuplicate: boolean;
}

export type LearnerAccountActionResult =
  | { success: true }
  | { success: false; error: string };
