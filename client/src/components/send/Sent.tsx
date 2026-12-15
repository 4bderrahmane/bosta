import {Check} from "lucide-react";

export function Sent() {
    return (
        <>
            <div className="success">
                <Check/>
            </div>
            <h1>Secret sent</h1>
            <p>
                The encrypted secret is ready for the recipient. This link can’t be
                used again.
            </p>
            <a className="primary" href="/">
                Back to Bosta
            </a>
        </>
    );
}
