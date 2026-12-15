import {useState} from "react";
import {FileUp, LockKeyhole, SendHorizontal, Type} from "lucide-react";
import {MAX_BYTES} from "../../../../protocol.ts";
import {Notice} from "../Notice.tsx";

// What the sender picked, before the file is read and encrypted.
export type Draft =
    | { kind: "text"; text: string }
    | { kind: "file"; file: File };

export function SendForm({
                             busy,
                             error,
                             onSend,
                         }: Readonly<{
    busy: boolean;
    error: string;
    onSend: (draft: Draft) => void;
}>) {
    const [mode, setMode] = useState<"text" | "file">("text");
    const [text, setText] = useState("");
    const [file, setFile] = useState<File>();
    const size =
        mode === "file" ? (file?.size ?? 0) : new TextEncoder().encode(text).length;
    const invalid = size > MAX_BYTES || (mode === "file" && file?.size === 0);

    function submit() {
        if (busy || invalid || !size) return;
        onSend(mode === "text" ? {kind: "text", text} : {kind: "file", file: file!});
    }

    return (
        <>
            <h1>Send a secret</h1>
            <p>
                Send one message or file up to 1 MiB. Only the receiving tab can decrypt
                it.
            </p>
            <div className="tabs">
                <button
                    disabled={busy}
                    aria-pressed={mode === "text"}
                    onClick={() => setMode("text")}
                >
                    <Type/>
                    Text
                </button>
                <button
                    disabled={busy}
                    aria-pressed={mode === "file"}
                    onClick={() => setMode("file")}
                >
                    <FileUp/>
                    File
                </button>
            </div>
            {mode === "text" ? (
                <textarea
                    aria-label="Secret text"
                    disabled={busy}
                    placeholder="Type or paste your secret"
                    autoComplete="off"
                    spellCheck={false}
                    autoCorrect="off"
                    autoCapitalize="off"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                />
            ) : (
                <label className="choose">
                    <FileUp/>
                    {file ? file.name : "Choose a file"}
                    <input
                        type="file"
                        aria-label="Choose a file"
                        disabled={busy}
                        onChange={(e) => setFile(e.target.files?.[0])}
                    />
                </label>
            )}
            <Notice
                message={
                    invalid ? "Choose a non-empty secret no larger than 1 MiB." : error
                }
            />
            <button
                className="primary"
                disabled={!size || invalid || busy}
                onClick={submit}
            >
                <SendHorizontal/>
                {busy ? "Sending…" : "Encrypt and send"}
            </button>
            <p className="hint">
                <LockKeyhole/>
                Encrypted in your browser before upload.
            </p>
        </>
    );
}
