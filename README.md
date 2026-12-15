# Bosta

Request one encrypted text message or file, up to 1 MiB. The receiver creates the invitation and keeps the only private key in the original browser tab.

## Local development

Use Node.js 24.12+ with npm and a local `mongod` executable. Run from the repository root.

```sh
npm ci
npm run dev
```

Open [Bosta on localhost](http://127.0.0.1:5173/). Create a request and copy its link. Keep the receiving tab open and paste the link into a separate private window. Send text or a file, then return to the receiving tab and click **Open secret**. Save the result before clearing it.

- Development starts Vite on 5173 and Express on 3000. Vite proxies the API. Unless you supply `MONGODB_URI`, the launcher creates a temporary loopback MongoDB instance and removes its data directory on normal shutdown.
- Loopback links work only on this machine. To use the QR code from another device, serve the app on a trusted HTTPS origin both devices can reach.
- Reloading or closing the receiving tab loses the key. If the sender reloads, they need to reopen the original invitation. There are no accounts or key recovery.
- The default expiry is 15 minutes. Options range from 5 minutes to 24 hours. Expiry runs from request creation, including the time spent waiting for a sender.

## Checks

| Command                     | Purpose                                                                                                  |
| --------------------------- | -------------------------------------------------------------------------------------------------------- |
| `npm run check`             | Type-check the client, API, crypto package and tests                                                     |
| `npm test -w @bosta/crypto` | Run crypto tests without MongoDB                                                                         |
| `npm test`                  | Run crypto and API tests with an isolated temporary MongoDB                                              |
| `npm run test:e2e`          | Build, then exercise sender and receiver in separate Playwright contexts with Chrome and a fresh MongoDB |

The browser tests use installed Google Chrome by default. For Playwright's Chromium, install it with `npx playwright install chromium` and set `BOSTA_BROWSER=chromium` for the test command. Both integration commands need `mongod` on PATH.

## Serving the build

```sh
npm run build
MONGODB_URI=mongodb://127.0.0.1:27017/bosta npm start
```

Express serves the production bundle and API together on `127.0.0.1:3000` by default. Set `PORT` and `HOST` as needed. For shared use, terminate HTTPS at a trusted reverse proxy, configure proxy-aware rate limits for your topology, and exclude authorization headers and request bodies from logs. The default rate limits are per Express process and connecting IP.

## Transfer design

1. The receiver creates a fresh hybrid [age](https://github.com/C2SP/C2SP/blob/main/age.md) identity and two independent 256-bit tokens. Express stores the public recipient, SHA-256 hashes of both tokens, and an expiry. The receiver keeps the private identity and read/delete token in memory.
2. The invitation fragment contains a transfer ID, upload token, and SHA-256 fingerprint of the recipient. The sending page reads and removes the fragment, then fetches the public key with the upload token. It verifies the fingerprint before accepting the recipient.
3. The client uses [age-encryption](https://github.com/FiloSottile/typage) with ML-KEM-768 and X25519. Inside the encrypted envelope is a bounded UTF-8 JSON header line with version, kind, and optional filename, followed by the original bytes. The client enforces 1 MiB of content. The API accepts at most 1 MiB plus 16 KiB of encrypted data.
4. A conditional MongoDB update accepts the first upload and removes upload permission. The receiving tab polls for availability. The read token permits retries until cancellation, acknowledgement, or expiration.
5. After successful local decryption the receiver requests deletion. If that fails, the result stays visible with a retry option. Every database operation checks expiration. A [MongoDB TTL index](https://www.mongodb.com/docs/manual/core/index-ttl/) cleans up expired records asynchronously.

## Trust and limits

Anyone with the invitation can fill the request. It grants no read or delete permission and does not authenticate the sender. Exchange it through a trusted channel and treat received files as untrusted.

Both parties depend on the JavaScript served by the site and the integrity of their devices. The service can observe metadata including times, IP addresses and ciphertext length. Deletion cannot remove copies in backups, downloads or clipboards. This is an unaudited implementation with a pre-1.0 browser encryption dependency. Use test data while evaluating it.
