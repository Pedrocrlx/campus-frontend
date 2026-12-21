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

export async function listDevices(
    signal: AbortSignal,
    baseUrl: string | undefined = import.meta.env.VITE_CATALOG_API_BASE_URL,
): Promise<Device[]> {
    if (!baseUrl?.trim()) {
        throw new Error("Missing VITE_CATALOG_API_BASE_URL");
    }
    const url = baseUrl.trim().replace(/\/+$/, "") + "/devices";
    return requestJson(url, parseDevices, { signal });
}
