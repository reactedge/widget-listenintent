import {act} from "react";
import {createRoot} from "react-dom/client";
import {ActivityContextProvider} from "../src/activity/Context/ActivityContextProvider.tsx";

Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});

export async function activityCounts(signal: string) {
    const host = document.createElement("section");
    const older = createRoot(document.createElement("section"));
    const newer = createRoot(document.createElement("section"));
    const provider = <ActivityContextProvider hostElement={host}>{null}</ActivityContextProvider>;

    function dispatch() {
        let count = 0;
        const record = () => { count++; };
        window.addEventListener("reactedge:activity", record);
        host.dispatchEvent(new CustomEvent(signal));
        window.removeEventListener("reactedge:activity", record);
        return count;
    }

    await act(() => older.render(provider));
    const mounted = dispatch();
    await act(() => newer.render(provider));
    const replaced = dispatch();
    await act(() => older.unmount());
    const olderUnmounted = dispatch();
    await act(() => newer.unmount());
    return {mounted, replaced, olderUnmounted, bothUnmounted: dispatch()};
}
