import type {Ref} from "react";
import {useTranslationState} from "../../state/Translation/useTranslationState.ts";

export function ConfigurationError({ref}: {ref?: Ref<HTMLParagraphElement>}) {
    const {t} = useTranslationState();
    return <p ref={ref} role="alert">{t("Configuration invalide. Vérifiez le contrat et le service listenintentApi.")}</p>;
}
