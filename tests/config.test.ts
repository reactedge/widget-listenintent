import assert from "node:assert/strict";
import test from "node:test";
import {createElement} from "react";
import {renderToString} from "react-dom/server";
import {WidgetComponent} from "../api/ssr.tsx";
import contract from "../public/default.json" with {type: "json"};
import runtime from "../public/reactedge-runtime.json" with {type: "json"};
import {readPreviewConfig, readWidgetConfig} from "../src/bootstrap/config/Config.ts";
import {renderHtml} from "../src/bootstrap/ssr/render.tsx";

const baseUrl = "https://example.test/practice";
const evaluateUrl = "https://example.test/answers/";
const journeyUrl = "https://analytics.example.test/events";

function resolveApi(listenintentApi: unknown) {
    return readWidgetConfig(contract, {integrations: {listenintentApi, other: {}}}).integrations;
}

test("Preview and browser validate the contract, with the service URL confined to the browser", () => {
    const preview = readPreviewConfig(contract);
    const resolved = readWidgetConfig(contract, runtime);
    assert.ok(Object.isFrozen(preview));
    assert.ok(Object.isFrozen(resolved));
    assert.ok(!("integrations" in preview));
    assert.deepEqual(resolved.integrations, runtime.integrations);
    const invalid = {...contract, integration: {requires: []}};
    assert.throws(() => readPreviewConfig(invalid));
    assert.throws(() => readWidgetConfig(invalid, runtime));
    assert.throws(() => readWidgetConfig(contract, {integrations: {}}));
});

test("Explicit service URLs override legacy routes and retain their configured paths", () => {
    assert.deepEqual(resolveApi({evaluateUrl, journeyUrl, baseUrl}), {listenintentApi: {evaluateUrl, journeyUrl}});
    assert.deepEqual(resolveApi({baseUrl: baseUrl + "/"}), {listenintentApi: {
        evaluateUrl: baseUrl + "/v1/listenintent/evaluate",
        journeyUrl: baseUrl + "/v1/listenintent/journey"
    }});
});

test("Reject missing or invalid endpoints even if a legacy base URL is provided", () => {
    assert.throws(() => resolveApi({baseUrl, evaluateUrl}));
    assert.throws(() => resolveApi({baseUrl, journeyUrl}));
    for (const url of ["", "/relative", "file:///tmp", "https://name:secret@example.test", baseUrl + "?query=x", baseUrl + "#fragment"]) {
        assert.throws(() => resolveApi({baseUrl: url}));
        assert.throws(() => resolveApi({baseUrl, evaluateUrl: url, journeyUrl}));
        assert.throws(() => resolveApi({baseUrl, evaluateUrl, journeyUrl: url}));
    }
});

test("Server rendering and npm preview translate the title and retain French fallback copy", () => {
    const translated = {...contract, translations: {[contract.data.title]: "Listening <practice>"}};
    const preview = renderToString(createElement(WidgetComponent, {contract: translated}));
    for (const html of [renderHtml(translated), preview]) {
        assert.match(html, /reactedge-listenintent/);
        assert.match(html, /Listening &lt;practice&gt;/);
        assert.match(html, /Débutant/);
        assert.doesNotMatch(html, /localhost|listenintentApi/);
    }
});
