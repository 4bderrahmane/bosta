import type {RefObject} from "react";
import {X} from "lucide-react";

export function HelpDialog({
                               ref,
                           }: Readonly<{
    ref: RefObject<HTMLDialogElement | null>;
}>) {
    return (
        <dialog ref={ref} aria-labelledby="help-title">
            <button
                className="close"
                aria-label="Close"
                onClick={() => ref.current?.close()}
            >
                <X/>
            </button>
            <h2 id="help-title">How Bosta works</h2>
            <h3>Create a request</h3>
            <p>
                The receiving tab generates a fresh key pair. Keep it open. Closing or
                reloading loses the only private key.
            </p>
            <h3>Share the link privately</h3>
            <p>
                Use a trusted channel. Anyone with the link can send one message or
                file. Bosta doesn’t verify who sent it.
            </p>
            <h3>Open the secret</h3>
            <p>
                The sender’s browser encrypts the secret with age using ML-KEM-768 and
                X25519. Bosta stores encrypted bytes and transfer details such as size
                and expiry.
            </p>
            <p>
                After decryption, the receiver asks Bosta to delete its copy. Unopened
                requests expire automatically. Both people need to trust the browser
                and the app code it loads.
            </p>
        </dialog>
    );
}
