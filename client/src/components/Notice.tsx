export function Notice({message}: Readonly<{ message: string }>) {
    return message ? (
        <p className="notice" role="alert">
            {message}
        </p>
    ) : null;
}
