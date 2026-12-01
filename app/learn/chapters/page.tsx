import { redirect } from "next/navigation";

import { ChapterCoverGrid } from "@/components/learner/chapter-cover-grid";
import { CharacterRepresentationNotice } from "@/components/learner/character-representation-notice";
import { ContinueLearningButton } from "@/components/learner/continue-learning-button";
import { OverallProgress } from "@/components/learner/overall-progress";
import { PageHeader } from "@/components/shared/page-header";
import {
  getCurrentLearnerId,
  getLearnerJourneySummary,
} from "@/lib/domain/learner-progress";

/** PANEL-L05 — Chapters index + cover grid (after pre-assessment) */
export default async function ChaptersPage() {
  const learnerId = await getCurrentLearnerId();
  const journey = await getLearnerJourneySummary(learnerId);

  if (!journey.preAssessmentCompleted) {
    redirect("/learn/assessment/pre");
  }

  return (
    <div className="mx-auto max-w-6xl space-y-4 pb-6 sm:space-y-8 sm:pb-10">
      <PageHeader
        title="Suguidanon (Epics) of Panay"
        description="Watch each chapter’s 2D animation. Finish a video to unlock the next chapter."
      />

      <CharacterRepresentationNotice />

      <OverallProgress
        completedCount={journey.completedCount}
        totalChapters={journey.totalChapters}
        inProgressCount={journey.inProgressCount}
      />

      <div className="flex flex-wrap gap-3">
        {journey.continueChapterId ? (
          <ContinueLearningButton
            chapterId={journey.continueChapterId}
            className="sl-btn-gold w-full justify-center sm:w-auto"
          />
        ) : journey.allChaptersCompleted ? null : (
          <ContinueLearningButton
            chapterId={
              journey.chapters.find((chapter) => chapter.isUnlocked)?.id ?? null
            }
            label="Start Learning"
            className="sl-btn-gold w-full justify-center sm:w-auto"
          />
        )}
      </div>

      <ChapterCoverGrid chapters={journey.chapters} />
    </div>
  );
}
