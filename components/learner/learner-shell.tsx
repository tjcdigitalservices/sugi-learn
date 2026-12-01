"use client";

import { usePathname } from "next/navigation";

import { LearnerHeader } from "@/components/learner/learner-header";

interface LearnerShellProps {
  children: React.ReactNode;
  userLabel?: string | null;
  isGuest?: boolean;
  postTestUnlocked?: boolean;
}

/** Individual chapter storybook route — not the chapters index. */
function isChapterBookView(pathname: string): boolean {
  return /^\/learn\/chapters\/[^/]+/.test(pathname);
}

export function LearnerShell({
  children,
  userLabel,
  isGuest = false,
  postTestUnlocked = false,
}: LearnerShellProps) {
  const pathname = usePathname();
  const isAuthStylePage = pathname.startsWith("/learn/onboarding");
  const isBookView = isChapterBookView(pathname);
  const isChaptersIndex = pathname === "/learn/chapters";
  const isAssessment = pathname.startsWith("/learn/assessment/");

  if (isAuthStylePage) {
    return <>{children}</>;
  }

  if (isBookView) {
    // PANEL-B01 — Immersive chapter book viewport (no learner header)
    return (
      <div className="sb-book-view flex h-dvh min-h-0 flex-col overflow-hidden bg-sl-cream font-body text-sl-ink">
        {/* Immersive book — no learner header (cover + open). Header stays on chapters index. */}
        <main className="sb-book-view-main flex min-h-0 flex-1 flex-col px-2 py-1 sm:px-3 md:px-3 md:py-1">
          {children}
        </main>
      </div>
    );
  }

  // PANEL-L03 — Standard learner chrome (header + main) for non-book /learn routes
  return (
    <div className="flex min-h-screen flex-col bg-sl-cream font-body text-sl-ink">
      <LearnerHeader
        userLabel={userLabel}
        isGuest={isGuest}
        postTestUnlocked={postTestUnlocked}
      />
      <main
        className={
          isAssessment
            ? "flex-1 px-4 py-3 sm:px-6 sm:py-8"
            : isChaptersIndex
              ? "flex-1 px-4 py-4 sm:px-6 sm:py-8"
              : "flex-1 px-4 py-8 sm:px-6"
        }
      >
        {children}
      </main>
    </div>
  );
}
