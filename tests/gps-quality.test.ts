import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { pathToFileURL } from "node:url";

import {
  createLocationCaptureSession,
  DEFAULT_QUALITY_CONFIG,
  evaluateFixQuality,
  haversineDistanceM,
  validateObservation,
  validateQualityConfig,
  type GeoObservation,
  type GeolocationLike,
  type GeolocationPositionErrorLike,
  type GeolocationPositionLike,
} from "../src/index.js";

const BASE_TIME = Date.parse("2026-12-21T08:00:00.000Z");

describe("field-gps-quality acceptance tests (G01-G10)", () => {
  it("G01: selects actual best-accuracy observation among 3 fresh stationary good fixes without averaging", () => {
    const obs: GeoObservation[] = [
      { lat: 35.05001, lon: 138.05001, accuracyM: 12, measuredAtMs: BASE_TIME - 6000, source: "browser_geolocation" },
      { lat: 35.05005, lon: 138.05004, accuracyM: 6, measuredAtMs: BASE_TIME - 4000, source: "browser_geolocation" },
      { lat: 35.05009, lon: 138.05007, accuracyM: 6, measuredAtMs: BASE_TIME - 1000, source: "browser_geolocation" },
    ];
    const res = evaluateFixQuality(obs, BASE_TIME);
    assert.equal(res.status, "good");
    // Accuracy tie (6m vs 6m) picks newer actual observation verbatim (NOT averaged)
    assert.equal(res.selectedMeasurement?.lat, 35.05009);
    assert.equal(res.selectedMeasurement?.lon, 138.05007);
    assert.equal(res.selectedMeasurement?.accuracyM, 6);
    assert.equal(res.selectedMeasurement?.measuredAt, new Date(BASE_TIME - 1000).toISOString());
    assert.ok(res.maxSpreadM !== null && res.maxSpreadM <= 30);
  });

  it("G02: computes antimeridian distance on the short side", () => {
    const dist = haversineDistanceM(0, 179.9999, 0, -179.9999);
    assert.ok(dist < 30, `Expected < 30m, got ${dist}`);
  });

  it("G03: handles exact 15s / 20m boundaries, duplicate timestamps, and future timestamps", () => {
    // Exactly 15,000 ms old and 20 m accuracy -> accepted as good
    const exactOk = evaluateFixQuality(
      [
        { lat: 35.05, lon: 138.05, accuracyM: 20, measuredAtMs: BASE_TIME - 15_000, source: "synthetic" },
        { lat: 35.05001, lon: 138.05, accuracyM: 20, measuredAtMs: BASE_TIME - 14_000, source: "synthetic" },
        { lat: 35.05002, lon: 138.05, accuracyM: 20, measuredAtMs: BASE_TIME - 13_000, source: "synthetic" },
      ],
      BASE_TIME,
    );
    assert.equal(exactOk.status, "good");

    // 15,001 ms old -> stale
    const overFresh = evaluateFixQuality(
      [{ lat: 35.05, lon: 138.05, accuracyM: 5, measuredAtMs: BASE_TIME - 15_001, source: "synthetic" }],
      BASE_TIME,
    );
    assert.equal(overFresh.status, "stale");
    assert.equal(overFresh.selectedMeasurement, null);

    // 20.1 m accuracy -> low_accuracy
    const overAcc = evaluateFixQuality(
      [
        { lat: 35.05, lon: 138.05, accuracyM: 20.1, measuredAtMs: BASE_TIME - 1000, source: "synthetic" },
        { lat: 35.05, lon: 138.05, accuracyM: 20.1, measuredAtMs: BASE_TIME - 2000, source: "synthetic" },
        { lat: 35.05, lon: 138.05, accuracyM: 20.1, measuredAtMs: BASE_TIME - 3000, source: "synthetic" },
      ],
      BASE_TIME,
    );
    assert.equal(overAcc.status, "low_accuracy");
    assert.equal(overAcc.selectedMeasurement, null);

    // Duplicate timestamps MUST NOT inflate goodObservationCount
    const dupTs = evaluateFixQuality(
      [
        { lat: 35.05, lon: 138.05, accuracyM: 10, measuredAtMs: BASE_TIME - 1000, source: "synthetic" },
        { lat: 35.05, lon: 138.05, accuracyM: 8, measuredAtMs: BASE_TIME - 1000, source: "synthetic" },
        { lat: 35.05, lon: 138.05, accuracyM: 9, measuredAtMs: BASE_TIME - 1000, source: "synthetic" },
      ],
      BASE_TIME,
    );
    assert.equal(dupTs.status, "collecting");
    assert.equal(dupTs.goodObservationCount, 1);
    assert.equal(dupTs.selectedMeasurement, null);

    // Future timestamp, NaN, out-of-range, zero accuracy -> invalid
    const invalid = evaluateFixQuality(
      [
        { lat: 35.05, lon: 138.05, accuracyM: 5, measuredAtMs: BASE_TIME + 5000, source: "synthetic" },
        { lat: Number.NaN, lon: 138.05, accuracyM: 5, measuredAtMs: BASE_TIME - 1000, source: "synthetic" },
        { lat: 95, lon: 138.05, accuracyM: 5, measuredAtMs: BASE_TIME - 2000, source: "synthetic" },
        { lat: 35.05, lon: 138.05, accuracyM: 0, measuredAtMs: BASE_TIME - 3000, source: "synthetic" },
      ],
      BASE_TIME,
    );
    assert.equal(invalid.status, "invalid");
    assert.equal(invalid.selectedMeasurement, null);

    // Moving spread > 30m -> unstable (never auto-adopted)
    const moving = evaluateFixQuality(
      [
        { lat: 35.05, lon: 138.05, accuracyM: 8, measuredAtMs: BASE_TIME - 3000, source: "synthetic" },
        { lat: 35.0503, lon: 138.05, accuracyM: 8, measuredAtMs: BASE_TIME - 2000, source: "synthetic" },
        { lat: 35.0506, lon: 138.05, accuracyM: 8, measuredAtMs: BASE_TIME - 1000, source: "synthetic" },
      ],
      BASE_TIME,
    );
    assert.equal(moving.status, "unstable");
    assert.equal(moving.selectedMeasurement, null);
  });

  it("G04: rejects invalid QualityConfig with RangeError before watching", () => {
    assert.throws(() => validateQualityConfig({ ...DEFAULT_QUALITY_CONFIG, requiredGoodSamples: 0 }), RangeError);
    assert.throws(() => validateQualityConfig({ ...DEFAULT_QUALITY_CONFIG, requiredGoodSamples: 1.5 }), RangeError);
    assert.throws(() => validateQualityConfig({ ...DEFAULT_QUALITY_CONFIG, maxWatchDurationMs: 0 }), RangeError);
    assert.throws(() => validateQualityConfig({ ...DEFAULT_QUALITY_CONFIG, freshnessWindowMs: Number.NaN }), RangeError);
    assert.throws(() => validateQualityConfig({ ...DEFAULT_QUALITY_CONFIG, goodAccuracyThresholdM: -5 }), RangeError);
    assert.throws(() => validateQualityConfig({ ...DEFAULT_QUALITY_CONFIG, stationarySpreadThresholdM: -1 }), RangeError);

    let watchCalled = false;
    assert.throws(
      () =>
        createLocationCaptureSession({
          geolocation: {
            watchPosition: () => {
              watchCalled = true;
              return 1;
            },
            clearWatch: () => {},
          },
          clock: { now: () => BASE_TIME, setTimeout: () => 1, clearTimeout: () => {} },
          config: { ...DEFAULT_QUALITY_CONFIG, requiredGoodSamples: -2 },
        }),
      RangeError,
    );
    assert.equal(watchCalled, false);
  });

  it("G05: session token isolates stop(A) -> start(B) against stale A success/error/timer callbacks", () => {
    const okCbs: ((pos: GeolocationPositionLike) => void)[] = [];
    const errCbs: ((err: GeolocationPositionErrorLike) => void)[] = [];
    const timers: { id: number; cb: () => void; cleared: boolean }[] = [];
    const clearedWatches: number[] = [];
    let nextWatchId = 0; // Start at 0 to also verify watchId === 0 cleanup!

    const fakeGeo: GeolocationLike = {
      watchPosition: (onOk, onErr) => {
        okCbs.push(onOk);
        errCbs.push(onErr!);
        return nextWatchId++;
      },
      clearWatch: (id) => {
        clearedWatches.push(id);
      },
    };

    const clock = {
      now: () => BASE_TIME,
      setTimeout: (cb: () => void) => {
        const entry = { id: timers.length + 1, cb, cleared: false };
        timers.push(entry);
        return entry.id;
      },
      clearTimeout: (handle: unknown) => {
        const t = timers.find((x) => x.id === handle);
        if (t) t.cleared = true;
      },
    };

    const session = createLocationCaptureSession({ geolocation: fakeGeo, clock });
    // Session A gets watchId = 0
    session.start();
    okCbs[0]!({ coords: { latitude: 35.0, longitude: 138.0, accuracy: 5 }, timestamp: BASE_TIME - 1000 });
    assert.equal(session.getState().observations.length, 1);

    // Stop A and double-stop (watchId 0 must be cleared exactly once)
    session.stop();
    session.stop();
    assert.deepEqual(clearedWatches, [0]);

    // Start B (gets watchId = 1); old observations from A must be discarded
    session.start();
    assert.equal(session.getState().observations.length, 0);
    assert.equal(session.getState().status, "watching");
    assert.equal(session.getState().watching, true);

    // Fire stale A callbacks (success, error, timer) -> B MUST be completely untouched
    okCbs[0]!({ coords: { latitude: 40.0, longitude: 140.0, accuracy: 2 }, timestamp: BASE_TIME });
    errCbs[0]!({ code: 1, message: "stale denied" });
    timers[0]!.cb();

    assert.equal(session.getState().status, "watching");
    assert.equal(session.getState().watching, true);
    assert.equal(session.getState().observations.length, 0);
    assert.deepEqual(clearedWatches, [0]);

    // Now B stops cleanly; watchId 1 cleared once, all timers cleared
    session.stop();
    assert.deepEqual(clearedWatches, [0, 1]);
    assert.equal(timers.every((t) => t.cleared), true);
  });

  it("G06: cleans up timer and emits error if watchPosition throws synchronously", () => {
    const timers: { id: number; cleared: boolean }[] = [];
    const session = createLocationCaptureSession({
      geolocation: {
        watchPosition: () => {
          throw new Error("boom");
        },
        clearWatch: () => {},
      },
      clock: {
        now: () => BASE_TIME,
        setTimeout: () => {
          const entry = { id: timers.length + 1, cleared: false };
          timers.push(entry);
          return entry.id;
        },
        clearTimeout: (handle) => {
          const t = timers.find((x) => x.id === handle);
          if (t) t.cleared = true;
        },
      },
    });

    session.start();
    assert.equal(session.getState().status, "error");
    assert.equal(session.getState().watching, false);
    assert.equal(session.getState().errorMessage, "boom");
    assert.equal(timers.length, 1);
    assert.equal(timers[0]!.cleared, true);
  });

  it("G07: stops watching on permission denied and timeout", () => {
    const clearedIds: number[] = [];
    let watchErr: ((err: GeolocationPositionErrorLike) => void) | null = null;
    let watchOk: ((pos: GeolocationPositionLike) => void) | null = null;
    let timeoutCb: (() => void) | null = null;
    let nextId = 1;

    const fakeGeo: GeolocationLike = {
      watchPosition: (onOk, onErr, opts) => {
        assert.equal(opts?.enableHighAccuracy, true);
        assert.equal(opts?.maximumAge, 0);
        watchOk = onOk;
        watchErr = onErr ?? null;
        return nextId++;
      },
      clearWatch: (id) => clearedIds.push(id),
    };
    const clock = {
      now: () => BASE_TIME,
      setTimeout: (cb: () => void) => {
        timeoutCb = cb;
        return 1;
      },
      clearTimeout: () => {},
    };

    const s1 = createLocationCaptureSession({ geolocation: fakeGeo, clock });
    s1.start();
    watchErr!({ code: 1, message: "denied" });
    assert.equal(s1.getState().status, "permission_denied");
    assert.deepEqual(clearedIds, [1]);

    const s2 = createLocationCaptureSession({ geolocation: fakeGeo, clock });
    s2.start();
    watchOk!({ coords: { latitude: 35.05, longitude: 138.05, accuracy: 10 }, timestamp: BASE_TIME });
    timeoutCb!();
    assert.equal(s2.getState().status, "timeout");
    assert.deepEqual(clearedIds, [1, 2]);
  });

  it("G08: compiled dist/index.js matches source output", async () => {
    const distUrl = pathToFileURL(resolve(process.cwd(), "dist/index.js")).href;
    const mod = (await import(distUrl)) as { evaluateFixQuality: typeof evaluateFixQuality };
    const obs: GeoObservation[] = [
      { lat: 35.05, lon: 138.05, accuracyM: 9, measuredAtMs: BASE_TIME - 3000, source: "synthetic" },
      { lat: 35.05001, lon: 138.05001, accuracyM: 7, measuredAtMs: BASE_TIME - 2000, source: "synthetic" },
      { lat: 35.05002, lon: 138.05002, accuracyM: 8, measuredAtMs: BASE_TIME - 1000, source: "synthetic" },
    ];
    assert.deepEqual(mod.evaluateFixQuality(obs, BASE_TIME), evaluateFixQuality(obs, BASE_TIME));
  });

  it("issue #2: rejects non-finite nowMs instead of classifying fresh observations as stale", () => {
    const fix: GeoObservation = {
      lat: 0,
      lon: 0,
      measuredAtMs: 1000,
      accuracyM: 5,
      source: "synthetic",
    };
    for (const badNow of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      assert.throws(() => evaluateFixQuality([fix], badNow), RangeError, `evaluateFixQuality([fix], ${badNow})`);
      assert.throws(() => evaluateFixQuality([], badNow), RangeError, `evaluateFixQuality([], ${badNow})`);
      assert.throws(() => validateObservation(fix, badNow), RangeError, `validateObservation(fix, ${badNow})`);
    }

    const sameTime = evaluateFixQuality([fix], 1000);
    assert.equal(sameTime.status, "collecting");
    assert.equal(sameTime.freshObservationCount, 1);
    assert.equal(sameTime.goodObservationCount, 1);

    const threeAtNow = evaluateFixQuality(
      [
        { ...fix, measuredAtMs: 800 },
        { ...fix, measuredAtMs: 900 },
        { ...fix, measuredAtMs: 1000 },
      ],
      1000,
    );
    assert.equal(threeAtNow.status, "good");

    const oldFix = evaluateFixQuality([fix], 1000 + 15_001);
    assert.equal(oldFix.status, "stale");
  });

  it("issue #1: includes linked quickstart and ensures all relative README links are packaged", () => {
    const pkg = JSON.parse(readFileSync(resolve(process.cwd(), "package.json"), "utf8")) as {
      files?: string[];
    };
    const patterns = pkg.files ?? [];
    assert.equal(patterns.includes("examples/quickstart.mjs"), true, "package.json files must include examples/quickstart.mjs");
    assert.equal(patterns.includes("examples"), false, "do not broaden package.json files to the whole examples directory");
    assert.equal(existsSync(resolve(process.cwd(), "examples/quickstart.mjs")), true);

    const isPackaged = (relPath: string): boolean => {
      const normalized = relPath.replace(/^\.\//, "");
      if (["LICENSE", "README.md", "package.json"].includes(normalized)) return true;
      return patterns.some((pat) => {
        const clean = pat.replace(/^\.\//, "").replace(/\/$/, "");
        if (clean === normalized) return true;
        if (clean.includes("*")) {
          const escaped = clean.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*");
          return new RegExp(`^${escaped}$`).test(normalized);
        }
        return normalized.startsWith(`${clean}/`);
      });
    };

    const broken: string[] = [];
    for (const readme of ["README.md", "README.ja.md"]) {
      const full = resolve(process.cwd(), readme);
      if (!existsSync(full)) continue;
      const text = readFileSync(full, "utf8");
      for (const match of text.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
        const rawTarget = (match[1] ?? "").trim();
        if (!rawTarget || /^(?:https?:|mailto:|#)/i.test(rawTarget)) continue;
        const target = rawTarget.split("#")[0] ?? "";
        if (!target) continue;
        if (!existsSync(resolve(process.cwd(), target)) || !isPackaged(target)) {
          broken.push(`${readme} -> ${target}`);
        }
      }
    }
    assert.deepEqual(broken, [], `Unpackaged or missing README link targets: ${broken.join(", ")}`);
  });
});
