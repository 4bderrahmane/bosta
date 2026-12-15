import {useEffect, useState} from "react";
import {seal, type Secret} from "@bosta/crypto";
import {offlineMessage, Unavailable, unavailableMessage} from "../api/http.ts";
import {type Invitation, lookup, upload} from "../api/send.ts";
import {Closed} from "../components/Closed.tsx";
import {Countdown} from "../components/Countdown.tsx";
import {Notice} from "../components/Notice.tsx";
import {type Draft, SendForm} from "../components/send/SendForm.tsx";
import {Sent} from "../components/send/Sent.tsx";
import {useCountdown} from "../hooks/useCountdown.ts";

export function Send({invite}: Readonly<{ invite: Invitation }>) {
    const [target, setTarget] = useState<Awaited<ReturnType<typeof lookup>>>();
    const [closed, setClosed] = useState("");
    const [error, setError] = useState("");
    const [retry, setRetry] = useState(0);
    const [sent, setSent] = useState(false);
    const [busy, setBusy] = useState(false);
    const seconds = useCountdown(target?.expires ?? 0);

    useEffect(() => {
        let active = true;
        lookup(invite).then(
            (data) => {
                if (active) setTarget(data);
            },
            (err) => {
                if (!active) return;
                if (err instanceof Unavailable) setClosed(err.message);
                else setError(offlineMessage);
            },
        );
        return () => {
            active = false;
        };
    }, [invite, retry]);

    async function send(draft: Draft) {
        if (!target || busy) return;
        setError("");
        setBusy(true);
        try {
            const secret: Secret =
                draft.kind === "text"
                    ? draft
                    : {
                        kind: "file",
                        name: draft.file.name,
                        bytes: new Uint8Array(await draft.file.arrayBuffer()),
                    };
            await upload(invite, await seal(target.recipient, secret));
            setSent(true);
        } catch (e) {
            if (e instanceof Unavailable) setClosed(e.message);
            else
                setError(
                    "Couldn’t confirm delivery. Check with the recipient before trying again.",
                );
        } finally {
            setBusy(false);
        }
    }

    if (sent) return <Sent/>;
    if (closed || (target && !seconds && !busy))
        return <Closed message={closed || unavailableMessage}/>;
    if (!target)
        return (
            <>
                <h1>{error ? "Can’t load request" : "Checking request…"}</h1>
                <Notice message={error}/>
                {error && (
                    <button
                        className="primary"
                        onClick={() => {
                            setError("");
                            setRetry(retry + 1);
                        }}
                    >
                        Try again
                    </button>
                )}
            </>
        );
    return (
        <>
            <Countdown seconds={seconds}/>
            <SendForm busy={busy} error={error} onSend={send}/>
        </>
    );
}
