import type { Source } from "@/types";
import { parseChecklist, type ChecklistInput } from "./checklist";
import { getChecklistModel } from "./models";
import { assertPromptApiAnswers } from "./nano";

// Runs the checklist model (PREFER_ON_DEVICE: the SDK picks on-device or cloud). Kept apart from checklist.ts so that
// module stays pure and testable. Never logs the input or the output.

export interface ChecklistResult {
  items: string[];
  /** the SDK's inferenceSource: where the checklist was REALLY made (undefined if the SDK didn't say) */
  source: Source | undefined;
  ms: number;
}

/** Accepts only a ChecklistInput, i.e. the output of buildChecklistInput(): no letter text can reach this model. */
export async function runChecklist(input: ChecklistInput): Promise<ChecklistResult> {
  const t0 = performance.now();
  await assertPromptApiAnswers(); // the SDK asks Chrome without a time limit and would wait forever
  const result = await getChecklistModel().generateContent(input);
  const items = parseChecklist(result.response.text());
  return { items, source: result.response.inferenceSource, ms: Math.round(performance.now() - t0) };
}
