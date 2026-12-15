import {Decrypter, Encrypter, generateHybridIdentity, identityToRecipient,} from "age-encryption";
import {HYBRID_KEY, MAX_BYTES, MAX_CIPHERTEXT} from "../../../protocol.ts";

export type Secret =
    | { kind: "text"; text: string }
    | { kind: "file"; name: string; bytes: Uint8Array };

const utf8 = new TextEncoder();
const decoder = new TextDecoder("utf-8", {fatal: true, ignoreBOM: true});
const maxHeader = 4096;

function hex(bytes: Uint8Array) {
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function randomToken() {
    return hex(crypto.getRandomValues(new Uint8Array(32)));
}

export async function digest(value: string) {
    return hex(
        new Uint8Array(await crypto.subtle.digest("SHA-256", utf8.encode(value))),
    );
}

export async function createIdentity() {
    const identity = await generateHybridIdentity();
    return {identity, recipient: await identityToRecipient(identity)};
}

function validSize(bytes: Uint8Array) {
    if (!bytes.length || bytes.length > MAX_BYTES)
        throw new Error("Invalid secret size");
}

// One bounded UTF-8 JSON line followed by raw bytes, both inside the age envelope.
export async function seal(recipient: string, secret: Secret) {
    if (!HYBRID_KEY.test(recipient))
        throw new Error("Expected a hybrid recipient");
    const bytes = secret.kind === "file" ? secret.bytes : utf8.encode(secret.text);
    validSize(bytes);
    const header = utf8.encode(
        JSON.stringify({
            version: 1,
            kind: secret.kind,
            name: secret.kind === "file" ? secret.name : undefined,
        }) + "\n",
    );
    if (header.length > maxHeader) throw new Error("Filename too long");
    const data = new Uint8Array(header.length + bytes.length);
    data.set(header);
    data.set(bytes, header.length);
    const encrypter = new Encrypter();
    encrypter.addRecipient(recipient);
    return encrypter.encrypt(data);
}

export async function openSecret(
    identity: string,
    ciphertext: Uint8Array,
): Promise<Secret> {
    if (ciphertext.length > MAX_CIPHERTEXT) {
        throw new Error("Oversized transfer");
    }

    const decrypter = new Decrypter();
    decrypter.addIdentity(identity);

    const data = await decrypter.decrypt(ciphertext);
    const end = data.subarray(0, maxHeader).indexOf(10);

    if (end < 0) {
        throw new Error("Missing header");
    }

    const meta = JSON.parse(decoder.decode(data.subarray(0, end)));
    const bytes = data.subarray(end + 1);

    validSize(bytes);
    if (meta?.version === 1) {
        if (meta.kind === "text")
            return {kind: "text", text: decoder.decode(bytes)};
        if (meta.kind === "file" && typeof meta.name === "string") {
            const name = meta.name.replace(/[/\\\p{Cc}\p{Cf}]/gu, "_").trim();
            return {kind: "file", name: name || "download.bin", bytes};
        }
    }
    throw new Error("Unsupported secret format");
}
