import {type FormEvent, type RefCallback, useCallback, useEffect, useMemo, useRef, useState} from "react";
import type {WidgetViewConfig} from "../bootstrap/config/Config.ts";
import {createListenIntentModel, type Evaluation, type Level} from "../Model/ListenIntentModel.ts";
import {createGameJourney, type Attempt} from "../state/GameVisibility/gameJourney.ts";
import {recordGameVisibility} from "../state/GameVisibility/recordGameVisibility.ts";
import {stories, type Story} from "../stories.ts";

type Result = {status: "idle" | "pending"} | {status: "error"; attempt: Attempt} | {status: "done"; evaluation: Evaluation};

type ExerciseView = {
    form: {ref: RefCallback<HTMLFormElement>; onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>};
    difficulty: {level: Level; changeLevel: (value: Level) => void};
    reading: {index: number; story: Story; nextStory: () => void};
    response: {answer: string; edit: (value: string) => void};
    result: {status: "idle" | "pending" | "error"} | {status: "done"; evaluation: Evaluation};
};

export function useExercise(integrations: WidgetViewConfig["integrations"]): ExerciseView {
    const [index, setIndex] = useState(0);
    const [level, setLevel] = useState<Level>("beginner");
    const [answer, setAnswer] = useState("");
    const [result, setResult] = useState<Result>({status: "idle"});
    const request = useRef<AbortController | null>(null);
    const story = stories[index]!;
    const {evaluateUrl, journeyUrl} = integrations?.listenintentApi ?? {};
    const model = useMemo(() => evaluateUrl && journeyUrl
        ? createListenIntentModel({evaluateUrl, journeyUrl}) : undefined, [evaluateUrl, journeyUrl]);
    const journey = useMemo(() => model && createGameJourney(model.recordJourney), [model]);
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
        if (!model || !journey || request.current || !answer.trim()) return;
        const attempt = journey.submit(result.status === "error" ? result.attempt : undefined);
        const controller = new AbortController();
        request.current = controller;
        setResult({status: "pending"});
        try {
            const submission = {story: story.lines.join("\n"), level, answer: answer.trim()};
            const evaluation = await model.evaluate(submission, attempt, controller.signal);
            if (!controller.signal.aborted) setResult({status: "done", evaluation});
        } catch {
            if (!controller.signal.aborted) setResult({status: "error", attempt});
        } finally {
            if (request.current === controller) request.current = null;
        }
    }

    return {
        form: {ref: bindGame, onSubmit: submit},
        difficulty: {level, changeLevel},
        reading: {index, story, nextStory},
        response: {answer, edit},
        result: result.status === "error" ? {status: "error"} : result
    };
}
