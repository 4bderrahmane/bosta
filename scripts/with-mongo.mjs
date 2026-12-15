// A fresh loopback-only database for each test run or standalone dev session.
import {spawn} from "node:child_process";
import {mkdtemp, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createServer} from "node:net";
import {once} from "node:events";

const [command, ...args] = process.argv.slice(2);
const external = command === "npm" && process.env.MONGODB_URI;
let directory, mongo, child;

async function run() {
    if (!external) {
        const portFinder = createServer().listen(0, "127.0.0.1");
        await once(portFinder, "listening");
        const {port} = portFinder.address();
        portFinder.close();
        await once(portFinder, "close");
        directory = await mkdtemp(join(tmpdir(), "bosta-db-"));
        mongo = spawn(
            "mongod",
            [
                "--dbpath",
                directory,
                "--bind_ip",
                "127.0.0.1",
                "--port",
                String(port),
                "--nounixsocket",
                "--quiet",
            ],
            {stdio: ["ignore", "pipe", "inherit"]},
        );
        await new Promise((resolve, reject) => {
            let tail = "";
            mongo.on("error", reject);
            mongo.stdout.setEncoding("utf8").on("data", (chunk) => {
                tail = (tail + chunk).slice(-5000);
                if (tail.includes("Waiting for connections")) resolve();
            });
            mongo.once("exit", () =>
                reject(new Error("MongoDB stopped during startup. " + tail)),
            );
        });
        process.env.MONGODB_URI = "mongodb://127.0.0.1:" + port + "/bosta";
    }
    child = spawn(command, args, {stdio: "inherit"});
    const [code] = await once(child, "exit");
    process.exitCode = code ?? 1;
}

for (const signal of ["SIGINT", "SIGTERM"])
    process.on(signal, () => {
        child?.kill(signal);
        mongo?.kill("SIGTERM");
    });
try {
    await run();
} finally {
    if (mongo?.pid && mongo.exitCode === null && mongo.signalCode === null) {
        mongo.kill("SIGTERM");
        await once(mongo, "exit");
    }
    if (directory) await rm(directory, {recursive: true, force: true});
}
