import { DEFAULT_QUALITY_CONFIG, evaluateFixQuality, validateQualityConfig, } from "./quality.js";
/**
 * Safe browser geolocation getter without requiring DOM TypeScript libs in src/.
 */
export function getBrowserGeolocation() {
    const g = globalThis;
    return g.navigator?.geolocation ?? null;
}
export function createLocationCaptureSession(options) {
    // Validate config eagerly before any watch can start (throws RangeError on invalid config)
    const config = validateQualityConfig(options.config ?? DEFAULT_QUALITY_CONFIG);
    const source = options.source ?? "browser_geolocation";
    let status = "idle";
    let watchId = null;
    let timeoutHandle = null;
    let errorMessage = null;
    let activeToken = 0;
    let isWatching = false;
    const observations = [];
    function snapshot() {
        return Object.freeze({
            status,
            watching: isWatching,
            observations: Object.freeze([...observations]),
            evaluation: evaluateFixQuality(observations, options.clock.now(), config),
            errorMessage,
        });
    }
    function emit() {
        options.onChange?.(snapshot());
    }
    /**
     * Invalidates the active session token FIRST so late callbacks can never mutate state,
     * then releases timer and watchId (explicitly supporting watchId === 0).
     */
    function invalidateAndClearResources() {
        activeToken += 1;
        isWatching = false;
        if (timeoutHandle !== null) {
            const handle = timeoutHandle;
            timeoutHandle = null;
            options.clock.clearTimeout(handle);
        }
        if (watchId !== null && options.geolocation) {
            const idToClear = watchId;
            watchId = null;
            options.geolocation.clearWatch(idToClear);
        }
        else {
            watchId = null;
        }
    }
    function isCurrent(token) {
        return isWatching && token === activeToken;
    }
    function start() {
        invalidateAndClearResources();
        observations.length = 0;
        errorMessage = null;
        if (!options.geolocation) {
            status = "unsupported";
            errorMessage = "Geolocation API is not available in this environment.";
            emit();
            return;
        }
        const myToken = activeToken;
        isWatching = true;
        status = "watching";
        timeoutHandle = options.clock.setTimeout(() => {
            if (!isCurrent(myToken))
                return;
            invalidateAndClearResources();
            const evalRes = evaluateFixQuality(observations, options.clock.now(), config);
            status = evalRes.status === "good" ? "good" : "timeout";
            emit();
        }, config.maxWatchDurationMs);
        try {
            const returnedId = options.geolocation.watchPosition((position) => {
                if (!isCurrent(myToken))
                    return;
                observations.push({
                    lat: position.coords.latitude,
                    lon: position.coords.longitude,
                    accuracyM: position.coords.accuracy,
                    measuredAtMs: position.timestamp,
                    source,
                });
                const evalRes = evaluateFixQuality(observations, options.clock.now(), config);
                if (evalRes.status === "good") {
                    invalidateAndClearResources();
                    status = "good";
                }
                emit();
            }, (err) => {
                if (!isCurrent(myToken))
                    return;
                invalidateAndClearResources();
                errorMessage = err.message;
                if (err.code === 1) {
                    status = "permission_denied";
                }
                else if (err.code === 2) {
                    status = "position_unavailable";
                }
                else if (err.code === 3) {
                    status = "timeout";
                }
                else {
                    status = "error";
                }
                emit();
            }, {
                enableHighAccuracy: true,
                maximumAge: 0,
                timeout: config.maxWatchDurationMs,
            });
            // Only retain watchId if callback did not synchronously finish or stop the session
            if (isCurrent(myToken)) {
                watchId = returnedId;
            }
            else {
                options.geolocation.clearWatch(returnedId);
            }
        }
        catch (err) {
            if (!isCurrent(myToken))
                return;
            invalidateAndClearResources();
            status = "error";
            errorMessage = err instanceof Error ? err.message : String(err);
            emit();
            return;
        }
        emit();
    }
    function stop() {
        const wasActive = isWatching || watchId !== null || timeoutHandle !== null;
        invalidateAndClearResources();
        if (wasActive && status === "watching") {
            status = "stopped";
        }
        emit();
    }
    function dispose() {
        invalidateAndClearResources();
    }
    return Object.freeze({
        start,
        stop,
        dispose,
        getState: snapshot,
    });
}
