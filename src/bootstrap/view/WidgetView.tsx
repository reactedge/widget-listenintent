import {readPreviewConfig, WIDGET_ID} from "../config/Config.ts";
import {WidgetListenintent} from "../../components/WidgetListenintent.tsx";

export function WidgetView({contract}: {contract: unknown}) {
    return (
        <div className={`reactedge-${WIDGET_ID}`}>
            <WidgetListenintent config={readPreviewConfig(contract)} />
        </div>
    );
}
