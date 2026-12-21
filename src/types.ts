export type MeasurementSource =
  | "browser_geolocation"
  | "synthetic"
  | "manual_unspecified";

export type GeoObservation = Readonly<{
  lat: number;
  lon: number;
  accuracyM: number;
  measuredAtMs: number;
  source: MeasurementSource;
}>;

export type FieldMeasurement = Readonly<{
  lat: number;
  lon: number;
  accuracyM: number;
  measuredAt: string;
  source: MeasurementSource;
}>;

export type QualityConfig = Readonly<{
  maxWatchDurationMs: number;
  freshnessWindowMs: number;
  goodAccuracyThresholdM: number;
  stationarySpreadThresholdM: number;
  requiredGoodSamples: number;
}>;

export type QualityStatus =
  | "good"
  | "collecting"
  | "low_accuracy"
  | "unstable"
  | "stale"
  | "invalid"
  | "no_fix";

export type QualityEvaluation = Readonly<{
  status: QualityStatus;
  selectedMeasurement: FieldMeasurement | null;
  fallbackCandidate: FieldMeasurement | null;
  validObservationCount: number;
  freshObservationCount: number;
  goodObservationCount: number;
  maxSpreadM: number | null;
  warnings: readonly string[];
  reasonCodes: readonly string[];
}>;

export type GeolocationCoordsLike = Readonly<{
  latitude: number;
  longitude: number;
  accuracy: number;
}>;

export type GeolocationPositionLike = Readonly<{
  coords: GeolocationCoordsLike;
  timestamp: number;
}>;

export type GeolocationPositionErrorLike = Readonly<{
  code: number;
  message: string;
}>;

export type GeolocationWatchOptions = Readonly<{
  enableHighAccuracy?: boolean;
  maximumAge?: number;
  timeout?: number;
}>;

export type GeolocationLike = Readonly<{
  watchPosition: (
    onSuccess: (position: GeolocationPositionLike) => void,
    onError?: (error: GeolocationPositionErrorLike) => void,
    options?: GeolocationWatchOptions,
  ) => number;
  clearWatch: (watchId: number) => void;
}>;

export type CaptureClock = Readonly<{
  now: () => number;
  setTimeout: (callback: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
}>;

export type CaptureStatus =
  | "idle"
  | "watching"
  | "good"
  | "timeout"
  | "stopped"
  | "permission_denied"
  | "position_unavailable"
  | "unsupported"
  | "error";

export type CaptureState = Readonly<{
  status: CaptureStatus;
  watching: boolean;
  observations: readonly GeoObservation[];
  evaluation: QualityEvaluation;
  errorMessage: string | null;
}>;

export type CaptureSession = Readonly<{
  start: () => void;
  stop: () => void;
  dispose: () => void;
  getState: () => CaptureState;
}>;
