import { randomBytes, createHash } from "node:crypto";
import request from "supertest";
import { beforeAll, afterAll, test, expect } from "vitest";
import mongoose from "mongoose";
import { createApp } from "../src/app.ts";
import { Transfer } from "../src/models/transfer.ts";
import { MAX_CIPHERTEXT } from "../../protocol.ts";

const api = request(createApp());
const base = "/api/transfers";
const token = () => randomBytes(32).toString("hex");
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const recipient = "age1pq1" + "a".repeat(1952);
const data = Buffer.from([0, 125, 250, 11, 23]);
beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI!, {
    dbName: "test_" + token().slice(0, 16),
  });
  await Transfer.init();
});
afterAll(async () => {
  await mongoose.disconnect();
});

async function setup() {
  const up = token(),
    read = token();
  const input = {
    recipient,
    minutes: 15,
    uploadHash: hash(up),
    receiveHash: hash(read),
  };
  const { body } = await api.post(base).send(input).expect(201);
  const path = base + "/" + body.id;
  const upload = (bytes: Buffer = data, auth = up) =>
    api
      .put(path + "/payload")
      .auth(auth, { type: "bearer" })
      .type("application/octet-stream")
      .send(bytes);
  const get = (route: string, auth = read) =>
    api.get(path + "/" + route).auth(auth, { type: "bearer" });
  const remove = (auth = read) =>
    api.delete(path).auth(auth, { type: "bearer" });
  return { id: body.id, up, read, upload, get, remove };
}

test("sender and receiver permissions are separate, reads can retry until acknowledgement", async () => {
  const { get, remove, up, upload, read, id } = await setup();
  await get("status").expect(200, { available: false });
  await get("recipient", up).expect(200);
  await get("recipient").expect(404);
  await get("payload").expect(404);
  await upload(data, read).expect(404);
  await upload().expect(204);
  await get("recipient", up).expect(404);
  await get("status", up).expect(404);
  await get("payload", up).expect(404);
  await remove(up).expect(404);
  await get("status").expect(200, { available: true });
  for (let i = 0; i < 2; i++) {
    const res = await get("payload")
      .expect(200)
      .expect("Cache-Control", "no-store");
    expect(res.body).toEqual(data);
  }
  await remove().expect(204);
  expect(await Transfer.findById(id)).toBeNull();
  await get("payload").expect(404);
});
test("only one upload wins even when submitted concurrently", async () => {
  const { upload, get } = await setup();
  const other = Buffer.from([1, 2, 3]);
  const results = await Promise.all([upload(), upload(other)]);
  expect(results.map((r) => r.status).sort()).toEqual([204, 404]);
  expect((await get("payload")).body).toEqual(
    results[0].status === 204 ? data : other,
  );
});
test("expired transfers are unavailable even before TTL cleanup", async () => {
  for (const filled of [false, true]) {
    const { id, upload, remove, get, up } = await setup();
    if (filled) await upload().expect(204);
    await Transfer.updateOne(
      { _id: id },
      { expiresAt: new Date(Date.now() - 100) },
    );
    await get("recipient", up).expect(404);
    await upload().expect(404);
    await get("status").expect(404);
    await get("payload").expect(404);
    await remove().expect(404);
  }
});
test("invalid duration, oversized payload and cancellation", async () => {
  await api
    .post(base)
    .send({ minutes: 0, recipient, uploadHash: token(), receiveHash: token() })
    .expect(400);
  const { upload, remove } = await setup();
  await upload(Buffer.alloc(MAX_CIPHERTEXT + 1)).expect(413);
  await remove().expect(204);
  await upload().expect(404);
});
