import {fileURLToPath} from "node:url";
import express from "express";

const dist = fileURLToPath(new URL("../../../client/dist/", import.meta.url));

// Serves the built browser app: static assets plus the two page routes.
export function clientRouter() {
    const router = express.Router();
    router.use(express.static(dist, {index: false}));
    router.get(["/", "/send"], (_req, res) =>
        res.sendFile("index.html", {root: dist}),
    );
    return router;
}
