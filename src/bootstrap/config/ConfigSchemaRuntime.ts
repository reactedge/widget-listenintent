import {z} from "zod";

const endpoint = z.url({protocol: /^https?$/})
    .refine(value => {
        const url = new URL(value);
        return !url.username && !url.password && !/[?#]/.test(value);
    });

const listenintentApi = z.object({evaluateUrl: endpoint, journeyUrl: endpoint});

export const SchemaRuntimeConfig = z.object({
    integrations: z.object({listenintentApi})
});

export type SchemaRuntimeConfig = z.infer<typeof SchemaRuntimeConfig>;

export function parseRuntimeConfig(input: unknown): SchemaRuntimeConfig {
    return SchemaRuntimeConfig.parse(input);
}
