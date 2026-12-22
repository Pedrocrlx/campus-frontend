import { pathToFileURL } from "node:url";

export function checkConfig(config) {
    for (const [name, endpoint] of [
        ["VITE_CATALOG_API_BASE_URL", "/devices"],
        ["VITE_LOAN_API_BASE_URL", "/device-model/availability"],
    ]) {
        const value = config[name];
        const url = URL.parse(value);
        if (!url || !/^https:\/\/[^/@?#\s]+(?:\/[^?#\s]*)?$/.test(value) ||
            value.includes("\\") || url.username || url.password ||
            url.pathname.replace(/\/+$/, "").endsWith(endpoint)) {
            throw new Error(`${name} must be a public HTTPS base URL without credentials, query, fragment or endpoint`);
        }
    }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
    checkConfig(process.env);
}
