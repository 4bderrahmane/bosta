import { useEffect, useState } from "react";
import {
  Check,
  ChevronDown,
  Clock3,
  Download,
  File,
  Link2,
  Monitor,
  MailOpen,
  QrCode,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { openSecret, type Secret } from "@bosta/crypto";
import { EXPIRIES } from "../../../protocol.ts";
import {
  Closed,
  CopyButton,
  Countdown,
  Notice,
  useCountdown,
} from "../components/common.tsx";
import {
  discard,
  offlineMessage,
  requestBox,
  retrieve,
  status,
  Unavailable,
  type RequestBox,
} from "../api/transfers.ts";

export function Receive() {
  const [minutes, setMinutes] = useState(15);
  const [box, setBox] = useState<RequestBox>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [secret, setSecret] = useState<Secret>();
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    if (!box && !secret) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [box, secret]);

  async function create() {
    setBusy(true);
    setError("");
    try {
      setBox(await requestBox(minutes));
    } catch (e) {
      setError(
        e instanceof Error && e.message.startsWith("Too many")
          ? e.message
          : offlineMessage,
      );
    } finally {
      setBusy(false);
    }
  }
  if (secret)
    return (
      <Result
        secret={secret}
        pending={box}
        acknowledged={() => setBox(undefined)}
        finish={() => {
          setSecret(undefined);
          setBox(undefined);
        }}
      />
    );
  if (closed)
    return (
      <Closed message="This request has expired or was removed. Create a new link to receive a secret." />
    );
  if (box)
    return (
      <Waiting
        box={box}
        cancel={() => setBox(undefined)}
        expire={() => {
          setClosed(true);
          setBox(undefined);
        }}
        received={setSecret}
      />
    );
  return (
    <>
      <img className="hero" src="/mailbox.svg" alt="" />
      <h1>Request a secret</h1>
      <p>
        Create a one-time link to receive encrypted text or a file up to 1 MiB.
      </p>
      <label className="duration">
        <Clock3 />
        Link expires in
        <select
          aria-label="Link expires in"
          value={minutes}
          disabled={busy}
          onChange={(e) => setMinutes(Number(e.target.value))}
        >
          {EXPIRIES.map((n) => (
            <option key={n} value={n}>
              {n < 60 ? n + " minutes" : n === 60 ? "1 hour" : "24 hours"}
            </option>
          ))}
        </select>
        <ChevronDown />
      </label>
      <button className="primary" onClick={create} disabled={busy}>
        <Link2 />
        {busy ? "Creating link…" : "Create request link"}
      </button>
      <Notice message={error} />
      <p className="hint">
        <Monitor />
        Keep this tab open to receive your secret.
      </p>
    </>
  );
}

function Waiting({
  box,
  cancel,
  expire,
  received,
}: {
  box: RequestBox;
  cancel: () => void;
  expire: () => void;
  received: (secret: Secret) => void;
}) {
  const seconds = useCountdown(box.expires);
  const [available, setAvailable] = useState(false);
  const [offline, setOffline] = useState(false);
  const [qr, setQr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!seconds && !busy) expire();
  }, [seconds, busy, expire]);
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
      <Countdown seconds={seconds} />
      {available ? (
        <>
          <img className="small-art" src="/mailbox.svg" alt="" />
          <h1>Secret received</h1>
          <p>
            Open it in this tab. Once decrypted, the encrypted copy will be
            removed from Bosta.
          </p>
          <button className="primary" disabled={busy} onClick={reveal}>
            <MailOpen />
            Open secret
          </button>
        </>
      ) : (
        <>
          <h1>Share your link</h1>
          <p>
            Send it privately to the person you trust. Anyone with the link can
            submit one secret.
          </p>
          <input
            className="link"
            aria-label="Request link"
            value={box.url}
            readOnly
            onFocus={(e) => e.target.select()}
          />
          <div className="row">
            <CopyButton value={box.url}>Copy link</CopyButton>
            <button
              className="square"
              aria-expanded={qr}
              aria-label="QR code"
              onClick={() => setQr(!qr)}
            >
              <QrCode />
            </button>
          </div>
          {qr && (
            <QRCodeSVG
              value={box.url}
              size={228}
              level="M"
              marginSize={4}
              title="Scan to send a secret"
            />
          )}
          <p role="status" className="waiting">
            <span />
            {offline ? "Reconnecting…" : "Waiting for the sender…"}
          </p>
          <p className="hint">
            Keep this tab open. Refreshing loses your private key.
          </p>
        </>
      )}
      <Notice message={error} />
      <button className="quiet" disabled={busy} onClick={remove}>
        Cancel request
      </button>
    </>
  );
}

function Result({
  secret,
  pending,
  acknowledged,
  finish,
}: {
  secret: Secret;
  pending?: RequestBox;
  acknowledged: () => void;
  finish: () => void;
}) {
  const [retry, setRetry] = useState(false);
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

  function download() {
    if (secret.kind !== "file") return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([new Uint8Array(secret.bytes)], {
        type: "application/octet-stream",
      }),
    );
    link.download = secret.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  return (
    <>
      <div className="success">
        <Check />
      </div>
      <h1>Your secret</h1>
      {secret.kind === "text" ? (
        <>
          <textarea aria-label="Decrypted text" readOnly value={secret.text} />
          <CopyButton value={secret.text}>Copy text</CopyButton>
        </>
      ) : (
        <>
          <p className="file">
            <File />
            {secret.name}
          </p>
          <p className="hint">Only open files from a sender you trust.</p>
          <button className="primary" onClick={download}>
            <Download />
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
