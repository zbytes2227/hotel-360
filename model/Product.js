import mongoose from "mongoose";

const ProductSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
    },
    productId: {
        type: String,
        required: true,
        unique: true,
        uppercase: true,
        trim: true,
    },
    purchaseValue: {        // ← NEW
        type: Number,
        required: true,
        min: 0,
        default: 0,
    },
    type: {
        type: String,
        enum: ["product", "service"],
        default: "product",
    },
    mrp: {
        type: Number,
        required: true,
        min: 0,
    },
    discountPercent: {
        type: Number,
        default: 0,
        min: 0,
        max: 100,
    },
    category: {             // ← NEW
        type: String,
        trim: true, 
    },
    stock: {
        type: Number,
        default: 0,
        min: 0,
    },
    unit: {
        type: String,
        default: "pcs",
    },
    expiryDate: {
        type: Date,
        default: null,
    },
    description: {
        type: String,
        trim: true,
    },
    isActive: {
        type: Boolean,
        default: true,
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "StaffUser",
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
});

export default mongoose.models.Product || mongoose.model("Product", ProductSchema);
