import {WidgetActivity} from "@reactedge/framework/activity";
import {WIDGET_ID} from "../../bootstrap/config/Config.ts";
import type {createGameJourney} from "./gameJourney.ts";

const visibilityListeners = new WeakMap<HTMLElement, AbortController>();

export function recordGameVisibility(element: HTMLElement | null, journey?: ReturnType<typeof createGameJourney>) {
    const host = element?.closest(`.reactedge-${WIDGET_ID}`)?.parentElement;
    if (!host) return;

    // The npm entry does not pass its container to the activity provider.
    const activity = new WidgetActivity(WIDGET_ID, host.dataset.instance);
    visibilityListeners.get(host)?.abort();
    const controller = new AbortController();
    visibilityListeners.set(host, controller);

    function record(event: Event) {
        if (event.target !== host) return;
        if (event.type === "game-exit") return journey?.exit();
        activity.log("visibility", event.type);
        if (event.type === "game-seen") journey?.reveal();
        else journey?.pause();
    }

    const {signal} = controller;
    host.addEventListener("game-seen", record, {signal});
    host.addEventListener("game-hidden", record, {signal});
    host.addEventListener("game-exit", record, {signal});
    return () => {
        controller.abort();
        if (visibilityListeners.get(host) === controller) visibilityListeners.delete(host);
    };
}
