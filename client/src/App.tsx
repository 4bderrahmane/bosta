import {useRef} from "react";
import {CircleHelp, ShieldCheck} from "lucide-react";
import type {Invitation} from "./api/send.ts";
import {Closed} from "./components/Closed.tsx";
import {HelpDialog} from "./components/HelpDialog.tsx";
import {Receive} from "./pages/Receive.tsx";
import {Send} from "./pages/Send.tsx";

export function App({
                        sending,
                        invite,
                    }: Readonly<{
    sending: boolean;
    invite: Invitation | null;
}>) {
    const help = useRef<HTMLDialogElement>(null);
    return (
        <>
            <header>
                <div className="brand">
                    <img src="/bosta.svg" alt=""/>
                    Bosta
                </div>
                <button className="help" onClick={() => help.current?.showModal()}>
                    <CircleHelp/>
                    How it works
                </button>
            </header>
            <main>
                <section aria-label="Secret exchange">
                    {!window.isSecureContext ? (
                        <Closed message="Open Bosta over HTTPS or localhost to use browser encryption."/>
                    ) : !sending ? (
                        <Receive/>
                    ) : invite ? (
                        <Send invite={invite}/>
                    ) : (
                        <Closed message="Open the complete invitation from the recipient, including everything after the #."/>
                    )}
                </section>
                <button className="privacy" onClick={() => help.current?.showModal()}>
                    <ShieldCheck/>
                    Post-quantum end-to-end encryption
                </button>
            </main>
            <HelpDialog ref={help}/>
        </>
    );
}
