import assert from "node:assert/strict";
import { test } from "node:test";

import { isTelemetry, matchesFilter } from "../src/plugins/noTelemetry/index.ts";

test("telemetry hosts and their subdomains are blocked", () => {
    for (const url of [
        "https://api2.amplitude.com/2/httpapi",
        "https://ampltd2.medal.tv/2/httpapi",
        "https://api-sr.eu.amplitude.com/sessions/v2/track",
        "https://sentry.medal.tv/api/1378175/envelope/",
        "https://o123.ingest.sentry.io/api/1/envelope/",
        "https://browser.sentry-cdn.com/7.0.0/bundle.min.js",
        "https://events.launchdarkly.com/events/bulk/abc",
    ]) assert.ok(isTelemetry(url), url);
});

test("Medal itself and LaunchDarkly's feature flags still load", () => {
    for (const url of [
        "https://medal.tv/api/content",
        "https://api-v2.medal.tv/ip",
        "https://cdn.medal.tv/assets/sounds",
        "https://clientstream.launchdarkly.com/eval/abc",
        "https://app.launchdarkly.com/sdk/evalx/abc",
        "https://notamplitude.com/",
        "https://amplitude.com.example.org/",
        "file:///C:/Medal/renderer.min.html",
        "not a url",
    ]) assert.ok(!isTelemetry(url), url);
});

test("request filters of other listeners", () => {
    assert.ok(matchesFilter("https://medal.tv/x", undefined));
    assert.ok(matchesFilter("https://medal.tv/x", ["<all_urls>"]));
    assert.ok(matchesFilter("https://cdn.medal.tv/x", ["*://*.medal.tv/*"]));
    assert.ok(matchesFilter("https://medal.tv/x", ["*://*.medal.tv/*"]));
    assert.ok(!matchesFilter("https://example.com/x", ["*://*.medal.tv/*"]));
});
