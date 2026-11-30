"use client";

import { useMemo, useState } from "react";

import { setLearnerAccountStatusAction } from "@/lib/learner-accounts/actions";
import { formatDateTime } from "@/lib/chapter-management/constants";
import type { AdminLearnerAccount } from "@/types/learner-accounts";
import type { LearnerAccountStatus } from "@/types/database";

const STATUS_LABEL: Record<LearnerAccountStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
};

const STATUS_STYLES: Record<LearnerAccountStatus, string> = {
  pending: "bg-amber-100 text-amber-950",
  approved: "bg-emerald-100 text-emerald-950",
  rejected: "bg-rose-100 text-rose-950",
};

type StatusFilter = "all" | LearnerAccountStatus;

interface LearnerAccountsTableProps {
  accounts: AdminLearnerAccount[];
}

export function LearnerAccountsTable({ accounts }: LearnerAccountsTableProps) {
  const [filter, setFilter] = useState<StatusFilter>(
    accounts.some((row) => row.accountStatus === "pending") ? "pending" : "all",
  );
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [rows, setRows] = useState(accounts);

  const counts = useMemo(() => {
    return {
      all: rows.length,
      pending: rows.filter((row) => row.accountStatus === "pending").length,
      approved: rows.filter((row) => row.accountStatus === "approved").length,
      rejected: rows.filter((row) => row.accountStatus === "rejected").length,
    };
  }, [rows]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter !== "all" && row.accountStatus !== filter) {
        return false;
      }
      if (!needle) {
        return true;
      }
      const haystack = `${row.displayName ?? ""} ${row.email ?? ""}`.toLowerCase();
      return haystack.includes(needle);
    });
  }, [filter, query, rows]);

  async function updateStatus(
    account: AdminLearnerAccount,
    status: LearnerAccountStatus,
  ) {
    if (status === "rejected") {
      const confirmed = window.confirm(
        status === "rejected" && account.accountStatus === "approved"
          ? `Revoke access for ${account.displayName ?? account.email ?? "this learner"}? They will not be able to sign in, and their record will leave learning analytics.`
          : `Reject ${account.displayName ?? account.email ?? "this account"}? They will not be able to sign in, and they will not appear in learning analytics.`,
      );
      if (!confirmed) {
        return;
      }
    }

    setPendingId(account.id);
    setError(null);
    const result = await setLearnerAccountStatusAction(account.id, status);
    setPendingId(null);

    if (!result.success) {
      setError(result.error);
      return;
    }

    setRows((current) =>
      current
        .map((row) =>
          row.id === account.id ? { ...row, accountStatus: status } : row,
        )
        .sort((left, right) => {
          const rank: Record<LearnerAccountStatus, number> = {
            pending: 0,
            rejected: 1,
            approved: 2,
          };
          const byStatus = rank[left.accountStatus] - rank[right.accountStatus];
          if (byStatus !== 0) {
            return byStatus;
          }
          return right.createdAt.localeCompare(left.createdAt);
        }),
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Account status">
          {(
            [
              ["pending", `Pending (${counts.pending})`],
              ["approved", `Approved (${counts.approved})`],
              ["rejected", `Rejected (${counts.rejected})`],
              ["all", `All (${counts.all})`],
            ] as const
          ).map(([value, label]) => {
            const selected = filter === value;
            return (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setFilter(value)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                  selected
                    ? "bg-sl-navy text-white"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
        <label className="block text-sm sm:w-72">
          <span className="sr-only">Search learners</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name or email"
            className="w-full rounded-md border bg-card px-3 py-2 text-sm outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
      </div>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      {visible.length === 0 ? (
        <div className="rounded-lg border border-dashed px-6 py-12 text-center text-sm text-muted-foreground">
          {rows.length === 0
            ? "No learner accounts yet. New registrations appear here as pending."
            : "No accounts match this filter."}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="min-w-full divide-y text-sm">
            <thead className="bg-muted/40">
              <tr>
                <th scope="col" className="px-4 py-3 text-left font-medium">
                  Learner
                </th>
                <th scope="col" className="px-4 py-3 text-left font-medium">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 text-left font-medium">
                  Registered
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y bg-card">
              {visible.map((account) => {
                const busy = pendingId === account.id;
                const label = account.displayName?.trim() || "Unnamed learner";
                return (
                  <tr key={account.id} className="hover:bg-muted/20">
                    <td className="px-4 py-3">
                      <div className="font-medium">{label}</div>
                      <div className="text-muted-foreground">
                        {account.email ?? "No email"}
                      </div>
                      {account.possibleDuplicate ? (
                        <p className="mt-1 text-xs font-medium text-amber-800">
                          Same name as another account — reject the duplicate
                          before approving.
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[account.accountStatus]}`}
                      >
                        {STATUS_LABEL[account.accountStatus]}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                      {formatDateTime(account.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-2">
                        {account.accountStatus !== "approved" ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => updateStatus(account, "approved")}
                            className="rounded-md bg-emerald-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
                          >
                            {busy ? "Saving…" : "Approve"}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => updateStatus(account, "rejected")}
                            className="rounded-md border border-destructive/40 px-2.5 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/5 disabled:opacity-60"
                          >
                            {busy ? "Saving…" : "Revoke access"}
                          </button>
                        )}
                        {account.accountStatus === "pending" ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => updateStatus(account, "rejected")}
                            className="rounded-md border px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted disabled:opacity-60"
                          >
                            Reject
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
