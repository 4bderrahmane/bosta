import {createHash, randomBytes} from "node:crypto";
import {fileURLToPath} from "node:url";
import express, {type ErrorRequestHandler, type Request} from "express";
import helmet from "helmet";
import {rateLimit} from "express-rate-limit";
import {z} from "zod";
import {EXPIRIES, HYBRID_KEY, MAX_CIPHERTEXT, TOKEN, TRANSFER_ID,} from "../../protocol.ts";
import {Transfer} from "./models/transfer.ts";

const create = z
    .strictObject({
        minutes: z.number().refine((n) => EXPIRIES.some((value) => value === n)),
        recipient: z.string().regex(HYBRID_KEY),
        uploadHash: z.string().regex(TOKEN),
        receiveHash: z.string().regex(TOKEN),
    })
    .refine((data) => data.uploadHash !== data.receiveHash);

function tokenHash(req: Request) {
    const value = req.get("Authorization");
    if (!value?.startsWith("Bearer ") || !TOKEN.test(value.slice(7))) return null;
    return createHash("sha256").update(value.slice(7)).digest("hex");
}

// Include expiration and capability in each database operation, including writes.
// Mongo's asynchronous TTL cleanup is independent of this access check.
function active(req: Request) {
    return {_id: req.params.id, expiresAt: {$gt: new Date()}};
}

function pending(req: Request) {
    return {
        ...active(req),
        uploadHash: tokenHash(req),
        ciphertext: {$exists: false},
    };
}

function owned(req: Request) {
    return {...active(req), receiveHash: tokenHash(req)};
}

export function createApp() {
    const app = express();
    app.disable("etag");
    app.use(
        helmet({
            contentSecurityPolicy: {
                directives: {
                    defaultSrc: ["'self'"],
                    scriptSrc: ["'self'"],
                    styleSrc: ["'self'"],
                    imgSrc: ["'self'", "data:"],
                    objectSrc: ["'none'"],
                    frameAncestors: ["'none'"],
                    baseUri: ["'none'"],
                    upgradeInsecureRequests: null,
                },
            },
        }),
    );

    const api = express.Router();
    app.use("/api/transfers", api);
    api.use((_req, res, next) => {
        res.set("Cache-Control", "no-store");
        next();
    });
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
            const input = create.safeParse(req.body);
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

    app.use("/api", (_req, res) => res.sendStatus(404));
    const dist = fileURLToPath(new URL("../../client/dist/", import.meta.url));
    app.use(express.static(dist, {index: false}));
    app.get(["/", "/send"], (_req, res) =>
        res.sendFile("index.html", {root: dist}),
    );
    const errors: ErrorRequestHandler = (err, _req, res, _next) => {
        const code = [400, 413, 415].includes(err.status) ? err.status : 500;
        res.sendStatus(code);
    };
    app.use(errors);
    return app;
}
