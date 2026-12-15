import {digest} from "@bosta/crypto";
import {HYBRID_KEY, TOKEN, TRANSFER_ID} from "../../../protocol.ts";
import {type Access, authorized, Unavailable} from "./http.ts";

export type Invitation = Access & { fingerprint: string };

export function parseInvitation(hash: string): Invitation | null {
    const params = new URLSearchParams(hash.slice(1));
    const id = params.get("id") ?? "",
        token = params.get("u") ?? "",
        fingerprint = params.get("k") ?? "";
    if (!TRANSFER_ID.test(id) || !TOKEN.test(token) || !TOKEN.test(fingerprint))
        return null;
    return {id, token, fingerprint};
}

// Fetch the receiver's public key and check it against the fingerprint in the link.
export async function lookup(invite: Invitation) {
    const {recipient, expiresAt, serverTime} = await (
        await authorized(invite, "/recipient")
    ).json();
    if (
        !HYBRID_KEY.test(recipient) ||
        (await digest(recipient)) !== invite.fingerprint
    ) {
        throw new Unavailable(
            "The encryption key doesn’t match this link. Ask for a new invitation.",
        );
    }
    return {
        recipient: recipient as string,
        expires: Date.now() + (Date.parse(expiresAt) - serverTime),
    };
}

export const upload = (invite: Invitation, bytes: Uint8Array) =>
    authorized(invite, "/payload", "PUT", bytes);
