import {expect, type Page, test} from "@playwright/test";

async function request(page: Page) {
    await page.goto("/");
    await page.getByLabel("Link expires in").selectOption("5");
    await page.getByRole("button", {name: "Create request link"}).click();
    return page.getByLabel("Request link").inputValue({timeout: 6000});
}

test("text travels encrypted across two contexts, then the server copy disappears", async ({
                                                                                               page,
                                                                                               browser,
                                                                                           }) => {
    const sender = await browser.newPage();
    const url = await request(page);
    await page.getByRole("button", {name: "QR code"}).click();
    await expect(
        page.getByRole("img", {name: "Scan to send a secret"}),
    ).toBeVisible();
    const invite = new URL(url);
    const params = new URLSearchParams(invite.hash.slice(1));
    const api = "/api/transfers/" + params.get("id");
    const text = "private text 📨 123\nsecond line";
    await sender.goto(url);
    await expect(sender).toHaveURL(invite.origin + "/send");
    await sender.getByLabel("Secret text").fill(text);
    const outgoing = sender.waitForRequest((req) => req.method() === "PUT");
    await sender.getByRole("button", {name: "Encrypt and send"}).click();
    await expect(sender.getByText("Secret sent")).toBeVisible();
    const body = (await outgoing).postDataBuffer()!;
    expect(body.includes(text)).toBe(false);
    expect(body.includes("mlkem768x25519")).toBe(true);
    const result = await page.request.get(api + "/payload", {
        headers: {Authorization: "Bearer " + params.get("u")},
    });
    expect(result.status()).toBe(404);
    const cleared = page.waitForResponse(
        (res) => res.request().method() === "DELETE",
    );
    await page.getByRole("button", {name: "Open secret"}).click();
    await expect(page.getByLabel("Decrypted text")).toHaveValue(text);
    expect((await cleared).status()).toBe(204);
    await page.getByRole("button", {name: "Clear and finish"}).click();
    await expect(page.getByText("Request a secret")).toBeVisible();
    await sender.close();
});
test("mobile sender sends a file, receiver saves exact bytes", async ({
                                                                          page,
                                                                          browser,
                                                                      }) => {
    const sender = await browser.newPage({
        viewport: {width: 375, height: 765},
    });
    await sender.goto(await request(page));
    await sender.getByRole("button", {name: "File", exact: true}).click();
    const picker = sender.getByLabel("Choose a file");
    const file = {
        name: "sample.bin",
        mimeType: "application/octet-stream",
        buffer: Buffer.alloc(1024 * 1024, 193),
    };
    await picker.setInputFiles({
        ...file,
        buffer: Buffer.alloc(file.buffer.length + 1),
    });
    await expect(
        sender.getByRole("button", {name: "Encrypt and send"}),
    ).toBeDisabled();
    await picker.setInputFiles(file);
    await sender.getByRole("button", {name: "Encrypt and send"}).click();
    await expect(sender.getByText("Secret sent")).toBeVisible();
    await page.getByRole("button", {name: "Open secret"}).click();
    const download = page.waitForEvent("download");
    await page.getByRole("button", {name: "Download file"}).click();
    const saved = await download;
    expect(saved.suggestedFilename()).toBe(file.name);
    const chunks: Buffer[] = [];
    for await (const chunk of await saved.createReadStream()) chunks.push(chunk);
    expect(Buffer.concat(chunks).equals(file.buffer)).toBe(true);
    await sender.close();
});
test("rejects a mismatched key fingerprint and cancelled requests", async ({
                                                                               page,
                                                                               browser,
                                                                           }) => {
    const sender = await browser.newPage();
    const url = await request(page);
    await sender.goto(url.replace(/k=[a-f0-9]+/, "k=" + "0".repeat(64)));
    await expect(sender.getByText(/encryption key doesn’t match/)).toBeVisible();
    await page.getByRole("button", {name: "Cancel request"}).click();
    await expect(page.getByText("Request a secret")).toBeVisible();
    await sender.goto(url);
    await expect(sender.getByText("Request unavailable")).toBeVisible();
    await sender.close();
});

test("a failed download can retry, and deletion waits for local decryption", async ({
                                                                                        page,
                                                                                        browser,
                                                                                    }) => {
    const sender = await browser.newPage();
    await sender.goto(await request(page));
    await sender.getByLabel("Secret text").fill("retry this");
    await sender.getByRole("button", {name: "Encrypt and send"}).click();
    await expect(sender.getByText("Secret sent")).toBeVisible();
    let deletes = 0;
    await page.route("**/api/transfers/*", (route) => {
        if (route.request().method() === "DELETE" && ++deletes === 1)
            return route.abort();
        return route.continue();
    });
    await page.route("**/api/transfers/*/payload", (route) => route.abort(), {
        times: 1,
    });
    const open = page.getByRole("button", {name: "Open secret"});
    await open.click();
    await expect(page.getByRole("alert")).toContainText("try again");
    expect(deletes).toBe(0);
    await open.click();
    await expect(page.getByLabel("Decrypted text")).toHaveValue("retry this");
    await page.getByRole("button", {name: "Retry removal"}).click();
    await expect(page.getByRole("status")).toContainText(
        "Encrypted copy removed",
    );
    expect(deletes).toBe(2);
    await sender.close();
});
