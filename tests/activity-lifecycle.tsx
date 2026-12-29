import {act} from "react";
import {createRoot} from "react-dom/client";
import {createPortal} from "react-dom";
import {renderToString} from "react-dom/server";
import {Widget} from "../api/package.ts";
import {WidgetComponent} from "../api/ssr.tsx";
import {WidgetRoot} from "../src/bootstrap/widget-root.tsx";

Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});

type Inputs = {contract: unknown; runtime: unknown};

export async function hydrateHost(inputs: Inputs) {
    const container = document.createElement("section");
    container.dataset.instance = "hydrated";
    container.innerHTML = renderToString(<WidgetComponent contract={inputs.contract} />);
    document.body.append(container);
    const heading = container.querySelector("h2");
    await act(() => Widget({...inputs, container, bootstrap: undefined, hydrate: true}));
    return heading !== null && heading === container.querySelector("h2");
}

export async function activityCounts(signal: string, inputs: Inputs) {
    const host = document.createElement("section");
    const older = createRoot(document.createElement("section"));
    const newer = createRoot(document.createElement("section"));
    const widget = createPortal(<WidgetRoot {...inputs} bootstrap={undefined} hostElement={host} />, host);

    function dispatch() {
        let count = 0;
        const record = () => { count++; };
        window.addEventListener("reactedge:activity", record);
        host.dispatchEvent(new CustomEvent(signal));
        window.removeEventListener("reactedge:activity", record);
        return count;
    }

    await act(() => older.render(widget));
    const mounted = dispatch();
    await act(() => newer.render(widget));
    const replaced = dispatch();
    await act(() => older.unmount());
    const olderUnmounted = dispatch();
    await act(() => newer.unmount());
    return {mounted, replaced, olderUnmounted, bothUnmounted: dispatch()};
}
