import express from "express";
import {errorHandler} from "./middleware/errors.ts";
import {securityHeaders} from "./middleware/security.ts";
import {clientRouter} from "./routes/client.ts";
import {transfersRouter} from "./routes/transfers.ts";

export function createApp() {
    const app = express();
    app.disable("etag");
    app.use(securityHeaders);
    app.use("/api/transfers", transfersRouter());
    app.use("/api", (_req, res) => res.sendStatus(404));
    app.use(clientRouter());
    app.use(errorHandler);
    return app;
}
