import {z} from "zod";
import type {ResolvedWidgetConfig} from "../bootstrap/config/Config.ts";
import type {Attempt, JourneyEvent} from "../state/GameVisibility/gameJourney.ts";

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

type Endpoints = ResolvedWidgetConfig["integrations"]["listenintentApi"];

function post(url: URL | string, payload: Submission | JourneyEvent, options: Pick<RequestInit, "signal" | "keepalive">) {
    return fetch(url, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(payload),
        ...options
    });
}

export function createListenIntentModel({evaluateUrl, journeyUrl}: Endpoints) {
    async function evaluate(submission: Submission, attempt: Attempt, signal: AbortSignal): Promise<Evaluation> {
        const url = new URL(evaluateUrl);
        url.searchParams.set("evaluationId", attempt.evaluationId);
        if (attempt.correlationId) url.searchParams.set("correlationId", attempt.correlationId);
        const response = await post(url, submission, {
            signal: AbortSignal.any([signal, AbortSignal.timeout(45000)])
        });
        if (!response.ok) throw new Error("Evaluation failed");
        return evaluation.parse(await response.json());
    }

    function recordJourney(event: JourneyEvent) {
        void post(journeyUrl, event, {keepalive: true}).catch(() => {
            // Analytics delivery must never interrupt practice.
        });
    }

    return {evaluate, recordJourney};
}
