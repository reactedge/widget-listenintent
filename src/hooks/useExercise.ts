import {type FormEvent, useCallback, useEffect, useMemo, useRef, useState} from "react";
import {type Evaluation, evaluate, type Level} from "../services/evaluate.ts";
import {createGameJourney, type Attempt} from "../state/GameVisibility/gameJourney.ts";
import {recordGameVisibility} from "../state/GameVisibility/recordGameVisibility.ts";
import {stories} from "../stories.ts";

type Result = {status: "idle" | "pending"} | {status: "error"; attempt: Attempt} | {status: "done"; evaluation: Evaluation};

export function useExercise(baseUrl?: string) {
    const [index, setIndex] = useState(0);
    const [level, setLevel] = useState<Level>("beginner");
    const [answer, setAnswer] = useState("");
    const [result, setResult] = useState<Result>({status: "idle"});
    const request = useRef<AbortController | null>(null);
    const story = stories[index]!;
    const journey = useMemo(() => baseUrl ? createGameJourney(baseUrl) : undefined, [baseUrl]);
    const bindGame = useCallback((element: HTMLFormElement | null) => recordGameVisibility(element, journey), [journey]);

    useEffect(() => () => request.current?.abort(), []);

    function edit(value: string, change?: "story_changed" | "level_changed") {
        journey?.interact(change);
        request.current?.abort();
        request.current = null;
        setAnswer(value);
        setResult({status: "idle"});
    }

    function changeLevel(value: Level) {
        edit("", "level_changed");
        setLevel(value);
    }

    function nextStory() {
        edit("", "story_changed");
        setIndex(previous => (previous + 1) % stories.length);
    }

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!baseUrl || !journey || request.current || !answer.trim()) return;
        const attempt = journey.submit(result.status === "error" ? result.attempt : undefined);
        const controller = new AbortController();
        request.current = controller;
        setResult({status: "pending"});
        try {
            const submission = {story: story.lines.join("\n"), level, answer: answer.trim()};
            const evaluation = await evaluate(baseUrl, submission, attempt, controller.signal);
            if (!controller.signal.aborted) setResult({status: "done", evaluation});
        } catch {
            if (!controller.signal.aborted) setResult({status: "error", attempt});
        } finally {
            if (request.current === controller) request.current = null;
        }
    }

    return {bindGame, index, story, level, changeLevel, nextStory, answer, edit, submit, result};
}
