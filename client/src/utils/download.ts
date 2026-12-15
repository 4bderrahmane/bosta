// Save bytes as a file through a temporary object URL.
export function saveFile(name: string, bytes: Uint8Array) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
        new Blob([new Uint8Array(bytes)], {type: "application/octet-stream"}),
    );
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
