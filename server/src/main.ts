import mongoose from "mongoose";
import {createApp} from "./app.ts";
import {Transfer} from "./models/transfer.ts";

await mongoose.connect(
    process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/bosta",
);
await Transfer.init();
const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "127.0.0.1";
const server = createApp().listen(port, host, () =>
    console.log(`Bosta listening at http://${host}:${port}`),
);
for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => server.close(() => void mongoose.disconnect()));
}
