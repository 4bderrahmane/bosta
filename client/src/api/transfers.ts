import { createIdentity, digest, randomToken } from "@bosta/crypto";
import { TOKEN, TRANSFER_ID, HYBRID_KEY } from "../../../protocol.ts";

const base = "/api/transfers";
export class Unavailable extends Error {}
export const unavailableMessage =
  "This link has expired, was cancelled, or already received a secret.";
export const offlineMessage =
  "Can’t reach Bosta. Check your connection and try again.";

type Access = { id: string; token: string };
export type RequestBox = Access & {
  identity: string;
  url: string;
  expires: number;
};
export type Invitation = Access & { fingerprint: string };

async function call(url: string, options: RequestInit) {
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

export async function requestBox(minutes: number): Promise<RequestBox> {
  const { identity, recipient } = await createIdentity();
  const upload = randomToken(),
    token = randomToken();
  const response = await call(base, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      minutes,
      recipient,
      uploadHash: await digest(upload),
      receiveHash: await digest(token),
    }),
  });
  const { id, expiresAt, serverTime } = await response.json();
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

export function parseInvitation(hash: string): Invitation | null {
  const params = new URLSearchParams(hash.slice(1));
  const id = params.get("id") ?? "",
    token = params.get("u") ?? "",
    fingerprint = params.get("k") ?? "";
  if (!TRANSFER_ID.test(id) || !TOKEN.test(token) || !TOKEN.test(fingerprint))
    return null;
  return { id, token, fingerprint };
}

function authorized(
  auth: Access,
  route: string,
  method = "GET",
  body?: Uint8Array,
) {
  return call(base + "/" + auth.id + route, {
    method,
    headers: {
      Authorization: "Bearer " + auth.token,
      ...(body && { "Content-Type": "application/octet-stream" }),
    },
    body: body ? new Uint8Array(body) : undefined,
  });
}

export async function lookup(invite: Invitation) {
  const { recipient, expiresAt, serverTime } = await (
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
