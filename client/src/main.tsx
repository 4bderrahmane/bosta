import {createRoot} from "react-dom/client";
import "@fontsource-variable/dm-sans";
import "./styles/app.css";
import {parseInvitation} from "./api/send.ts";
import {App} from "./App.tsx";

const sending = location.pathname === "/send";
const invite = sending ? parseInvitation(location.hash) : null;
if (sending) {
    document.title = "Bosta — Send a secret";
    history.replaceState(null, "", "/send");
}

createRoot(document.getElementById("root")!).render(
    <App sending={sending} invite={invite}/>,
);
