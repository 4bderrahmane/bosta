import {createHash} from "node:crypto";
import type {Request} from "express";
import {TOKEN} from "../../../protocol.ts";

// SHA-256 of the bearer token, or null when the header is missing or malformed.
export function tokenHash(req: Request) {
    const value = req.get("Authorization");
    if (!value?.startsWith("Bearer ") || !TOKEN.test(value.slice(7))) return null;
    return createHash("sha256").update(value.slice(7)).digest("hex");
}

// Include expiration and capability in each database operation, including writes.
// Mongo's asynchronous TTL cleanup is independent of this access check.
export function active(req: Request) {
    return {_id: req.params.id, expiresAt: {$gt: new Date()}};
}

// A transfer still waiting for its upload, accessed with the sender's token.
export function pending(req: Request) {
    return {
        ...active(req),
        uploadHash: tokenHash(req),
        ciphertext: {$exists: false},
    };
}

// A transfer accessed with the receiver's token.
export function owned(req: Request) {
    return {...active(req), receiveHash: tokenHash(req)};
}
