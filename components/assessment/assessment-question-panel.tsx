"use client";

import { ArrowRight } from "lucide-react";

import {
  resolveAssessmentOptionLabel,
  resolveAssessmentPrompt,
  type AssessmentLanguage,
} from "@/lib/assessment/language";
import { HeritageWave } from "@/components/brand/heritage-wave";
import { resolveMediaUrl } from "@/lib/media/resolve-media-url";
import { BusyButton } from "@/components/shared/busy-button";
import { cn } from "@/lib/utils";
import type { LearnerAssessmentQuestion } from "@/types/assessment";

interface AssessmentQuestionPanelProps {
  assessmentTitle: string;
  assessmentType?: "pre" | "post" | string;
  question: LearnerAssessmentQuestion;
  questionNumber: number;
  totalQuestions: number;
  selectedOptionId: string | null;
  onSelectOption: (optionId: string) => void;
  onPrevious: () => void;
  onNext: () => void;
  onSubmit?: () => void;
  isFirst: boolean;
  isLast: boolean;
  isSubmitting?: boolean;
  validationError: string | null;
  submitError?: string | null;
  previewMode?: boolean;
  correctOptionId?: string | null;
  language?: AssessmentLanguage;
  onLanguageChange?: (language: AssessmentLanguage) => void;
}

export function AssessmentQuestionPanel({
  question,
  questionNumber,
  totalQuestions,
  selectedOptionId,
  onSelectOption,
  onPrevious,
  onNext,
  onSubmit,
  isFirst,
  isLast,
  isSubmitting = false,
  validationError,
  submitError = null,
  previewMode = false,
  correctOptionId = null,
  language = "en",
  onLanguageChange,
}: AssessmentQuestionPanelProps) {
  const groupName = `question-${question.id}`;
  const displayPrompt = resolveAssessmentPrompt(question, language);
  const promptImageUrl = resolveMediaUrl(question.promptImagePath);

  return (
    <article
      aria-labelledby={`${groupName}-prompt`}
      className="sl-card relative mx-auto w-full max-w-2xl"
    >
      <div
        className={cn(
          "px-5 sm:px-8",
          promptImageUrl
            ? "space-y-3 py-5 sm:space-y-6 sm:py-7"
            : "space-y-6 py-7",
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-sl-ink-muted" aria-live="polite">
            Question {questionNumber} of {totalQuestions}
          </p>
          {onLanguageChange ? (
            <div
              className="inline-flex rounded-full border border-[color:rgba(44,36,22,0.15)] bg-white p-0.5 text-xs font-medium"
              role="group"
              aria-label="Assessment language"
            >
              <button
                type="button"
                onClick={() => onLanguageChange("en")}
                className={cn(
                  "rounded-full px-3 py-1.5 transition",
                  language === "en"
                    ? "bg-sl-navy text-white"
                    : "text-sl-ink-muted hover:text-sl-navy",
                )}
                aria-pressed={language === "en"}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => onLanguageChange("hil")}
                className={cn(
                  "rounded-full px-3 py-1.5 transition",
                  language === "hil"
                    ? "bg-sl-navy text-white"
                    : "text-sl-ink-muted hover:text-sl-navy",
                )}
                aria-pressed={language === "hil"}
              >
                Hiligaynon
              </button>
            </div>
          ) : null}
        </div>

        <div className="flex items-center justify-center gap-3">
          <div className="h-px flex-1 bg-[color:rgba(44,36,22,0.12)]" />
          <div
            className="h-2 w-2 rotate-45 bg-sl-gold"
            aria-hidden="true"
          />
          <div className="h-px flex-1 bg-[color:rgba(44,36,22,0.12)]" />
        </div>

        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-[color:rgba(44,36,22,0.1)]"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={totalQuestions}
          aria-valuenow={questionNumber}
          aria-label={`Assessment progress: question ${questionNumber} of ${totalQuestions}`}
        >
          <div
            className="h-full rounded-full bg-sl-gold transition-all"
            style={{ width: `${(questionNumber / totalQuestions) * 100}%` }}
          />
        </div>

        {promptImageUrl ? (
          <div className="mx-auto w-full max-w-[15rem] overflow-hidden rounded-xl bg-white [@media(max-height:740px)]:max-w-[7.5rem] sm:max-w-xs md:max-w-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={promptImageUrl}
              src={promptImageUrl}
              alt="Character to identify"
              className="mx-auto h-auto w-full max-h-[15rem] object-contain [@media(max-height:740px)]:max-h-[7.5rem] sm:max-h-56 md:max-h-64"
              loading="lazy"
              decoding="async"
            />
          </div>
        ) : null}

        <h1
          id={`${groupName}-prompt`}
          className={cn(
            "font-display font-semibold leading-snug tracking-tight text-sl-navy",
            promptImageUrl
              ? "text-xl sm:text-3xl"
              : "text-2xl sm:text-3xl",
          )}
        >
          {displayPrompt}
        </h1>

        <fieldset className="space-y-3">
          <legend className="sr-only">Answer choices</legend>
          {question.options.map((option) => {
            const isSelected = selectedOptionId === option.id;
            const isCorrect = previewMode && correctOptionId === option.id;
            const displayLabel = resolveAssessmentOptionLabel(option, language);
            return (
              <label
                key={option.id}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-xl border px-4 text-sm transition-colors",
                  promptImageUrl ? "py-2.5 sm:py-3.5" : "py-3.5",
                  "focus-within:ring-2 focus-within:ring-sl-gold",
                  isSelected
                    ? "border-sl-gold bg-sl-gold-soft/60"
                    : "border-[color:rgba(44,36,22,0.12)] bg-white hover:bg-sl-cream-deep/60",
                  isCorrect ? "border-emerald-500 bg-emerald-50/80" : null,
                )}
              >
                <input
                  type="radio"
                  name={groupName}
                  value={option.id}
                  checked={isSelected}
                  onChange={() => onSelectOption(option.id)}
                  className="mt-0.5 size-4 shrink-0 accent-[var(--sl-gold)]"
                />
                <span className="leading-relaxed text-sl-ink">
                  {displayLabel}
                  {isCorrect ? (
                    <span className="ml-2 text-xs font-medium text-emerald-700">
                      (Correct answer)
                    </span>
                  ) : null}
                </span>
              </label>
            );
          })}
        </fieldset>

        {(validationError || submitError) && (
          <p
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
          >
            {validationError ?? submitError}
          </p>
        )}

        <footer className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div>
            {!isFirst ? (
              <button
                type="button"
                onClick={onPrevious}
                disabled={isSubmitting}
                className="inline-flex items-center rounded-full border border-[color:rgba(44,36,22,0.15)] px-4 py-2 text-sm font-medium text-sl-ink transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                Previous
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isLast ? (
              <BusyButton
                busy={isSubmitting}
                busyLabel="Submitting…"
                trailingIcon={
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                }
                onClick={onSubmit}
                className="sl-btn-gold"
              >
                Submit
              </BusyButton>
            ) : (
              <BusyButton
                busy={isSubmitting}
                trailingIcon={
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                }
                onClick={onNext}
                className="sl-btn-gold"
              >
                Next
              </BusyButton>
            )}
          </div>
        </footer>
      </div>

      <HeritageWave
        className={promptImageUrl ? "h-6 sm:h-12" : "h-12"}
      />
    </article>
  );
}
