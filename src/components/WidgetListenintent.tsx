import type {Ref} from "react";
import type {WidgetViewConfig} from "../bootstrap/config/Config.ts";
import {TranslationStateProvider} from "../state/Translation/TranslationStateProvider.tsx";
import {Exercise} from "./WidgetListenintent/Exercise.tsx";

type Props = {config: WidgetViewConfig; ref?: Ref<HTMLElement>};

export function WidgetListenintent({config, ref}: Props) {
    return (
        <section ref={ref} lang="fr">
            <TranslationStateProvider translations={config.translations}>
                <Exercise config={config} />
            </TranslationStateProvider>
        </section>
    );
}
