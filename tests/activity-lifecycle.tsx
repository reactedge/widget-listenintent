import {act} from "react";
import {createRoot} from "react-dom/client";
import {ActivityContextProvider} from "../src/activity/Context/ActivityContextProvider.tsx";

Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});

export async function activityCounts(signal: string) {
    const host = document.createElement("section");
    const root = createRoot(host);
    await act(() => root.render(<ActivityContextProvider hostElement={host}>{null}</ActivityContextProvider>));

    let count = 0;
    const record = () => { count++; };
    window.addEventListener("reactedge:activity", record);
    try {
        host.dispatchEvent(new CustomEvent(signal));
        const mounted = count;
        await act(() => root.unmount());
        count = 0;
        host.dispatchEvent(new CustomEvent(signal));
        return {mounted, unmounted: count};
    } finally {
        window.removeEventListener("reactedge:activity", record);
    }
}
