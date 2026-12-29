import {z} from "zod";

const endpoint = z.url({protocol: /^https?$/})
    .refine(value => {
        const url = new URL(value);
        return !url.username && !url.password && !/[?#]/.test(value);
    });

// Keep the original routes only for hosts that still supply a base URL alone.
const legacyApi = z.strictObject({baseUrl: endpoint}).transform(({baseUrl}) => {
    const root = baseUrl.replace(/\/+$/, "");
    return {
        evaluateUrl: `${root}/v1/listenintent/evaluate`,
        journeyUrl: `${root}/v1/listenintent/journey`
    };
});

const listenintentApi = z.union([
    z.object({evaluateUrl: endpoint, journeyUrl: endpoint}),
    legacyApi
]);

export const SchemaRuntimeConfig = z.object({
    integrations: z.object({listenintentApi})
});

export type SchemaRuntimeConfig = z.infer<typeof SchemaRuntimeConfig>;

export function parseRuntimeConfig(input: unknown): SchemaRuntimeConfig {
    return SchemaRuntimeConfig.parse(input);
}
