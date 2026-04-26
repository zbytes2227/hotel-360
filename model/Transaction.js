import mongoose, { Types } from "mongoose";

const transactionSchema = new mongoose.Schema({
    // Required fields
    amount: {
        type: Number,
        required: true
    },
    type: {
        type: String,
        enum: ["debit", "credit"],
        required: true
    },
    status: {
        type: String,
        enum: ["completed", "pending", "failed"],
        default: "completed"
    },
    method: {
        type: String,
        enum: ["cash", "online"],
        default: "cash"
    },

    reference: { type: String },
    transactionId: { type: String }, // External ID, e.g., PG txn ID 

    // Audit
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

export const Transaction = mongoose.model("Transaction", transactionSchema);
