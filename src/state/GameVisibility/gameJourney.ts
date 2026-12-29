type Exit = "exited_unplayed" | "exited_before_submission" | "exited_after_submission";
type Change = "story_changed" | "level_changed";
type Milestone = "revealed" | "started" | "paused" | "resumed" | "submitted" | Change | Exit;
export type Attempt = {evaluationId: string; correlationId: string | undefined};

export function createGameJourney(baseUrl: string) {
    let correlationId: string | undefined;
    let sequence = 0;
    let paused = false;
    let exitEvent: Exit = "exited_unplayed";

    function report(event: Milestone) {
        if (!correlationId) return;
        void fetch(`${baseUrl}/v1/listenintent/journey`, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({correlationId, sequence: ++sequence, event}),
            keepalive: true
        }).catch(() => {
            // Analytics delivery must never interrupt practice.
        });
    }

    function reveal() {
        if (!correlationId) {
            correlationId = crypto.randomUUID();
            sequence = 0;
            exitEvent = "exited_unplayed";
            report("revealed");
        } else if (paused) {
            report("resumed");
        }
        paused = false;
    }

    function pause() {
        if (!correlationId || paused) return;
        paused = true;
        report("paused");
    }

    function exit() {
        report(exitEvent);
        correlationId = undefined;
    }

    function interact(change?: Change) {
        if (!correlationId) return;
        if (exitEvent === "exited_unplayed") {
            exitEvent = "exited_before_submission";
            report("started");
        }
        if (change) report(change);
    }

    function submit(retry?: Attempt): Attempt {
        if (retry && retry.correlationId === correlationId) return retry;
        interact();
        exitEvent = "exited_after_submission";
        report("submitted");
        return {correlationId, evaluationId: crypto.randomUUID()};
    }

    return {reveal, pause, exit, interact, submit};
}
