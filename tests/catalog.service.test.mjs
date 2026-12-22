import assert from "node:assert/strict";
import { test } from "node:test";
import { listDevices, listModelAvailability } from "../src/features/catalog/services/catalog.service.ts";

const baseUrl = "https://catalog.example/api/";
const signal = new AbortController().signal;
const laptop = {
    id: "laptop-1",
    name: "MacBook Pro M2",
    category: "Laptop",
    specifications: { memory_gb: 16, storage_gb: 512, storage_type: "SSD" },
};

test("lists devices in order and maps the specifications used by the catalog", async (t) => {
    const camera = {
        id: "camera-1",
        name: "Camera",
        category: "Camera",
        specifications: { camera_type: "Mirrorless" },
    };
    t.mock.method(globalThis, "fetch", async (url, options) => {
        assert.equal(url, baseUrl + "devices");
        assert.equal(options.headers.get("Accept"), "application/json");
        assert.equal(options.signal, signal);
        return Response.json([laptop, camera]);
    });

    const devices = await listDevices(signal, baseUrl);
    assert.deepEqual(devices.map(({ id }) => id), [laptop.id, camera.id]);
    assert.equal(devices[0].name, laptop.name);
    assert.equal(devices[0].category, laptop.category);
    assert.deepEqual(devices[0].specifications, {
        memory_gb: 16,
        storage_gb: 512,
        storage_type: "SSD",
    });
    assert.equal(devices[1].specifications.memory_gb, undefined);
});

test("returns an empty catalog", async (t) => {
    t.mock.method(globalThis, "fetch", async () => Response.json([]));
    assert.deepEqual(await listDevices(signal, baseUrl), []);
});

test("rejects unsuccessful HTTP responses", async (t) => {
    t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));
    await assert.rejects(listDevices(signal, baseUrl), /HTTP error: 503/);
});

test("rejects invalid catalog payloads", async (t) => {
    const fetchMock = t.mock.method(globalThis, "fetch");
    for (const payload of [{ devices: [laptop] }, [{ ...laptop, specifications: null }]]) {
        fetchMock.mock.mockImplementationOnce(async () => Response.json(payload));
        await assert.rejects(listDevices(signal, baseUrl), /Invalid device catalog response/);
    }
});

test("requires a configured catalog URL before requesting devices", async (t) => {
    const request = t.mock.method(globalThis, "fetch", async () => Response.json([]));
    await assert.rejects(listDevices(signal, ""), /VITE_CATALOG_API_BASE_URL/);
    assert.equal(request.mock.callCount(), 0);
});

test("matches counts by model ID and distinguishes zero from missing data", async (t) => {
    t.mock.method(globalThis, "fetch", async (url, options) => {
        assert.equal(url, "https://loan.example/device-model/availability");
        assert.equal(options.signal, signal);
        return Response.json([
            { device_model_id: "camera-1", available_count: 0 },
            { device_model_id: laptop.id, available_count: 2 },
        ]);
    });

    const counts = await listModelAvailability(signal, " https://loan.example/ ");
    assert.equal(counts.get(laptop.id), 2);
    assert.equal(counts.get("camera-1"), 0);
    assert.equal(counts.get("missing"), undefined);
});

test("rejects malformed or ambiguous model counts", async (t) => {
    const row = { device_model_id: laptop.id, available_count: 1 };
    const request = t.mock.method(globalThis, "fetch");
    for (const payload of [
        {}, [null], [row, row], [{ ...row, device_model_id: "" }],
        ...[-1, 0.5, "1", null].map(available_count => [{ ...row, available_count }]),
    ]) {
        request.mock.mockImplementationOnce(async () => Response.json(payload));
        await assert.rejects(listModelAvailability(signal, baseUrl), /Invalid model availability/);
    }
});

test("keeps the catalog usable when the loan URL is missing or the API fails", async (t) => {
    const request = t.mock.method(globalThis, "fetch", async (url) =>
        url.endsWith("/devices") ? Response.json([laptop]) : new Response(null, { status: 503 })
    );
    await assert.rejects(listModelAvailability(signal, " "), /VITE_LOAN_API_BASE_URL/);
    assert.equal(request.mock.callCount(), 0);
    await assert.rejects(listModelAvailability(signal, baseUrl), /HTTP error: 503/);
    assert.deepEqual(await listDevices(signal, baseUrl), [laptop]);
});

test("supports a same-origin gateway at the root path", async (t) => {
    const request = t.mock.method(globalThis, "fetch", async () => Response.json([]));
    await listDevices(signal, "/");
    await listModelAvailability(signal, "/");
    assert.deepEqual(request.mock.calls.map(call => call.arguments[0]), [
        "/devices", "/device-model/availability",
    ]);
});
