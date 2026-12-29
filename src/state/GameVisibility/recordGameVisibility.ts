import {WidgetActivity} from "@reactedge/framework/activity";
import {WIDGET_ID} from "../../bootstrap/config/Config.ts";

const visibilityListeners = new WeakMap<HTMLElement, AbortController>();

export function recordGameVisibility(element: HTMLElement | null) {
    const host = element?.closest(`.reactedge-${WIDGET_ID}`)?.parentElement;
    if (!host) return;

    // The npm entry does not pass its container to the activity provider.
    const activity = new WidgetActivity(WIDGET_ID, host.dataset.instance);
    visibilityListeners.get(host)?.abort();
    const controller = new AbortController();
    visibilityListeners.set(host, controller);

    function record(event: Event) {
        if (event.target === host) activity.log("visibility", event.type);
    }

    const {signal} = controller;
    host.addEventListener("game-seen", record, {signal});
    host.addEventListener("game-hidden", record, {signal});
    return () => {
        controller.abort();
        if (visibilityListeners.get(host) === controller) visibilityListeners.delete(host);
    };
}
