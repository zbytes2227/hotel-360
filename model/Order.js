import mongoose from "mongoose";

const OrderSchema = new mongoose.Schema(
  {
    orderId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    customerId: {
      type: String,
      required: true,
    },
    items: [
      {
        productId: {
          type: String,
          required: true,
        },
        name: {
          type: String,
          required: true,
        },
        quantity: {
          type: Number,
          required: true,
          min: 1,
        },
        salePrice: {
          type: Number,
          required: true,
        },
        mrp: {
          type: Number,
          required: true,
        },
      },
    ],

    orderDate: {
      type: Date,
      required: true,
    },

    bill: {
      subtotal: {
        type: Number,
        required: true,
      },
      taxPercent: {
        type: Number,
        default: 0,
      },
      discountPercent: {
        type: Number,
        default: 0,
      },
      tax: {
        type: Number,
        default: 0,
      },
      discount: {
        type: Number,
        default: 0,
      },
      total: {
        type: Number,
        required: true,
      },
    },
    transactions: [
      {
        amount: {
          type: Number,
          required: true,
        },
        method: {
          type: String,
          required: true,
        },
        date: {
          type: Date,
          required: true,
        },
      },
    ],
    status: {
      type: String,
      default: "Pending",
    },
    notes: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

export default mongoose.models.Order || mongoose.model("Order", OrderSchema);
