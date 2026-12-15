import {createIdentity, digest, randomToken} from "@bosta/crypto";
import {TRANSFER_ID} from "../../../protocol.ts";
import {type Access, authorized, base, call, Unavailable} from "./http.ts";

export type RequestBox = Access & {
    identity: string;
    url: string;
    expires: number;
};

// Create a key pair and tokens, register the request, and build the invitation link.
export async function requestBox(minutes: number): Promise<RequestBox> {
    const {identity, recipient} = await createIdentity();
    const upload = randomToken(),
        token = randomToken();
    const response = await call(base, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({
            minutes,
            recipient,
            uploadHash: await digest(upload),
            receiveHash: await digest(token),
        }),
    });
    const {id, expiresAt, serverTime} = await response.json();
    if (!TRANSFER_ID.test(id)) throw new Error("Invalid transfer");
    const url = new URL("/send", location.origin);
    url.hash = new URLSearchParams({
        id,
        u: upload,
        k: await digest(recipient),
    }).toString();
    return {
        id,
        identity,
        token,
        url: url.href,
        expires: Date.now() + (Date.parse(expiresAt) - serverTime),
    };
}

export const status = async (
    box: RequestBox,
): Promise<{ available: boolean }> => (await authorized(box, "/status")).json();

export const retrieve = async (box: RequestBox) =>
    new Uint8Array(await (await authorized(box, "/payload")).arrayBuffer());

export async function discard(box: RequestBox) {
    try {
        await authorized(box, "", "DELETE");
    } catch (error) {
        if (!(error instanceof Unavailable)) throw error;
    }
}
