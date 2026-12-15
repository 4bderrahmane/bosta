import {type ReactNode, useEffect, useState} from "react";
import {Check, Copy} from "lucide-react";

export function CopyButton({
                               value,
                               children,
                           }: Readonly<{
    value: string;
    children: ReactNode;
}>) {
    const [label, setLabel] = useState("");
    useEffect(() => {
        if (!label) return;
        const id = setTimeout(() => setLabel(""), 2500);
        return () => clearTimeout(id);
    }, [label]);
    return (
        <button
            className="primary"
            onClick={async () => {
                try {
                    await navigator.clipboard.writeText(value);
                    setLabel("Copied");
                } catch {
                    setLabel("Select and copy manually");
                }
            }}
        >
            {label === "Copied" ? <Check/> : <Copy/>}
            {label || children}
        </button>
    );
}
