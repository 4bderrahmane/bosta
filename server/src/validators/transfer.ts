import {z} from "zod";
import {EXPIRIES, HYBRID_KEY, TOKEN} from "../../../protocol.ts";

export const createTransfer = z
    .strictObject({
        minutes: z.number().refine((n) => EXPIRIES.some((value) => value === n)),
        recipient: z.string().regex(HYBRID_KEY),
        uploadHash: z.string().regex(TOKEN),
        receiveHash: z.string().regex(TOKEN),
    })
    .refine((data) => data.uploadHash !== data.receiveHash);
