import {useEffect, useState} from "react";
import {Check, Download, File} from "lucide-react";
import type {Secret} from "@bosta/crypto";
import {discard, type RequestBox} from "../../api/receive.ts";
import {saveFile} from "../../utils/download.ts";
import {CopyButton} from "../CopyButton.tsx";

export function Result({
                           secret,
                           pending,
                           acknowledged,
                           finish,
                       }: Readonly<{
    secret: Secret;
    pending?: RequestBox;
    acknowledged: () => void;
    finish: () => void;
}>) {
    const [retry, setRetry] = useState(false);

    // Ask the server to delete its encrypted copy now that decryption succeeded.
    useEffect(() => {
        if (!pending || retry) return;
        let active = true;
        discard(pending).then(
            () => {
                if (active) acknowledged();
            },
            () => {
                if (active) setRetry(true);
            },
        );
        return () => {
            active = false;
        };
    }, [pending, retry, acknowledged]);

    return (
        <>
            <div className="success">
                <Check/>
            </div>
            <h1>Your secret</h1>
            {secret.kind === "text" ? (
                <>
                    <textarea aria-label="Decrypted text" readOnly value={secret.text}/>
                    <CopyButton value={secret.text}>Copy text</CopyButton>
                </>
            ) : (
                <>
                    <p className="file">
                        <File/>
                        {secret.name}
                    </p>
                    <p className="hint">Only open files from a sender you trust.</p>
                    <button
                        className="primary"
                        onClick={() => saveFile(secret.name, secret.bytes)}
                    >
                        <Download/>
                        Download file
                    </button>
                </>
            )}
            <p className="hint" role="status">
                {!pending
                    ? "Encrypted copy removed. Save your secret before leaving."
                    : retry
                        ? "Removal failed. The encrypted copy will expire automatically."
                        : "Removing encrypted copy…"}
            </p>
            {retry && (
                <button className="quiet" onClick={() => setRetry(false)}>
                    Retry removal
                </button>
            )}
            <button className="quiet" onClick={finish} disabled={!!pending && !retry}>
                Clear and finish
            </button>
        </>
    );
}
