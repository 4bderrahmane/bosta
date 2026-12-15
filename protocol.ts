// Public wire format limits shared by the API and the browser.
export const MAX_BYTES = 1024 * 1024;
export const MAX_CIPHERTEXT = MAX_BYTES + 16 * 1024;
export const EXPIRIES = [5, 15, 30, 60, 1440] as const;
export const TOKEN = /^[0-9a-f]{64}$/;
export const TRANSFER_ID = /^[0-9a-f]{32}$/;
export const HYBRID_KEY = /^age1pq1[0-9a-z]{1952}$/;
