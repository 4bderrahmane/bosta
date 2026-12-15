import {Timer} from "lucide-react";

export function Countdown({seconds}: Readonly<{ seconds: number }>) {
    const parts = [
        Math.floor(seconds / 3600),
        Math.floor(seconds / 60) % 60,
        seconds % 60,
    ];
    return (
        <span className="timer">
            <Timer size={16}/>
            Expires in{" "}
            {parts
                .slice(parts[0] ? 0 : 1)
                .map((n) => String(n).padStart(2, "0"))
                .join(":")}
        </span>
    );
}
