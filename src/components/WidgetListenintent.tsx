import type {WidgetViewConfig} from "../bootstrap/config/Config.ts";
import {TranslationStateProvider} from "../state/Translation/TranslationStateProvider.tsx";
import {Exercise} from "./WidgetListenintent/Exercise.tsx";

type Props = {config: WidgetViewConfig};

export function WidgetListenintent({config}: Props) {
    return (
        <section lang="fr">
            <TranslationStateProvider translations={config.translations}>
                <Exercise config={config} />
            </TranslationStateProvider>
        </section>
    );
}
