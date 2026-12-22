import { requestJson } from "../../../shared/lib/http-client.ts";
import type { Device } from "../types/Device.ts";

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseDevice(value: unknown): Device {
    if (
        !isRecord(value) ||
        typeof value.id !== "string" ||
        typeof value.name !== "string" ||
        typeof value.category !== "string" ||
        !isRecord(value.specifications)
    ) {
        throw new Error("Invalid device catalog response");
    }

    const { memory_gb, storage_gb, storage_type } = value.specifications;

    return {
        id: value.id,
        name: value.name,
        category: value.category,
        specifications: {
            memory_gb: typeof memory_gb === "number" ? memory_gb : undefined,
            storage_gb: typeof storage_gb === "number" ? storage_gb : undefined,
            storage_type: typeof storage_type === "string" ? storage_type : undefined,
        },
    };
}

function parseDevices(value: unknown): Device[] {
    if (!Array.isArray(value)) {
        throw new Error("Invalid device catalog response");
    }
    return value.map(parseDevice);
}

function apiBaseUrl(value: string | undefined, variable: string): string {
    const url = value?.trim();
    if (!url) {
        throw new Error("Missing " + variable);
    }
    return url.replace(/\/+$/, "");
}

export async function listDevices(
    signal: AbortSignal,
    baseUrl: string | undefined = import.meta.env.VITE_CATALOG_API_BASE_URL,
): Promise<Device[]> {
    const url = apiBaseUrl(baseUrl, "VITE_CATALOG_API_BASE_URL") + "/devices";
    return requestJson(url, parseDevices, { signal });
}

export async function listModelAvailability(
    signal: AbortSignal,
    baseUrl: string | undefined = import.meta.env.VITE_LOAN_API_BASE_URL,
): Promise<ReadonlyMap<string, number>> {
    const url = apiBaseUrl(baseUrl, "VITE_LOAN_API_BASE_URL") + "/device-model/availability";
    return requestJson(url, parseModelAvailability, { signal });
}

function parseModelAvailability(value: unknown): ReadonlyMap<string, number> {
    if (!Array.isArray(value)) {
        throw new Error("Invalid model availability response");
    }
    const counts = new Map<string, number>();
    for (const row of value) {
        if (
            !isRecord(row) ||
            typeof row.device_model_id !== "string" ||
            !row.device_model_id.trim() ||
            counts.has(row.device_model_id) ||
            typeof row.available_count !== "number" ||
            !Number.isSafeInteger(row.available_count) ||
            row.available_count < 0
        ) {
            throw new Error("Invalid model availability response");
        }
        counts.set(row.device_model_id, row.available_count);
    }
    return counts;
}
