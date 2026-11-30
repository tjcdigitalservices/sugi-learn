import "server-only";

import { requireAdmin } from "@/lib/auth/session";
import {
  createSupabaseServiceClient,
  hasSupabaseServiceConfig,
} from "@/lib/supabase/service";
import type { AdminLearnerAccount } from "@/types/learner-accounts";
import type { LearnerAccountStatus } from "@/types/database";

const LIST_USERS_PAGE_SIZE = 200;
const LIST_USERS_MAX_PAGES = 50;

function normalizeName(value: string | null): string {
  return (value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

function isAccountStatus(value: string): value is LearnerAccountStatus {
  return value === "pending" || value === "approved" || value === "rejected";
}

export async function listLearnerAccounts(): Promise<AdminLearnerAccount[]> {
  await requireAdmin();

  if (!hasSupabaseServiceConfig()) {
    throw new Error(
      "Learner management needs SUPABASE_SERVICE_ROLE_KEY on the server.",
    );
  }

  const admin = createSupabaseServiceClient();
  const authUsers: {
    id: string;
    email?: string | null;
    is_anonymous?: boolean;
  }[] = [];

  for (let page = 1; page <= LIST_USERS_MAX_PAGES; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: LIST_USERS_PAGE_SIZE,
    });

    if (error) {
      throw new Error("Unable to load learner accounts.");
    }

    authUsers.push(...data.users);
    if (data.users.length < LIST_USERS_PAGE_SIZE) {
      break;
    }
  }

  const authById = new Map(authUsers.map((user) => [user.id, user]));

  const { data: profiles, error: profilesError } = await admin
    .from("profiles")
    .select("id, display_name, account_status, created_at, role")
    .eq("role", "learner");

  if (profilesError) {
    throw new Error("Unable to load learner profiles.");
  }

  const accounts: AdminLearnerAccount[] = [];

  for (const profile of profiles ?? []) {
    const authUser = authById.get(profile.id);
    if (!authUser || authUser.is_anonymous) {
      continue;
    }

    const accountStatus = isAccountStatus(profile.account_status)
      ? profile.account_status
      : "pending";

    accounts.push({
      id: profile.id,
      email: authUser.email ?? null,
      displayName: profile.display_name,
      accountStatus,
      createdAt: profile.created_at,
      possibleDuplicate: false,
    });
  }

  const nameCounts = new Map<string, number>();
  for (const account of accounts) {
    const key = normalizeName(account.displayName);
    if (!key) {
      continue;
    }
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }

  for (const account of accounts) {
    const key = normalizeName(account.displayName);
    account.possibleDuplicate = Boolean(key) && (nameCounts.get(key) ?? 0) > 1;
  }

  const statusRank: Record<LearnerAccountStatus, number> = {
    pending: 0,
    rejected: 1,
    approved: 2,
  };

  accounts.sort((left, right) => {
    const byStatus =
      statusRank[left.accountStatus] - statusRank[right.accountStatus];
    if (byStatus !== 0) {
      return byStatus;
    }
    return right.createdAt.localeCompare(left.createdAt);
  });

  return accounts;
}
