import { useEffect, useState, type ReactNode } from "react";
import { Check, Copy, Timer } from "lucide-react";

export function useCountdown(expires: number) {
  const [time, setTime] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setTime(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return Math.max(0, Math.ceil((expires - time) / 1000));
}

export function Countdown({ seconds }: { seconds: number }) {
  const parts = [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ];
  return (
    <span className="timer">
      <Timer size={16} />
      Expires in{" "}
      {parts
        .slice(parts[0] ? 0 : 1)
        .map((n) => String(n).padStart(2, "0"))
        .join(":")}
    </span>
  );
}

export function CopyButton({
  value,
  children,
}: {
  value: string;
  children: ReactNode;
}) {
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
      {label === "Copied" ? <Check /> : <Copy />}
      {label || children}
    </button>
  );
}

export function Notice({ message }: { message: string }) {
  return message ? (
    <p className="notice" role="alert">
      {message}
    </p>
  ) : null;
}
export function Closed({ message }: { message: string }) {
  return (
    <>
      <img className="small-art" src="/mailbox.svg" alt="" />
      <h1>Request unavailable</h1>
      <p>{message}</p>
      <a className="primary" href="/">
        Back to Bosta
      </a>
    </>
  );
}
