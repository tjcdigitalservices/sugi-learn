"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/auth/session";
import {
  createSupabaseServiceClient,
  hasSupabaseServiceConfig,
} from "@/lib/supabase/service";
import type { LearnerAccountActionResult } from "@/types/learner-accounts";
import type { LearnerAccountStatus } from "@/types/database";

const ACCOUNT_STATUSES: LearnerAccountStatus[] = [
  "pending",
  "approved",
  "rejected",
];

function isAccountStatus(value: string): value is LearnerAccountStatus {
  return ACCOUNT_STATUSES.includes(value as LearnerAccountStatus);
}

export async function setLearnerAccountStatusAction(
  userId: string,
  status: LearnerAccountStatus,
): Promise<LearnerAccountActionResult> {
  await requireAdmin();

  if (!/^[0-9a-f-]{36}$/i.test(userId) || !isAccountStatus(status)) {
    return { success: false, error: "That learner account could not be updated." };
  }

  if (!hasSupabaseServiceConfig()) {
    return {
      success: false,
      error: "Learner management needs SUPABASE_SERVICE_ROLE_KEY on the server.",
    };
  }

  const admin = createSupabaseServiceClient();
  const { data, error } = await admin
    .from("profiles")
    .update({ account_status: status })
    .eq("id", userId)
    .eq("role", "learner")
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return {
      success: false,
      error: "Unable to update this learner account. Please try again.",
    };
  }

  revalidatePath("/admin/learners");
  revalidatePath("/admin/analytics");
  revalidatePath("/admin");

  return { success: true };
}
