import { LearnerAccountsTable } from "@/components/admin/learner-accounts/learner-accounts-table";
import { PageHeader } from "@/components/shared/page-header";
import { listLearnerAccounts } from "@/lib/learner-accounts/list-learner-accounts";
import type { AdminLearnerAccount } from "@/types/learner-accounts";

export default async function AdminLearnersPage() {
  let accounts: AdminLearnerAccount[] = [];
  let errorMessage: string | null = null;

  try {
    accounts = await listLearnerAccounts();
  } catch (error) {
    const digest =
      typeof error === "object" && error !== null && "digest" in error
        ? String((error as { digest?: unknown }).digest)
        : "";
    if (digest.startsWith("NEXT_REDIRECT")) {
      throw error;
    }
    errorMessage =
      error instanceof Error
        ? error.message
        : "Unable to load learner accounts. Please refresh the page or try again later.";
  }

  const pendingCount = accounts.filter(
    (account) => account.accountStatus === "pending",
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Learners"
        description={
          pendingCount > 0
            ? `${pendingCount} account${pendingCount === 1 ? "" : "s"} waiting for approval. Only approved learners can sign in, and only they appear in learning analytics.`
            : "Approve learner accounts before they can sign in. Pending and rejected accounts stay out of learning analytics so duplicate registrations are not counted."
        }
      />

      {errorMessage ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {errorMessage}
        </div>
      ) : (
        <LearnerAccountsTable accounts={accounts} />
      )}
    </div>
  );
}
