import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { smoke } from "../scripts/smoke.mjs";

const config = {
    WEBSITE_URL: "https://frontend.example/",
    VITE_CATALOG_API_BASE_URL: "https://catalog.example/api/",
    VITE_LOAN_API_BASE_URL: "https://loan.example",
};

async function fixture(t) {
    const dist = await mkdtemp(join(tmpdir(), "campus-smoke-"));
    t.after(() => rm(dist, { recursive: true, force: true }));
    await mkdir(join(dist, "assets"));
    await writeFile(join(dist, "index.html"), "index");
    await writeFile(join(dist, "assets/app.js"), "script");
    const html = { "Content-Type": "text/html; charset=utf-8" };
    const routes = {
        "/": () => new Response("index", { headers: html }),
        "/catalog/deep-link": () => new Response("index", { status: 404, headers: html }),
        "/assets/app.js": () => new Response("script", { headers: { "Content-Type": "text/javascript" } }),
        "https://catalog.example/api/devices": () => Response.json([], { headers: cors }),
        "https://loan.example/device-model/availability": () => Response.json([], { headers: cors }),
    };
    const cors = { "Access-Control-Allow-Origin": "https://frontend.example" };
    const calls = [];
    t.mock.method(globalThis, "fetch", async (url, options) => {
        if (typeof url === "string") assert.equal(options.headers.get("Origin"), "https://frontend.example");
        const key = url.pathname ?? url;
        calls.push(key);
        return routes[key]();
    });
    return { run: () => smoke(config, dist), calls, routes };
}

test("checks Storage fallback on refresh, published assets and both APIs", async (t) => {
    const { run, calls } = await fixture(t);
    await run();
    assert.deepEqual(calls, [
        "/", "/catalog/deep-link", "/catalog/deep-link", "/assets/app.js",
        "https://catalog.example/api/devices", "https://loan.example/device-model/availability",
    ]);
});

test("rejects stale assets and generic Storage error pages", async (t) => {
    const { run, routes } = await fixture(t);
    routes["/assets/app.js"] = () => new Response("old", { headers: { "Content-Type": "text/javascript" } });
    await assert.rejects(run, /differs/);
    routes["/catalog/deep-link"] = () => new Response("error", { status: 404, headers: { "Content-Type": "text/html" } });
    await assert.rejects(run, /deep-link differs/);
});

test("rejects missing CORS and malformed availability data", async (t) => {
    const { run, routes } = await fixture(t);
    const loan = "https://loan.example/device-model/availability";
    routes[loan] = () => Response.json([]);
    await assert.rejects(run, /CORS/);
    routes[loan] = () => Response.json([{}], { headers: { "Access-Control-Allow-Origin": "https://frontend.example" } });
    await assert.rejects(run, /Invalid model availability/);
});
