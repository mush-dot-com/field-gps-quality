import { haversineDistanceM } from "./geo.js";
import type {
  FieldMeasurement,
  GeoObservation,
  QualityConfig,
  QualityEvaluation,
} from "./types.js";

/**
 * Provisional starting thresholds (NOT guarantees of true positioning error).
 * Acceptable config ranges:
 * - maxWatchDurationMs: finite, > 0
 * - freshnessWindowMs: finite, > 0
 * - goodAccuracyThresholdM: finite, > 0
 * - stationarySpreadThresholdM: finite, >= 0
 * - requiredGoodSamples: finite positive integer (>= 1)
 */
export const DEFAULT_QUALITY_CONFIG: QualityConfig = Object.freeze({
  maxWatchDurationMs: 20_000,
  freshnessWindowMs: 15_000,
  goodAccuracyThresholdM: 20,
  stationarySpreadThresholdM: 30,
  requiredGoodSamples: 3,
});

export function validateQualityConfig(config: QualityConfig): QualityConfig {
  if (!config || typeof config !== "object") {
    throw new RangeError("QualityConfig must be an object");
  }
  if (!Number.isFinite(config.maxWatchDurationMs) || config.maxWatchDurationMs <= 0) {
    throw new RangeError(
      `maxWatchDurationMs must be a finite number > 0 (got ${String(config.maxWatchDurationMs)})`,
    );
  }
  if (!Number.isFinite(config.freshnessWindowMs) || config.freshnessWindowMs <= 0) {
    throw new RangeError(
      `freshnessWindowMs must be a finite number > 0 (got ${String(config.freshnessWindowMs)})`,
    );
  }
  if (!Number.isFinite(config.goodAccuracyThresholdM) || config.goodAccuracyThresholdM <= 0) {
    throw new RangeError(
      `goodAccuracyThresholdM must be a finite number > 0 (got ${String(config.goodAccuracyThresholdM)})`,
    );
  }
  if (!Number.isFinite(config.stationarySpreadThresholdM) || config.stationarySpreadThresholdM < 0) {
    throw new RangeError(
      `stationarySpreadThresholdM must be a finite number >= 0 (got ${String(config.stationarySpreadThresholdM)})`,
    );
  }
  if (!Number.isInteger(config.requiredGoodSamples) || config.requiredGoodSamples < 1) {
    throw new RangeError(
      `requiredGoodSamples must be a positive integer >= 1 (got ${String(config.requiredGoodSamples)})`,
    );
  }
  return Object.freeze({
    maxWatchDurationMs: config.maxWatchDurationMs,
    freshnessWindowMs: config.freshnessWindowMs,
    goodAccuracyThresholdM: config.goodAccuracyThresholdM,
    stationarySpreadThresholdM: config.stationarySpreadThresholdM,
    requiredGoodSamples: config.requiredGoodSamples,
  });
}

function validateReferenceTime(nowMs: number): void {
  if (typeof nowMs !== "number" || !Number.isFinite(nowMs)) {
    throw new RangeError(
      `nowMs must be a finite number in milliseconds (got ${String(nowMs)})`,
    );
  }
}

export function validateObservation(
  obs: GeoObservation,
  nowMs: number,
): { valid: boolean; reasons: string[] } {
  validateReferenceTime(nowMs);
  const reasons: string[] = [];
  if (!Number.isFinite(obs.lat) || obs.lat < -90 || obs.lat > 90) {
    reasons.push("invalid_latitude");
  }
  if (!Number.isFinite(obs.lon) || obs.lon < -180 || obs.lon > 180) {
    reasons.push("invalid_longitude");
  }
  if (!Number.isFinite(obs.accuracyM) || obs.accuracyM <= 0) {
    reasons.push("invalid_accuracy");
  }
  if (!Number.isFinite(obs.measuredAtMs)) {
    reasons.push("invalid_timestamp");
  } else if (obs.measuredAtMs > nowMs) {
    reasons.push("future_timestamp");
  }
  return { valid: reasons.length === 0, reasons };
}

function toFieldMeasurement(obs: GeoObservation): FieldMeasurement {
  return Object.freeze({
    lat: obs.lat,
    lon: obs.lon,
    accuracyM: obs.accuracyM,
    measuredAt: new Date(obs.measuredAtMs).toISOString(),
    source: obs.source,
  });
}

function pickBestActualObservation(samples: readonly GeoObservation[]): GeoObservation {
  let best = samples[0]!;
  for (let i = 1; i < samples.length; i++) {
    const candidate = samples[i]!;
    if (
      candidate.accuracyM < best.accuracyM ||
      (candidate.accuracyM === best.accuracyM && candidate.measuredAtMs > best.measuredAtMs)
    ) {
      best = candidate;
    }
  }
  return best;
}

function computeMaxSpreadM(samples: readonly GeoObservation[]): number {
  let maxDist = 0;
  for (let i = 0; i < samples.length; i++) {
    for (let j = i + 1; j < samples.length; j++) {
      const a = samples[i]!;
      const b = samples[j]!;
      const dist = haversineDistanceM(a.lat, a.lon, b.lat, b.lon);
      if (dist > maxDist) maxDist = dist;
    }
  }
  return maxDist;
}

