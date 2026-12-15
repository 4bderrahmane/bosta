import {useEffect, useState} from "react";
import type {Secret} from "@bosta/crypto";
import {offlineMessage} from "../api/http.ts";
import {type RequestBox, requestBox} from "../api/receive.ts";
import {Closed} from "../components/Closed.tsx";
import {RequestForm} from "../components/receive/RequestForm.tsx";
import {Result} from "../components/receive/Result.tsx";
import {Waiting} from "../components/receive/Waiting.tsx";

export function Receive() {
    const [minutes, setMinutes] = useState(15);
    const [box, setBox] = useState<RequestBox>();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [secret, setSecret] = useState<Secret>();
    const [closed, setClosed] = useState(false);

    // Warn before leaving while the private key or the decrypted secret is only in this tab.
    useEffect(() => {
        if (!box && !secret) return;
        const warn = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            event.returnValue = true;
        };
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [box, secret]);

    async function create() {
        setBusy(true);
        setError("");
        try {
            setBox(await requestBox(minutes));
        } catch (e) {
            setError(
                e instanceof Error && e.message.startsWith("Too many")
                    ? e.message
                    : offlineMessage,
            );
        } finally {
            setBusy(false);
        }
    }

    if (secret)
        return (
            <Result
                secret={secret}
                pending={box}
                acknowledged={() => setBox(undefined)}
                finish={() => {
                    setSecret(undefined);
                    setBox(undefined);
                }}
            />
        );
    if (closed)
        return (
            <Closed message="This request has expired or was removed. Create a new link to receive a secret."/>
        );
    if (box)
        return (
            <Waiting
                box={box}
                cancel={() => setBox(undefined)}
                expire={() => {
                    setClosed(true);
                    setBox(undefined);
                }}
                received={setSecret}
            />
        );
    return (
        <RequestForm
            minutes={minutes}
            onMinutesChange={setMinutes}
            busy={busy}
            error={error}
            onCreate={create}
        />
    );
}
