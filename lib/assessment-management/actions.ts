"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/auth/session";
import { sanitizeFilename, validateMediaFile } from "@/lib/media/validation";
import {
  buildMockDataUrl,
  deleteMediaFile,
  uploadMediaFile,
} from "@/lib/media/storage";
import { hasSupabaseConfig } from "@/lib/supabase/service";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import {
  validateAssessmentMetadata,
  validateCreateQuestion,
  validateOrderedQuestionIds,
  validateUpdateQuestion,
} from "@/lib/assessment-management/validation";
import {
  createQuestion,
  deleteQuestion,
  getAssessmentForAdmin,
  getAssessmentQuestionsForAdmin,
  listAssessmentsForAdmin,
  reorderQuestions,
  updateAssessmentMetadata,
  updateQuestion,
} from "@/lib/domain/assessment-management";
import type { AssessmentQuestion } from "@/types/assessment";
import type {
  AdminAssessmentDetail,
  AssessmentManagementActionResult,
  CreateQuestionInput,
  DeleteQuestionResult,
  UpdateAssessmentMetadataInput,
  UpdateQuestionInput,
} from "@/types/assessment-management";

function adminPaths(assessmentId: string) {
  return [
    `/admin/assessments/${assessmentId}`,
    "/admin/assessments",
    "/admin",
  ] as const;
}

const MANAGED_PROMPT_IMAGE_PREFIX = "media/assessment-prompts/";

function revalidateAssessment(assessmentId: string) {
  for (const path of adminPaths(assessmentId)) {
    revalidatePath(path);
  }
  revalidatePath("/learn/assessment/pre");
  revalidatePath("/learn/assessment/post");
}

function safeError(error: unknown): string {
  if (error instanceof Error && error.message) {
    const message = error.message;
    if (
      message.includes("Unable to") ||
      message.includes("not found") ||
      message.includes("Invalid") ||
      message.includes("cannot be deleted") ||
      message.includes("required")
    ) {
      return message;
    }
  }
  return "Something went wrong. Please try again.";
}

export async function saveAssessmentMetadataAction(
  assessmentId: string,
  input: UpdateAssessmentMetadataInput,
): Promise<AssessmentManagementActionResult<AdminAssessmentDetail>> {
  await requireAdmin();

  const validationError = validateAssessmentMetadata(input);
  if (validationError) {
    return { success: false, error: validationError };
  }

  try {
    const assessment = await updateAssessmentMetadata(assessmentId, input);
    revalidateAssessment(assessmentId);
    return { success: true, data: assessment };
  } catch (error) {
    return { success: false, error: safeError(error) };
  }
}

export async function createQuestionAction(
  assessmentId: string,
  input: CreateQuestionInput,
): Promise<AssessmentManagementActionResult<AssessmentQuestion>> {
  await requireAdmin();

  const validationError = validateCreateQuestion(input);
  if (validationError) {
    return { success: false, error: validationError };
  }

  try {
    const question = await createQuestion(assessmentId, input);
    revalidateAssessment(assessmentId);
    return { success: true, data: question };
  } catch (error) {
    return { success: false, error: safeError(error) };
  }
}

export async function saveQuestionAction(
  assessmentId: string,
  questionId: string,
  input: UpdateQuestionInput,
): Promise<AssessmentManagementActionResult<AssessmentQuestion>> {
  await requireAdmin();

  const validationError = validateUpdateQuestion(input);
  if (validationError) {
    return { success: false, error: validationError };
  }

  try {
    const existingQuestions = await getAssessmentQuestionsForAdmin(assessmentId);
    const previousPath =
      existingQuestions.find((item) => item.id === questionId)?.promptImagePath ??
      null;
    const question = await updateQuestion(assessmentId, questionId, input);
    const nextPath = question.promptImagePath;
    if (
      previousPath &&
      previousPath !== nextPath &&
      previousPath.startsWith(MANAGED_PROMPT_IMAGE_PREFIX)
    ) {
      try {
        await deleteMediaFile(previousPath);
      } catch {
        // The question save already succeeded. A leftover file can be replaced later.
      }
    }
    revalidateAssessment(assessmentId);
    return { success: true, data: question };
  } catch (error) {
    return { success: false, error: safeError(error) };
  }
}

function isQuestionId(value: string): boolean {
  return /^[0-9a-f-]{36}$/i.test(value);
}

