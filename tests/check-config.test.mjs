import assert from "node:assert/strict";
import test from "node:test";
import { checkConfig } from "../scripts/check-config.mjs";

const config = {
    VITE_CATALOG_API_BASE_URL: "https://gateway.example/catalog/",
    VITE_LOAN_API_BASE_URL: "https://loan.example",
};

test("deployment accepts HTTPS origins and gateway prefixes", () => {
    checkConfig(config);
});

test("deployment rejects unsafe or missing API bases without logging their values", () => {
    for (const name of Object.keys(config)) {
        for (const value of [undefined, "", "http://api.example", "https://user:pass@api.example",
            "https://api.example/?key=value", "https://api.example/#fragment", "https:///api.example"]) {
            assert.throws(() => checkConfig({ ...config, [name]: value }), new RegExp("^Error: " + name));
        }
    }
});

test("deployment requires base URLs without service endpoints", () => {
    assert.throws(() => checkConfig({ ...config, VITE_CATALOG_API_BASE_URL: "https://api.example/v1/devices/" }));
    assert.throws(() => checkConfig({ ...config, VITE_LOAN_API_BASE_URL: "https://api.example/device-model/availability" }));
});
