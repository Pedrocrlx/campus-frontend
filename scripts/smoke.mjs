import { readFile, readdir } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { listDevices, listModelAvailability } from "../src/features/catalog/services/catalog.service.ts";

async function checkFile(url, file, status, contentType) {
    const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(15000) });
    if (response.status !== status) {
        throw new Error(`${url.pathname} expected HTTP ${status}, got ${response.status}`);
    }
    if (contentType && !contentType.test(response.headers.get("content-type"))) {
        throw new Error(`Unexpected content type for ${url.pathname}`);
    }
    const expected = await readFile(file);
    if (!expected.equals(new Uint8Array(await response.arrayBuffer()))) {
        throw new Error(`${url.pathname} differs from ${file}`);
    }
}

async function checkApis(origin, catalog, loan) {
    // Exercise the real service parsers. Node fetch does not enforce browser CORS.
    const request = globalThis.fetch;
    globalThis.fetch = async (url, options) => {
        const headers = new Headers(options.headers);
        headers.set("Origin", origin);
        const response = await request(url, { ...options, headers, redirect: "error" });
        if (response.headers.get("access-control-allow-origin") !== origin) {
            throw new Error(`Expected explicit CORS permission for ${origin} on ${new URL(url).pathname}`);
        }
        return response;
    };
    try {
        await listDevices(AbortSignal.timeout(15000), catalog);
        await listModelAvailability(AbortSignal.timeout(15000), loan);
    } finally {
        globalThis.fetch = request;
    }
}

export async function smoke({ WEBSITE_URL, VITE_CATALOG_API_BASE_URL, VITE_LOAN_API_BASE_URL }, dist = "dist") {
    const site = new URL(WEBSITE_URL);
    if (site.protocol !== "https:" || site.href !== site.origin + "/") {
        throw new Error("WEBSITE_URL must be an HTTPS origin");
    }
    const index = join(dist, "index.html");
    const html = /^text\/html(?:;|$)/i;
    await checkFile(site, index, 200, html);
    // Storage serves the configured error document while preserving HTTP 404.
    const deepLink = new URL("/catalog/deep-link", site);
    await checkFile(deepLink, index, 404, html);
    await checkFile(deepLink, index, 404, html);

    const assets = join(dist, "assets");
    for (const entry of await readdir(assets, { recursive: true, withFileTypes: true })) {
        if (!entry.isFile()) continue;
        const file = join(entry.parentPath, entry.name);
        const mime = file.endsWith(".js") ? /^(text|application)\/javascript(?:;|$)/i
            : file.endsWith(".css") ? /^text\/css(?:;|$)/i : undefined;
        const path = relative(dist, file).split(sep).join("/");
        await checkFile(new URL(path, site), file, 200, mime);
    }
    await checkApis(site.origin, VITE_CATALOG_API_BASE_URL, VITE_LOAN_API_BASE_URL);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
    await smoke(process.env);
    console.log("Verified deployed index, deep link and refresh, assets, API contracts and CORS.");
}
