export const base = "/api/transfers";

export class Unavailable extends Error {
}

export const unavailableMessage =
    "This link has expired, was cancelled, or already received a secret.";
export const offlineMessage =
    "Can’t reach Bosta. Check your connection and try again.";

export type Access = { id: string; token: string };

export async function call(url: string, options: RequestInit) {
    const response = await fetch(url, {
        ...options,
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(20000),
    });
    if (response.status === 404) throw new Unavailable(unavailableMessage);
    if (response.status === 429)
        throw new Error("Too many requests. Wait a minute and try again.");
    if (!response.ok) throw new Error(offlineMessage);
    return response;
}

// A request to one transfer, authorized with the sender's or receiver's bearer token.
export function authorized(
    auth: Access,
    route: string,
    method = "GET",
    body?: Uint8Array,
) {
    return call(base + "/" + auth.id + route, {
        method,
        headers: {
            Authorization: "Bearer " + auth.token,
            ...(body && {"Content-Type": "application/octet-stream"}),
        },
        body: body ? new Uint8Array(body) : undefined,
    });
}
