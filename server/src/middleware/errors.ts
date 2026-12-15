import type {ErrorRequestHandler} from "express";

// Pass through client errors from body parsing; hide everything else as a 500.
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    const code = [400, 413, 415].includes(err.status) ? err.status : 500;
    res.sendStatus(code);
};