async function writeQuestionPromptImage(
  assessmentId: string,
  questionId: string,
  nextPath: string | null,
): Promise<void> {
  const supabase = await getSupabaseServerClient();
  const { data: existing, error: readError } = await supabase
    .from("questions")
    .select("prompt_image_path")
    .eq("id", questionId)
    .eq("assessment_id", assessmentId)
    .maybeSingle();

  if (readError || !existing) {
    throw new Error("Question not found.");
  }

  const { error } = await supabase
    .from("questions")
    .update({ prompt_image_path: nextPath })
    .eq("id", questionId)
    .eq("assessment_id", assessmentId);

  if (error) {
    throw new Error("Unable to save the photo on this question.");
  }

  const previousPath = existing.prompt_image_path;
  if (
    previousPath &&
    previousPath !== nextPath &&
    previousPath.startsWith(MANAGED_PROMPT_IMAGE_PREFIX)
  ) {
    try {
      await deleteMediaFile(previousPath);
    } catch {
      // The question already points at the new photo.
    }
  }

  revalidateAssessment(assessmentId);
}

export async function uploadQuestionPromptImageAction(
  formData: FormData,
): Promise<AssessmentManagementActionResult<{ promptImagePath: string }>> {
  await requireAdmin();

  const file = formData.get("file");
  const questionId = String(formData.get("questionId") ?? "").trim();
  const assessmentId = String(formData.get("assessmentId") ?? "").trim();

  if (!(file instanceof File) || file.size === 0) {
    return { success: false, error: "Choose an image to upload." };
  }
  if (!isQuestionId(questionId) || !isQuestionId(assessmentId)) {
    return { success: false, error: "Question is missing." };
  }

  const fileError = validateMediaFile("illustration", file);
  if (fileError) {
    return { success: false, error: fileError };
  }

  try {
    const promptImagePath = !hasSupabaseConfig()
      ? await buildMockDataUrl(file)
      : `${MANAGED_PROMPT_IMAGE_PREFIX}${questionId}/${randomUUID()}-${sanitizeFilename(file.name)}`;

    if (hasSupabaseConfig()) {
      const buffer = Buffer.from(await file.arrayBuffer());
      await uploadMediaFile({
        storagePath: promptImagePath,
        file: buffer,
        contentType: file.type,
      });
    }

    await writeQuestionPromptImage(assessmentId, questionId, promptImagePath);
    return { success: true, data: { promptImagePath } };
  } catch (error) {
    return { success: false, error: safeError(error) };
  }
}

export async function removeQuestionPromptImageAction(
  assessmentId: string,
  questionId: string,
): Promise<AssessmentManagementActionResult<{ promptImagePath: null }>> {
  await requireAdmin();

  if (!isQuestionId(questionId) || !isQuestionId(assessmentId)) {
    return { success: false, error: "Question is missing." };
  }

  try {
    await writeQuestionPromptImage(assessmentId, questionId, null);
    return { success: true, data: { promptImagePath: null } };
  } catch (error) {
    return { success: false, error: safeError(error) };
  }
}

export async function deleteQuestionAction(
  assessmentId: string,
  questionId: string,
): Promise<AssessmentManagementActionResult<DeleteQuestionResult>> {
  await requireAdmin();

  try {
    const result = await deleteQuestion(assessmentId, questionId);
    revalidateAssessment(assessmentId);
    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: safeError(error) };
  }
}

export async function reorderQuestionsAction(
  assessmentId: string,
  questionIds: string[],
): Promise<AssessmentManagementActionResult> {
  await requireAdmin();

  const validationError = validateOrderedQuestionIds(questionIds);
  if (validationError) {
    return { success: false, error: validationError };
  }

  try {
    await reorderQuestions(assessmentId, questionIds);
    revalidateAssessment(assessmentId);
    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: safeError(error) };
  }
}

export async function loadAssessmentsForAdminAction(): Promise<
  AssessmentManagementActionResult<AdminAssessmentDetail[]>
> {
  await requireAdmin();

  try {
    const assessments = await listAssessmentsForAdmin();
    return { success: true, data: assessments };
  } catch (error) {
    return { success: false, error: safeError(error) };
  }
}

export async function loadAssessmentForAdminAction(
  assessmentId: string,
): Promise<AssessmentManagementActionResult<AdminAssessmentDetail>> {
  await requireAdmin();

  try {
    const assessment = await getAssessmentForAdmin(assessmentId);
    if (!assessment) {
      return { success: false, error: "Assessment not found." };
    }
    return { success: true, data: assessment };
  } catch (error) {
    return { success: false, error: safeError(error) };
  }
}
