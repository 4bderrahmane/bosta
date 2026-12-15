import { expect, test } from "vitest";
import { createIdentity, openSecret, seal } from "../src/index.ts";
import { MAX_BYTES, MAX_CIPHERTEXT } from "../../../protocol.ts";

test("hybrid age encryption is randomized and authenticates the complete payload", async () => {
  const { identity, recipient } = await createIdentity();
  const other = await createIdentity();
  const secret = { kind: "text", text: "\uFEFF🔐\nالسلام\u0000" } as const;
  const cipher = await seal(recipient, secret);
  expect(new TextDecoder().decode(cipher.slice(0, 64))).toContain(
    "mlkem768x25519",
  );
  expect(await openSecret(identity, cipher)).toEqual(secret);
  expect(cipher).not.toEqual(await seal(recipient, secret));
  await expect(openSecret(other.identity, cipher)).rejects.toThrow();
  await expect(openSecret(identity, cipher.slice(0, -1))).rejects.toThrow();
  cipher[cipher.length - 1] ^= 1;
  await expect(openSecret(identity, cipher)).rejects.toThrow();
  await expect(seal("age1classical", secret)).rejects.toThrow();
});

test("binary limit includes an entire MiB of original bytes", async () => {
  const { identity, recipient } = await createIdentity();
  const file = {
    kind: "file",
    name: "private.png",
    bytes: new Uint8Array(MAX_BYTES).fill(255),
  } as const;
  const cipher = await seal(recipient, file);
  expect(cipher.length).toBeLessThanOrEqual(MAX_CIPHERTEXT);
  expect(Buffer.from(cipher).includes(file.name)).toBe(false);
  const out = await openSecret(identity, cipher);
  expect(out.kind === "file" && Buffer.from(out.bytes).equals(file.bytes)).toBe(
    true,
  );
  await expect(
    seal(recipient, { ...file, bytes: new Uint8Array(MAX_BYTES + 1) }),
  ).rejects.toThrow();
});
