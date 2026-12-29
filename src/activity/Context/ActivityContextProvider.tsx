import {type ReactNode, useLayoutEffect, useMemo} from "react";
import {WIDGET_ID} from "../../bootstrap/config/Config.ts";
import {LocalInstanceStateContext} from "./ActivityContext.tsx";
import {WidgetActivity} from "@reactedge/framework/activity";

interface InstanceStateProviderProps {
    children: ReactNode;
    hostElement?: HTMLElement;
}

const LocalStateProvider = LocalInstanceStateContext.Provider;
const visibilityListeners = new WeakMap<HTMLElement, AbortController>();

export const ActivityContextProvider: React.FC<InstanceStateProviderProps> = ({
         children,
         hostElement
     }) => {

    const instance = (hostElement ?? document.documentElement).dataset.instance;
    const activity = useMemo(() => new WidgetActivity(WIDGET_ID, instance), [instance]);

    useLayoutEffect(() => {
        if (!hostElement) return;
        // The runtime can mount a new root before the previous one cleans up.
        visibilityListeners.get(hostElement)?.abort();
        const controller = new AbortController();
        visibilityListeners.set(hostElement, controller);

        function recordVisibility(event: Event) {
            if (event.target === hostElement) activity.log("visibility", event.type);
        }

        const {signal} = controller;
        hostElement.addEventListener("game-seen", recordVisibility, {signal});
        hostElement.addEventListener("game-hidden", recordVisibility, {signal});
        return () => {
            controller.abort();
            if (visibilityListeners.get(hostElement) === controller) visibilityListeners.delete(hostElement);
        };
    }, [activity, hostElement]);

    return (
        <LocalStateProvider value={activity}>
            {children}
        </LocalStateProvider>
    );
};
