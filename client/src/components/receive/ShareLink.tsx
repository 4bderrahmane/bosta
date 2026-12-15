import {useState} from "react";
import {QrCode} from "lucide-react";
import {QRCodeSVG} from "qrcode.react";
import {CopyButton} from "../CopyButton.tsx";

export function ShareLink({
                              url,
                              offline,
                          }: Readonly<{
    url: string;
    offline: boolean;
}>) {
    const [qr, setQr] = useState(false);
    return (
        <>
            <h1>Share your link</h1>
            <p>
                Send it privately to the person you trust. Anyone with the link can
                submit one secret.
            </p>
            <input
                className="link"
                aria-label="Request link"
                value={url}
                readOnly
                onFocus={(e) => e.target.select()}
            />
            <div className="row">
                <CopyButton value={url}>Copy link</CopyButton>
                <button
                    className="square"
                    aria-expanded={qr}
                    aria-label="QR code"
                    onClick={() => setQr(!qr)}
                >
                    <QrCode/>
                </button>
            </div>
            {qr && (
                <QRCodeSVG
                    value={url}
                    size={228}
                    level="M"
                    marginSize={4}
                    title="Scan to send a secret"
                />
            )}
            <p role="status" className="waiting">
                <span/>
                {offline ? "Reconnecting…" : "Waiting for the sender…"}
            </p>
            <p className="hint">
                Keep this tab open. Refreshing loses your private key.
            </p>
        </>
    );
}
