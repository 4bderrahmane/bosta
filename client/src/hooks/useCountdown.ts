import {useEffect, useState} from "react";

// Seconds left until `expires` (a local timestamp), refreshed every second.
export function useCountdown(expires: number) {
    const [time, setTime] = useState(Date.now);
    useEffect(() => {
        const timer = setInterval(() => setTime(Date.now()), 1000);
        return () => clearInterval(timer);
    }, []);
    return Math.max(0, Math.ceil((expires - time) / 1000));
}
