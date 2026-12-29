import {z} from "zod";
import type {Attempt} from "../state/GameVisibility/gameJourney.ts";

export const levels = {
    beginner: "Débutant",
    intermediate: "Intermédiaire",
    advanced: "Avancé"
};

export type Level = keyof typeof levels;
type Submission = {story: string; level: Level; answer: string};

const evaluation = z.object({
    accepted: z.boolean(),
    painPoints: z.array(z.string().trim().min(1)).min(1),
    feedback: z.string().trim().min(1)
});
export type Evaluation = z.infer<typeof evaluation>;

export async function evaluate(baseUrl: string, submission: Submission, attempt: Attempt, signal: AbortSignal): Promise<Evaluation> {
    const url = new URL(`${baseUrl}/v1/listenintent/evaluate`);
    url.searchParams.set("evaluationId", attempt.evaluationId);
    if (attempt.correlationId) url.searchParams.set("correlationId", attempt.correlationId);
    const response = await fetch(url, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(submission),
        signal: AbortSignal.any([signal, AbortSignal.timeout(45000)])
    });
    if (!response.ok) throw new Error("Evaluation failed");
    return evaluation.parse(await response.json());
}
