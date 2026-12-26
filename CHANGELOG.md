# Changelog

## 0.2.1

- Reject non-finite reference times and include the GPS quickstart in the package.

## 0.2.0 (2026-12-21)
- Added monotonic session token guard in `createLocationCaptureSession` so stale success, error, and timeout callbacks from stopped/restarted sessions can never affect a new session.
- Added explicit `watchId === 0` cleanup support and synchronous `watchPosition` throw handling (timer cleared, status `"error"`).
- Added `validateQualityConfig` throwing `RangeError` on invalid config before watching starts.
- Separated demo UI into 「記録を再生」 (synthetic replay) and 「端末で測る」 (click-only real Geolocation) showing reason codes and remaining sample count.
- Added `files` allowlist, `engines`, bilingual README, and CI workflow.

## 0.1.0 (2026-12-21)
- Initial extraction from `specimen-field-label-kit`.
