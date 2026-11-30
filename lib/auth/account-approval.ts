import type { LearnerAccountStatus } from "@/types/database";

export const LEARNER_PENDING_MESSAGE =
  "Your account is waiting for administrator approval. You can sign in after it is approved.";

export const LEARNER_REJECTED_MESSAGE =
  "This account was not approved. Contact an administrator if you need access.";

export function learnerLoginBlockMessage(
  status: LearnerAccountStatus | null | undefined,
): string | null {
  if (status === "approved") {
    return null;
  }
  if (status === "rejected") {
    return LEARNER_REJECTED_MESSAGE;
  }
  return LEARNER_PENDING_MESSAGE;
}