/**
 * Pure quality evaluator for field GPS observations.
 * - Throws RangeError on invalid QualityConfig.
 * - Never averages coordinates to fabricate a synthetic point.
 * - Never transcribes stale observations.
 * - Device-reported accuracyM is NOT a guarantee of true positioning error.
 */
export function evaluateFixQuality(
  observations: readonly GeoObservation[],
  nowMs: number,
  config: QualityConfig = DEFAULT_QUALITY_CONFIG,
): QualityEvaluation {
  const validConfig = validateQualityConfig(config);
  validateReferenceTime(nowMs);

  if (observations.length === 0) {
    return Object.freeze({
      status: "no_fix",
      selectedMeasurement: null,
      fallbackCandidate: null,
      validObservationCount: 0,
      freshObservationCount: 0,
      goodObservationCount: 0,
      maxSpreadM: null,
      warnings: Object.freeze(["no_observation"]),
      reasonCodes: Object.freeze(["no_observation"]),
    });
  }

  const valid: GeoObservation[] = [];
  const invalidReasons = new Set<string>();
  for (const obs of observations) {
    const check = validateObservation(obs, nowMs);
    if (check.valid) {
      valid.push(obs);
    } else {
      for (const reason of check.reasons) invalidReasons.add(reason);
    }
  }

  if (valid.length === 0) {
    const reasons = [...invalidReasons];
    return Object.freeze({
      status: "invalid",
      selectedMeasurement: null,
      fallbackCandidate: null,
      validObservationCount: 0,
      freshObservationCount: 0,
      goodObservationCount: 0,
      maxSpreadM: null,
      warnings: Object.freeze(reasons),
      reasonCodes: Object.freeze(reasons),
    });
  }

  // Deduplicate by measuredAtMs (keeping better reported accuracy on identical timestamps)
  const byTimestamp = new Map<number, GeoObservation>();
  for (const obs of valid) {
    const prev = byTimestamp.get(obs.measuredAtMs);
    if (!prev || obs.accuracyM < prev.accuracyM) {
      byTimestamp.set(obs.measuredAtMs, obs);
    }
  }

  const distinctValid = [...byTimestamp.values()].sort(
    (a, b) => b.measuredAtMs - a.measuredAtMs,
  );
  const fresh = distinctValid.filter(
    (obs) => nowMs - obs.measuredAtMs <= validConfig.freshnessWindowMs,
  );

  if (fresh.length === 0) {
    return Object.freeze({
      status: "stale",
      selectedMeasurement: null,
      fallbackCandidate: null,
      validObservationCount: valid.length,
      freshObservationCount: 0,
      goodObservationCount: 0,
      maxSpreadM: null,
      warnings: Object.freeze(["stale_fix_rejected"]),
      reasonCodes: Object.freeze(["stale_fix_rejected"]),
    });
  }

  const freshGood = fresh.filter(
    (obs) => obs.accuracyM <= validConfig.goodAccuracyThresholdM,
  );

  if (freshGood.length >= validConfig.requiredGoodSamples) {
    const recentGood = freshGood.slice(0, validConfig.requiredGoodSamples);
    const maxSpreadM = computeMaxSpreadM(recentGood);
    const best = pickBestActualObservation(recentGood);

    if (maxSpreadM <= validConfig.stationarySpreadThresholdM) {
      return Object.freeze({
        status: "good",
        selectedMeasurement: toFieldMeasurement(best),
        fallbackCandidate: null,
        validObservationCount: valid.length,
        freshObservationCount: fresh.length,
        goodObservationCount: freshGood.length,
        maxSpreadM,
        warnings: Object.freeze([...invalidReasons]),
        reasonCodes: Object.freeze([
          "stationary_good_samples_reached",
          "best_reported_accuracy_selected",
        ]),
      });
    }

    return Object.freeze({
      status: "unstable",
      selectedMeasurement: null,
      fallbackCandidate: toFieldMeasurement(best),
      validObservationCount: valid.length,
      freshObservationCount: fresh.length,
      goodObservationCount: freshGood.length,
      maxSpreadM,
      warnings: Object.freeze(["excessive_position_spread", ...invalidReasons]),
      reasonCodes: Object.freeze(["excessive_position_spread"]),
    });
  }

  const bestFresh = pickBestActualObservation(fresh);
  if (freshGood.length === 0) {
    return Object.freeze({
      status: "low_accuracy",
      selectedMeasurement: null,
      fallbackCandidate: toFieldMeasurement(bestFresh),
      validObservationCount: valid.length,
      freshObservationCount: fresh.length,
      goodObservationCount: 0,
      maxSpreadM: null,
      warnings: Object.freeze(["low_accuracy_requires_manual_choice", ...invalidReasons]),
      reasonCodes: Object.freeze(["accuracy_exceeds_threshold"]),
    });
  }

  return Object.freeze({
    status: "collecting",
    selectedMeasurement: null,
    fallbackCandidate: toFieldMeasurement(bestFresh),
    validObservationCount: valid.length,
    freshObservationCount: fresh.length,
    goodObservationCount: freshGood.length,
    maxSpreadM: freshGood.length >= 2 ? computeMaxSpreadM(freshGood) : null,
    warnings: Object.freeze([...invalidReasons]),
    reasonCodes: Object.freeze(["collecting_distinct_good_samples"]),
  });
}
