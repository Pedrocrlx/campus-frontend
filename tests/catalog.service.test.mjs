import assert from "node:assert/strict";
import { test } from "node:test";
import { listDevices } from "../src/features/catalog/services/catalog.service.ts";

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
