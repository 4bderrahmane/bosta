import {ChevronDown, Clock3, Link2, Monitor} from "lucide-react";
import {EXPIRIES} from "../../../../protocol.ts";
import {Notice} from "../Notice.tsx";

function expiryLabel(minutes: number) {
    if (minutes < 60) return minutes + " minutes";
    return minutes === 60 ? "1 hour" : "24 hours";
}

export function RequestForm({
                                minutes,
                                onMinutesChange,
                                busy,
                                error,
                                onCreate,
                            }: Readonly<{
    minutes: number;
    onMinutesChange: (minutes: number) => void;
    busy: boolean;
    error: string;
    onCreate: () => void;
}>) {
    return (
        <>
            <img className="hero" src="/mailbox.svg" alt=""/>
            <h1>Request a secret</h1>
            <p>
                Create a one-time link to receive encrypted text or a file up to 1 MiB.
            </p>
            <label className="duration">
                <Clock3/>
                Link expires in
                <select
                    aria-label="Link expires in"
                    value={minutes}
                    disabled={busy}
                    onChange={(e) => onMinutesChange(Number(e.target.value))}
                >
                    {EXPIRIES.map((n) => (
                        <option key={n} value={n}>
                            {expiryLabel(n)}
                        </option>
                    ))}
                </select>
                <ChevronDown/>
            </label>
            <button className="primary" onClick={onCreate} disabled={busy}>
                <Link2/>
                {busy ? "Creating link…" : "Create request link"}
            </button>
            <Notice message={error}/>
            <p className="hint">
                <Monitor/>
                Keep this tab open to receive your secret.
            </p>
        </>
    );
}
