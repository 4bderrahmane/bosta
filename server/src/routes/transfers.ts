import {randomBytes} from "node:crypto";
import express from "express";
import {rateLimit} from "express-rate-limit";
import {MAX_CIPHERTEXT, TRANSFER_ID} from "../../../protocol.ts";
import {noStore} from "../middleware/security.ts";
import {Transfer} from "../models/transfer.ts";
import {owned, pending, tokenHash} from "../utils/access.ts";
import {createTransfer} from "../validators/transfer.ts";

export function transfersRouter() {
    const api = express.Router();
    api.use(noStore);
    api.use(
        rateLimit({
            windowMs: 60000,
            limit: 300,
            standardHeaders: "draft-8",
            legacyHeaders: false,
        }),
    );

    api.post(
        "/",
        rateLimit({windowMs: 60000, limit: 15}),
        express.json({limit: "4kb", inflate: false}),
        async (req, res) => {
            const input = createTransfer.safeParse(req.body);
            if (!input.success) return res.sendStatus(400);
            const {minutes, ...keys} = input.data;
            const expiresAt = new Date(Date.now() + minutes * 60000);
            const id = randomBytes(16).toString("hex");
            await Transfer.create({_id: id, ...keys, expiresAt});
            res.status(201).json({id, expiresAt, serverTime: Date.now()});
        },
    );

    api.param("id", (req, res, next, id) => {
        if (!TRANSFER_ID.test(id) || !tokenHash(req)) return res.sendStatus(404);
        next();
    });

    api.get("/:id/recipient", async (req, res) => {
        const doc = await Transfer.findOne(pending(req), "recipient expiresAt");
        if (!doc) return res.sendStatus(404);
        res.json({
            recipient: doc.recipient,
            expiresAt: doc.expiresAt,
            serverTime: Date.now(),
        });
    });

    api.put(
        "/:id/payload",
        rateLimit({windowMs: 60000, limit: 30}),
        express.raw({
            type: "application/octet-stream",
            limit: MAX_CIPHERTEXT,
            inflate: false,
        }),
        async (req, res) => {
            if (!Buffer.isBuffer(req.body) || !req.body.length)
                return res.sendStatus(400);
            // Only the first writer can match. Remove upload authorization in the same update.
            const result = await Transfer.updateOne(pending(req), {
                $set: {ciphertext: req.body},
                $unset: {uploadHash: 1},
            });
            res.sendStatus(result.modifiedCount === 1 ? 204 : 404);
        },
    );

    api.get("/:id/status", async (req, res) => {
        const doc = await Transfer.findOne(owned(req), "uploadHash");
        if (!doc) return res.sendStatus(404);
        res.json({available: !doc.uploadHash});
    });

    api.get("/:id/payload", async (req, res) => {
        const doc = await Transfer.findOne(owned(req), "ciphertext");
        if (!doc?.ciphertext) return res.sendStatus(404);
        res.type("application/octet-stream").send(Buffer.from(doc.ciphertext));
    });

    api.delete("/:id", async (req, res) => {
        const result = await Transfer.deleteOne(owned(req));
        res.sendStatus(result.deletedCount === 1 ? 204 : 404);
    });

    return api;
}
