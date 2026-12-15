import {useEffect, useState} from "react";
import {MailOpen} from "lucide-react";
import {openSecret, type Secret} from "@bosta/crypto";
import {offlineMessage, Unavailable} from "../../api/http.ts";
import {discard, type RequestBox, retrieve, status} from "../../api/receive.ts";
import {useCountdown} from "../../hooks/useCountdown.ts";
import {Countdown} from "../Countdown.tsx";
import {Notice} from "../Notice.tsx";
import {ShareLink} from "./ShareLink.tsx";

export function Waiting({
                            box,
                            cancel,
                            expire,
                            received,
                        }: Readonly<{
    box: RequestBox;
    cancel: () => void;
    expire: () => void;
    received: (secret: Secret) => void;
}>) {
    const seconds = useCountdown(box.expires);
    const [available, setAvailable] = useState(false);
    const [offline, setOffline] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!seconds && !busy) expire();
    }, [seconds, busy, expire]);

    // Poll until the sender has uploaded, the request expires, or it is cancelled.
    useEffect(() => {
        if (available || busy) return;
        let stopped = false;
        let timer: ReturnType<typeof setTimeout>;

        async function poll() {
            try {
                const result = await status(box);
                if (stopped) return;
                setOffline(false);
                if (result.available) {
                    setAvailable(true);
                    return;
                }
            } catch (e) {
                if (stopped) return;
                if (e instanceof Unavailable) {
                    expire();
                    return;
                }
                setOffline(true);
            }
            timer = setTimeout(poll, 3000);
        }

        void poll();
        return () => {
            stopped = true;
            clearTimeout(timer);
        };
    }, [available, box, busy, expire]);

    async function reveal() {
        setBusy(true);
        setError("");
        try {
            const data = await retrieve(box);
            try {
                received(await openSecret(box.identity, data));
            } catch {
                setError(
                    "Couldn’t verify this secret. Cancel the request and ask the sender to try a new link.",
                );
            }
        } catch (e) {
            if (e instanceof Unavailable) expire();
            else setError(offlineMessage);
        } finally {
            setBusy(false);
        }
    }

    async function remove() {
        setBusy(true);
        try {
            await discard(box);
            cancel();
        } catch {
            setError(offlineMessage);
            setBusy(false);
        }
    }

    return (
        <>
            <Countdown seconds={seconds}/>
            {available ? (
                <>
                    <img className="small-art" src="/mailbox.svg" alt=""/>
                    <h1>Secret received</h1>
                    <p>
                        Open it in this tab. Once decrypted, the encrypted copy will be
                        removed from Bosta.
                    </p>
                    <button className="primary" disabled={busy} onClick={reveal}>
                        <MailOpen/>
                        Open secret
                    </button>
                </>
            ) : (
                <ShareLink url={box.url} offline={offline}/>
            )}
            <Notice message={error}/>
            <button className="quiet" disabled={busy} onClick={remove}>
                Cancel request
            </button>
        </>
    );
}
