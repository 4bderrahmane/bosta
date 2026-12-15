import { useEffect, useState } from "react";
import { Check, FileUp, LockKeyhole, SendHorizontal, Type } from "lucide-react";
import { seal } from "@bosta/crypto";
import { MAX_BYTES } from "../../../protocol.ts";
import {
  lookup,
  offlineMessage,
  Unavailable,
  unavailableMessage,
  upload,
  type Invitation,
} from "../api/transfers.ts";
import {
  Closed,
  Countdown,
  Notice,
  useCountdown,
} from "../components/common.tsx";

export function Send({ invite }: { invite: Invitation }) {
  const [target, setTarget] = useState<Awaited<ReturnType<typeof lookup>>>();
  const [closed, setClosed] = useState("");
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"text" | "file">("text");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File>();
  const seconds = useCountdown(target?.expires ?? 0);
  const size =
    mode === "file" ? (file?.size ?? 0) : new TextEncoder().encode(text).length;
  const invalid = size > MAX_BYTES || (mode === "file" && file?.size === 0);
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
  async function send() {
    if (!target || busy || invalid || !size) return;
    setError("");
    setBusy(true);
    try {
      const secret =
        mode === "text"
          ? ({ kind: "text", text } as const)
          : ({
              kind: "file",
              name: file!.name,
              bytes: new Uint8Array(await file!.arrayBuffer()),
            } as const);
      const encrypted = await seal(target.recipient, secret);
      await upload(invite, encrypted);
      setText("");
      setFile(undefined);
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
  if (sent)
    return (
      <>
        <div className="success">
          <Check />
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
  if (closed || (target && !seconds && !busy))
    return <Closed message={closed || unavailableMessage} />;
  if (!target)
    return (
      <>
        <h1>{error ? "Can’t load request" : "Checking request…"}</h1>
        <Notice message={error} />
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
      <Countdown seconds={seconds} />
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
          <Type />
          Text
        </button>
        <button
          disabled={busy}
          aria-pressed={mode === "file"}
          onClick={() => setMode("file")}
        >
          <FileUp />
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
          <FileUp />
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
        onClick={send}
      >
        <SendHorizontal />
        {busy ? "Sending…" : "Encrypt and send"}
      </button>
      <p className="hint">
        <LockKeyhole />
        Encrypted in your browser before upload.
      </p>
    </>
  );
}
