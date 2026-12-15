import { useRef } from "react";
import { createRoot } from "react-dom/client";
import { CircleHelp, ShieldCheck, X } from "lucide-react";
import "@fontsource-variable/dm-sans";
import "./styles/app.css";
import { parseInvitation } from "./api/transfers.ts";
import { Closed } from "./components/common.tsx";
import { Receive } from "./pages/Receive.tsx";
import { Send } from "./pages/Send.tsx";

const sending = location.pathname === "/send";
const invite = sending ? parseInvitation(location.hash) : null;
if (sending) {
  document.title = "Bosta — Send a secret";
  history.replaceState(null, "", "/send");
}

function App() {
  const help = useRef<HTMLDialogElement>(null);
  return (
    <>
      <header>
        <div className="brand">
          <img src="/bosta.svg" alt="" />
          Bosta
        </div>
        <button className="help" onClick={() => help.current?.showModal()}>
          <CircleHelp />
          How it works
        </button>
      </header>
      <main>
        <section aria-label="Secret exchange">
          {!window.isSecureContext ? (
            <Closed message="Open Bosta over HTTPS or localhost to use browser encryption." />
          ) : !sending ? (
            <Receive />
          ) : invite ? (
            <Send invite={invite} />
          ) : (
            <Closed message="Open the complete invitation from the recipient, including everything after the #." />
          )}
        </section>
        <button className="privacy" onClick={() => help.current?.showModal()}>
          <ShieldCheck />
          Post-quantum end-to-end encryption
        </button>
      </main>
      <dialog ref={help} aria-labelledby="help-title">
        <button
          className="close"
          aria-label="Close"
          onClick={() => help.current?.close()}
        >
          <X />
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
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
