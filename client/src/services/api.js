const PRIMARY_BASE_URL = (
    import.meta.env.VITE_API_URL || ""
).replace(/\/+$/, "");

const FALLBACK_BASES = [
    "http://localhost:3000",
    "http://localhost:5000"
];

export const API_BASE_URL =
    PRIMARY_BASE_URL || FALLBACK_BASES[0];

export default API_BASE_URL;

function normalizePath(path) {
    return path.startsWith("/") ? path : `/${path}`;
}

export function apiUrl(path) {
    return `${API_BASE_URL}${normalizePath(path)}`;
}

export function getToken() {
    return localStorage.getItem("growell_token");
}

/*
 * Every call carries the session token. The server reads the plan
 * from this identity to decide what the farmer is allowed to do, so
 * a request without it is treated as anonymous and gets free-tier
 * limits only.
 */
function withAuth(options = {}) {
    const token = getToken();

    if (!token) {
        return options;
    }

    return {
        ...options,
        headers: {
            ...(options.headers || {}),
            Authorization: `Bearer ${token}`
        }
    };
}

export async function apiRequest(path, options = {}) {
    const target = normalizePath(path);
    const { timeoutMs = 9000, ...fetchOptions } = options;
    const authorized = withAuth(fetchOptions);

    const candidates = [];

    // In production the SPA and API are served from the same origin,
    // so the relative request hits the deployed backend directly.
    // In development, the Vite proxy forwards /api to localhost:3000.
    // Try relative first in both environments to use the proxy.
    candidates.push("");

    if (PRIMARY_BASE_URL && !candidates.includes(PRIMARY_BASE_URL)) {
        candidates.push(PRIMARY_BASE_URL);
    }

    for (const base of FALLBACK_BASES) {
        if (!candidates.includes(base)) {
            candidates.push(base);
        }
    }

    let lastError = null;

    for (const base of candidates) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
            const response = await fetch(
                `${base}${target}`,
                {
                    ...authorized,
                    signal: controller.signal
                }
            );
            // If Vite dev proxy returns non-JSON 500 (local backend offline),
            // or if a candidate returns 404/502/503/504, keep trying next candidate.
            const contentType = response.headers.get("content-type") || "";
            const isProxyError =
                base === "" &&
                response.status === 500 &&
                !contentType.includes("application/json");

            if (
                response.ok ||
                (!isProxyError &&
                    response.status !== 404 &&
                    response.status !== 502 &&
                    response.status !== 503 &&
                    response.status !== 504)
            ) {
                return response;
            }
            lastError = new Error(`Request to ${base}${target} returned ${response.status}`);
        } catch (error) {
            lastError = error;
        } finally {
            clearTimeout(timer);
        }
    }

    if (lastError && (lastError.name === "TypeError" || /failed to fetch/i.test(lastError.message))) {
        throw new Error(
            "Could not reach the GroWell AI server. If the server was idle, it may be waking up — please try again in a few seconds."
        );
    }

    throw (
        lastError ||
        new Error("GroWell AI server could not be reached.")
    );
}

/**
 * Reads a JSON body and, when the server reports a paid-only
 * feature or an exhausted quota, returns the payload instead of
 * throwing so the UI can open the upgrade sheet.
 */
export async function readJson(response) {
    try {
        return await response.json();
    } catch {
        return {};
    }
}
