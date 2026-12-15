export function Closed({message}: Readonly<{ message: string }>) {
    return (
        <>
            <img className="small-art" src="/mailbox.svg" alt=""/>
            <h1>Request unavailable</h1>
            <p>{message}</p>
            <a className="primary" href="/">
                Back to Bosta
            </a>
        </>
    );
}
