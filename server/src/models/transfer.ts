import {model, Schema} from "mongoose";

const schema = new Schema(
    {
        _id: {type: String, required: true},
        recipient: {type: String, required: true},
        uploadHash: {type: String, required: true},
        receiveHash: {type: String, required: true},
        expiresAt: {type: Date, required: true, expires: 0},
        ciphertext: Buffer,
    },
    {versionKey: false},
);

export const Transfer = model("Transfer", schema);
